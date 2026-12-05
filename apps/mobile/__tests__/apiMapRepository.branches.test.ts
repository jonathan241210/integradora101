import { ApiMapRepository, CACHE_KEY_MAP_PLACES, CACHE_KEY_PATH_NODES, CACHE_KEY_ZOO_PLACES } from '../src/repositories/apiMapRepository';
import { MemoryKeyValueStorage } from '../src/repositories/storage';
import type { HttpClient } from '@arca/api-client';
import * as runtime from '../src/config/runtime';

function client(get: jest.Mock): jest.Mocked<HttpClient> {
  return { request: jest.fn(), get, post: jest.fn(), delete: jest.fn(), setOnUnauthorized: jest.fn() } as unknown as jest.Mocked<HttpClient>;
}

describe('ApiMapRepository: formatos de respuesta, caché y peticiones simultáneas (mobile-007 CA-21, mobile-018 CA-02)', () => {
  afterEach(() => jest.restoreAllMocks());

  it('CA-23 y mobile-018 RN-01: una instalación nueva sin red muestra servicios y omite recintos de demostración', async () => {
    jest.spyOn(runtime, 'isMockDataEnabled').mockReturnValue(false);
    const repo = new ApiMapRepository(client(jest.fn().mockRejectedValue(new Error('sin red'))), new MemoryKeyValueStorage());
    const places = await repo.getPlaces();
    expect(places.length).toBeGreaterThan(0);
    expect(places.every((item) => item.kind !== 'animal')).toBe(true);
  });

  it('acepta respuestas como arreglo sin envoltura data en recintos, lugares y nodos', async () => {
    const get = jest.fn(async (path: string) => {
      if (path === '/enclosures') return [];
      return [];
    });
    const repo = new ApiMapRepository(client(get), new MemoryKeyValueStorage());

    await expect(repo.getZooPlaces()).resolves.toEqual([]);
    await expect(repo.getPathNodes()).resolves.toEqual([]);
    await expect(repo.fetchAndCachePlaces()).resolves.toEqual(expect.any(Array));
  });

  it('trata una respuesta inesperada (ni arreglo ni data) como lista vacía', async () => {
    const get = jest.fn(async () => ({ unexpected: true }));
    const repo = new ApiMapRepository(client(get), new MemoryKeyValueStorage());

    await expect(repo.getZooPlaces()).resolves.toEqual([]);
    await expect(repo.getPathNodes()).resolves.toEqual([]);
  });

  it('comparte una sola petición cuando se piden los mismos datos a la vez', async () => {
    let release: (value: unknown) => void = () => {};
    const gate = new Promise((resolve) => { release = resolve; });
    const get = jest.fn<Promise<{ data: unknown[] }>, [string]>(async () => {
      await gate;
      return { data: [] };
    });
    const repo = new ApiMapRepository(client(get), new MemoryKeyValueStorage());

    const zoo = Promise.all([repo.getZooPlaces(), repo.getZooPlaces()]);
    const nodes = Promise.all([repo.getPathNodes(), repo.getPathNodes()]);
    const places = Promise.all([repo.fetchAndCachePlaces(), repo.fetchAndCachePlaces()]);
    release(undefined);
    await Promise.all([zoo, nodes, places]);

    expect(get.mock.calls.filter(([p]) => p === '/zoo-places')).toHaveLength(1);
    expect(get.mock.calls.filter(([p]) => p === '/path-nodes')).toHaveLength(1);
    expect(get.mock.calls.filter(([p]) => p === '/enclosures')).toHaveLength(1);
  });

  it('devuelve nodos en caché vencida mientras revalida en segundo plano', async () => {
    const storage = new MemoryKeyValueStorage();
    await storage.setItem(CACHE_KEY_PATH_NODES, JSON.stringify({ data: [{ id: 'n1' }], cachedAt: 0, ttlMs: 1 }));
    const get = jest.fn(async () => { throw new Error('sin red'); });
    const repo = new ApiMapRepository(client(get), storage);

    await expect(repo.getPathNodes()).resolves.toEqual([{ id: 'n1' }]);
  });

  it('mantiene servicios de la caché vencida si falla la revalidación en segundo plano', async () => {
    const storage = new MemoryKeyValueStorage();
    const first = { id: '13', name: 'Servicios', place_type: 'servicios', is_visible: true };
    const get = jest.fn().mockResolvedValueOnce({ data: [first] }).mockRejectedValueOnce(new Error('sin red'));
    const repo = new ApiMapRepository(client(get), storage, 0);
    const cached = await repo.getZooPlaces();
    expect(cached).toMatchObject([{ id: '13', name: 'Servicios' }]);
    expect(await repo.getZooPlaces()).toEqual(cached);
    expect(get).toHaveBeenNthCalledWith(2, '/zoo-places');
  });

  it('mobile-007 CA-22 y mobile-017 CA-04: publica los lugares vigentes aunque la caché incluya un punto retirado', async () => {
    const storage = new MemoryKeyValueStorage();
    const cached = [{ id: '90', name: 'Zona niños', placeType: 'common_area', mapX: 0.25, mapY: 0.75, isVisible: true }];
    await storage.setItem(CACHE_KEY_ZOO_PLACES, JSON.stringify({ data: cached, cachedAt: 0, ttlMs: 1 }));
    const get = jest.fn().mockResolvedValue({ data: [] });
    const repo = new ApiMapRepository(client(get), storage);
    let publish!: (places: Awaited<ReturnType<typeof repo.getZooPlaces>>) => void;
    const update = new Promise<Awaited<ReturnType<typeof repo.getZooPlaces>>>((resolve) => { publish = resolve; });

    expect(await repo.getZooPlaces(publish)).toEqual(cached);
    await expect(update).resolves.toEqual([]);
    await expect(repo.getZooPlaces()).resolves.toEqual([]);
    expect(get).toHaveBeenCalledTimes(1);
  });

  it('actualiza una caché anterior al campo de ejemplares visitables, aunque todavía esté vigente', async () => {
    const storage = new MemoryKeyValueStorage();
    const old = [{ id: '1', animals: [{ id: '7' }] }];
    await storage.setItem(CACHE_KEY_MAP_PLACES, JSON.stringify({ data: old, cachedAt: Date.now(), ttlMs: 30_000 }));
    const get = jest.fn().mockResolvedValue({ data: [] });
    const repo = new ApiMapRepository(client(get), storage);
    let publish!: (value: Awaited<ReturnType<typeof repo.getPlaces>>) => void;
    const refresh = new Promise<Awaited<ReturnType<typeof repo.getPlaces>>>((resolve) => { publish = resolve; });
    expect(await repo.getPlaces(publish)).toEqual(old);
    expect((await refresh).some((place) => place.id === '1')).toBe(false);
    expect(get).toHaveBeenCalledWith('/enclosures');
  });
});
