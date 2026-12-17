// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { useState } from 'react';
import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { CharacterUnlockData } from '@game/contracts';
import { api, ApiError } from '../../api';
import { LanguageProvider } from '../../i18n/LanguageProvider';
import { ProfileAvatarPicker } from './ProfileAvatarPicker';

vi.mock('../../api', async (importOriginal) => {
  const original = await importOriginal<typeof import('../../api')>();
  return { ...original, api: { ...original.api, characterUnlocks: vi.fn() } };
});

const options: CharacterUnlockData = { characters: [
  { id: 'raider', name: 'Saqueador da estrada I', portrait: '/media/raider.png', unlocked: true, campaignAvailable: true, kind: 'battle-wins', requirements: [] },
  { id: 'guard', name: 'Capitão da guarda Kalis', portrait: '/media/guard.png', unlocked: true, campaignAvailable: true, kind: 'battle-wins', requirements: [] },
  { id: 'locked', name: 'Personagem bloqueado', portrait: '/media/locked.png', unlocked: false, campaignAvailable: true, kind: 'battle-wins', requirements: [] },
] };
const save = vi.fn<(id: string) => Promise<void>>();
const expired = vi.fn();

function Profile() {
  const [avatarId, setAvatarId] = useState<string>();
  const [busy, setBusy] = useState(false);
  return <LanguageProvider><ProfileAvatarPicker avatarId={avatarId} disabled={busy} onBusyChange={setBusy} onSessionExpired={expired}
    onSave={async (id) => { await save(id); setAvatarId(id); }} /></LanguageProvider>;
}

beforeEach(() => {
  window.localStorage.clear();
  vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['pt-BR']);
  vi.mocked(api.characterUnlocks).mockReset().mockResolvedValue(options);
  save.mockReset().mockResolvedValue(undefined);
  expired.mockReset();
});
afterEach(cleanup);

it('oferece apenas rostos desbloqueados e indica a seleção confirmada', async () => {
  const user = userEvent.setup();
  render(<Profile />);
  const raider = await screen.findByRole('button', { name: 'Usar foto de Saqueador da estrada I' });
  expect(screen.queryByRole('button', { name: /Personagem bloqueado/ })).not.toBeInTheDocument();
  expect(raider).toHaveAttribute('aria-pressed', 'false');
  await user.click(raider);
  expect(raider).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByRole('status')).toHaveTextContent('Foto de perfil salva.');
});

it('aguarda o carregamento dos rostos e explica como obter fotos se não houver opções', async () => {
  let finish!: (data: CharacterUnlockData) => void;
  vi.mocked(api.characterUnlocks).mockReturnValue(new Promise((resolve) => { finish = resolve; }));
  render(<Profile />);
  expect(screen.getByRole('status')).toHaveTextContent('Carregando fotos…');
  await act(async () => { finish({ characters: [] }); });
  expect(screen.getByText('Desbloqueie personagens no Quadro de missões para escolher uma foto.')).toBeInTheDocument();
});

it('permite repetir a consulta após uma falha', async () => {
  vi.mocked(api.characterUnlocks).mockRejectedValueOnce(new Error('Sem conexão.'));
  const user = userEvent.setup();
  render(<Profile />);
  expect(await screen.findByRole('alert')).toHaveTextContent('Sem conexão.');
  await user.click(screen.getByRole('button', { name: 'Tentar novamente' }));
  expect(await screen.findByRole('button', { name: 'Usar foto de Saqueador da estrada I' })).toBeEnabled();
});

it('bloqueia envios simultâneos e só muda a seleção depois de salvar', async () => {
  let finish!: () => void;
  save.mockReturnValue(new Promise((resolve) => { finish = resolve; }));
  const user = userEvent.setup();
  render(<Profile />);
  const raider = await screen.findByRole('button', { name: 'Usar foto de Saqueador da estrada I' });
  await user.dblClick(raider);
  expect(raider).toBeDisabled();
  expect(raider).toHaveAttribute('aria-pressed', 'false');
  expect(screen.getByRole('button', { name: 'Usar foto de Capitão da guarda Kalis' })).toBeDisabled();
  expect(save).toHaveBeenCalledTimes(1);
  await act(async () => { finish(); });
  expect(raider).toHaveAttribute('aria-pressed', 'true');
});

it('preserva a foto anterior após falha e permite tentar salvar novamente', async () => {
  const user = userEvent.setup();
  render(<Profile />);
  const raider = await screen.findByRole('button', { name: 'Usar foto de Saqueador da estrada I' });
  await user.click(raider);
  save.mockRejectedValueOnce(new Error('Falha ao salvar.'));
  const guard = screen.getByRole('button', { name: 'Usar foto de Capitão da guarda Kalis' });
  await user.click(guard);
  expect(screen.getByRole('alert')).toHaveTextContent('Falha ao salvar.');
  expect(raider).toHaveAttribute('aria-pressed', 'true');
  expect(guard).toHaveAttribute('aria-pressed', 'false');
  await user.click(guard);
  expect(guard).toHaveAttribute('aria-pressed', 'true');
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

it.each(['load', 'save'])('encaminha sessão expirada durante %s', async (step) => {
  if (step === 'load') vi.mocked(api.characterUnlocks).mockRejectedValueOnce(new ApiError('Sessão expirada.', 401));
  else save.mockRejectedValueOnce(new ApiError('Sessão expirada.', 401));
  const user = userEvent.setup();
  render(<Profile />);
  if (step === 'save') await user.click(await screen.findByRole('button', { name: 'Usar foto de Saqueador da estrada I' }));
  await vi.waitFor(() => expect(expired).toHaveBeenCalledOnce());
});
