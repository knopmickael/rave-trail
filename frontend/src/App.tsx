import { lazy, Suspense, useCallback, useEffect, useState, type Dispatch, type FormEvent, type SetStateAction } from 'react';
import type { PlayerProgress, User } from '@game/contracts';
import { api, ApiError, clearGameData, gameDataCache } from './api';
import { useStartupLoading } from './useStartupLoading';
import { assets } from './assets';
import { CharacterList } from './features/characters/CharacterList';
import { MainMenu } from './features/menu/MainMenu';
import { CampaignSelection } from './features/campaigns/CampaignSelection';
import { CampaignMap } from './features/campaigns/CampaignMap';
import { QuickBattle } from './features/quick-battle/QuickBattle';
import { Store } from './features/store/Store';
import { CharacterUnlocks } from './features/unlocks/CharacterUnlocks';
import { BattleLoading } from './features/battle/BattleLoading';
import { useAudioSettings } from './audio/useAudioSettings';
import { useGameAudio } from './audio/useGameAudio';
import type { BattleRecord } from '@game/core/battle';
import { FINAL_ENCOUNTER_ID, isFinalEncounter } from '@game/content/campaign-rules';
import { SkyBackground } from './components/SkyBackground';
import { DesktopAccess } from './components/DesktopAccess';
import { TitleScreen } from './components/TitleScreen';
import { GameHelp } from './components/GameHelp';
import { version } from '../../package.json';
import { LanguageProvider, useI18n } from './i18n/LanguageProvider';
import { AnalyticsConsent } from './analytics/AnalyticsConsent';
import { useAnalyticsScreen } from './analytics/useAnalyticsScreen';
import { LanguageSelector } from './i18n/LanguageSelector';
import { multiplayerStorageKey } from './features/multiplayer/client';

const battleScreenImport = () => import('./features/battle/BattleScreen');
const BattleScreen = lazy(() => battleScreenImport().then((module) => ({ default: module.BattleScreen })));
const multiplayerScreenImport = () => import('./features/multiplayer/MultiplayerScreen');
const MultiplayerScreen = lazy(() => multiplayerScreenImport().then((module) => ({ default: module.MultiplayerScreen })));
const preloadScreenModules = () => Promise.all([battleScreenImport(), multiplayerScreenImport()]);

export function App() {
  return <LanguageProvider><DesktopAccess><GameApp /></DesktopAccess><AppVersion /></LanguageProvider>;
}

function AppVersion() {
  const { t } = useI18n();
  return <span className="app-version" aria-label={t('Versão do aplicativo {version}', { version })}>v{version}</span>;
}

type GameScreen = 'title' | 'auth' | 'menu' | 'characters' | 'store' | 'campaigns' | 'map' | 'quick-battle' | 'unlocks' | 'battle' | 'multiplayer' | 'help';
type MenuBackgroundState = { userId: string; sunset: boolean };

function GameApp() {
  const [screen, setScreen] = useState<GameScreen>('title');
  const [user, setUser] = useState<User | null>(null);
  const [background, setBackground] = useState<MenuBackgroundState | null>(null);
  const userId = user?.id;
  const sunset = !!userId && background?.userId === userId && background.sunset;
  return <><SkyBackground sunset={sunset} /><GameContent screen={screen} setScreen={setScreen} user={user} setUser={setUser} onBackgroundChange={setBackground} /><AnalyticsConsent showPreferences={screen === 'menu'} /></>;
}

