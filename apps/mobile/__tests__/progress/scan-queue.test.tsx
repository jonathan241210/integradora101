import React from 'react';
import { render } from '@testing-library/react-native';
import type { ApiError } from '@arca/api-client';
import type { ProgressRepository, ProgressSnapshot } from '../../src/repositories/progressRepository';
import { peekSharedProgress, readSharedProgress, recordSharedDiscovery } from '../../src/repositories/sharedProgress';
import { MemoryKeyValueStorage } from '../../src/repositories/storage';
import { createScanQueue, scanQueue, submitScan } from '../../src/services/scanQueue';
import { GameScreen } from '../../src/screens/GameScreen';
import { accountSession } from '../../src/session/accountSession';
import type { DiscoveryOutcome } from '../../src/repositories/progressRepository';

const progress: DiscoveryOutcome['progress'] = {
  points: 100,
  level: 1,
  rank: 'Explorador novato',
  nextThreshold: 500,
  discoveredSpecies: 1,
  totalSpecies: 4,
};

function outcome(result: DiscoveryOutcome['result'], code: string): DiscoveryOutcome {
  return {
    result,
    message: code,
    pointsAwarded: result === 'discovered' ? 100 : 0,
    newSpecies: result === 'discovered' ? ['Tigre'] : [],
    unlockedSpecies: result === 'discovered' ? [{ id: '1', name: 'Tigre' }] : [],
    alreadyKnownSpecies: [],
    progress,
  };
}

function offline(): ApiError {
  const error = new Error('Sin conexión') as ApiError;
  error.name = 'ApiError';
  error.status = 0;
  return error;
}

function limited(): ApiError {
  const error = new Error('Espera 60 segundos e inténtalo de nuevo.') as ApiError;
  error.name = 'ApiError';
  error.status = 429;
  return error;
}

