import { useId } from 'react';
import { useI18n } from './LanguageProvider';
import { assets } from '../assets';

const languages = [
  { locale: 'pt-BR', label: 'Português', flag: assets.brazilFlag },
  { locale: 'en', label: 'English', flag: assets.usFlag },
] as const;

export function LanguageSelector({ details = false }: { details?: boolean }) {
  const id = useId();
  const { t, locale, setPreference } = useI18n();
  return <div className="language-selector">
    <div className="language-flags" role="group" aria-label={t('Idioma')} aria-describedby={details ? `${id}-help` : undefined}>
      {languages.map((language) => <button key={language.locale} type="button" className="language-flag"
        lang={language.locale} aria-label={language.label} title={language.label} aria-pressed={locale === language.locale}
        onClick={() => setPreference(language.locale)}>
        <img src={language.flag} width="36" height="24" alt="" />
      </button>)}
    </div>
    {details && <p id={`${id}-help`}>{t('Idioma atual: {language}. Sua escolha é salva neste navegador.', { language: locale === 'en' ? 'English' : 'Português' })}</p>}
  </div>;
}
