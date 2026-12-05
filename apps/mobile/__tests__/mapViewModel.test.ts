import { act, renderHook, waitFor } from '@testing-library/react-native';
import { MapRepository } from '../src/repositories';
import { MOCK_MAP_PLACES, MOCK_MAP_SECTIONS } from '../src/mocks/zoo';
import { useMapViewModel } from '../src/viewmodels/useMapViewModel';
import type { MapPlace, PathNode, ZooPlace } from '../src/models';

const tiger = MOCK_MAP_PLACES.find((place) => place.id === 'juan')!;
const restrooms = MOCK_MAP_PLACES.find((place) => place.id === 'restrooms')!;
const hiddenPlace = {
  ...MOCK_MAP_PLACES.find((place) => place.id === 'bird-aviary')!,
  id: 'hidden-place',
  visible: false,
};

const filterRepository: MapRepository = {
  getPlaces: async () => [tiger, hiddenPlace, restrooms],
  getSections: async () => MOCK_MAP_SECTIONS,
  getZooPlaces: async () => [],
  getPathNodes: async () => [],
};

const emptyRepository: MapRepository = {
  getPlaces: async () => [],
  getSections: async () => MOCK_MAP_SECTIONS,
  getZooPlaces: async () => [],
  getPathNodes: async () => [],
};

function createFlakyRepository(): MapRepository {
  let attempts = 0;
  return {
    getPlaces: async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error('repositorio no disponible');
      }
      return MOCK_MAP_PLACES;
    },
    getSections: async () => MOCK_MAP_SECTIONS,
    getZooPlaces: async () => [],
    getPathNodes: async () => [],
  };
}

