import { useCallback, useEffect, useRef, useState } from 'react';
import type { VisitorMemoryDto, VisitorMemoryList } from '@arca/api-client';
import { memorySessionGeneration, peekMemories, rememberMemories, subscribeMemories } from '../memories/memoryStore';
import { presentMemoryError } from '../memories/presentError';
import { memoryRepository, type MemoryRepository } from '../repositories/memoryRepository';

export function useVisitorMemories(repository: MemoryRepository | null = memoryRepository, loadOnMount = true) {
  const [list, setList] = useState<VisitorMemoryList | null>(() => peekMemories());
  const [loading, setLoading] = useState(() => peekMemories() === null);
  const [error, setError] = useState<string | null>(null);
  const requestRevision = useRef(0);

  const load = useCallback(async () => {
    if (!repository) {
      setLoading(false);
      setError(null);
      return;
    }
    setLoading(true);
    setError(null);
    const generation = memorySessionGeneration();
    const revision = ++requestRevision.current;
    const isCurrent = () => generation === memorySessionGeneration() && revision === requestRevision.current;
    try {
      const next = await repository.list();
      if (!isCurrent()) return;
      rememberMemories(next);
      setList(next);
    } catch (cause) {
      if (isCurrent()) setError(presentMemoryError(cause).message);
    } finally {
      if (isCurrent()) setLoading(false);
    }
  }, [repository]);

  useEffect(() => {
    if (loadOnMount) void load();
    return () => { requestRevision.current += 1; };
  }, [load, loadOnMount]);

  useEffect(() => subscribeMemories(() => setList(peekMemories())), []);

  return { list, loading, error, reload: load, available: repository !== null };
}

export function findMemory(id: number, list: VisitorMemoryList | null = peekMemories()): VisitorMemoryDto | null {
  return list?.data.find((item) => item.id === id) ?? null;
}
