import { useCallback, useRef, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useScreenFocusEffect } from '../../hooks/useScreenFocusEffect';
import { goBackWithinTabs } from '../../navigation/tabBack';
import { peekScanResult, rememberScanResult, scanResultParams } from '../../navigation/presentScanResult';
import { ScanResultScreen } from '../../screens/ScanResultScreen';
import { scanQueue } from '../../services/scanQueue';
import type { ScanPresentation } from '../../services/scanQueue';

function parseSpecies(value?: string): { id: string; name: string }[] | undefined {
  if (!value) return undefined;
  try {
    const parsed: unknown = JSON.parse(value);
    if (!Array.isArray(parsed)) return undefined;
    return parsed.flatMap((item) => {
      if (!item || typeof item.name !== 'string' || (typeof item.id !== 'string' && typeof item.id !== 'number')) return [];
      const id = String(item.id).trim();
      return id && item.name.trim() ? [{ id, name: item.name }] : [];
    });
  } catch {
    return undefined;
  }
}

export default function ScanResultRoute() {
  const router = useRouter();
  const [retrying, setRetrying] = useState(false);
  const [retryMessage, setRetryMessage] = useState<string | null>(null);
  const focused = useRef(false);
  const retryInFlight = useRef(false);
  useScreenFocusEffect(useCallback(() => {
    focused.current = true;
    return () => { focused.current = false; };
  }, []));
  const params = useLocalSearchParams<{
    kind?: string;
    title?: string;
    message?: string;
    points?: string;
    species?: string;
    unlocked?: string;
    known?: string;
  }>();
  const fromRoute: ScanPresentation = {
    kind: (params.kind as ScanPresentation['kind']) ?? 'invalid_code',
    title: params.title ?? 'Resultado del escaneo',
    message: params.message ?? '',
    pointsAwarded: params.points ? Number(params.points) : undefined,
    newSpecies: params.species ? params.species.split('|').filter(Boolean) : undefined,
    unlockedSpecies: parseSpecies(params.unlocked),
    alreadyKnownSpecies: parseSpecies(params.known),
  };
  const result = params.kind ? fromRoute : (peekScanResult() ?? fromRoute);

  const retryScan = async () => {
    if (retryInFlight.current) return;
    retryInFlight.current = true;
    setRetrying(true);
    setRetryMessage(null);
    try {
      const next = (await scanQueue.retry()).at(-1);
      if (!focused.current) return;
      if (next) {
        rememberScanResult(next);
        router.setParams(scanResultParams(next));
      } else {
        setRetryMessage('No hay escaneos pendientes.');
      }
    } catch {
      if (focused.current) setRetryMessage('No se pudo sincronizar el escaneo. Intenta de nuevo.');
    } finally {
      retryInFlight.current = false;
      setRetrying(false);
    }
  };

  return (
    <ScanResultScreen
      result={result}
      onOpenSpecies={(id) => router.push({ pathname: '/animal/[id]', params: { id, from: 'scan-result' } })}
      onBackPress={() => goBackWithinTabs(router)}
      onRetryPress={() => { void retryScan(); }}
      retrying={retrying}
      retryMessage={retryMessage}
    />
  );
}
