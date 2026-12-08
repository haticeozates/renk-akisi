import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import SettingsModal from '../components/SettingsModal';
import { DEFAULT_PREFERENCES } from './preferences';

const render = (systemReducedMotion: boolean, reduceMotion = false) => renderToStaticMarkup(createElement(SettingsModal, {
  sensory: { sound: true, haptics: true },
  prefs: { ...DEFAULT_PREFERENCES, reduceMotion },
  palette: 'vivid',
  systemReducedMotion,
  onSensory: () => undefined,
  onPrefs: () => undefined,
  onPalette: () => undefined,
  onClose: () => undefined,
}));

/** The markup of the switch whose title is `title`. */
const switchFor = (html: string, title: string) => {
  const rows = html.split('<button').filter(part => part.includes('role="switch"'));
  return rows.find(row => row.includes(`<strong>${title}</strong>`)) ?? '';
};

describe('Faz 6 settings', () => {
  it('names the symbol setting "Sembollü görünüm"', () => {
    const html = render(false);
    expect(html).toContain('<strong>Sembollü görünüm</strong>');
    expect(html).toContain('Renkleri şekillerle de ayırt et.');
    expect(html).not.toContain('Renk körlüğü sembolleri');
  });

  it('keeps colour mode and symbols as separate controls', () => {
    const html = render(false);
    expect(html).toContain('role="radiogroup" aria-label="Renk modu"');
    expect(switchFor(html, 'Sembollü görünüm')).toContain('aria-checked="false"');
  });

  it('the reduce-motion switch works normally when the device does not reduce motion', () => {
    const row = switchFor(render(false), 'Hareketi azalt');
    expect(row).toContain('aria-checked="false"');
    expect(row).not.toContain('aria-disabled');
  });

  it('shows the device setting as on and not changeable, instead of a switch that seems to do nothing', () => {
    const row = switchFor(render(true), 'Hareketi azalt');
    expect(row).toContain('aria-checked="true"');
    expect(row).toContain('aria-disabled="true"');
    expect(row).toContain('cihaz ayarlarını kullan');
  });
});
