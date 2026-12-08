export type PlayerRank = {
  title: string;
  subtitle: string;
  nextTitle: string | null;
  current: number;
  target: number | null;
  remaining: number;
  percent: number;
};

const RANKS = [
  { level: 0, title: 'Damla', subtitle: 'İlk akışını kuruyorsun.' },
  { level: 5, title: 'Akışçı', subtitle: 'Renkleri daha sakin taşıyorsun.' },
  { level: 15, title: 'Tüp Ustası', subtitle: 'Zor seviyelerde düzen kuruyorsun.' },
  { level: 30, title: 'Renk Mimarı', subtitle: 'Hamleleri birkaç adım önceden görüyorsun.' },
  { level: 60, title: 'Akış Efsanesi', subtitle: 'Tahta artık senin ritmine uyuyor.' },
];

export const getPlayerRank = (completed: number): PlayerRank => {
  const current = Math.max(0, Math.floor(completed));
  const rank = [...RANKS].reverse().find(item => current >= item.level) || RANKS[0];
  const next = RANKS.find(item => item.level > current) ?? null;

  if (!next) {
    return {
      title: rank.title,
      subtitle: rank.subtitle,
      nextTitle: null,
      current,
      target: null,
      remaining: 0,
      percent: 100,
    };
  }

  const previousLevel = rank.level;
  const span = Math.max(1, next.level - previousLevel);
  const progress = Math.max(0, current - previousLevel);

  return {
    title: rank.title,
    subtitle: rank.subtitle,
    nextTitle: next.title,
    current,
    target: next.level,
    remaining: next.level - current,
    percent: Math.min(100, Math.round((progress / span) * 100)),
  };
};