describe('progreso de la cola de escaneos', () => {
  it.each(['{', '{}', '[null, {"pending":true,"code":8},{"pending":true,"code":"X","clientScanId":19},{"pending":true,"code":"X","clientScanId":"a"}]'])(
    'puede escanear después de encontrar una cola inválida: %s',
    async (invalid) => {
      const storage = new MemoryKeyValueStorage();
      await storage.setItem('visitor.scan-queue', invalid);
      const send = jest.fn().mockResolvedValue(outcome('discovered', 'Confirmado'));
      const queue = createScanQueue(storage, send);
      expect(await queue.list()).toEqual([]);
      expect((await queue.submit('NUEVO')).kind).toBe('discovered');
      expect(send).toHaveBeenCalledTimes(1);
      expect(await queue.list()).toEqual([]);
    },
  );

  it('descarta escaneos pendientes cuando el visitante cierra sesión', async () => {
    await accountSession.resetForTests();
    await accountSession.login('correo@ejemplo.com', 'secreta');
    await submitScan('RECINTO');
    expect((await scanQueue.list()).some((item) => item.code === 'RECINTO')).toBe(true);
    await accountSession.logout();
    expect(await scanQueue.list()).toEqual([]);
  });

  it('genera un identificador de escaneo cuando la plataforma no expone randomUUID', async () => {
    const crypto = Object.getOwnPropertyDescriptor(globalThis, 'crypto');
    Object.defineProperty(globalThis, 'crypto', { configurable: true, value: undefined });
    try {
      const queue = createScanQueue(new MemoryKeyValueStorage());
      const first = await queue.enqueue('UNO');
      const second = await queue.enqueue('DOS');
      expect(first.clientScanId).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
      expect(first.clientScanId).not.toBe(second.clientScanId);
    } finally {
      if (crypto) Object.defineProperty(globalThis, 'crypto', crypto);
      else Reflect.deleteProperty(globalThis, 'crypto');
    }
  });

  it('conserva el nuevo código en cola si el anterior está temporalmente bloqueado', async () => {
    const send = jest.fn().mockRejectedValue(limited());
    const queue = createScanQueue(new MemoryKeyValueStorage(), send);
    await queue.enqueue('PRIMERO');
    expect((await queue.submit('SEGUNDO')).kind).toBe('rate_limited');
    expect((await queue.list()).map((item) => item.code)).toEqual(['PRIMERO', 'SEGUNDO']);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('deja disponibles nuevos escaneos si falla una limpieza de la cola', async () => {
    const storage = new MemoryKeyValueStorage();
    jest.spyOn(storage, 'removeItem').mockRejectedValueOnce(new Error('almacenamiento no disponible'));
    const queue = createScanQueue(storage, async () => outcome('discovered', 'Confirmado'));
    await expect(queue.clear()).rejects.toThrow('almacenamiento no disponible');
    expect((await queue.submit('NUEVO')).kind).toBe('discovered');
    expect(await queue.list()).toEqual([]);
  });

  it('descarta un escaneo que perdió su sesión mientras se procesaba una cola anterior', async () => {
    let begin!: () => void;
    let finish!: (result: DiscoveryOutcome) => void;
    const sending = new Promise<void>((resolve) => { begin = resolve; });
    const send = jest.fn(() => {
      begin();
      return new Promise<DiscoveryOutcome>((resolve) => { finish = resolve; });
    });
    const queue = createScanQueue(new MemoryKeyValueStorage(), send);
    await queue.enqueue('ANTERIOR');
    const pending = queue.flush();
    await sending;
    const waiting = queue.submit('NUEVO');
    await queue.clear();
    finish(outcome('discovered', 'Confirmado'));
    await pending;
    expect((await waiting).kind).toBe('pending');
    expect(send).toHaveBeenCalledTimes(1);
    expect(await queue.list()).toEqual([]);
  });
  it('mobile-011 CA-05: recuperar un fallo de almacenamiento conserva el resultado confirmado', async () => {
    const storage = new MemoryKeyValueStorage();
    jest.spyOn(storage, 'removeItem').mockRejectedValueOnce(new Error('fallo temporal'));
    const send = jest.fn().mockResolvedValueOnce(outcome('discovered', 'Confirmado'))
      .mockResolvedValueOnce(outcome('already_discovered', 'Ya registrado'));
    const queue = createScanQueue(storage, send);
    expect((await queue.submit('TIGRE')).kind).toBe('discovered');
    const [pending] = await queue.list();
    expect(pending.code).toBe('TIGRE');
    expect((await queue.retry())[0].kind).toBe('already_discovered');
    expect(send.mock.calls[0][0].clientScanId).toBe(send.mock.calls[1][0].clientScanId);
    expect(await queue.list()).toEqual([]);
  });

  it('mobile-011 CA-05: cerrar la sesión corta el envío del resto de la cola', async () => {
    let entered!: () => void;
    let finish!: () => void;
    const started = new Promise<void>((resolve) => { entered = resolve; });
    const gate = new Promise<void>((resolve) => { finish = resolve; });
    const send = jest.fn(async () => {
      entered();
      await gate;
      return outcome('discovered', 'Confirmado');
    });
    const queue = createScanQueue(new MemoryKeyValueStorage(), send);
    await queue.enqueue('Primero');
    await queue.enqueue('Segundo');
    const retry = queue.retry();
    await started;
    await queue.clear();
    finish();
    await retry;
    expect(send).toHaveBeenCalledTimes(1);
    expect(await queue.list()).toEqual([]);
  });

  it('mobile-011 CA-05: usa la confirmación del servidor también sobre una especie presente', async () => {
    const repo: ProgressRepository = {
      load: jest.fn().mockResolvedValue({
        progress,
        collection: [{ id: 1, commonName: 'Tigre', category: 'mammal', discovered: false, discoveredAt: null }],
        achievements: [], missions: [],
      }),
      discover: async () => outcome('discovered', 'Confirmado'),
    };
    recordSharedDiscovery(repo, outcome('discovered', 'Antes del perfil'), '2026-12-03');
    expect(peekSharedProgress(repo)).toBeNull();
    await readSharedProgress(repo);
    recordSharedDiscovery(repo, outcome('discovered', 'Confirmado'), '2026-12-04');
    recordSharedDiscovery(repo, outcome('discovered', 'Repetido'), '2026-12-05');
    expect(peekSharedProgress(repo)?.collection).toEqual([
      { id: 1, commonName: 'Tigre', category: 'mammal', discovered: true, discoveredAt: '2026-12-04' },
    ]);
  });
  it('mobile-019 CA-02: un fallo al recargar el progreso conserva el QR y la especie recién descubierta', async () => {
    const start = { progress, collection: [], achievements: [], missions: [] };
    const repo: ProgressRepository = {
      load: jest.fn().mockResolvedValueOnce(start).mockRejectedValueOnce(offline()),
      discover: async () => outcome('discovered', 'Nuevo'),
    };
    await readSharedProgress(repo);
    const queue = createScanQueue(new MemoryKeyValueStorage(), repo.discover, async (result, date) => {
      recordSharedDiscovery(repo, result, date);
      await readSharedProgress(repo, true);
    });
    expect((await queue.submit('TIGRE')).kind).toBe('discovered');
    expect(await queue.list()).toEqual([]);
    expect(peekSharedProgress(repo)?.collection).toMatchObject([{ id: 1, discovered: true }]);
  });

  it('mobile-019 CA-02: un escaneo nuevo conserva su resultado mientras se sincroniza una cola previa', async () => {
    let release: (() => void) | undefined;
    const first = new Promise<void>((resolve) => { release = resolve; });
    let markSending: (() => void) | undefined;
    const sending = new Promise<void>((resolve) => { markSending = resolve; });
    const seen: string[] = [];
    const queue = createScanQueue(new MemoryKeyValueStorage(), async ({ code }) => {
      seen.push(code);
      if (code === 'anterior') {
        markSending?.();
        await first;
      }
      return outcome('discovered', code);
    });
    await queue.enqueue('anterior');
    const pending = queue.flush();
    await sending;
    const current = queue.submit('nuevo');
    release?.();
    expect((await pending).map((item) => item.message)).toEqual(['anterior']);
    expect((await current).message).toBe('nuevo');
    expect(seen).toEqual(['anterior', 'nuevo']);
    expect(await queue.list()).toEqual([]);
  });

  it('CA-04 visitor-progress encola el escaneo sin conexión y lo muestra pendiente', async () => {
    const storage = new MemoryKeyValueStorage();
    const queue = createScanQueue(storage, async () => {
      throw offline();
    });
    const result = await queue.submit('ARCA-1');
    const pending = await queue.list();
    expect(result.kind).toBe('pending');
    expect(pending).toHaveLength(1);
    expect(pending[0].code).toBe('ARCA-1');
    expect(pending[0].pending).toBe(true);
    expect(pending[0].clientScanId).toMatch(/^[0-9a-f-]{36}$/i);
    const view = await render(
      <GameScreen
        missions={[]}
        pendingScans={pending}
        onBackPress={() => undefined}
        onMissionPress={() => undefined}
      />,
    );
    expect(view.getByText('Pendiente')).toBeTruthy();
    expect(view.getByText('ARCA-1')).toBeTruthy();
  });

  it('CA-05 visitor-progress reenvía la cola en orden al volver, tras un envío o al reintentar', async () => {
    const storage = new MemoryKeyValueStorage();
    const seen: string[] = [];
    const queue = createScanQueue(storage, async (input) => {
      seen.push(input.code);
      return outcome('discovered', input.code);
    });
    await queue.enqueue('primero');
    await queue.enqueue('segundo');
    await queue.flush();
    expect(seen).toEqual(['primero', 'segundo']);
    await queue.enqueue('tercero');
    await queue.submit('cuarto');
    expect(seen.slice(2)).toEqual(['tercero', 'cuarto']);
    await queue.enqueue('quinto');
    await queue.retry();
    expect(seen.at(-1)).toBe('quinto');
  });

  it('CA-06 visitor-progress retira el resultado y conserva el fallo de red', async () => {
    const storage = new MemoryKeyValueStorage();
    let online = false;
    const queue = createScanQueue(storage, async (input) => {
      if (!online) throw offline();
      return outcome(input.code === 'malo' ? 'invalid_code' : 'discovered', input.code);
    });
    await queue.submit('bueno');
    expect(await queue.list()).toHaveLength(1);
    online = true;
    const flushed = await queue.flush();
    expect(flushed[0].kind).toBe('discovered');
    expect(await queue.list()).toHaveLength(0);

    await queue.submit('malo');
    expect((await queue.list())).toHaveLength(0);

    online = false;
    const limitedQueue = createScanQueue(storage, async () => {
      throw limited();
    });
    const waiting = await limitedQueue.submit('tarde');
    expect(waiting.kind).toBe('rate_limited');
    expect(waiting.message).toContain('Espera');
    expect(await limitedQueue.list()).toHaveLength(1);
  });

  it('CA-06 visitor-progress invalida la copia compartida tras un descubrimiento exitoso', async () => {
    const snapshot: ProgressSnapshot = {
      progress,
      collection: [],
      achievements: [],
      missions: [],
    };
    const repository: ProgressRepository = {
      async load() {
        return snapshot;
      },
      async discover(input) {
        return outcome('discovered', input.code);
      },
    };
    await readSharedProgress(repository);
    expect(peekSharedProgress(repository)).not.toBeNull();

    const onRecorded = jest.fn(async () => undefined);
    const queue = createScanQueue(new MemoryKeyValueStorage(), repository.discover.bind(repository), onRecorded);
    await queue.submit('ARCA-LEON');

    expect(onRecorded).toHaveBeenCalledTimes(1);
    expect(peekSharedProgress(repository)).not.toBeNull();

    const invalid = createScanQueue(new MemoryKeyValueStorage(), async () => outcome('invalid_code', 'ARCA-NO'), onRecorded);
    await invalid.submit('ARCA-NO');
    expect(onRecorded).toHaveBeenCalledTimes(1);
  });
});

describe('la cuenta limpia la cola', () => {
  it('CA-04 visitor-progress vacía la cola al borrar la cuenta', async () => {
    await accountSession.resetForTests();
    await accountSession.login('correo@ejemplo.com', 'secreta');
    await scanQueue.clear();
    await scanQueue.enqueue('ARCA-LOCAL');
    expect(await scanQueue.list()).toHaveLength(1);
    await accountSession.deleteAccount('secreta');
    expect(await scanQueue.list()).toHaveLength(0);
  });
});
