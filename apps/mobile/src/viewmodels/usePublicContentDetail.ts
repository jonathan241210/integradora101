import { useEffect, useState } from 'react';

type ContentLoader<T> = (id: string, onRevalidated?: (item: T | null) => void) => Promise<T | null>;

export function usePublicContentDetail<T>(id: string | undefined, load: ContentLoader<T>) {
  const [item, setItem] = useState<T | null>(null);
  const [loading, setLoading] = useState(Boolean(id));
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    setItem(null);
    setFailed(false);
    setLoading(Boolean(id));
    if (!id) return;

    let active = true;
    let revalidated = false;
    void load(id, (latest) => {
      if (!active) return;
      revalidated = true;
      setItem(latest);
    }).then((result) => {
      if (active && !revalidated) setItem(result);
    }).catch(() => {
      if (active && !revalidated) setFailed(true);
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [id, load, attempt]);

  return { item, loading, failed, retry: () => setAttempt((current) => current + 1) };
}
