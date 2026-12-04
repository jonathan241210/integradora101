import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { CollectionScreen } from '../../src/screens/CollectionScreen';
import { applySpeciesDiscovery, progressRepository } from '../../src/repositories/progressRepository';
import type { Animal } from '../../src/models';
import { animalRepository } from '../../src/repositories/animalCatalog';
import { accountSession } from '../../src/session/accountSession';
import CollectionRoute from '../../src/app/(tabs)/collection';
import HomeRoute from '../../src/app/(tabs)/index';
import ProfileRoute from '../../src/app/(tabs)/profile';

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn() }),
  useLocalSearchParams: () => ({}),
}));

jest.mock('../../src/viewmodels/useFavoriteAnimals', () => ({
  ...jest.requireActual('../../src/viewmodels/useFavoriteAnimals'),
  useVisitorFavorites: () => ({ ids: ['2', '3'] }),
}));

jest.mock('../../src/repositories/progressRepository', () => ({
  ...jest.requireActual('../../src/repositories/progressRepository'),
  progressRepository: { load: jest.fn(), discover: jest.fn() },
}));

const animals: Animal[] = [
  {
    id: 'tigre',
    nickname: 'Tigre',
    commonName: 'Tigre',
    scientificName: 'Panthera tigris',
    zone: 'Sabana',
    isDiscovered: false,
    placeholderTint: '#ccc',
  },
  {
    id: 'ave',
    nickname: 'Ave',
    commonName: 'Guacamaya',
    scientificName: 'Ara',
    zone: 'Aviario',
    isDiscovered: true,
    placeholderTint: '#ccc',
  },
];

describe('test-ca-02-progress-collection', () => {
  it('CA-02 visitor-progress lista descubiertas con fecha y conserva el bloqueo', async () => {
    const shown = applySpeciesDiscovery(animals, [
      { id: 1, commonName: 'Tigre', category: 'mammal', discovered: true, discoveredAt: '2026-10-22T12:00:00.000Z' },
      { id: 2, commonName: 'Guacamaya', category: 'bird', discovered: false, discoveredAt: null },
    ]);
    const view = await render(
      <CollectionScreen
        animals={shown}
        progress={{ discovered: 1, total: 2 }}
        onAnimalPress={() => undefined}
      />,
    );
    expect(view.getByText('Descubierto')).toBeTruthy();
    expect(view.getByText('Por descubrir')).toBeTruthy();
    expect(view.queryByText(/Te faltan/)).toBeNull();
    expect(view.getByText('1 de 2 descubiertos')).toBeTruthy();
    expect(view.getByLabelText('Vista previa de Guacamaya, por descubrir')).toBeTruthy();
  });

  it('CA-02 visitor-progress empareja por id de especie aunque el nombre difiera', () => {
    const matched = applySpeciesDiscovery(
      [{ ...animals[0], id: '4', commonName: 'Leon' }],
      [{ id: 4, commonName: 'León africano', category: 'mammal', discovered: true, discoveredAt: '2026-11-01' }],
    );
    expect(matched[0].isDiscovered).toBe(true);
    expect(matched[0].discoveredAt).toBe('2026-11-01');
  });

  it('mobile-019 CA-02 y CA-03: actualizar Colección renueva sus totales, los de Inicio y Perfil y oculta favoritos bloqueados', async () => {
    await accountSession.resetForTests();
    await accountSession.login('correo@ejemplo.com', 'secreta');
    const [tiger, bird] = animals.map((animal, index) => ({ ...animal, id: String(index + 1), isDiscovered: false }));
    const newAnimal = { ...tiger, id: '3', nickname: 'Llama', commonName: 'Llama' };
    const load = jest.spyOn(animalRepository, 'getAllAnimals')
      .mockResolvedValueOnce([tiger, bird]).mockResolvedValueOnce([tiger, bird, newAnimal])
      .mockRejectedValueOnce(new Error('offline'));
    jest.mocked(progressRepository!.load).mockResolvedValue({
      progress: { points: 10, level: 1, rank: 'Explorador', nextThreshold: 100, discoveredSpecies: 1, totalSpecies: 11 },
      collection: [{ id: 2, commonName: bird.commonName, category: 'bird', discovered: true, discoveredAt: '2026-12-03' }],
      achievements: [],
      missions: [],
    });
    try {
      const view = await render(<><CollectionRoute /><HomeRoute /><ProfileRoute /></>);
      expect(await view.findByText('1 de 2 descubiertos')).toBeTruthy();
      expect(await view.findByText('Te faltan 1 animal')).toBeTruthy();
      expect(view.getByText('1/2')).toBeTruthy();

      const refresh = () => fireEvent(view.getByTestId('collection-list'), 'refresh');
      await refresh();
      expect(await view.findByText('1 de 3 descubiertos')).toBeTruthy();
      expect(view.getByText('Te faltan 2 animales')).toBeTruthy();
      expect(view.getByText('1/3')).toBeTruthy();
      expect(view.getAllByText('Llama')).toHaveLength(1);

      await refresh();
      await waitFor(() => expect(view.getByText('No se pudo actualizar el catálogo.')).toBeTruthy());
      expect(view.getByText('1 de 3 descubiertos')).toBeTruthy();
    } finally {
      load.mockRestore();
    }
  });
});
