import { assets } from '../assets';
import { GameIntroduction } from './GameIntroduction';
import { IndieRadarBadge } from './IndieRadarBadge';
import { useI18n } from '../i18n/LanguageProvider';
import { LanguageSelector } from '../i18n/LanguageSelector';
import type { AssetProgress } from '../asset-preloader';

export function TitleScreen({ checking = false, loading = false, progress, phase, onStart, onRetry, error }: {
  checking?: boolean;
  loading?: boolean;
  progress?: AssetProgress;
  phase?: string;
  onRetry?: () => void;
  onStart?: () => void;
  error?: string;
}) {
  const { t, text } = useI18n();
  const percent = progress?.total ? Math.min(99, Math.floor(progress.loaded / progress.total * 100)) : 0;
  return <main className="title-screen title-screen--landing">
    <div className="entry-language"><LanguageSelector /></div>
    <img className="game-logo" src={assets.logo} alt="Rave Trail" width="772" height="518" fetchPriority="high" />
    <GameIntroduction />
    <div className="startup-entry">
      <button className="fantasy-button" disabled={!onRetry && (checking || loading)} onClick={onRetry ?? onStart}>
        {t(onRetry ? 'Tentar novamente' : loading ? 'Carregando jogo…' : checking ? 'Carregando sessão…' : 'Começar jogo')}
      </button>
      {loading && <div className="startup-progress">
        <div className="startup-progress-heading"><span>{t('Carregamento do jogo')}</span><span>{percent}%</span></div>
        <progress aria-label={t('Carregamento do jogo')} max={100} value={percent} />
        <p role="status">{text(checking ? 'Carregando sessão…' : phase ?? 'Preparando imagens, vídeos e sons…')}</p>
      </div>}
    </div>
    {error && <p className="feedback" role="alert">{text(error)}</p>}
    <IndieRadarBadge />
  </main>;
}
