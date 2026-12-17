import type { FormEvent } from 'react';
import { assets } from '../assets';
import { useI18n } from '../i18n/LanguageProvider';
import { LanguageSelector } from '../i18n/LanguageSelector';

export function AuthScreen({ mode = 'login', email = '', password = '', busy = false, checking = false, error = '',
  onSubmit, onEmailChange, onPasswordChange, onModeChange, onRetry }: {
  mode?: 'login' | 'register'; email?: string; password?: string; busy?: boolean; checking?: boolean; error?: string;
  onSubmit?: (event: FormEvent<HTMLFormElement>) => void;
  onEmailChange?: (email: string) => void; onPasswordChange?: (password: string) => void;
  onModeChange?: () => void; onRetry?: () => void;
}) {
  const { t, text } = useI18n();
  const disabled = busy || checking;
  return <main className="title-screen with-panel">
    <div className="entry-language"><LanguageSelector /></div>
    <img className="game-logo" src={assets.logo} alt="Rave Trail" width="772" height="518" fetchPriority="high" />
    <section className="panel" aria-labelledby="auth-title">
      <h1 id="auth-title">{t(mode === 'login' ? 'Continue sua jornada' : 'Comece sua jornada')}</h1>
      <p>{t(mode === 'login' ? 'Entre na sua conta Rave Trail.' : 'Crie sua conta com e-mail e senha.')}</p>
      <form onSubmit={onSubmit} aria-busy={disabled}>
        <fieldset disabled={disabled}>
          <label htmlFor="email">{t('E-mail')}</label>
          <input id="email" name="email" type="email" autoComplete="email" maxLength={254}
            required value={email} onChange={(event) => onEmailChange?.(event.target.value)} />
          <label htmlFor="password">{t('Senha')}</label>
          <input id="password" name="password" type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            minLength={mode === 'register' ? 10 : 1} maxLength={128} required value={password}
            aria-describedby={mode === 'register' ? 'password-help' : undefined}
            onChange={(event) => onPasswordChange?.(event.target.value)} />
          {mode === 'register' && <small id="password-help">{t('Use de 10 a 128 caracteres.')}</small>}
          <button type="submit" className="fantasy-button compact">{t(busy ? 'Aguarde…' : mode === 'login' ? 'Entrar' : 'Criar conta')}</button>
        </fieldset>
      </form>
      <button className="text-button" disabled={disabled} onClick={onModeChange}>
        {t(mode === 'login' ? 'Ainda não tem conta? Criar conta' : 'Já tem conta? Entrar')}
      </button>
      {checking && <p role="status">{t('Carregando sessão…')}</p>}
      {onRetry && <button className="text-button" disabled={disabled} onClick={onRetry}>{t('Tentar novamente')}</button>}
    </section>
    {error && <p className="feedback" role="alert">{text(error)}</p>}
  </main>;
}
