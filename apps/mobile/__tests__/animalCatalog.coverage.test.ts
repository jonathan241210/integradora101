import { animalRepository, getAnimalCatalog, loadAnimalCatalog, subscribeAnimalCatalog } from '../src/repositories/animalCatalog';
import { MOCK_ANIMALS } from '../src/mocks/zoo';
import type { Animal } from '../src/models';
import { renderHook } from '@testing-library/react-native';
import { useAnimalCatalog } from '../src/viewmodels/useAnimalViewModel';

jest.mock('../src/repositories', () => ({
  createAnimalRepository: () => ({ getAllAnimals: jest.fn(), refreshAnimals: jest.fn() }),
}));

it('mobile-019 CA-02 y mobile-011 CA-05: coordina lecturas, actualización voluntaria y datos revalidados', async () => {
  const read = jest.mocked(animalRepository.getAllAnimals);
  const refresh = jest.mocked(animalRepository.refreshAnimals!);
  const publish = jest.fn();
  const unsubscribe = subscribeAnimalCatalog(publish);
  let finishRead!: (animals: Animal[]) => void;
  let finishRefresh!: (animals: Animal[]) => void;
  let revalidate: ((animals: Animal[]) => void) | undefined;
  const original = MOCK_ANIMALS.slice(0, 2);
  const updated = MOCK_ANIMALS.slice(0, 3);
  read.mockImplementationOnce((callback) => {
    revalidate = callback;
    return new Promise((resolve) => { finishRead = resolve; });
  });
  refresh.mockImplementationOnce(() => new Promise((resolve) => { finishRefresh = resolve; }));

  const first = loadAnimalCatalog();
  expect(loadAnimalCatalog()).toBe(first);
  const forced = loadAnimalCatalog(true);
  finishRead(original);
  await first;
  await Promise.resolve();
  expect(getAnimalCatalog()).toBe(original);
  expect(refresh).toHaveBeenCalledTimes(1);
  const sameUpdate = loadAnimalCatalog();
  finishRefresh(updated);
  expect(await forced).toBe(updated);
  expect(await sameUpdate).toBe(updated);
  revalidate?.(original);
  expect(getAnimalCatalog()).toBe(updated);

  read.mockImplementationOnce(async (callback) => {
    callback?.(original);
    return updated;
  });
  expect(await loadAnimalCatalog()).toBe(original);
  expect(publish).toHaveBeenCalledTimes(3);

  read.mockRejectedValueOnce(new Error('sin conexión'));
  refresh.mockResolvedValueOnce(updated);
  const failed = loadAnimalCatalog();
  const recovered = loadAnimalCatalog(true);
  await expect(failed).rejects.toThrow('sin conexión');
  expect(await recovered).toBe(updated);
  unsubscribe();
});

it('conserva el catálogo visible cuando falla una lectura iniciada al abrir la pantalla', async () => {
  const read = jest.mocked(animalRepository.getAllAnimals);
  const cached = MOCK_ANIMALS.slice(0, 2);
  read.mockResolvedValueOnce(cached);
  await loadAnimalCatalog();
  read.mockRejectedValueOnce(new Error('sin conexión'));
  const { result } = await renderHook(() => useAnimalCatalog());
  expect(result.current).toBe(cached);
});