function GameContent({ screen, setScreen, user, setUser, onBackgroundChange }: {
  screen: GameScreen; setScreen: Dispatch<SetStateAction<GameScreen>>;
  user: User | null; setUser: Dispatch<SetStateAction<User | null>>;
  onBackgroundChange: (background: MenuBackgroundState) => void;
}) {
  const { t, text } = useI18n();
  useAnalyticsScreen(screen);
  const [campaignId, setCampaignId] = useState('path-1');
  const [charactersReturn, setCharactersReturn] = useState<'menu' | 'map' | 'quick-battle' | 'multiplayer'>('menu');
  const [multiplayerBattling, setMultiplayerBattling] = useState(false);
  const [battle, setBattle] = useState<BattleRecord | null>(null);
  const [battleTitle, setBattleTitle] = useState('Batalha');
  const [checking, setChecking] = useState(true);
  const [sessionAttempt, setSessionAttempt] = useState(0);
  const [sessionError, setSessionError] = useState('');
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const audio = useAudioSettings();

  const handleSessionExpired = useCallback(() => {
    clearGameData();
    setUser(null);
    setPassword('');
    setMode('login');
    setError('Sua sessão expirou. Entre novamente para continuar.');
    setScreen('auth');
  }, [setUser, setScreen]);

  const startup = useStartupLoading(user?.id, preloadScreenModules, handleSessionExpired);
  useGameAudio({ inBattle: screen === 'battle' || multiplayerBattling, finalBattle: screen === 'battle' && isFinalEncounter(battle?.encounterId),
    volume: audio.volume, muted: audio.muted, enabled: startup.assetsReady });

  const userId = user?.id;
  useEffect(() => {
    if (!userId) return;
    let active = true;
    const update = (progress: PlayerProgress) => {
      if (active) onBackgroundChange({ userId, sunset: progress.completedEncounters.includes(FINAL_ENCOUNTER_ID) });
    };
    const cached = gameDataCache.peek<PlayerProgress>('progress');
    if (cached) update(cached);
    // A vitória invalida o cache; a troca de tela compartilha a consulta atualizada.
    void api.progress().then(update).catch((cause: unknown) => {
      if (active && cause instanceof ApiError && cause.status === 401) handleSessionExpired();
    });
    return () => { active = false; };
  }, [userId, screen, onBackgroundChange, handleSessionExpired]);

  useEffect(() => {
    if (!user?.sessionExpiresAt) return;
    const expiresAt = Date.parse(user.sessionExpiresAt);
    const checkExpiry = () => { if (Date.now() >= expiresAt) handleSessionExpired(); };
    const timer = window.setTimeout(checkExpiry, Math.max(0, expiresAt - Date.now()));
    window.addEventListener('focus', checkExpiry);
    document.addEventListener('visibilitychange', checkExpiry);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('focus', checkExpiry);
      document.removeEventListener('visibilitychange', checkExpiry);
    };
  }, [user?.sessionExpiresAt, handleSessionExpired]);

  async function saveName(name: string) {
    try { setUser(await api.updateProfile(name)); }
    catch (cause) {
      if (cause instanceof ApiError && cause.status === 401) handleSessionExpired();
      throw cause;
    }
  }

  function openBattle(record: BattleRecord, title: string) {
    setBattle(record);
    setBattleTitle(title);
    setScreen('battle');
  }

  useEffect(() => {
    let active = true;
    setChecking(true);
    setSessionError('');
    api.session().then((session) => { if (active) setUser(session); })
      .catch((cause: Error) => { if (active) setSessionError(cause.message); })
      .finally(() => { if (active) setChecking(false); });
    return () => { active = false; };
  }, [sessionAttempt, setUser]);

  useEffect(() => {
    if (!user || !startup.ready) return;
    try { if (window.sessionStorage.getItem(multiplayerStorageKey(user.id))) setScreen('multiplayer'); } catch { /* Storage is optional. */ }
  }, [user?.id, startup.ready]);

  async function authenticate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      setUser(await api.authenticate(mode, email, password));
      setPassword('');
      setScreen('menu');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível entrar.');
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    setBusy(true);
    setError('');
    try {
      await api.logout();
      setUser(null);
      setScreen('title');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível sair.');
    } finally {
      setBusy(false);
    }
  }

  if (screen === 'title') return <TitleScreen checking={checking} error={sessionError || error}
    onRetry={sessionError ? () => { setSessionError(''); setChecking(true); setSessionAttempt((value) => value + 1); } : undefined}
    onStart={() => { setError(''); setScreen(user ? 'menu' : 'auth'); }} />;

  // Preload silently on the title/login screens. Show one uninterrupted wait after authentication.
  if (user && !startup.ready) {
    return <TitleScreen loading progress={startup.progress} phase={startup.phase}
      error={startup.error} onRetry={startup.error ? startup.retry : undefined} />;
  }

  if (screen === 'characters' && user) {
    return <CharacterList onBack={() => setScreen(charactersReturn)} onSessionExpired={handleSessionExpired}
      backLabel={charactersReturn === 'map' ? 'Voltar ao mapa' : charactersReturn === 'quick-battle' ? 'Voltar à Batalha rápida' : 'Voltar ao menu principal'} />;
  }

  if (screen === 'help' && user) return <GameHelp onBack={() => setScreen('menu')} />;

  if (screen === 'store' && user) {
    return <Store onBack={() => setScreen('menu')} onSessionExpired={handleSessionExpired} />;
  }

  if (screen === 'campaigns' && user) {
    return <CampaignSelection onBack={() => setScreen('menu')} onSessionExpired={handleSessionExpired}
      onSelectCampaign={(id) => { setCampaignId(id); setScreen('map'); }} />;
  }

  if (screen === 'map' && user) {
    return <CampaignMap campaignId={campaignId} onBack={() => setScreen('campaigns')} onSessionExpired={handleSessionExpired}
      onOpenCharacters={() => { setCharactersReturn('map'); setScreen('characters'); }}
      onBattleStarted={openBattle} />;
  }

  if (screen === 'quick-battle' && user) {
    return <QuickBattle onBack={() => setScreen('menu')} onSessionExpired={handleSessionExpired}
      onOpenCharacters={() => { setCharactersReturn('quick-battle'); setScreen('characters'); }}
      onBattleStarted={(record) => openBattle(record, 'Batalha rápida')} />;
  }

  if (screen === 'unlocks' && user) {
    return <CharacterUnlocks onBack={() => setScreen('menu')} onSessionExpired={handleSessionExpired} />;
  }

  if (screen === 'multiplayer' && user) {
    return <Suspense fallback={<BattleLoading />}><MultiplayerScreen key={user.id} userId={user.id}
      onBack={() => setScreen('menu')} onSessionExpired={handleSessionExpired} onBattleActive={setMultiplayerBattling}
      onOpenCharacters={() => { setCharactersReturn('multiplayer'); setScreen('characters'); }} /></Suspense>;
  }

  if (screen === 'battle' && user && battle) {
    return <Suspense fallback={<BattleLoading />}>
      <BattleScreen initialBattle={battle} title={battleTitle} onBack={() => setScreen(battle.encounterId === null ? 'quick-battle' : 'map')} onSessionExpired={handleSessionExpired} />
    </Suspense>;
  }

  if (screen === 'menu' && user) {
    return <MainMenu user={user} busy={busy} error={error} onLogout={logout}
      onSaveName={saveName}
      audioVolume={audio.volume} audioMuted={audio.muted}
      onAudioVolumeChange={audio.setVolume} onAudioMutedChange={audio.setMuted}
      onOpenProfile={() => setError('')}
      onOpenHelp={() => { setError(''); setScreen('help'); }}
      onOpenCampaigns={() => { setError(''); setScreen('campaigns'); }}
      onOpenQuickBattle={() => { setError(''); setScreen('quick-battle'); }}
      onOpenMultiplayer={() => { setError(''); setScreen('multiplayer'); }}
      onOpenUnlocks={() => { setError(''); setScreen('unlocks'); }}
      onOpenStore={() => { setError(''); setScreen('store'); }}
      onOpenCharacters={() => { setError(''); setCharactersReturn('menu'); setScreen('characters'); }} />;
  }

  return (
    <main className="title-screen with-panel">
      <div className="entry-language"><LanguageSelector /></div>
      <img className="game-logo" src={assets.logo} alt="Rave Trail" />
      {screen === 'auth' && (
        <section className="panel" aria-labelledby="auth-title">
          <h1 id="auth-title">{t(mode === 'login' ? 'Continue sua jornada' : 'Comece sua jornada')}</h1>
          <p>{t(mode === 'login' ? 'Entre na sua conta Rave Trail.' : 'Crie sua conta com e-mail e senha.')}</p>
          <form onSubmit={authenticate} aria-busy={busy}>
            <fieldset disabled={busy}>
              <label htmlFor="email">{t('E-mail')}</label>
              <input id="email" name="email" type="email" autoComplete="email" maxLength={254}
                required value={email} onChange={(event) => setEmail(event.target.value)} />
              <label htmlFor="password">{t('Senha')}</label>
              <input id="password" name="password" type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                minLength={mode === 'register' ? 10 : 1} maxLength={128} required value={password}
                aria-describedby={mode === 'register' ? 'password-help' : undefined}
                onChange={(event) => setPassword(event.target.value)} />
              {mode === 'register' && <small id="password-help">{t('Use de 10 a 128 caracteres.')}</small>}
              <button type="submit" className="fantasy-button compact">{t(busy ? 'Aguarde…' : mode === 'login' ? 'Entrar' : 'Criar conta')}</button>
            </fieldset>
          </form>
          <button className="text-button" disabled={busy} onClick={() => {
            setMode(mode === 'login' ? 'register' : 'login');
            setPassword('');
            setError('');
          }}>{t(mode === 'login' ? 'Ainda não tem conta? Criar conta' : 'Já tem conta? Entrar')}</button>
          <button className="text-button" disabled={busy} onClick={() => { setError(''); setScreen('title'); }}>{t('Voltar')}</button>
        </section>
      )}
      {error && <p className="feedback" role="alert">{text(error)}</p>}
    </main>
  );
}
