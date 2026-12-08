import { useEffect, useRef } from 'react';
import { Crosshair, Map as MapIcon, Star } from 'lucide-react';
import ModalShell from './ModalShell';
import StarRow from './StarRow';
import LockGlyph from './LockGlyph';
import type { LevelNode } from '../game/levelProgress';
import { PACK_KINDS, PACK_LABELS, type PackKind } from '../game/packs';
import type { LevelTier } from '../game/levelPack';

export interface LevelMapSection {
  tier: LevelTier;
  label: string;
  nodes: LevelNode[];
}

interface LevelMapModalProps {
  pack: PackKind;
  activePack: PackKind;
  sections: LevelMapSection[];
  solved: number;
  total: number;
  stars: number;
  currentLevel: number;
  onPack: (pack: PackKind) => void;
  onOpen: (level: number) => void;
  onClose: () => void;
}

const STATUS_TEXT: Record<LevelNode['status'], string> = {
  complete: 'tamamlandı',
  current: 'şu anki seviye',
  open: 'açık',
  locked: 'kilitli',
};

/** Every level of a pack, grouped by tier, with a jump back to the current one. */
const LevelMapModal = ({ pack, activePack, sections, solved, total, stars, currentLevel, onPack, onOpen, onClose }: LevelMapModalProps) => {
  const listRef = useRef<HTMLDivElement | null>(null);

  const scrollToCurrent = (behavior: ScrollBehavior) => {
    const node = listRef.current?.querySelector<HTMLElement>('[data-current="true"]');
    if (!node || !listRef.current) return;
    const list = listRef.current;
    // Measure against the list itself (offsetTop would count from the modal card).
    const offset = node.getBoundingClientRect().top - list.getBoundingClientRect().top + list.scrollTop;
    list.scrollTo({ top: Math.max(0, offset - list.clientHeight / 2 + node.clientHeight / 2), behavior });
  };

  useEffect(() => {
    scrollToCurrent('auto');
  }, [pack]);

  return (
    <ModalShell className="map-card" title="Seviye Haritası" icon={<MapIcon size={26} />} onClose={onClose}>
      <div className="segmented" role="tablist" aria-label="Paket">
        {PACK_KINDS.map(kind => (
          <button
            key={kind}
            type="button"
            role="tab"
            aria-selected={kind === pack}
            className={kind === pack ? 'is-active' : ''}
            onClick={() => onPack(kind)}
          >
            {PACK_LABELS[kind]}
          </button>
        ))}
      </div>
      <div className="map-summary">
        <span>{solved}/{total} çözüldü</span>
        <span><Star size={13} fill="currentColor" aria-hidden="true" /> {stars}/{total * 3}</span>
        <button type="button" className="button-ghost map-jump" onClick={() => scrollToCurrent('smooth')}>
          <Crosshair size={15} aria-hidden="true" /> Mevcut bölüm ({currentLevel})
        </button>
      </div>
      <div className="map-legend" aria-hidden="true">
        <span><i className="legend-dot is-complete" /> Tamam</span>
        <span><i className="legend-dot is-current" /> Şu an</span>
        <span><i className="legend-dot is-open" /> Açık</span>
        <span><i className="legend-dot is-locked" /> Kilitli</span>
      </div>
      <div className="map-list" ref={listRef}>
        {sections.map(section => (
          <section key={`${section.tier}-${section.nodes[0]?.level}`} className="map-section" aria-label={`${section.label}, seviye ${section.nodes[0]?.level}–${section.nodes.at(-1)?.level}`}>
            <h3>{section.label} <small>{section.nodes[0]?.level}–{section.nodes.at(-1)?.level}</small></h3>
            <div className="map-grid">
              {section.nodes.map(node => (
                <button
                  key={node.level}
                  type="button"
                  className={`map-node is-${node.status}`}
                  data-current={node.status === 'current' || undefined}
                  onClick={() => onOpen(node.level)}
                  disabled={node.status === 'locked'}
                  aria-current={node.status === 'current' ? 'step' : undefined}
                  aria-label={`Seviye ${node.level}, ${STATUS_TEXT[node.status]}${node.stars ? `, ${node.stars} yıldız` : ''}`}
                >
                  <strong>{node.status === 'locked' && <LockGlyph size={11} />}{node.level}</strong>
                  <span className="map-node-stars" aria-hidden="true"><StarRow stars={node.stars} size={9} /></span>
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>
      {pack !== activePack && (
        <p className="map-note">Bir seviye seçersen {PACK_LABELS[pack]} paketine geçilir; {PACK_LABELS[activePack]} ilerlemen olduğu gibi kalır.</p>
      )}
    </ModalShell>
  );
};

export default LevelMapModal;
