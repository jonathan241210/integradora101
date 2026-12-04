import type { ApiError } from '@arca/api-client';
import { readSharedProgress, recordSharedDiscovery, sharedProgressGeneration } from '../repositories/sharedProgress';
import { loadAnimalCatalog } from '../repositories/animalCatalog';
import { MemoryKeyValueStorage, defaultStorage, type KeyValueStorage } from '../repositories/storage';
import {
  isOfflineError,
  isRateLimitError,
  progressRepository,
  type DiscoveryOutcome,
  type ProgressRepository,
} from '../repositories/progressRepository';
import { safeVisitorMessage } from '../repositories/safeMessage';

const STORAGE_KEY = 'visitor.scan-queue';

export type QueuedScan = {
  code: string;
  scannedAt: string;
  clientScanId: string;
  pending: true;
};

export type ScanPresentation = {
  kind: DiscoveryOutcome['result'] | 'pending' | 'rate_limited';
  title: string;
  message: string;
  pointsAwarded?: number;
  newSpecies?: string[];
  unlockedSpecies?: { id: string; name: string }[];
  alreadyKnownSpecies?: { id: string; name: string }[];
};

const TITLES: Record<ScanPresentation['kind'], string> = {
  discovered: 'Nuevo descubrimiento',
  already_discovered: 'Ya descubierto',
  empty_enclosure: 'Sin animales',
  invalid_code: 'Código inválido',
  inactive_code: 'Código inválido',
  expired_scan: 'Escaneo vencido',
  pending: 'Escaneo pendiente',
  rate_limited: 'Espera un momento',
};

type Sender = ProgressRepository['discover'];
type Delivery = { clientScanId: string; presentation: ScanPresentation };

function presentation(kind: ScanPresentation['kind'], message: string, extra?: Pick<ScanPresentation, 'pointsAwarded' | 'newSpecies' | 'unlockedSpecies' | 'alreadyKnownSpecies'>): ScanPresentation {
  return { kind, title: TITLES[kind], message, ...extra };
}

