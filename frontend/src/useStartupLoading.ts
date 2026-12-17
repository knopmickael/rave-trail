import { useEffect, useState, useSyncExternalStore } from 'react';
import { api, ApiError, preloadGameData } from './api';
import { getAssetProgress, preloadGameAssets, subscribeAssetProgress, waitForAssets } from './asset-preloader';

type LoadingState = { ready: boolean; error: string };
const pending: LoadingState = { ready: false, error: '' };

/** Keep account-dependent preparation separate from the reusable static downloads. */
export function useStartupLoading(userId: string | undefined, loadModules: () => Promise<unknown>, onSessionExpired: () => void) {
  const progress = useSyncExternalStore(subscribeAssetProgress, getAssetProgress);
  const [attempt, setAttempt] = useState(0);
  const [base, setBase] = useState<LoadingState>(pending);
  const [account, setAccount] = useState<LoadingState & { userId?: string }>(pending);

  useEffect(() => {
    let active = true;
    setBase(pending);
    void Promise.all([preloadGameAssets(), loadModules()]).then(() => {
      if (active) setBase({ ready: true, error: '' });
    }).catch((cause: unknown) => {
      if (active) setBase({ ready: false, error: cause instanceof Error ? cause.message : 'Não foi possível preparar o jogo.' });
    });
    return () => { active = false; };
  }, [attempt, loadModules]);

  useEffect(() => {
    if (!userId) { setAccount(pending); return; }
    let active = true;
    setAccount({ ...pending, userId });
    void preloadGameData(api).then((data) => { if (active) return waitForAssets(data); }).then(() => {
      if (active) setAccount({ ready: true, error: '', userId });
    }).catch((cause: unknown) => {
      if (!active) return;
      if (cause instanceof ApiError && cause.status === 401) onSessionExpired();
      else setAccount({ ready: false, error: cause instanceof Error ? cause.message : 'Não foi possível preparar o jogo.', userId });
    });
    return () => { active = false; };
  }, [userId, attempt, onSessionExpired]);

  const accountReady = !userId || (account.userId === userId && account.ready);
  return {
    ready: base.ready && accountReady,
    assetsReady: base.ready,
    error: base.error || (userId === account.userId ? account.error : ''),
    phase: base.ready && !accountReady ? 'Preparando dados da conta…' : 'Preparando imagens, vídeos e sons…',
    progress,
    retry: () => { setBase(pending); setAccount(pending); setAttempt((value) => value + 1); },
  };
}