describe('MapViewModel', () => {
  it('mobile-007 CA-25: espera los servicios antes de señalar un destino inexistente', async () => {
    let resolveServices!: (places: ZooPlace[]) => void;
    const service: ZooPlace = { id: '90', name: 'Bebedero', placeType: 'servicios', isVisible: true, mapX: 0.5, mapY: 0.5 };
    const repository = {
      ...filterRepository,
      getZooPlaces: () => new Promise<ZooPlace[]>((resolve) => { resolveServices = resolve; }),
    };
    const { result } = await renderHook(() => useMapViewModel(repository));
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    await act(() => result.current.focusPlace('zoo-place-90'));
    expect(result.current.focusNotFound).toBe(false);
    await act(() => resolveServices([service]));
    expect(result.current.selectedPlace?.name).toBe('Bebedero');
    await act(() => result.current.focusPlace('zoo-place-91'));
    expect(result.current.focusNotFound).toBe(true);
  });

  it('mobile-007 CA-21, CA-22 y CA-23: muestra recintos mientras servicios y senderos siguen pendientes', async () => {
    let resolvePaths!: (paths: PathNode[]) => void;
    let resolveServices!: (places: ZooPlace[]) => void;
    const repository = {
      ...filterRepository,
      getPlaces: jest.fn(filterRepository.getPlaces),
      getPathNodes: () => new Promise<PathNode[]>((resolve) => { resolvePaths = resolve; }),
      getZooPlaces: () => new Promise<ZooPlace[]>((resolve) => { resolveServices = resolve; }),
    };
    const { result } = await renderHook(() => useMapViewModel(repository));
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.filteredPlaces).toEqual([tiger, restrooms]);
    const initial = result.current.filteredPlaces;
    await act(() => result.current.setFilter('animal'));
    await act(() => result.current.selectPlace(tiger.id));
    const service: ZooPlace = { id: '90', name: 'Bebedero', placeType: 'servicios', isVisible: true, mapX: 0.5, mapY: 0.5 };
    await act(() => {
      resolveServices([service]);
      resolvePaths([]);
    });
    expect(result.current.zooPlaces).toEqual([service]);
    expect(result.current.filteredPlaces).toEqual([tiger]);
    expect(result.current.selectedPlace?.id).toBe(tiger.id);
    await act(() => result.current.setFilter('all'));
    expect(result.current.filteredPlaces).toBe(initial);
    expect(repository.getPlaces).toHaveBeenCalledTimes(1);
  });

  it('prioriza la actualización vigente sobre una lectura anterior que terminó tarde', async () => {
    let receiveOld!: (places: MapPlace[]) => void;
    let resolveOld!: (places: MapPlace[]) => void;
    let resolveOldSections!: (sections: typeof MOCK_MAP_SECTIONS) => void;
    let receiveOldServices!: (places: ZooPlace[]) => void;
    let resolveOldServices!: (places: ZooPlace[]) => void;
    let resolveOldPaths!: (paths: PathNode[]) => void;
    const service: ZooPlace = { id: '90', name: 'Bebedero', placeType: 'servicios', isVisible: true, mapX: 0.5, mapY: 0.5 };
    const path: PathNode = { id: '80', nodeType: 'paso' };
    const getPlaces = jest.fn<ReturnType<MapRepository['getPlaces']>, Parameters<MapRepository['getPlaces']>>().mockImplementationOnce((update) => {
      receiveOld = update!;
      return new Promise((resolve) => { resolveOld = resolve; });
    }).mockImplementationOnce(async (update) => {
      update?.([restrooms]);
      return [tiger];
    });
    const repository: MapRepository = {
      ...filterRepository,
      getPlaces,
      getSections: jest.fn(filterRepository.getSections)
        .mockImplementationOnce(() => new Promise((resolve) => { resolveOldSections = resolve; })),
      getZooPlaces: jest.fn<ReturnType<MapRepository['getZooPlaces']>, Parameters<MapRepository['getZooPlaces']>>()
        .mockImplementationOnce((update) => {
          receiveOldServices = update!;
          return new Promise((resolve) => { resolveOldServices = resolve; });
        })
        .mockImplementationOnce(async (update) => {
          update?.([service]);
          return [];
        }),
      getPathNodes: jest.fn(() => Promise.resolve([path]))
        .mockImplementationOnce(() => new Promise((resolve) => { resolveOldPaths = resolve; })),
    };
    const { result } = await renderHook(() => useMapViewModel(repository));
    await act(async () => { await result.current.retry(); });
    expect(result.current.places).toEqual([restrooms]);
    await act(async () => {
      receiveOld([tiger]);
      resolveOld([tiger]);
      resolveOldSections([]);
      receiveOldServices([]);
      resolveOldServices([]);
      resolveOldPaths([]);
    });
    expect(result.current.places).toEqual([restrooms]);
    expect(result.current.sections).toEqual(MOCK_MAP_SECTIONS);
    expect(result.current.zooPlaces).toEqual([service]);
    expect(result.current.pathNodes).toEqual([path]);
  });

  it('descarta el error tardío al reintentar y permite seleccionar un servicio remoto', async () => {
    let rejectOld!: (error: Error) => void;
    const getPlaces = jest.fn<ReturnType<MapRepository['getPlaces']>, Parameters<MapRepository['getPlaces']>>().mockImplementationOnce(() => (
      new Promise((_resolve, reject) => { rejectOld = reject; })
    )).mockResolvedValueOnce([]);
    const service: ZooPlace = { id: '90', name: 'Bebedero', placeType: 'servicios', isVisible: true, mapX: 0.5, mapY: 0.5 };
    const repo: MapRepository = { ...filterRepository, getPlaces, getZooPlaces: async () => [service] };
    const { result } = await renderHook(() => useMapViewModel(repo));
    await act(async () => { await result.current.retry(); });
    await act(async () => rejectOld(new Error('desconectado')));
    expect(result.current.error).toBeNull();
    await act(() => result.current.selectPlace('zoo-place-90'));
    expect(result.current.selectedPlace?.name).toBe('Bebedero');
    await act(() => result.current.focusPlace(null));
    await act(() => result.current.checkArrival(20, -98));
    expect(result.current.arrivedAtPlace).toBeNull();
  });
  it('mobile-011 CA-05: el mapa recibe la revalidación y funciona sin servicios ni senderos remotos', async () => {
    let update: ((places: typeof MOCK_MAP_PLACES) => void) | undefined;
    const repository: MapRepository = {
      ...filterRepository,
      getPlaces: async (onRevalidated) => { update = onRevalidated; return [tiger]; },
      getZooPlaces: async () => { throw new Error('servicios sin conexión'); },
      getPathNodes: async () => { throw new Error('senderos sin conexión'); },
    };
    const { result } = await renderHook(() => useMapViewModel(repository));
    await waitFor(() => expect(result.current.filteredPlaces).toEqual([tiger]));
    expect(result.current.zooPlaces).toEqual([]);
    expect(result.current.pathNodes).toEqual([]);
    await act(() => update?.([tiger, restrooms]));
    expect(result.current.filteredPlaces).toEqual([tiger, restrooms]);
    await act(() => result.current.focusSpecies('juan'));
    expect(result.current.selectedPlace?.id).toBe('juan');
  });

  it('mobile-007 CA-25: enfoca un lugar remoto seleccionado en la búsqueda', async () => {
    const place: ZooPlace = {
      id: '90', name: 'Mirador', placeType: 'recreation',
      isVisible: true, mapX: 0.5, mapY: 0.5, svgId: 'mirador',
    };
    const repository = { ...filterRepository, getZooPlaces: async () => [place] };
    const { result } = await renderHook(() => useMapViewModel(repository));
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(() => result.current.setFilter('animal'));
    await act(() => result.current.focusPlace('zoo-place-90'));

    expect(result.current.filter).toBe('all');
    expect(result.current.selectedPlace?.id).toBe('zoo-place-90');
    expect(result.current.focusedSectionId).toBe('mirador');
    expect(result.current.focusNotFound).toBe(false);
  });

  it('mobile-019 CA-05: ubica el recinto visitable por identificador de especie', async () => {
    const sample = { id: '80', name: 'Tigre', speciesId: '5', canReceiveVisits: true };
    const closed = { ...tiger, id: '5', animals: [{ ...sample, canReceiveVisits: false }] };
    const visible = { ...tiger, id: '90', mapX: 0.5, mapY: 0.625, animals: [sample] };
    const repository = { ...filterRepository, getPlaces: async () => [closed, visible, restrooms] };
    const { result } = await renderHook(() => useMapViewModel(repository));
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    await act(() => result.current.setFilter('service'));
    await act(() => result.current.focusSpecies('5'));
    expect(result.current.selectedPlace?.id).toBe('90');
    expect(result.current.focusedSectionId).toBe(tiger.sectionId);
    expect(result.current.filter).toBe('animal');
    await act(() => result.current.focusSpecies('80'));
    expect(result.current.selectedPlace).toBeNull();
    expect(result.current.focusNotFound).toBe(true);
  });

  it('test-ca-02: solo expone puntos visibles y aplica filtros por tipo', async () => {
    const { result } = await renderHook(() => useMapViewModel(filterRepository));
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.places).toHaveLength(3);
    expect(result.current.filteredPlaces.map((place) => place.id)).toEqual([
      'juan',
      'restrooms',
    ]);

    await act(() => result.current.setFilter('animal'));
    expect(result.current.filteredPlaces.map((place) => place.id)).toEqual(['juan']);

    await act(() => result.current.setFilter('service'));
    expect(result.current.filteredPlaces.map((place) => place.id)).toEqual(['restrooms']);
  });

  it('test-ca-05: enfoca el punto y su sección sin crear una ruta', async () => {
    const { result } = await renderHook(() => useMapViewModel(filterRepository));
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(() => result.current.focusPlace('juan'));

    expect(result.current.selectedPlace?.id).toBe('juan');
    expect(result.current.focusedSectionId).toBe('zone-felines');
    expect(result.current.focusNotFound).toBe(false);

    await act(() => result.current.focusPlace('missing'));
    expect(result.current.selectedPlace).toBeNull();
    expect(result.current.focusNotFound).toBe(true);
  });

  it('test-ca-06: expone error y permite reintentar la carga', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const repository = createFlakyRepository();
    const { result } = await renderHook(() => useMapViewModel(repository));

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.error).toBe('No se pudo cargar el mapa. Intenta de nuevo.');

    await act(async () => {
      await result.current.retry();
    });

    expect(result.current.error).toBeNull();
    expect(result.current.places).toHaveLength(MOCK_MAP_PLACES.length);
    jest.restoreAllMocks();
  });

  it('test-ca-06: mantiene un estado vacío sin error cuando no hay puntos', async () => {
    const { result } = await renderHook(() => useMapViewModel(emptyRepository));
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.error).toBeNull();
    expect(result.current.filteredPlaces).toHaveLength(0);
  });
});
