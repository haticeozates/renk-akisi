import type { CSSProperties } from 'react';
import { Gift, Map as MapIcon, RotateCcw, Sparkles, Star } from 'lucide-react';
import ModalShell from './ModalShell';
import type { CompletionSummary, LevelRecord } from '../game/saveData';
import { PACK_LABELS, type PackKind } from '../game/packs';
import { formatReward, rewardHasValue } from '../ui/format';

interface SolvedModalProps {
  summary: CompletionSummary | null;
  moves: number;
  pack: PackKind;
  /** The level's record after this finish (best and best unassisted). */
  record: LevelRecord | undefined;
  onNext: () => void;
  onReplay: () => void;
  onLevelMap: () => void;
}

const assistText = (summary: CompletionSummary) => {
  if (!summary.assists || !summary.assisted) return 'Yardımsız çözüm';
  const parts = [
    summary.assists.hints ? `${summary.assists.hints} ipucu` : '',
    summary.assists.undos ? `${summary.assists.undos} geri alma` : '',
    summary.assists.tubes ? `${summary.assists.tubes} ek tüp` : '',
  ].filter(Boolean);
  return `Yardımlı çözüm: ${parts.join(', ')}`;
};

const SolvedModal = ({ summary, moves, pack, record, onNext, onReplay, onLevelMap }: SolvedModalProps) => {
  const stars = summary?.stars ?? 1;
  const title = summary?.packComplete ? `${PACK_LABELS[pack]} paketi tamam!` : 'Seviye tamam!';
  // Solving the last level is not the same as solving the whole pack.
  const missing = !summary?.packComplete && summary?.lastLevel ? summary.missingLevels ?? [] : [];
  return (
    <ModalShell className="solved-card" title={title} icon={<Sparkles size={28} />}>
      <div className="solved-burst" aria-hidden="true">
        {Array.from({ length: 10 }, (_, index) => <i key={index} style={{ '--i': index } as CSSProperties} />)}
      </div>
      <div className="solved-stars" role="img" aria-label={`${stars} yıldız`}>
        {[1, 2, 3].map(index => (
          <span key={index} className={`solved-star ${index <= stars ? 'is-earned' : ''}`} style={{ '--i': index } as CSSProperties}>
            <Star size={index === 2 ? 46 : 36} fill="currentColor" />
          </span>
        ))}
      </div>
      {summary?.packComplete && (
        <p>Paketin bütün seviyelerini çözdün. İstediğin seviyeyi yeniden oynayıp yıldızlarını geliştirebilirsin.</p>
      )}
      {missing.length > 0 && (
        <p>
          Paketin son seviyesini çözdün. Paketi tamamlamak için {missing.length} seviye kaldı
          {missing.length <= 5 ? ` (Seviye ${missing.join(', ')})` : ` (ilki: Seviye ${missing[0]})`}.
        </p>
      )}
      <dl className="solved-stats">
        <div>
          <dt>Hamle</dt>
          <dd>{summary?.moves ?? moves}</dd>
        </div>
        <div>
          <dt>En iyi</dt>
          <dd>{record?.bestMoves ?? summary?.bestMoves ?? moves}</dd>
        </div>
        <div>
          <dt>Yardımsız en iyi</dt>
          <dd>{record?.bestUnassistedMoves ?? '–'}</dd>
        </div>
      </dl>
      {summary && (
        <div className="solved-badges">
          {summary.isRecord && <span className="badge badge-record">Yeni kişisel rekor</span>}
          {summary.isUnassistedRecord && <span className="badge badge-record">Yardımsız rekor</span>}
          <span className={`badge ${summary.assisted ? 'badge-muted' : ''}`}>{assistText(summary)}</span>
        </div>
      )}
      {summary && rewardHasValue(summary.reward) && (
        <p className="solved-reward"><Gift size={16} aria-hidden="true" /> Ödül: {formatReward(summary.reward)}</p>
      )}
      <div className="solved-actions">
        <button type="button" className="button-primary" onClick={onNext} data-autofocus>
          {summary?.packComplete || summary?.lastLevel ? 'Seviye haritası' : 'Sonraki seviye'}
        </button>
        <div className="solved-secondary">
          <button type="button" className="button-ghost" onClick={onReplay}>
            <RotateCcw size={16} aria-hidden="true" /> Tekrar oyna
          </button>
          <button type="button" className="button-ghost" onClick={onLevelMap}>
            <MapIcon size={16} aria-hidden="true" /> Harita
          </button>
        </div>
      </div>
    </ModalShell>
  );
};

export default SolvedModal;
