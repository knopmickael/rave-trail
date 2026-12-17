// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { api } from './api';
import { App } from './App';
import { ApiError } from './api';
import { createInitialProgress } from '@game/contracts';
import { abilities } from '@game/content/abilities';
import { narrativeCharacters, STARTER_UNIT_IDS, units } from '@game/content/units';
import { campaigns } from '@game/content/campaigns';
import { encounters } from '@game/content/encounters';
import { createBattle } from '@game/core/battle';
import { FINAL_ENCOUNTER_ID } from '@game/content/campaign-rules';
import { characterUnlockProgress } from '@game/core/unlocks';
import { preloadGameAssets, waitForAssets } from './asset-preloader';

vi.mock('./asset-preloader', async (importOriginal) => ({
  ...await importOriginal<typeof import('./asset-preloader')>(),
  preloadGameAssets: vi.fn().mockResolvedValue(undefined),
  waitForAssets: vi.fn().mockResolvedValue(undefined),
  preloadDataAssets: vi.fn(),
  preloadMediaAsset: vi.fn().mockResolvedValue('blob:sky'),
}));

vi.mock('./api', async (importOriginal) => {
  const original = await importOriginal<typeof import('./api')>();
  return { ...original, api: { session: vi.fn(), authenticate: vi.fn(), logout: vi.fn(), updateProfile: vi.fn(), updateAvatar: vi.fn(), progress: vi.fn(), catalog: vi.fn(), characterUnlocks: vi.fn(), setTeamSlot: vi.fn(), campaigns: vi.fn(), campaignMap: vi.fn(), startBattle: vi.fn(), quickBattle: vi.fn(), startQuickBattle: vi.fn(), battle: vi.fn(), abandonBattle: vi.fn(), turn: vi.fn() } };
});
// jsdom não implementa a abertura/fechamento do dialog nativo do navegador.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); };
  HTMLMediaElement.prototype.play = vi.fn().mockResolvedValue(undefined);
  HTMLMediaElement.prototype.pause = vi.fn();
});
beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(preloadGameAssets).mockResolvedValue(undefined);
  vi.mocked(waitForAssets).mockResolvedValue(undefined);
  window.localStorage.clear();
  vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['pt-BR']);
  vi.mocked(api.session).mockResolvedValue(null);
  vi.mocked(api.logout).mockResolvedValue(undefined);
  vi.mocked(api.progress).mockResolvedValue(createInitialProgress());
  vi.mocked(api.catalog).mockResolvedValue({ units, characters: Object.values(narrativeCharacters), abilities: Object.values(abilities) });
  vi.mocked(api.characterUnlocks).mockResolvedValue(characterUnlockProgress(units, [], []));
  vi.mocked(api.quickBattle).mockResolvedValue({ opponents: units.filter((unit) => encounters[0].enemyUnitIds.includes(unit.id)) });
  vi.mocked(api.campaigns).mockResolvedValue(campaigns.map((campaign) => ({ ...campaign, available: campaign.id === 'path-1' })));
  vi.mocked(api.campaignMap).mockResolvedValue({ campaign: { ...campaigns[0], available: true }, encounters: encounters.filter((entry) => entry.campaignId === 'path-1').map((entry) => ({ ...entry, available: entry.position === 1, completed: false, activeBattleId: null })) });
  vi.mocked(api.startBattle).mockResolvedValue({ id: '00000000-0000-4000-8000-000000000001', encounterId: encounters[0].id, revision: 0,
    state: createBattle(STARTER_UNIT_IDS.map((id) => units.find((unit) => unit.id === id)!), encounters[0].enemyUnitIds.map((id) => units.find((unit) => unit.id === id)!), Object.values(abilities)) });
  vi.mocked(api.startQuickBattle).mockResolvedValue({ id: '00000000-0000-4000-8000-000000000002', encounterId: null, revision: 0,
    state: createBattle(STARTER_UNIT_IDS.map((id) => units.find((unit) => unit.id === id)!), encounters[0].enemyUnitIds.map((id) => units.find((unit) => unit.id === id)!), Object.values(abilities)) });
  vi.mocked(api.abandonBattle).mockImplementation(async (id) => ({ id, encounterId: null, revision: 1,
    state: { ...createBattle(STARTER_UNIT_IDS.map((unitId) => units.find((unit) => unit.id === unitId)!), encounters[0].enemyUnitIds.map((unitId) => units.find((unit) => unit.id === unitId)!), Object.values(abilities)), status: 'abandoned' } }));
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

