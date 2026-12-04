import type { DiscoveryOutcome, ProgressRepository, ProgressSnapshot } from './progressRepository';

type SharedRead = {
  repository: ProgressRepository;
  snapshot: ProgressSnapshot | null;
  flight: Promise<ProgressSnapshot> | null;
};

let shared: SharedRead | null = null;
let generation = 0;
const listeners = new Set<() => void>();

function emit(): void {
  listeners.forEach((listener) => listener());
}

export function subscribeSharedProgress(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function publishSharedProgress(repository: ProgressRepository, snapshot: ProgressSnapshot): void {
  shared = { repository, snapshot, flight: null };
  emit();
}

export function recordSharedDiscovery(repository: ProgressRepository, outcome: DiscoveryOutcome, scannedAt: string): void {
  const snapshot = peekSharedProgress(repository);
  if (!snapshot) {
    shared = null;
    return;
  }
  const discovered = new Map(outcome.unlockedSpecies.map((species) => [Number(species.id), species.name]));
  const collection = snapshot.collection.map((species) => {
    if (!discovered.delete(species.id)) return species;
    return { ...species, discovered: true, discoveredAt: species.discoveredAt ?? scannedAt };
  });
  for (const [id, commonName] of discovered) {
    if (Number.isInteger(id)) collection.push({ id, commonName, category: null, discovered: true, discoveredAt: scannedAt });
  }
  publishSharedProgress(repository, { ...snapshot, progress: outcome.progress, collection });
}

export function sharedProgressGeneration(): number {
  return generation;
}

export function peekSharedProgress(repository: ProgressRepository): ProgressSnapshot | null {
  if (shared?.repository !== repository) return null;
  return shared.snapshot;
}

export function clearSharedProgress(): void {
  generation += 1;
  shared = null;
  emit();
}

export function readSharedProgress(repository: ProgressRepository, force = false): Promise<ProgressSnapshot> {
  if (shared?.repository === repository) {
    if (shared.flight) return shared.flight;
    if (!force && shared.snapshot) return Promise.resolve(shared.snapshot);
  }

  const previous = shared?.repository === repository ? shared.snapshot : null;
  const flight = repository.load().then(
    (snapshot) => {
      if (shared?.flight === flight) {
        shared = { repository, snapshot, flight: null };
        emit();
      }
      return snapshot;
    },
    (error: unknown) => {
      if (shared?.flight === flight) {
        shared = previous ? { repository, snapshot: previous, flight: null } : null;
      }
      throw error;
    },
  );

  shared = { repository, snapshot: previous, flight };
  return flight;
}
