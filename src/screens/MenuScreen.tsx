import { CalendarDays, Map as MapIcon, Pencil, Play, Settings, ShieldCheck, Star, Trophy } from 'lucide-react';
import BrandMark from '../components/BrandMark';
import LockGlyph from '../components/LockGlyph';
import { completedPackLevels, currentLevelInfo, getPackLevelCount } from '../ui/levelInfo';
import { getDailySnapshot } from '../game/dailyProgress';
import { getPlayerRank } from '../game/playerRank';
import { PACK_KINDS, PACK_LABELS, type PackKind } from '../game/packs';
import { activePackOf, packSlot } from '../game/session';
import type { GameSessionApi } from '../hooks/useGameSession';

interface MenuScreenProps {
  game: GameSessionApi;
  /** Today's date key from App; it changes at midnight while the app is open. */
  today?: string;
  onPlay: () => void;
  onLevelMap: (pack: PackKind) => void;
  onRecords: () => void;
  onSettings: () => void;
  onEditName: () => void;
}

const PACK_BLURB: Record<PackKind, string> = {
  classic: 'Sakin başlangıçtan usta tahtalara.',
  flow: 'Kilitli tüpler: anahtar rengi tamamla, kilidi aç.',
};

const MenuScreen = ({ game, today, onPlay, onLevelMap, onRecords, onSettings, onEditName }: MenuScreenProps) => {
  const { save } = game;
  const pack = activePackOf(save);
  const info = currentLevelInfo(save);
  const daily = getDailySnapshot(save.daily, today);
  // Ranks follow unique solved classic levels (not the unlock frontier), whichever pack is being played.
  const playerRank = getPlayerRank(completedPackLevels(save, 'classic'));
  const starsOf = (kind: PackKind) => Object.values(packSlot(save, kind).levelRecords).reduce((sum, record) => sum + record.bestStars, 0);
  const totalStars = starsOf('classic') + starsOf('flow');

  const playPack = (kind: PackKind) => {
    if (kind !== pack) game.switchPack(kind);
    onPlay();
  };

  return (
    <div className="menu-screen">
      <header className="menu-header">
        <div className="brand">
          <BrandMark size={48} />
          <div>
            <h1>Renk Akışı</h1>
            <p>Sakin bir renk bulmacası</p>
          </div>
        </div>
        <div className="menu-header-actions">
          <button type="button" className="icon-button" onClick={onRecords} aria-label="Kişisel rekorlar">
            <Trophy size={20} />
          </button>
          <button type="button" className="icon-button" onClick={onSettings} aria-label="Ayarlar">
            <Settings size={20} />
          </button>
        </div>
      </header>

      <section className="continue-card" aria-labelledby="continue-title">
        <span className="eyebrow">Kaldığın yer · {PACK_LABELS[pack]}</span>
        <h2 id="continue-title">Seviye {save.currentLevel}</h2>
        <p>
          {info ? (
            <>
              {`${info.tierLabel.replace(`${PACK_LABELS.flow} · `, '')} · ${info.colors} renk${info.lockedTubes ? ` · ${info.lockedTubes} kilitli tüp` : ''} · 3`}
              <Star className="inline-star" fill="currentColor" aria-hidden="true" />
              <span className="sr-only"> yıldız</span> için ≤ {info.stars.three} hamle
            </>
          ) : (
            'Bu paketin tüm seviyeleri açık.'
          )}
        </p>
        <button type="button" className="button-primary play-button" onClick={onPlay}>
          <Play size={22} fill="currentColor" aria-hidden="true" /> Oynamaya devam et
        </button>
      </section>

      <section className="pack-list" aria-labelledby="packs-title">
        <h2 id="packs-title" className="section-title">Paketler</h2>
        {PACK_KINDS.map((kind) => {
          const count = getPackLevelCount(kind);
          const solved = completedPackLevels(save, kind);
          const slot = packSlot(save, kind);
          const active = kind === pack;
          return (
            <article key={kind} className={`pack-card pack-${kind} ${active ? 'is-active' : ''}`}>
              <div className="pack-icon" aria-hidden="true">
                {kind === 'flow' ? <LockGlyph size={22} /> : <span className="pack-vials"><i /><i /><i /></span>}
              </div>
              <div className="pack-body">
                <div className="pack-title-row">
                  <h3>{PACK_LABELS[kind]}</h3>
                  <span className="pack-count">{count} bölüm</span>
                  {active && <span className="pack-badge">Şu an</span>}
                </div>
                <p>{PACK_BLURB[kind]}</p>
                <div className="progress" role="progressbar" aria-label={`${PACK_LABELS[kind]} ilerlemesi`} aria-valuemin={0} aria-valuemax={count} aria-valuenow={solved}>
                  <span style={{ width: `${Math.round((solved / Math.max(1, count)) * 100)}%` }} />
                </div>
                <div className="pack-stats">
                  <span>{solved}/{count} çözüldü</span>
                  <span><Star size={13} fill="currentColor" aria-hidden="true" /> {starsOf(kind)}/{count * 3}</span>
                </div>
                <div className="pack-actions">
                  <button
                    type="button"
                    className={active ? 'button-secondary' : 'button-soft'}
                    onClick={() => playPack(kind)}
                    aria-label={`${PACK_LABELS[kind]} oyna, seviye ${slot.currentLevel}`}
                  >
                    <Play size={16} aria-hidden="true" /> Seviye {slot.currentLevel}
                  </button>
                  <button type="button" className="button-ghost" onClick={() => onLevelMap(kind)} aria-label={`${PACK_LABELS[kind]} seviye haritası`}>
                    <MapIcon size={16} aria-hidden="true" /> Harita
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </section>

      <section className="stat-strip" aria-label="İlerleme özeti">
        <div>
          <span>Yıldız</span>
          <strong><Star size={15} fill="currentColor" aria-hidden="true" /> {totalStars}</strong>
        </div>
        <div className="stat-rank">
          <span>Rütbe</span>
          <strong>{playerRank.title}</strong>
          <small>
            {playerRank.nextTitle ? `${playerRank.nextTitle} için ${playerRank.remaining} seviye` : playerRank.subtitle}
          </small>
        </div>
        <div>
          <span>Seri</span>
          <strong>{daily.streak} gün</strong>
        </div>
      </section>

      <section className="daily-card" aria-labelledby="daily-title">
        <CalendarDays size={18} aria-hidden="true" />
        <div>
          <h2 id="daily-title">Günlük hedef <small>isteğe bağlı</small></h2>
          <p>Bugün {Math.min(daily.solvedToday, daily.target)}/{daily.target} farklı bölüm{daily.canClaim ? ' · ödül hazır' : ''}</p>
        </div>
        {daily.canClaim ? (
          <button type="button" className="button-soft" onClick={game.claimDaily}>Ödülü al</button>
        ) : (
          <span className="daily-state">{daily.solvedToday >= daily.target ? 'Alındı' : `${daily.target - daily.solvedToday} kaldı`}</span>
        )}
      </section>

      <footer className="menu-footer">
        <button type="button" className="player-chip" onClick={onEditName} aria-label={`Oyuncu adı: ${save.player.name}. Düzenle`}>
          <span>{save.player.name}</span>
          <Pencil size={14} aria-hidden="true" />
        </button>
        <p><ShieldCheck size={14} aria-hidden="true" /> İlerleme bu cihazda saklanır. <a href="privacy.html" target="_blank" rel="noreferrer">Gizlilik</a></p>
      </footer>
    </div>
  );
};

export default MenuScreen;
