import { useRef, useState, type FormEvent } from 'react';
import type { User } from '@game/contracts';
import { assets } from '../../assets';
import { useI18n } from '../../i18n/LanguageProvider';
import { LanguageSelector } from '../../i18n/LanguageSelector';
import { ProfileAvatarPicker } from './ProfileAvatarPicker';
import './menu.css';

interface MainMenuProps {
  user: User;
  busy: boolean;
  error: string;
  onOpenCharacters: () => void;
  onOpenStore: () => void;
  onOpenCampaigns: () => void;
  onOpenQuickBattle: () => void;
  onOpenMultiplayer?: () => void;
  onOpenUnlocks: () => void;
  onOpenHelp: () => void;
  onOpenProfile: () => void;
  onLogout: () => Promise<void>;
  onSaveName: (name: string) => Promise<void>;
  onSaveAvatar: (unitId: string) => Promise<void>;
  onSessionExpired: () => void;
  audioVolume: number;
  audioMuted: boolean;
  onAudioVolumeChange: (volume: number) => void;
  onAudioMutedChange: (muted: boolean) => void;
}

export function MainMenu({ user, busy, error, onOpenCharacters, onOpenStore, onOpenCampaigns, onOpenQuickBattle, onOpenMultiplayer, onOpenUnlocks, onOpenHelp, onOpenProfile, onLogout, onSaveName, onSaveAvatar, onSessionExpired, audioVolume, audioMuted, onAudioVolumeChange, onAudioMutedChange }: MainMenuProps) {
  const { t, text } = useI18n();
  const profileDialog = useRef<HTMLDialogElement>(null);
  const settingsDialog = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState(user.name);
  const [saving, setSaving] = useState(false);
  const [nameError, setNameError] = useState('');
  const [saved, setSaved] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [avatarSaving, setAvatarSaving] = useState(false);
  const profileBusy = busy || saving || avatarSaving;

  function closeProfile() {
    profileDialog.current?.close();
    setProfileOpen(false);
  }

  async function saveName(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (profileBusy || !name.trim()) return;
    setSaving(true);
    setNameError('');
    setSaved(false);
    try { await onSaveName(name.trim()); setName(name.trim()); setSaved(true); }
    catch (cause) { setNameError(cause instanceof Error ? cause.message : 'Não foi possível salvar o nome.'); }
    finally { setSaving(false); }
  }

  return (
    <main className="main-menu-screen">
      <h1 className="visually-hidden">{t('Menu principal')}</h1>
      <nav className="menu-options" aria-label={t('Opções do menu principal')}>
        <img className="main-menu-logo" src={assets.logo} alt="Rave Trail" />
        <button className="menu-option" onClick={onOpenCampaigns}>{t('Campanha')}</button>
        <button className="menu-option" onClick={onOpenQuickBattle}>{t('Batalha rápida')}</button>
        <button className="menu-option" onClick={onOpenCharacters}>{t('Lista de personagens')}</button>
        <button className="menu-option" onClick={onOpenUnlocks}>{t('Quadro de missões')}</button>
        <button className="menu-option" onClick={onOpenStore}>{t('Loja')}</button>
        <button className="menu-option" disabled={!onOpenMultiplayer} onClick={onOpenMultiplayer}>{t('Multiplayer')}</button>
        <button className="menu-option" onClick={onOpenHelp}>{t('Sobre / Como jogar')}</button>
        <button className="menu-option" aria-haspopup="dialog" aria-controls="audio-settings-dialog"
          onClick={() => settingsDialog.current?.showModal()}>{t('Configurações')}</button>
      </nav>

      <button className="profile-card" aria-label={t('Abrir perfil de {name}', { name: user.name })}
        aria-haspopup="dialog" aria-controls="user-profile-dialog"
        onClick={() => { onOpenProfile(); setName(user.name); setNameError(''); setSaved(false); setProfileOpen(true); profileDialog.current?.showModal(); }}>
        <ProfilePicture avatar={user.avatar} />
        <span className="profile-card-details">
          <strong>{user.name}</strong>
          <span title={user.email}>{user.email}</span>
        </span>
      </button>

      <dialog ref={profileDialog} id="user-profile-dialog" className="profile-dialog"
        aria-labelledby="profile-title"
        onClose={() => setProfileOpen(false)}
        onCancel={(event) => { if (profileBusy) event.preventDefault(); else setProfileOpen(false); }}
        onClick={(event) => {
          if (event.target === event.currentTarget && !profileBusy) closeProfile();
        }}>
        <div className="profile-dialog-content">
          <button className="profile-close" aria-label={t('Fechar perfil')} disabled={profileBusy}
            onClick={closeProfile}>
            <span aria-hidden="true">×</span>
          </button>
          <ProfilePicture avatar={user.avatar} large />
          <h2 id="profile-title">{t('Meu perfil')}</h2>
          <dl className="profile-fields">
            <div><dt>{t('Nome atual')}</dt><dd>{user.name}</dd></div>
            <div><dt>{t('E-mail')}</dt><dd>{user.email}</dd></div>
          </dl>
          <form className="profile-name-form" onSubmit={saveName} aria-busy={saving}>
            <label htmlFor="profile-name">{t('Nome')}</label>
            <input id="profile-name" name="name" autoComplete="nickname" required maxLength={40}
              value={name} disabled={profileBusy} onChange={(event) => { setName(event.target.value); setSaved(false); }} />
            <button type="submit" className="fantasy-button compact" disabled={profileBusy || !name.trim() || name.trim() === user.name}>
              {t(saving ? 'Salvando…' : 'Salvar nome')}
            </button>
            {nameError && <p className="feedback" role="alert">{text(nameError)}</p>}
            {saved && <p className="profile-save-status" role="status">{t('Nome salvo.')}</p>}
          </form>
          {profileOpen && <ProfileAvatarPicker avatarId={user.avatar?.id} disabled={profileBusy}
            onSave={onSaveAvatar} onBusyChange={setAvatarSaving} onSessionExpired={onSessionExpired} />}
          {error && <p className="feedback" role="alert">{text(error)}</p>}
          <button className="fantasy-button compact" disabled={profileBusy} onClick={onLogout}>
            {t(busy ? 'Desconectando…' : 'Desconectar')}
          </button>
        </div>
      </dialog>

      <dialog ref={settingsDialog} id="audio-settings-dialog" className="profile-dialog settings-dialog"
        aria-labelledby="settings-title"
        onClick={(event) => {
          if (event.target === event.currentTarget) settingsDialog.current?.close();
        }}>
        <div className="profile-dialog-content">
          <button className="profile-close" aria-label={t('Fechar configurações')}
            onClick={() => settingsDialog.current?.close()}>
            <span aria-hidden="true">×</span>
          </button>
          <h2 id="settings-title">{t('Configurações')}</h2>
          <LanguageSelector details />
          <div className="audio-settings">
            <div className="audio-setting-heading">
              <label htmlFor="audio-volume">{t('Volume do áudio')}</label>
              <output htmlFor="audio-volume" aria-live="polite">
                {audioMuted ? t('Silenciado') : `${audioVolume}%`}
              </output>
            </div>
            <input id="audio-volume" type="range" min="0" max="100" step="1" value={audioVolume}
              onChange={(event) => onAudioVolumeChange(Number(event.target.value))} />
            <label className="audio-mute-toggle">
              <input type="checkbox" checked={audioMuted}
                onChange={(event) => onAudioMutedChange(event.target.checked)} />
              {t('Silenciar áudio')}
            </label>
          </div>
        </div>
      </dialog>
    </main>
  );
}

function ProfilePicture({ large = false, avatar }: { large?: boolean; avatar?: User['avatar'] }) {
  const { t } = useI18n();
  return (
    <span className={`profile-picture ${large ? 'profile-picture--large' : ''}`} role="img" aria-label={t('Foto de perfil')}>
      {avatar ? <img src={avatar.portrait} alt="" width={large ? 80 : 52} height={large ? 80 : 52} /> : <svg viewBox="0 0 64 64" fill="none" aria-hidden="true" focusable="false">
        <circle cx="32" cy="23" r="11" fill="currentColor" />
        <path d="M12 55c0-12 8-19 20-19s20 7 20 19" fill="currentColor" />
      </svg>}
    </span>
  );
}