export function createScanQueue(
  storage: KeyValueStorage,
  discover?: Sender,
  onRecorded?: (outcome: DiscoveryOutcome, scannedAt: string, generation: number) => Promise<void>,
) {
  const send = discover;
  let writes = Promise.resolve();
  let flight: Promise<Delivery[]> | null = null;
  let queueGeneration = 0;

  async function read(): Promise<QueuedScan[]> {
    const raw = await storage.getItem(STORAGE_KEY);
    if (!raw) return [];
    try {
      const parsed: unknown = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.filter((item): item is QueuedScan => (
        item?.pending === true
        && typeof item.code === 'string'
        && typeof item.clientScanId === 'string'
        && typeof item.scannedAt === 'string'
      ));
    } catch {
      return [];
    }
  }

  async function write(items: QueuedScan[]) {
    if (items.length === 0) {
      await storage.removeItem(STORAGE_KEY);
      return;
    }
    await storage.setItem(STORAGE_KEY, JSON.stringify(items));
  }

  function updateQueue(update: (items: QueuedScan[]) => QueuedScan[]): Promise<void> {
    const next = writes.then(async () => write(update(await read())));
    writes = next.catch(() => undefined);
    return next;
  }

  async function deliver(item: QueuedScan): Promise<ScanPresentation> {
    if (!send) {
      return presentation('pending', 'El escaneo queda pendiente hasta que haya conexión.');
    }
    const generation = sharedProgressGeneration();
    try {
      const outcome = await send({
        code: item.code,
        scannedAt: item.scannedAt,
        clientScanId: item.clientScanId,
      });
      await updateQueue((current) => current.filter((queued) => queued.clientScanId !== item.clientScanId)).catch(() => undefined);
      if (onRecorded && outcome.result === 'discovered') {
        void Promise.resolve().then(() => onRecorded(outcome, item.scannedAt, generation)).catch(() => undefined);
      }
      return presentation(outcome.result, outcome.message, {
        pointsAwarded: outcome.pointsAwarded,
        newSpecies: outcome.newSpecies,
        unlockedSpecies: outcome.unlockedSpecies,
        alreadyKnownSpecies: outcome.alreadyKnownSpecies,
      });
    } catch (error) {
      if (isOfflineError(error)) {
        return presentation('pending', 'Sin conexión. El escaneo sigue pendiente.');
      }
      if (isRateLimitError(error)) {
        return presentation('rate_limited', safeVisitorMessage((error as ApiError).message, (error as ApiError).status));
      }
      throw error;
    }
  }

  async function deliverPending(generation: number): Promise<Delivery[]> {
    await writes;
    const results: Delivery[] = [];
    for (const item of await read()) {
      if (generation !== queueGeneration) break;
      const result = await deliver(item);
      results.push({ clientScanId: item.clientScanId, presentation: result });
      if (result.kind === 'pending' || result.kind === 'rate_limited') break;
    }
    return results;
  }

  function flushPending(): Promise<Delivery[]> {
    if (flight) return flight;
    flight = deliverPending(queueGeneration).finally(() => { flight = null; });
    return flight;
  }

  return {
    async list(): Promise<QueuedScan[]> {
      await writes;
      return read();
    },
    async clear() {
      queueGeneration += 1;
      const cleared = writes.then(() => storage.removeItem(STORAGE_KEY));
      writes = cleared.catch(() => undefined);
      await cleared;
    },
    async enqueue(code: string, now: Date = new Date()): Promise<QueuedScan> {
      const item: QueuedScan = {
        code,
        scannedAt: now.toISOString(),
        clientScanId: createClientScanId(),
        pending: true,
      };
      await updateQueue((items) => [...items, item]);
      return item;
    },
    async submit(code: string, now: Date = new Date()): Promise<ScanPresentation> {
      const generation = queueGeneration;
      const { clientScanId } = await this.enqueue(code, now);
      const resultForScan = (batch: Delivery[]) => {
        const own = batch.find((delivery) => delivery.clientScanId === clientScanId)?.presentation;
        const last = batch.at(-1)?.presentation;
        return own ?? (last?.kind === 'pending' || last?.kind === 'rate_limited' ? last : undefined);
      };
      const result = resultForScan(await flushPending());
      if (result) return result;
      const next = generation === queueGeneration ? resultForScan(await flushPending()) : undefined;
      return next ?? presentation('pending', 'El escaneo queda pendiente hasta que haya conexión.');
    },
    async flush(): Promise<ScanPresentation[]> {
      return (await flushPending()).map((delivery) => delivery.presentation);
    },
    async retry(): Promise<ScanPresentation[]> {
      return this.flush();
    },
  };
}

function createClientScanId(): string {
  const cryptoApi = globalThis.crypto;
  if (cryptoApi?.randomUUID) return cryptoApi.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const value = Math.floor(Math.random() * 16);
    const digit = char === 'x' ? value : (value & 0x3) | 0x8;
    return digit.toString(16);
  });
}

const memoryQueue = new MemoryKeyValueStorage();

async function reloadSharedProgress(outcome: DiscoveryOutcome, scannedAt: string, generation: number): Promise<void> {
  if (!progressRepository || generation !== sharedProgressGeneration()) return;
  recordSharedDiscovery(progressRepository, outcome, scannedAt);
  await Promise.allSettled([readSharedProgress(progressRepository, true), loadAnimalCatalog(true)]);
}

export const scanQueue = createScanQueue(
  process.env.JEST_WORKER_ID === undefined ? defaultStorage : memoryQueue,
  progressRepository ? progressRepository.discover.bind(progressRepository) : undefined,
  reloadSharedProgress,
);

export async function submitScan(code: string): Promise<ScanPresentation> {
  return scanQueue.submit(code);
}

export async function clearScanQueue(): Promise<void> {
  await scanQueue.clear();
}