it('troca o rosto do perfil, preserva na edição do nome e restaura ao reabrir', async () => {
  const account = { id: '1', email: 'avatar@example.com', name: 'Aventureiro' };
  const unit = units.find((entry) => entry.id === 'road-raider-1-base')!;
  const avatar = { id: unit.id, name: unit.name, portrait: unit.portrait };
  vi.mocked(api.session).mockResolvedValue(account);
  vi.mocked(api.characterUnlocks).mockResolvedValue(characterUnlockProgress(units, [unit.id], []));
  vi.mocked(api.updateAvatar).mockResolvedValue({ ...account, avatar });
  vi.mocked(api.updateProfile).mockResolvedValue({ ...account, name: 'Guardião', avatar });
  const user = userEvent.setup();
  const first = render(<App />);
  await user.click(await screen.findByRole('button', { name: 'Abrir perfil de Aventureiro' }));
  await user.click(await screen.findByRole('button', { name: `Usar foto de ${unit.name}` }));
  const dialog = screen.getByRole('dialog', { name: 'Meu perfil' });
  expect(within(dialog).getByRole('img', { name: 'Foto de perfil' }).querySelector('img')).toHaveAttribute('src', unit.portrait);
  expect(within(screen.getByRole('button', { name: 'Abrir perfil de Aventureiro' })).getByRole('img', { name: 'Foto de perfil' }).querySelector('img')).toHaveAttribute('src', unit.portrait);
  await user.clear(screen.getByLabelText('Nome'));
  await user.type(screen.getByLabelText('Nome'), 'Guardião');
  await user.click(screen.getByRole('button', { name: 'Salvar nome' }));
  expect(within(screen.getByRole('button', { name: 'Abrir perfil de Guardião' })).getByRole('img', { name: 'Foto de perfil' }).querySelector('img')).toHaveAttribute('src', unit.portrait);
  first.unmount();
  vi.mocked(api.session).mockResolvedValue({ ...account, name: 'Guardião', avatar });
  render(<App />);
  const card = await screen.findByRole('button', { name: 'Abrir perfil de Guardião' });
  expect(within(card).getByRole('img', { name: 'Foto de perfil' }).querySelector('img')).toHaveAttribute('src', unit.portrait);
});

