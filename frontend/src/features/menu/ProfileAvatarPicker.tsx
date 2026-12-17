import { useEffect, useId, useRef, useState } from 'react';
import type { CharacterUnlockData } from '@game/contracts';
import { api, ApiError } from '../../api';
import { useI18n } from '../../i18n/LanguageProvider';

interface ProfileAvatarPickerProps {
  avatarId?: string;
  disabled: boolean;
  onSave: (unitId: string) => Promise<void>;
  onBusyChange: (busy: boolean) => void;
  onSessionExpired: () => void;
}

export function ProfileAvatarPicker({ avatarId, disabled, onSave, onBusyChange, onSessionExpired }: ProfileAvatarPickerProps) {
  const { t, text } = useI18n();
  const headingId = useId();
  const [options, setOptions] = useState<CharacterUnlockData | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const savingRef = useRef(false);

  useEffect(() => {
    let active = true;
    setError('');
    void api.characterUnlocks().then((data) => { if (active) setOptions(data); }).catch((cause: unknown) => {
      if (!active) return;
      if (cause instanceof ApiError && cause.status === 401) onSessionExpired();
      else setError(cause instanceof Error ? cause.message : 'Não foi possível carregar as fotos.');
    });
    return () => { active = false; };
  }, [attempt, onSessionExpired]);

  async function choose(unitId: string) {
    if (disabled || savingRef.current || unitId === avatarId) return;
    savingRef.current = true;
    setSaving(true);
    onBusyChange(true);
    setSaved(false);
    setError('');
    try { await onSave(unitId); setSaved(true); }
    catch (cause) {
      if (cause instanceof ApiError && cause.status === 401) onSessionExpired();
      else setError(cause instanceof Error ? cause.message : 'Não foi possível salvar a foto de perfil.');
    } finally {
      savingRef.current = false;
      setSaving(false);
      onBusyChange(false);
    }
  }

  const characters = options?.characters.filter((unit) => unit.unlocked);
  return <section className="profile-avatar-picker" aria-labelledby={headingId} aria-busy={saving}>
    <h3 id={headingId}>{t('Escolher foto de perfil')}</h3>
    <p className="profile-avatar-help">{t('Use o rosto de um personagem já desbloqueado no Quadro de missões.')}</p>
    {!options && !error && <p role="status">{t('Carregando fotos…')}</p>}
    {characters?.length === 0 && <p>{t('Desbloqueie personagens no Quadro de missões para escolher uma foto.')}</p>}
    {!!characters?.length && <div className="profile-avatar-grid" role="group" aria-label={t('Fotos disponíveis')}>
      {characters.map((unit) => <button key={unit.id} type="button" className="profile-avatar-option"
        aria-label={t('Usar foto de {name}', { name: text(unit.name) })} aria-pressed={avatarId === unit.id}
        disabled={disabled || saving} onClick={() => { void choose(unit.id); }}>
        <img src={unit.portrait} alt="" width="52" height="52" loading="lazy" />
        <span>{text(unit.name)}</span>
        {avatarId === unit.id && <span className="profile-avatar-selected" aria-hidden="true">✓</span>}
      </button>)}
    </div>}
    {error && <p className="feedback" role="alert">{text(error)}</p>}
    {!options && error && <button type="button" className="fantasy-button compact" disabled={disabled}
      onClick={() => { setError(''); setAttempt((value) => value + 1); }}>{t('Tentar novamente')}</button>}
    {(saving || saved) && <p className="profile-save-status" role="status">{t(saving ? 'Salvando foto…' : 'Foto de perfil salva.')}</p>}
  </section>;
}
