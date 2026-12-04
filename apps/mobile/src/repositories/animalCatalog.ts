import type { Animal } from '../models';
import { createAnimalRepository } from './index';

export const animalRepository = createAnimalRepository();

let snapshot: Animal[] | null = null;
let read: Promise<Animal[]> | null = null;
let refresh: Promise<Animal[]> | null = null;
let revision = 0;
const listeners = new Set<() => void>();

export function getAnimalCatalog(): Animal[] | null {
  return snapshot;
}

export function subscribeAnimalCatalog(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function loadAnimalCatalog(force = false): Promise<Animal[]> {
  if (refresh) return refresh;
  if (force && read) return read.catch(() => undefined).then(() => loadAnimalCatalog(true));
  if (!force && read) return read;

  const requestedRevision = ++revision;
  const publish = (animals: Animal[]) => {
    if (requestedRevision === revision && snapshot !== animals) {
      snapshot = animals;
      listeners.forEach((listener) => listener());
    }
    return snapshot ?? animals;
  };

  let revalidated = false;
  const pending = force && animalRepository.refreshAnimals
    ? animalRepository.refreshAnimals()
    : animalRepository.getAllAnimals((animals) => {
        revalidated = true;
        publish(animals);
      });
  const result = pending.then((animals) => revalidated ? snapshot ?? animals : publish(animals)).finally(() => {
    if (refresh === result) refresh = null;
    if (read === result) read = null;
  });
  if (force) refresh = result;
  else read = result;
  return result;
}