it('abre diretamente o login sem botão de começar ou espera pelos assets', async () => {
  vi.mocked(preloadGameAssets).mockReturnValue(new Promise(() => {}));
  render(<App />);
  expect(await screen.findByRole('heading', { name: 'Continue sua jornada' })).toBeInTheDocument();
  expect(screen.getByLabelText('E-mail')).toBeInTheDocument();
  await vi.waitFor(() => expect(screen.getByRole('button', { name: 'Entrar' })).toBeEnabled());
  expect(screen.queryByRole('button', { name: 'Começar jogo' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Voltar' })).not.toBeInTheDocument();
  expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
});

it('aguarda a verificação de sessão antes de permitir enviar o login e restaura a conta automaticamente', async () => {
  let finish!: (session: Awaited<ReturnType<typeof api.session>>) => void;
  vi.mocked(api.session).mockReturnValue(new Promise((resolve) => { finish = resolve; }));
  render(<App />);
  expect(await screen.findByRole('button', { name: 'Entrar' })).toBeDisabled();
  await act(async () => { finish({ id: '1', email: 'existente@example.com', name: 'Aventureiro' }); });
  expect(await screen.findByRole('heading', { name: 'Menu principal' })).toBeInTheDocument();
  expect(api.authenticate).not.toHaveBeenCalled();
});

it('mostra erro de assets e permite retry ao restaurar uma sessão salva', async () => {
  vi.mocked(api.session).mockResolvedValue({ id: '1', email: 'jogador@example.com', name: 'Aventureiro' });
  let finish!: () => void;
  vi.mocked(preloadGameAssets).mockRejectedValueOnce(new Error('Falha no download.'))
    .mockImplementationOnce(() => new Promise<void>((resolve) => { finish = resolve; }));
  const user = userEvent.setup();
  render(<App />);
  expect(await screen.findByRole('alert')).toHaveTextContent('Falha no download.');
  expect(screen.queryByRole('button', { name: 'Começar jogo' })).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Tentar novamente' }));
  expect(screen.getByRole('progressbar', { name: 'Carregamento do jogo' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Carregando jogo…' })).toBeDisabled();
  await act(async () => { finish(); });
  expect(await screen.findByRole('heading', { name: 'Menu principal' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Começar jogo' })).not.toBeInTheDocument();
});

it('aguarda os dados e as imagens descobertas da conta antes de liberar o menu', async () => {
  vi.mocked(api.session).mockResolvedValue({ id: '1', email: 'jogador@example.com', name: 'Aventureiro' });
  let finishData!: (data: ReturnType<typeof createInitialProgress>) => void;
  let finishImages!: () => void;
  vi.mocked(api.progress).mockReturnValue(new Promise((resolve) => { finishData = resolve; }));
  vi.mocked(waitForAssets).mockImplementation(() => new Promise<void>((resolve) => { finishImages = resolve; }));
  render(<App />);
  expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
  await screen.findByRole('progressbar');
  expect(screen.queryByRole('button', { name: 'Começar jogo' })).not.toBeInTheDocument();
  await act(async () => { finishData(createInitialProgress()); });
  expect(screen.queryByRole('heading', { name: 'Menu principal' })).not.toBeInTheDocument();
  expect(screen.getByRole('progressbar')).toBeInTheDocument();
  await act(async () => { finishImages(); });
  expect(await screen.findByRole('heading', { name: 'Menu principal' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Começar jogo' })).not.toBeInTheDocument();
});

it('mostra retry se a verificação de sessão falhar, sem liberar a entrada prematuramente', async () => {
  vi.mocked(api.session).mockRejectedValueOnce(new Error('Sem conexão.'));
  const user = userEvent.setup();
  render(<App />);
  expect(await screen.findByRole('alert')).toHaveTextContent('Sem conexão.');
  expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Começar jogo' })).not.toBeInTheDocument();
  vi.mocked(api.session).mockResolvedValue(null);
  await user.click(screen.getByRole('button', { name: 'Tentar novamente' }));
  await vi.waitFor(() => expect(screen.getByRole('button', { name: 'Entrar' })).toBeEnabled());
});

it('mostra carregamento após login e só abre o menu depois dos dados da nova conta', async () => {
  vi.mocked(api.authenticate).mockResolvedValue({ id: 'new', email: 'novo@example.com', name: 'Novo' });
  let finish!: (catalog: Awaited<ReturnType<typeof api.catalog>>) => void;
  let finishAssets!: () => void;
  vi.mocked(preloadGameAssets).mockReturnValue(new Promise<void>((resolve) => { finishAssets = resolve; }));
  vi.mocked(api.catalog).mockReturnValue(new Promise((resolve) => { finish = resolve; }));
  const user = userEvent.setup();
  render(<App />);
  expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
  await vi.waitFor(() => expect(screen.getByLabelText('Senha')).toBeEnabled());
  expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
  expect(screen.queryByText(/Um RPG de fantasia e estratégia por turnos/)).not.toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Conheça o jogo e saiba como jogar' })).not.toBeInTheDocument();
  await user.type(screen.getByLabelText('E-mail'), 'novo@example.com');
  await user.type(screen.getByLabelText('Senha'), 'senha de teste');
  await user.click(screen.getByRole('button', { name: 'Entrar' }));
  expect(screen.getByRole('progressbar')).toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Menu principal' })).not.toBeInTheDocument();
  await act(async () => { finish({ units, characters: Object.values(narrativeCharacters), abilities: Object.values(abilities) }); });
  expect(screen.getByRole('progressbar')).toBeInTheDocument();
  await act(async () => { finishAssets(); });
  expect(await screen.findByRole('heading', { name: 'Menu principal' })).toBeInTheDocument();
});

it('abre Sobre / Como jogar dentro do game e volta ao mesmo jogador sem navegar nem recarregar o céu', async () => {
  vi.mocked(api.session).mockResolvedValue({ id: '1', email: 'jogador@example.com', name: 'Aventureiro' });
  const user = userEvent.setup();
  const view = render(<App />);
  await screen.findByRole('heading', { name: 'Menu principal' });
  const background = view.container.querySelector('.sky-background');
  const location = window.location.href;
  await user.click(screen.getByRole('button', { name: 'Sobre / Como jogar' }));
  expect(screen.getByRole('heading', { name: 'Conheça Rave Trail' })).toHaveFocus();
  expect(screen.getByRole('heading', { name: 'Como jogar Rave Trail' })).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Começar a jogar' })).not.toBeInTheDocument();
  expect(view.container.querySelectorAll('a[href="https://rave-trail.com.br/"]')).toHaveLength(0);
  await user.click(screen.getByRole('button', { name: 'English' }));
  expect(screen.getByRole('heading', { name: 'How to play Rave Trail' })).toBeInTheDocument();
  await user.click(screen.getAllByRole('button', { name: 'Back to main menu' })[0]);
  expect(await screen.findByRole('button', { name: 'Open Aventureiro’s profile' })).toBeInTheDocument();
  expect(view.container.querySelector('.sky-background')).toBe(background);
  expect(window.location.href).toBe(location);
  expect(api.session).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
});

it('usa o mesmo fundo com entardecer salvo ao navegar pelos menus e limpa o tema ao sair', async () => {
  vi.mocked(api.session).mockResolvedValue({ id: '1', email: 'jogador@example.com', name: 'Aventureiro' });
  const progress = createInitialProgress(); progress.completedEncounters = [FINAL_ENCOUNTER_ID];
  vi.mocked(api.progress).mockResolvedValue(progress);
  const user = userEvent.setup();
  const view = render(<App />);
  await screen.findByRole('heading', { name: 'Menu principal' });
  const background = view.container.querySelector('.sky-background');
  await vi.waitFor(() => expect(background).toHaveClass('sky-background--sunset'));
  await user.click(screen.getByRole('button', { name: 'Lista de personagens' }));
  expect(view.container.querySelector('.sky-background')).toBe(background);
  expect(background).toHaveClass('sky-background--sunset');
  await user.click(screen.getByRole('button', { name: 'Voltar ao menu principal' }));
  await user.click(screen.getByRole('button', { name: 'Abrir perfil de Aventureiro' }));
  await user.click(within(screen.getByRole('dialog', { name: 'Meu perfil' })).getByRole('button', { name: 'Desconectar' }));
  expect(await screen.findByRole('heading', { name: 'Continue sua jornada' })).toBeInTheDocument();
  expect(background).not.toHaveClass('sky-background--sunset');
});

it('atualiza o fundo ao retornar da vitória final, sem aplicar entardecer após as primeiras seis batalhas', async () => {
  vi.mocked(api.session).mockResolvedValue({ id: '1', email: 'jogador@example.com', name: 'Aventureiro' });
  const progress = createInitialProgress();
  progress.completedEncounters = Array.from({ length: 6 }, (_, i) => `path-1-encounter-${i + 1}`);
  vi.mocked(api.progress).mockResolvedValue(progress);
  const user = userEvent.setup();
  const view = render(<App />);
  await screen.findByRole('heading', { name: 'Menu principal' });
  const background = view.container.querySelector('.sky-background');
  expect(background).not.toBeNull();
  expect(background).not.toHaveClass('sky-background--sunset');
  await user.click(screen.getByRole('button', { name: 'Campanha' }));
  vi.mocked(api.progress).mockResolvedValue({ ...progress, completedEncounters: [...progress.completedEncounters, FINAL_ENCOUNTER_ID] });
  await user.click(screen.getByRole('button', { name: 'Voltar ao menu principal' }));
  await vi.waitFor(() => expect(background).toHaveClass('sky-background--sunset'));
});

it('ignora progresso atrasado da conta anterior após logout e novo login', async () => {
  vi.mocked(api.session).mockResolvedValue({ id: '1', email: 'jogador@example.com', name: 'Aventureiro' });
  let finish!: (progress: ReturnType<typeof createInitialProgress>) => void;
  vi.mocked(api.progress).mockResolvedValueOnce(createInitialProgress()).mockReturnValue(new Promise((resolve) => { finish = resolve; }));
  const user = userEvent.setup();
  const view = render(<App />);
  await screen.findByRole('heading', { name: 'Menu principal' });
  await user.click(screen.getByRole('button', { name: 'Abrir perfil de Aventureiro' }));
  await user.click(within(screen.getByRole('dialog', { name: 'Meu perfil' })).getByRole('button', { name: 'Desconectar' }));
  vi.mocked(api.progress).mockResolvedValue(createInitialProgress());
  vi.mocked(api.authenticate).mockResolvedValue({ id: '2', email: 'novo@example.com', name: 'Novo jogador' });
  await screen.findByLabelText('Senha');
  await user.type(screen.getByLabelText('E-mail'), 'novo@example.com');
  await user.type(screen.getByLabelText('Senha'), 'senha de teste');
  await user.click(screen.getByRole('button', { name: 'Entrar' }));
  await screen.findByRole('heading', { name: 'Menu principal' });
  await act(async () => { finish({ ...createInitialProgress(), completedEncounters: [FINAL_ENCOUNTER_ID] }); });
  expect(view.container.querySelector('.sky-background')).not.toBeNull();
  expect(view.container.querySelector('.sky-background')).not.toHaveClass('sky-background--sunset');
});

it('pede login quando a nova tentativa recebe 401 após uma falha transitória no preload', async () => {
  vi.mocked(api.session).mockResolvedValue({ id: '1', email: 'jogador@example.com', name: 'Aventureiro' });
  vi.mocked(api.progress).mockRejectedValue(new ApiError('Sem conexão.', 0));
  const user = userEvent.setup();
  render(<App />);
  expect(await screen.findByRole('alert')).toHaveTextContent('Sem conexão.');
  vi.mocked(api.progress).mockRejectedValue(new ApiError('Sessão expirada.', 401));
  await user.click(screen.getByRole('button', { name: 'Tentar novamente' }));
  expect(await screen.findByLabelText('Senha')).toBeInTheDocument();
  expect(screen.getByRole('alert')).toHaveTextContent('Sua sessão expirou');
});

it('abre as missões e acessa um personagem liberado pelo menu sem exibir notificação de desbloqueio', async () => {
  vi.mocked(api.session).mockResolvedValue({ id: '1', email: 'jogador@example.com', name: 'Aventureiro' });
  const progress = createInitialProgress(); progress.unlockedUnitIds.push('road-raider-1-base');
  vi.mocked(api.progress).mockResolvedValue(progress);
  vi.mocked(api.characterUnlocks).mockResolvedValue(characterUnlockProgress(units, progress.unlockedUnitIds,
    Array.from({ length: 5 }, () => ({ mode: 'quick' as const, playerUnitIds: [...STARTER_UNIT_IDS], enemyUnitIds: ['road-raider-1-base'] }))));
  const user = userEvent.setup();
  render(<App />);
  await screen.findByRole('heading', { name: 'Menu principal' });
  await user.click(screen.getByRole('button', { name: 'Quadro de missões' }));
  expect(screen.getByRole('heading', { name: 'Quadro de missões' })).toBeInTheDocument();
  const card = await screen.findByRole('region', { name: 'Saqueador da estrada I' });
  expect(within(card).getByText('Disponível')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Abrir Lista de personagens' })).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Voltar ao menu principal' }));
  await user.click(screen.getByRole('button', { name: 'Lista de personagens' }));
  await user.click(await screen.findByRole('button', { name: 'Selecionar Saqueador da estrada I' }));
  expect(screen.getByRole('button', { name: 'Adicionar à equipe' })).toBeEnabled();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Voltar ao menu principal' }));
  await user.click(screen.getByRole('button', { name: 'Quadro de missões' }));
  expect(screen.getByRole('heading', { name: 'Quadro de missões' })).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Voltar ao menu principal' }));
  expect(screen.getByRole('heading', { name: 'Menu principal' })).toBeInTheDocument();
});

it('permite cadastrar e sair sem armazenar credenciais no navegador', async () => {
  const user = userEvent.setup();
  vi.mocked(api.authenticate).mockResolvedValue({ id: '1', email: 'jogador@example.com', name: 'Aventureiro' });
  render(<App />);
  await vi.waitFor(() => expect(screen.getByLabelText('Senha')).toBeEnabled());
  await user.click(screen.getByRole('button', { name: 'Ainda não tem conta? Criar conta' }));
  await user.type(screen.getByLabelText('E-mail'), 'jogador@example.com');
  await user.type(screen.getByLabelText('Senha'), 'uma senha longa');
  await user.click(screen.getByRole('button', { name: 'Criar conta' }));
  expect(api.authenticate).toHaveBeenCalledWith('register', 'jogador@example.com', 'uma senha longa');
  expect(await screen.findByRole('heading', { name: 'Menu principal' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Desconectar' })).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Abrir perfil de Aventureiro' }));
  await user.click(within(screen.getByRole('dialog', { name: 'Meu perfil' })).getByRole('button', { name: 'Desconectar' }));
  expect(api.logout).toHaveBeenCalled();
  expect(await screen.findByRole('heading', { name: 'Continue sua jornada' })).toBeInTheDocument();
});

it('restaura uma sessão existente sem pedir a senha novamente', async () => {
  vi.mocked(api.session).mockResolvedValue({ id: '1', email: 'existente@example.com', name: 'Aventureiro' });
  render(<App />);
  await screen.findByRole('heading', { name: 'Menu principal' });
  expect(within(screen.getByRole('button', { name: 'Abrir perfil de Aventureiro' })).getByText('existente@example.com')).toBeInTheDocument();
  expect(screen.queryByLabelText('Senha')).not.toBeInTheDocument();
});

it('exibe erros de autenticação e preserva o formulário para tentar novamente', async () => {
  vi.mocked(api.authenticate).mockRejectedValue(new Error('E-mail ou senha incorretos.'));
  const user = userEvent.setup();
  render(<App />);
  await vi.waitFor(() => expect(screen.getByLabelText('Senha')).toBeEnabled());
  await user.type(screen.getByLabelText('E-mail'), 'jogador@example.com');
  await user.type(screen.getByLabelText('Senha'), 'senha errada');
  await user.click(screen.getByRole('button', { name: 'Entrar' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('E-mail ou senha incorretos.');
  expect(screen.getByRole('button', { name: 'Entrar' })).toBeEnabled();
});

it('abre a lista pelo menu e retorna pelo botão de seta', async () => {
  vi.mocked(api.session).mockResolvedValue({ id: '1', email: 'jogador@example.com', name: 'Aventureiro' });
  const user = userEvent.setup();
  render(<App />);
  expect(screen.queryByRole('button', { name: 'Preferências' })).not.toBeInTheDocument();
  await screen.findByRole('heading', { name: 'Menu principal' });
  expect(screen.getByRole('button', { name: 'Preferências' })).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Lista de personagens' }));
  expect(screen.queryByRole('button', { name: 'Preferências' })).not.toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Lista de personagens' })).toBeInTheDocument();
  expect(await screen.findByRole('button', { name: 'Selecionar Ravi de Berdal' })).toBeEnabled();
  await user.click(screen.getByRole('button', { name: 'Voltar ao menu principal' }));
  expect(screen.getByRole('heading', { name: 'Menu principal' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Preferências' })).toBeInTheDocument();
});

it('retorna ao login quando o servidor informa sessão expirada no preload de progresso', async () => {
  vi.mocked(api.session).mockResolvedValue({ id: '1', email: 'jogador@example.com', name: 'Aventureiro' });
  vi.mocked(api.progress).mockRejectedValue(new ApiError('Sessão expirada.', 401));
  render(<App />);
  expect(await screen.findByRole('alert')).toHaveTextContent('Sua sessão expirou');
  expect(screen.getByLabelText('Senha')).toBeInTheDocument();
});

it('exibe o logo e nomes dos itens sem textos auxiliares e abre o perfil pelo cartão', async () => {
  vi.mocked(api.session).mockResolvedValue({ id: '1', email: 'jogador@example.com', name: 'Aventureiro' });
  const user = userEvent.setup();
  render(<App />);
  await screen.findByRole('heading', { name: 'Menu principal' });
  expect(screen.getByRole('img', { name: 'Rave Trail' })).toBeInTheDocument();
  const menu = screen.getByRole('navigation', { name: 'Opções do menu principal' });
  expect(within(menu).getAllByRole('button').map((button) => button.textContent)).toEqual([
    'Campanha', 'Batalha rápida', 'Lista de personagens', 'Quadro de missões', 'Loja', 'Multiplayer', 'Sobre / Como jogar', 'Configurações',
  ]);
  expect(within(menu).queryByText('Em breve')).not.toBeInTheDocument();
  expect(within(menu).queryByText('Em desenvolvimento')).not.toBeInTheDocument();
  expect(within(menu).queryByText('→')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Voltar ao início' })).not.toBeInTheDocument();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  const card = screen.getByRole('button', { name: 'Abrir perfil de Aventureiro' });
  await user.click(card);
  const dialog = screen.getByRole('dialog', { name: 'Meu perfil' });
  expect(within(dialog).getByText('jogador@example.com')).toBeInTheDocument();
  expect(within(dialog).getByText('Aventureiro')).toBeInTheDocument();
  await user.click(within(dialog).getByRole('button', { name: 'Fechar perfil' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(api.logout).not.toHaveBeenCalled();
  await user.click(card);
  expect(screen.getByRole('dialog', { name: 'Meu perfil' })).toBeInTheDocument();
});

it('mantém o perfil aberto e permite tentar novamente se a desconexão falhar', async () => {
  vi.mocked(api.session).mockResolvedValue({ id: '1', email: 'jogador@example.com', name: 'Aventureiro' });
  vi.mocked(api.logout).mockRejectedValueOnce(new Error('Não foi possível conectar ao servidor.'));
  const user = userEvent.setup();
  render(<App />);
  await screen.findByRole('heading', { name: 'Menu principal' });
  await user.click(screen.getByRole('button', { name: 'Abrir perfil de Aventureiro' }));
  await user.click(screen.getByRole('button', { name: 'Desconectar' }));
  const dialog = screen.getByRole('dialog', { name: 'Meu perfil' });
  expect(await within(dialog).findByRole('alert')).toHaveTextContent('Não foi possível conectar ao servidor.');
  expect(within(dialog).getByRole('button', { name: 'Desconectar' })).toBeEnabled();
  await user.click(within(dialog).getByRole('button', { name: 'Desconectar' }));
  expect(await screen.findByRole('heading', { name: 'Continue sua jornada' })).toBeInTheDocument();
});

it('salva o nome no perfil, atualiza o cartão e restaura o nome persistido ao reabrir o jogo', async () => {
  const account = { id: '1', email: 'jogador@example.com', name: 'Aventureiro' };
  vi.mocked(api.session).mockResolvedValue(account);
  vi.mocked(api.updateProfile).mockResolvedValue({ ...account, name: 'Guardião de Berdal' });
  const user = userEvent.setup();
  const first = render(<App />);
  await screen.findByRole('heading', { name: 'Menu principal' });
  await user.click(screen.getByRole('button', { name: 'Abrir perfil de Aventureiro' }));
  const name = screen.getByLabelText('Nome');
  await user.clear(name);
  await user.type(name, 'Guardião de Berdal');
  await user.click(screen.getByRole('button', { name: 'Salvar nome' }));
  expect(api.updateProfile).toHaveBeenCalledWith('Guardião de Berdal');
  expect(await screen.findByRole('status')).toHaveTextContent('Nome salvo.');
  expect(screen.getByRole('button', { name: 'Abrir perfil de Guardião de Berdal' })).toBeInTheDocument();
  first.unmount();
  vi.mocked(api.session).mockResolvedValue({ ...account, name: 'Guardião de Berdal' });
  render(<App />);
  await screen.findByRole('heading', { name: 'Menu principal' });
  expect(screen.getByRole('button', { name: 'Abrir perfil de Guardião de Berdal' })).toBeInTheDocument();
});

it('preserva o nome anterior se salvar falhar e pede login se a sessão expirar durante a edição', async () => {
  vi.mocked(api.session).mockResolvedValue({ id: '1', email: 'jogador@example.com', name: 'Aventureiro' });
  vi.mocked(api.updateProfile).mockRejectedValueOnce(new Error('Falha ao salvar.')).mockRejectedValueOnce(new ApiError('Sessão expirada.', 401));
  const user = userEvent.setup();
  render(<App />);
  await screen.findByRole('heading', { name: 'Menu principal' });
  await user.click(screen.getByRole('button', { name: 'Abrir perfil de Aventureiro' }));
  await user.clear(screen.getByLabelText('Nome'));
  await user.type(screen.getByLabelText('Nome'), 'Novo nome');
  await user.click(screen.getByRole('button', { name: 'Salvar nome' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Falha ao salvar.');
  expect(screen.getByRole('button', { name: 'Abrir perfil de Aventureiro' })).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Salvar nome' }));
  expect(await screen.findByLabelText('Senha')).toBeInTheDocument();
  expect(screen.getByRole('alert')).toHaveTextContent('Sua sessão expirou');
});

it('encerra a sessão no horário absoluto recebido do servidor mesmo com o menu ocioso', async () => {
  vi.useFakeTimers();
  const now = Date.now();
  vi.mocked(api.session).mockResolvedValue({ id: '1', email: 'jogador@example.com', name: 'Aventureiro',
    sessionExpiresAt: new Date(now + 3_600_000).toISOString() });
  render(<App />);
  await act(async () => {});
  expect(screen.getByRole('heading', { name: 'Menu principal' })).toBeInTheDocument();
  await act(async () => { vi.advanceTimersByTime(3_599_999); });
  expect(screen.queryByLabelText('Senha')).not.toBeInTheDocument();
  await act(async () => { vi.advanceTimersByTime(1); });
  expect(screen.getByLabelText('Senha')).toBeInTheDocument();
  expect(screen.getByRole('alert')).toHaveTextContent('Sua sessão expirou');
});

it('abre a seleção de campanha pelo menu e retorna pela seta', async () => {
  vi.mocked(api.session).mockResolvedValue({ id: '1', email: 'jogador@example.com', name: 'Aventureiro' });
  const user = userEvent.setup();
  render(<App />);
  await screen.findByRole('heading', { name: 'Menu principal' });
  await user.click(screen.getByRole('button', { name: 'Campanha' }));
  expect(screen.getByRole('heading', { name: 'Selecionar campanha' })).toBeInTheDocument();
  expect(await screen.findByRole('button', { name: 'Capítulo 1: Pondo o pé na estrada' })).toBeEnabled();
  await user.click(screen.getByRole('button', { name: 'Voltar ao menu principal' }));
  expect(screen.getByRole('heading', { name: 'Menu principal' })).toBeInTheDocument();
});

it('solicita novo login se a sessão expirar no preload das campanhas', async () => {
  vi.mocked(api.session).mockResolvedValue({ id: '1', email: 'jogador@example.com', name: 'Aventureiro' });
  vi.mocked(api.campaigns).mockRejectedValueOnce(new ApiError('Sessão expirada.', 401));
  render(<App />);
  expect(await screen.findByRole('alert')).toHaveTextContent('Sua sessão expirou');
  expect(screen.getByLabelText('Senha')).toBeInTheDocument();
});

it('navega do capítulo 1 ao mapa, abre o encontro e inicia uma batalha funcional', async () => {
  vi.mocked(api.session).mockResolvedValue({ id: '1', email: 'jogador@example.com', name: 'Aventureiro' });
  const progress = createInitialProgress(); progress.selectedTeam = [...STARTER_UNIT_IDS];
  vi.mocked(api.progress).mockResolvedValue(progress);
  const user = userEvent.setup();
  render(<App />);
  await screen.findByRole('heading', { name: 'Menu principal' });
  await user.click(screen.getByRole('button', { name: 'Campanha' }));
  await user.click(await screen.findByRole('button', { name: 'Capítulo 1: Pondo o pé na estrada' }));
  expect(await screen.findByRole('region', { name: 'Minha equipe' })).toBeInTheDocument();
  await user.click(await screen.findByRole('button', { name: 'Batalha 1: Saqueadores da estrada' }));
  await user.click(screen.getByRole('button', { name: 'Iniciar batalha' }));
  expect(await screen.findByRole('button', { name: /^Encerrar turno \d+s$/ }, { timeout: 3000 })).toBeInTheDocument();
  expect(screen.queryByRole('region', { name: 'Minha equipe' })).not.toBeInTheDocument();
  expect(api.startBattle).toHaveBeenCalledWith('path-1-encounter-1');
  await user.click(screen.getByRole('button', { name: 'Desistir' }));
  await user.click(within(screen.getByRole('dialog', { name: 'Desistir da batalha?' })).getByRole('button', { name: 'Confirmar desistência' }));
  expect(api.abandonBattle).toHaveBeenCalledWith('00000000-0000-4000-8000-000000000001');
  expect(await screen.findByRole('button', { name: 'Batalha 1: Saqueadores da estrada' })).toBeInTheDocument();
  expect(screen.getByRole('region', { name: 'Minha equipe' })).toBeInTheDocument();
});

it('abre as configurações pelo menu e controla volume e silêncio do áudio', async () => {
  vi.mocked(api.session).mockResolvedValue({ id: '1', email: 'jogador@example.com', name: 'Aventureiro' });
  const user = userEvent.setup();
  render(<App />);
  await screen.findByRole('heading', { name: 'Menu principal' });
  const settingsButton = screen.getByRole('button', { name: 'Configurações' });
  expect(settingsButton).toBeEnabled();
  await user.click(settingsButton);

  const dialog = screen.getByRole('dialog', { name: 'Configurações' });
  const volume = within(dialog).getByLabelText('Volume do áudio');
  expect(volume).toHaveValue('50');
  expect(within(dialog).getByText('50%')).toBeInTheDocument();

  fireEvent.change(volume, { target: { value: '25' } });
  expect(within(dialog).getByText('25%')).toBeInTheDocument();

  await user.click(within(dialog).getByLabelText('Silenciar áudio'));
  expect(within(dialog).getByText('Silenciado')).toBeInTheDocument();
  expect(JSON.parse(window.localStorage.getItem('rave-trail-audio-settings')!)).toEqual({ volume: 25, muted: true });

  await user.click(within(dialog).getByRole('button', { name: 'Fechar configurações' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

it('abre Batalha rápida pelo menu, entra no combate e retorna à página correta', async () => {
  vi.mocked(api.session).mockResolvedValue({ id: '1', email: 'jogador@example.com', name: 'Aventureiro' });
  const progress = createInitialProgress(); progress.selectedTeam = [...STARTER_UNIT_IDS];
  vi.mocked(api.progress).mockResolvedValue(progress);
  const user = userEvent.setup();
  render(<App />);
  await screen.findByRole('heading', { name: 'Menu principal' });
  await user.click(screen.getByRole('button', { name: 'Batalha rápida' }));
  expect(screen.getByRole('heading', { name: 'Batalha rápida' })).toBeInTheDocument();
  expect(await screen.findByRole('region', { name: 'Minha equipe' })).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Entrar na batalha' }));
  expect(await screen.findByRole('button', { name: /^Encerrar turno \d+s$/ }, { timeout: 3000 })).toBeInTheDocument();
  expect(screen.queryByRole('region', { name: 'Minha equipe' })).not.toBeInTheDocument();
  expect(api.startQuickBattle).toHaveBeenCalledTimes(1);
  expect(api.campaignMap).toHaveBeenCalledExactlyOnceWith('path-1');
  expect(api.startBattle).not.toHaveBeenCalled();
  await user.click(screen.getByRole('button', { name: 'Desistir' }));
  await user.click(within(screen.getByRole('dialog', { name: 'Desistir da batalha?' })).getByRole('button', { name: 'Confirmar desistência' }));
  expect(api.abandonBattle).toHaveBeenCalledWith('00000000-0000-4000-8000-000000000002');
  expect(await screen.findByRole('button', { name: 'Entrar na batalha' })).toBeInTheDocument();
  expect(await screen.findByRole('region', { name: 'Minha equipe' })).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Voltar ao menu principal' }));
  expect(screen.getByRole('heading', { name: 'Menu principal' })).toBeInTheDocument();
});

it('abre a Lista de personagens pelo bloco Minha equipe e retorna ao mapa ou à Batalha rápida', async () => {
  vi.mocked(api.session).mockResolvedValue({ id: '1', email: 'jogador@example.com', name: 'Aventureiro' });
  const progress = createInitialProgress(); progress.selectedTeam = [...STARTER_UNIT_IDS];
  vi.mocked(api.progress).mockResolvedValue(progress);
  const user = userEvent.setup();
  render(<App />);
  await screen.findByRole('heading', { name: 'Menu principal' });
  await user.click(screen.getByRole('button', { name: 'Campanha' }));
  await user.click(await screen.findByRole('button', { name: 'Capítulo 1: Pondo o pé na estrada' }));
  const mapTeam = await screen.findByRole('region', { name: 'Minha equipe' });
  await user.click(within(mapTeam).getByRole('button', { name: 'Abrir Lista de personagens' }));
  expect(screen.getByRole('heading', { name: 'Lista de personagens' })).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Voltar ao mapa' }));
  expect(await screen.findByRole('button', { name: 'Batalha 1: Saqueadores da estrada' })).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Voltar às campanhas' }));
  await user.click(screen.getByRole('button', { name: 'Voltar ao menu principal' }));
  await user.click(screen.getByRole('button', { name: 'Batalha rápida' }));
  const quickTeam = await screen.findByRole('region', { name: 'Minha equipe' });
  await user.click(within(quickTeam).getByRole('button', { name: 'Abrir Lista de personagens' }));
  expect(screen.getByRole('heading', { name: 'Lista de personagens' })).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Voltar à Batalha rápida' }));
  expect(await screen.findByRole('heading', { name: 'Batalha rápida' })).toBeInTheDocument();
});

it('detecta inglês no navegador e troca o idioma do formulário e do erro sem perder os dados digitados', async () => {
  vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['en-GB']);
  vi.mocked(api.authenticate).mockRejectedValue(new ApiError('E-mail ou senha incorretos.', 401));
  const user = userEvent.setup();
  render(<App />);
  await vi.waitFor(() => expect(screen.getByLabelText('Password')).toBeEnabled());
  await user.type(screen.getByLabelText('Email'), 'player@example.com');
  await user.type(screen.getByLabelText('Password'), 'incorrect password');
  await user.click(screen.getByRole('button', { name: 'Sign in' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Incorrect email or password.');
  await user.click(screen.getByRole('button', { name: 'Português' }));
  expect(screen.getByRole('heading', { name: 'Continue sua jornada' })).toBeInTheDocument();
  expect(screen.getByLabelText('E-mail')).toHaveValue('player@example.com');
  expect(screen.getByLabelText('Senha')).toHaveValue('incorrect password');
  expect(screen.getByRole('alert')).toHaveTextContent('E-mail ou senha incorretos.');
  expect(api.session).toHaveBeenCalledTimes(1);
});

it('troca para inglês nas configurações e localiza personagens, missões e campanha preservando nomes do jogador e IDs', async () => {
  vi.mocked(api.progress).mockResolvedValue({ ...createInitialProgress(), revealedUnitIds: units.map((unit) => unit.id) });
  vi.mocked(api.session).mockResolvedValue({ id: '1', email: 'player@example.com', name: 'Guarda' });
  vi.mocked(api.setTeamSlot).mockResolvedValue(['protagonist-main-base', null, null]);
  const user = userEvent.setup();
  render(<App />);
  await screen.findByRole('heading', { name: 'Menu principal' });
  await user.click(screen.getByRole('button', { name: 'Configurações' }));
  await user.click(screen.getByRole('button', { name: 'English' }));
  expect(screen.getByRole('dialog', { name: 'Settings' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Open Guarda’s profile' })).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Close settings' }));
  await user.click(screen.getByRole('button', { name: 'Character roster' }));
  await user.click(await screen.findByRole('button', { name: 'Select Ravi de Berdal' }));
  expect(screen.getByRole('heading', { name: 'Simple Strike' })).toBeInTheDocument();
  expect(screen.getByText('Deals 20 damage to one enemy.')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Add to team' }));
  await user.click(screen.getByRole('button', { name: 'Use slot 1 — empty' }));
  expect(api.setTeamSlot).toHaveBeenCalledWith(0, 'protagonist-main-base');
  await user.click(screen.getByRole('button', { name: 'Back to main menu' }));
  await user.click(screen.getByRole('button', { name: 'Mission board' }));
  expect(await screen.findByRole('heading', { name: 'Road Raider I' })).toBeInTheDocument();
  expect(screen.getAllByText('Win 3 Quick battles.')).toHaveLength(5);
  await user.click(screen.getByRole('button', { name: 'Back to main menu' }));
  await user.click(screen.getByRole('button', { name: 'Campaign' }));
  await user.click(await screen.findByRole('button', { name: 'Chapter 1: Setting Out on the Road' }));
  await user.click(await screen.findByRole('button', { name: 'Read the story of Setting Out on the Road' }));
  expect(screen.getByText(/On a mystical continent/)).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Close story' }));
  await user.click(screen.getByRole('button', { name: 'Battle 1: Road Raiders' }));
  expect(screen.getByText(/protecting the traveler will be the first real challenge/)).toBeInTheDocument();
  expect(screen.getByRole('img', { name: 'Portrait of Road Raider I' })).toHaveAttribute('src', '/media/characters/saqueador-da-estrada-i-face.png');
  expect(api.session).toHaveBeenCalledTimes(1);
});
