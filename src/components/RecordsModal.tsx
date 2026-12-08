import { Trophy } from 'lucide-react';
import ModalShell from './ModalShell';
import StarRow from './StarRow';
import type { LegacyArchive, LevelRecord, TutorialArchive } from '../game/saveData';
import { getPackLevelCount, PACK_LABELS, type PackKind } from '../game/packs';

interface RecordsModalProps {
  classicRecords: Record<string, LevelRecord>;
  flowRecords: Record<string, LevelRecord>;
  legacy: LegacyArchive | null;
  tutorialArchive: TutorialArchive | null;
  onClose: () => void;
}

const PackRecords = ({ pack, records }: { pack: PackKind; records: Record<string, LevelRecord> }) => {
  const levelCount = getPackLevelCount(pack);
  const entries = Object.entries(records)
    .map(([level, record]) => ({ level: Number(level), record }))
    .filter(entry => entry.level >= 1 && entry.level <= levelCount)
    .sort((a, b) => a.level - b.level);
  const stars = entries.reduce((sum, entry) => sum + entry.record.bestStars, 0);

  return (
    <>
      <p>
        <strong>{PACK_LABELS[pack]}:</strong> {entries.length}/{levelCount} seviye tamamlandı • {stars}/{levelCount * 3} yıldız
      </p>
      {entries.length > 0 && (
        <div className="leaderboard-list">
          {entries.map(({ level, record }) => (
            <div key={level}>
              <strong>Seviye {level}</strong>
              <span className="record-stars" role="img" aria-label={`${record.bestStars} yıldız`}>
                <StarRow stars={record.bestStars} size={13} />
              </span>
              <small>
                En iyi {record.bestMoves ?? '-'} hamle • yardımsız {record.bestUnassistedMoves ?? '-'}
                {record.importedFromLegacy ? ' • eski kayıttan' : ''}
              </small>
              <b>{record.completions}×</b>
            </div>
          ))}
        </div>
      )}
    </>
  );
};

/** Personal progress on this device, per pack: completed levels, stars and per-level records. */
const RecordsModal = ({ classicRecords, flowRecords, legacy, tutorialArchive, onClose }: RecordsModalProps) => {
  const empty = Object.keys(classicRecords).length === 0 && Object.keys(flowRecords).length === 0;
  const archivedTutorials = tutorialArchive
    ? Object.keys({ ...tutorialArchive.levelRecords, ...tutorialArchive.bestMoves }).sort().join(', ')
    : '';

  return (
    <ModalShell className="records-card" title="Kişisel Rekorlar" icon={<Trophy size={26} />} onClose={onClose}>
      <p>Rekorlar bu cihazda saklanır.</p>
      {empty ? (
        <div className="leaderboard-empty">
          <strong>Henüz kayıt yok.</strong>
          <span>Bir seviye tamamladığında rekorun bu cihaza kaydedilecek.</span>
        </div>
      ) : (
        <>
          <PackRecords pack="classic" records={classicRecords} />
          <PackRecords pack="flow" records={flowRecords} />
        </>
      )}
      {tutorialArchive && (
        <div className="leaderboard-empty">
          <strong>Eski öğretici kayıtları arşivde</strong>
          <span>
            Öğretici {archivedTutorials || '3–5'} yeni ve daha sade tahtalarla değişti. Eski tahtalardaki kayıtların silinmeden
            saklanıyor; yeni tahtalar tamamlanmış sayılmaz, kilitleri açık kalır.
          </span>
        </div>
      )}
      {legacy && (
        <div className="leaderboard-empty">
          <strong>Eski ilerleme arşivde</strong>
          <span>
            Önceki sürümde {legacy.completed} seviye tamamlamıştın. O tahtalar yeni paketteki bulmacalarla aynı olmadığı
            için yeni seviyelere aktarılmadı; kayıt silinmeden saklanıyor.
          </span>
        </div>
      )}
    </ModalShell>
  );
};

export default RecordsModal;
