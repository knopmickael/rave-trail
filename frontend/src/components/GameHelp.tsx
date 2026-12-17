import { useEffect, useRef } from 'react';
import { AboutContent } from './AboutPage';
import { LanguageSelector } from '../i18n/LanguageSelector';
import { useI18n } from '../i18n/LanguageProvider';

export function GameHelp({ onBack }: { onBack: () => void }) {
  const { t } = useI18n();
  const container = useRef<HTMLElement>(null);
  useEffect(() => { container.current?.querySelector('h1')?.focus(); }, []);
  return <main ref={container} className="game-help-page">
    <div className="game-help-tools">
      <button className="fantasy-button compact" onClick={onBack}>{t('Voltar ao menu principal')}</button>
      <LanguageSelector />
    </div>
    <AboutContent onReturn={onBack} />
  </main>;
}
