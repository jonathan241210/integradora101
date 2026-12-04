import { useCallback, useEffect, useSyncExternalStore } from 'react';
import type { AnimalRepository } from '../repositories';
import { Animal } from '../models';
import { animalRepository, getAnimalCatalog, loadAnimalCatalog, subscribeAnimalCatalog } from '../repositories/animalCatalog';

export function useAnimalCatalog(load = true): Animal[] | null {
  const catalog = useSyncExternalStore(subscribeAnimalCatalog, getAnimalCatalog);
  useEffect(() => {
    if (load) void loadAnimalCatalog().catch(() => undefined);
  }, [load]);
  return catalog;
}

export function useAnimalViewModel(repository: AnimalRepository = animalRepository) {
  const getAnimals = useCallback(async (query?: string, category?: Animal['category'] | 'all') => {
    const all = await repository.getAllAnimals();
    const normalizedQuery = query?.trim().toLocaleLowerCase();
    return all.filter((animal) => {
      const matchesQuery = !normalizedQuery || (
        `${animal.nickname} ${animal.commonName} ${animal.scientificName} ${animal.zone}`
          .toLocaleLowerCase()
          .includes(normalizedQuery)
      );
      const matchesCategory = !category || category === 'all' || animal.category === category;
      return matchesQuery && matchesCategory;
    });
  }, [repository]);

  const getAnimalDetails = useCallback(async (id: string, onRevalidated?: (animal: Animal | null) => void) => {
    return repository.getAnimalById(id, onRevalidated);
  }, [repository]);

  return {
    getAnimals,
    getAnimalDetails,
  };
}

export function refreshAnimalCatalog(): Promise<Animal[]> {
  return loadAnimalCatalog(true);
}
