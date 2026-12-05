import { act, renderHook, waitFor } from '@testing-library/react-native';
import { FOOD_SERVICE_MAP_ID } from '../src/constants/zoo';
import { MOCK_MAP_PLACES } from '../src/mocks/zoo';
import type { MapPlace, ZooPlace } from '../src/models';
import { useSearchPlaces } from '../src/viewmodels/useSearchPlaces';

const animal = MOCK_MAP_PLACES.find((place) => place.kind === 'animal')!;
const restroom = { ...animal, id: 'restrooms', kind: 'service' } satisfies MapPlace;
const entrance = { ...animal, id: 'main-entrance', kind: 'entrance' } satisfies MapPlace;
const food = { ...restroom, id: FOOD_SERVICE_MAP_ID };
const hidden = { ...animal, id: 'hidden', visible: false };
const mapPlaces = [animal, restroom, entrance, food, hidden];

const plaza = {
  id: '21',
  name: 'Plaza',
  placeType: 'otro',
  isVisible: true,
  mapX: 0.5,
  mapY: 0.5,
} satisfies ZooPlace;
const dining = { ...plaza, id: '18', name: 'Establecimientos de comida', placeType: 'food' };

describe('mobile-007 CA-24: lugares en la búsqueda', () => {
  it.each([
    ['17', 'Comedor'],
    ['18', 'Establecimientos de comida'],
  ])('incluye lugares visibles y evita duplicar comida (%s)', async (id, name) => {
    const repository = {
      getPlaces: async () => mapPlaces,
      getZooPlaces: async () => [{ ...dining, id, name }, plaza, { ...plaza, id: '22', isVisible: false }],
    };
    const { result } = await renderHook(() => useSearchPlaces(repository));

    await waitFor(() => expect(result.current.map(({ id: placeId, placeTypeLabel }) => [placeId, placeTypeLabel]))
      .toEqual([[animal.id, 'Lugar'], [`zoo-place-${id}`, 'Servicio'], ['zoo-place-21', 'Lugar']]));
  });

  it('conserva los servicios fijos si fallan los lugares del catálogo', async () => {
    const repository = {
      getPlaces: async () => mapPlaces,
      getZooPlaces: async () => { throw new Error('Sin catálogo'); },
    };
    const { result } = await renderHook(() => useSearchPlaces(repository));

    await waitFor(() => expect(result.current.map(({ id, placeTypeLabel }) => [id, placeTypeLabel]))
      .toEqual([[animal.id, 'Lugar'], [restroom.id, 'Servicio'], [entrance.id, 'Acceso'], [food.id, 'Servicio']]));
  });

  it('mobile-017 RN-05: la búsqueda del mapa tampoco ofrece recintos fuera del contorno', async () => {
    const outside = { ...animal, id: '90', name: 'Juegos', mapX: 0.75, mapY: 0.3 };
    const inside = { ...animal, id: '91', name: 'Recinto mapache', mapX: 0.7008, mapY: 0.499 };
    const repository = { getPlaces: async () => [outside, inside], getZooPlaces: async () => [] };
    const { result } = await renderHook(() => useSearchPlaces(repository));

    await waitFor(() => expect(result.current.map(({ name }) => name)).toEqual(['Recinto mapache']));
  });

  it('mantiene la lista vacía si falla la carga del mapa', async () => {
    const report = jest.spyOn(console, 'error').mockImplementation(() => {});
    const error = new Error('Sin mapa');
    const repository = {
      getPlaces: async () => { throw error; },
      getZooPlaces: async () => [],
    };
    try {
      const { result } = await renderHook(() => useSearchPlaces(repository));
      await waitFor(() => expect(report).toHaveBeenCalledWith('Error loading places:', error));
      expect(result.current).toEqual([]);
    } finally {
      report.mockRestore();
    }
  });

  it('descarta una respuesta anterior cuando cambia el repositorio', async () => {
    let resolveOldPlaces!: (places: MapPlace[]) => void;
    const oldPlaces = new Promise<MapPlace[]>((resolve) => { resolveOldPlaces = resolve; });
    const first = { getPlaces: () => oldPlaces, getZooPlaces: async () => [] };
    const second = { getPlaces: async () => [entrance], getZooPlaces: async () => [] };
    const { result, rerender } = await renderHook(({ repository }: { repository: typeof first }) => useSearchPlaces(repository), {
      initialProps: { repository: first },
    });

    await rerender({ repository: second });
    await waitFor(() => expect(result.current.map(({ id }) => id)).toEqual([entrance.id]));
    await act(async () => resolveOldPlaces([animal]));
    expect(result.current.map(({ id }) => id)).toEqual([entrance.id]);
  });
});
