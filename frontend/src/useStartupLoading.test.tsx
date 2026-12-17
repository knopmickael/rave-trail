// @vitest-environment jsdom
import { useLayoutEffect } from 'react';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { preloadGameData } from './api';
import { useStartupLoading } from './useStartupLoading';

vi.mock('./api', () => ({ api: {}, ApiError: class extends Error {}, preloadGameData: vi.fn().mockResolvedValue([]) }));
vi.mock('./asset-preloader', () => ({
  getAssetProgress: () => progress, subscribeAssetProgress: () => () => {},
  preloadGameAssets: async () => {}, waitForAssets: async () => {},
}));
const progress = { loaded: 1, total: 1 };
afterEach(cleanup);

it('uma nova sessão do mesmo jogador nunca confirma o menu com a preparação da sessão anterior', async () => {
  const loadModules = async () => {};
  const expired = () => {};
  const commits: boolean[] = [];
  const { result, rerender } = renderHook(({ id }: { id?: string }) => {
    const startup = useStartupLoading(id, loadModules, expired);
    useLayoutEffect(() => { if (id) commits.push(startup.ready); });
    return startup;
  }, { initialProps: { id: 'same' } as { id?: string } });
  await waitFor(() => expect(result.current.ready).toBe(true));
  rerender({});
  vi.mocked(preloadGameData).mockReturnValueOnce(new Promise(() => {}));
  commits.length = 0;
  await act(async () => { rerender({ id: 'same' }); });
  expect(commits.length).toBeGreaterThan(0);
  expect(commits.every((ready) => !ready)).toBe(true);
});
