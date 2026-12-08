import type { ReactNode } from 'react';
import { Accessibility, Music, Palette, Settings, Shapes, Vibrate, Volume2 } from 'lucide-react';
import ModalShell from './ModalShell';
import type { SensorySettings } from '../game/sensorySettings';
import type { Preferences } from '../game/preferences';
import type { PaletteMode } from '../game/paletteMode';

interface SettingsModalProps {
  sensory: SensorySettings;
  prefs: Preferences;
  palette: PaletteMode;
  systemReducedMotion: boolean;
  onSensory: (key: keyof SensorySettings) => void;
  onPrefs: (patch: Partial<Preferences>) => void;
  onPalette: (palette: PaletteMode) => void;
  onClose: () => void;
}

interface SwitchRowProps {
  icon: ReactNode;
  title: string;
  detail: string;
  checked: boolean;
  /** Shown as set and not changeable here (a device setting decides it). */
  locked?: boolean;
  onChange: () => void;
}

const SwitchRow = ({ icon, title, detail, checked, locked = false, onChange }: SwitchRowProps) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-disabled={locked || undefined}
    className={`switch-row${locked ? ' is-locked' : ''}`}
    onClick={locked ? undefined : onChange}
  >
    <span className="switch-icon" aria-hidden="true">{icon}</span>
    <span className="switch-text">
      <strong>{title}</strong>
      <small>{detail}</small>
    </span>
    <span className="switch-track" aria-hidden="true"><span /></span>
  </button>
);

const SettingsModal = ({ sensory, prefs, palette, systemReducedMotion, onSensory, onPrefs, onPalette, onClose }: SettingsModalProps) => (
  <ModalShell className="settings-card" title="Ayarlar" icon={<Settings size={26} />} onClose={onClose}>
    <h3 className="settings-group">Ses ve titreşim</h3>
    <SwitchRow icon={<Volume2 size={19} />} title="Ses efektleri" detail="Seçme, dökme, kilit ve bitiş sesleri" checked={sensory.sound} onChange={() => onSensory('sound')} />
    <SwitchRow icon={<Music size={19} />} title="Müzik" detail="Sakin arka plan müziği" checked={prefs.music} onChange={() => onPrefs({ music: !prefs.music })} />
    <SwitchRow icon={<Vibrate size={19} />} title="Titreşim" detail="Destekleyen cihazlarda kısa titreşim" checked={sensory.haptics} onChange={() => onSensory('haptics')} />

    <h3 className="settings-group">Görünüm ve erişilebilirlik</h3>
    <div className="setting-palette">
      <span className="switch-icon" aria-hidden="true"><Palette size={19} /></span>
      <span className="switch-text"><strong>Renk modu</strong><small>Sıvı renklerinin tonu</small></span>
      <div className="segmented segmented-small" role="radiogroup" aria-label="Renk modu">
        {(['vivid', 'pastel'] as const).map(mode => (
          <button key={mode} type="button" role="radio" aria-checked={palette === mode} className={palette === mode ? 'is-active' : ''} onClick={() => onPalette(mode)}>
            {mode === 'vivid' ? 'Canlı' : 'Pastel'}
          </button>
        ))}
      </div>
    </div>
    <SwitchRow
      icon={<Shapes size={19} />}
      title="Sembollü görünüm"
      detail="Renkleri şekillerle de ayırt et."
      checked={prefs.symbols}
      onChange={() => onPrefs({ symbols: !prefs.symbols })}
    />
    <SwitchRow
      icon={<Accessibility size={19} />}
      title="Hareketi azalt"
      detail={systemReducedMotion
        ? 'Cihazının hareket azaltma ayarı açık; kapatmak için cihaz ayarlarını kullan.'
        : 'Eğilme, akış ve parlamalar sadeleşir'}
      checked={prefs.reduceMotion || systemReducedMotion}
      locked={systemReducedMotion}
      onChange={() => onPrefs({ reduceMotion: !prefs.reduceMotion })}
    />
  </ModalShell>
);

export default SettingsModal;
