import { useCallback, useEffect, useRef, useState } from 'react';
import SolvedModal from './components/SolvedModal';
import LevelMapModal from './components/LevelMapModal';
import NameEditorModal from './components/NameEditorModal';
import RecordsModal from './components/RecordsModal';
import SettingsModal from './components/SettingsModal';
import MenuScreen from './screens/MenuScreen';
import GameScreen from './screens/GameScreen';
import { useGameSession } from './hooks/useGameSession';
import { getLevelMap } from './ui/levelMap';
import { activePackOf, packSlot } from './game/session';
import { shouldReduceMotion } from './game/preferences';
import { resumeAudio, setPageAudioSuspended, startMusic, stopMusic } from './game/sensoryFeedback';
import { createTodayKey, msUntilNextDay } from './game/dailyProgress';
import { SAVE_STATUS_MESSAGES } from './game/saveGuard';
import type { PackKind } from './game/packs';
import type { SensorySettings } from './game/sensorySettings';

type Dialog =
  | { kind: 'none' }
  | { kind: 'levelMap'; pack: PackKind }
  | { kind: 'name' }
  | { kind: 'records' }
  | { kind: 'settings' };

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

const useSystemReducedMotion = () => {
  const [reduced, setReduced] = useState(() => typeof window !== 'undefined' && window.matchMedia?.(REDUCED_MOTION_QUERY).matches);
  useEffect(() => {
    const query = window.matchMedia?.(REDUCED_MOTION_QUERY);
    if (!query) return undefined;
    const onChange = () => setReduced(query.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);
  return Boolean(reduced);
};

/** Today's date key; changes at local midnight and when the app comes back to the front. */
const useToday = () => {
  const [today, setToday] = useState(() => createTodayKey());
  useEffect(() => {
    let timer = 0;
    const refresh = () => {
      setToday(createTodayKey());
      window.clearTimeout(timer);
      timer = window.setTimeout(refresh, msUntilNextDay() + 500);
    };
    const onVisible = () => {
      if (!document.hidden) refresh();
    };
    refresh();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);
  return today;
};

/** Pause after the last pour before the level-finished window opens. */
const SOLVED_DELAY_MS = 320;

const App = () => {
  const game = useGameSession();
  const [dialog, setDialog] = useState<Dialog>({ kind: 'none' });
  const { save, session, prefs } = game;
  const screenMode = save.settings.screen;
  const pack = activePackOf(save);
  const systemReducedMotion = useSystemReducedMotion();
  const reduceMotion = shouldReduceMotion(prefs, systemReducedMotion);
  const closeDialog = () => setDialog({ kind: 'none' });
  const today = useToday();
  const [boardAnimating, setBoardAnimating] = useState(false);
  const onAnimatingChange = useCallback((animating: boolean) => setBoardAnimating(animating), []);
  const [solvedVisible, setSolvedVisible] = useState(false);
  const solved = Boolean(session?.completed);

  // The level-finished window opens only after the last pour has played.
  useEffect(() => {
    if (!solved || screenMode !== 'playing') {
      setSolvedVisible(false);
      return undefined;
    }
    if (boardAnimating) return undefined;
    const timer = window.setTimeout(() => setSolvedVisible(true), reduceMotion ? 0 : SOLVED_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [solved, boardAnimating, screenMode, reduceMotion]);

  // Optional music: follows its switch, stops in the background, resumes when back.
  useEffect(() => {
    if (prefs.music && !document.hidden) startMusic();
    else stopMusic();
  }, [prefs.music]);

  // Mounted once; the music switch is read through a ref.
  const musicRef = useRef(prefs.music);
  musicRef.current = prefs.music;
  useEffect(() => {
    const onVisibility = () => {
      setPageAudioSuspended(document.hidden);
      if (!document.hidden && musicRef.current) startMusic();
    };
    const onPageHide = () => setPageAudioSuspended(true);
    // Browsers start audio only after a user gesture.
    const onGesture = () => {
      resumeAudio();
      if (musicRef.current) startMusic();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('pageshow', onVisibility);
    window.addEventListener('pointerdown', onGesture);
    window.addEventListener('keydown', onGesture);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('pageshow', onVisibility);
      window.removeEventListener('pointerdown', onGesture);
      window.removeEventListener('keydown', onGesture);
    };
  }, []);

  const setScreen = (screen: 'menu' | 'playing') => {
    game.updateSettings({ screen });
    window.requestAnimationFrame(() => window.scrollTo({ top: 0 }));
  };

  const toggleSensory = (key: keyof SensorySettings) => {
    game.updateSettings({ sensory: { ...save.settings.sensory, [key]: !save.settings.sensory[key] } });
  };

  const openLevel = (target: PackKind, level: number) => {
    if (target !== activePackOf(game.save)) game.switchPack(target);
    if (game.goToLevel(level)) {
      closeDialog();
      setScreen('playing');
    }
  };

  const mapPack = dialog.kind === 'levelMap' ? dialog.pack : pack;
  const map = dialog.kind === 'levelMap' ? getLevelMap(save, mapPack) : null;

  return (
    <main
      className={[
        'app-shell',
        `palette-${save.settings.palette}`,
        `screen-${screenMode}`,
        reduceMotion ? 'reduce-motion' : '',
        prefs.symbols ? 'show-symbols' : '',
      ].filter(Boolean).join(' ')}
    >
      {game.saveStatus !== 'ok' && (
        <p className="save-warning" role="alert">{SAVE_STATUS_MESSAGES[game.saveStatus]}</p>
      )}
      {screenMode === 'menu' ? (
        <MenuScreen
          game={game}
          today={today}
          onPlay={() => setScreen('playing')}
          onLevelMap={target => setDialog({ kind: 'levelMap', pack: target })}
          onRecords={() => setDialog({ kind: 'records' })}
          onSettings={() => setDialog({ kind: 'settings' })}
          onEditName={() => setDialog({ kind: 'name' })}
        />
      ) : (
        <GameScreen
          game={game}
          reduceMotion={reduceMotion}
          onAnimatingChange={onAnimatingChange}
          onLevelMap={() => setDialog({ kind: 'levelMap', pack })}
          onMenu={() => setScreen('menu')}
          onSettings={() => setDialog({ kind: 'settings' })}
        />
      )}

      {session?.completed && solvedVisible && screenMode === 'playing' && dialog.kind === 'none' && (
        <SolvedModal
          summary={session.lastCompletion}
          moves={session.moves}
          pack={pack}
          record={save.levelRecords?.[String(session.level)]}
          onNext={() => {
            const result = game.nextLevel();
            if (result === 'pack-complete' || result === 'last-level') setDialog({ kind: 'levelMap', pack });
          }}
          onReplay={game.restart}
          onLevelMap={() => setDialog({ kind: 'levelMap', pack })}
        />
      )}

      {dialog.kind === 'levelMap' && map && (
        <LevelMapModal
          pack={mapPack}
          activePack={pack}
          sections={map.sections}
          solved={map.solved}
          total={map.total}
          stars={map.stars}
          currentLevel={map.currentLevel}
          onPack={target => setDialog({ kind: 'levelMap', pack: target })}
          onOpen={level => openLevel(mapPack, level)}
          onClose={closeDialog}
        />
      )}

      {dialog.kind === 'name' && (
        <NameEditorModal
          initialName={save.player.name}
          onSave={(draft) => {
            game.renamePlayer(draft);
            closeDialog();
          }}
          onClose={closeDialog}
        />
      )}

      {dialog.kind === 'records' && (
        <RecordsModal
          classicRecords={packSlot(save, 'classic').levelRecords}
          flowRecords={packSlot(save, 'flow').levelRecords}
          legacy={save.legacy ?? null}
          tutorialArchive={save.tutorialArchive ?? null}
          onClose={closeDialog}
        />
      )}

      {dialog.kind === 'settings' && (
        <SettingsModal
          sensory={save.settings.sensory}
          prefs={prefs}
          palette={save.settings.palette}
          systemReducedMotion={systemReducedMotion}
          onSensory={toggleSensory}
          onPrefs={game.updatePrefs}
          onPalette={palette => game.updateSettings({ palette })}
          onClose={closeDialog}
        />
      )}
    </main>
  );
};

export default App;
