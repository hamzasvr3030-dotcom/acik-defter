// Tema: tüm renk ve ölçüler replica/design/tokens.json dosyasından gelir.

import { createContext, useContext } from 'react';
import { TextStyle } from 'react-native';
import tokens from '../replica/design/tokens.json';
import type { Settings } from './lib/model';

type DesignKey = keyof typeof tokens.color.design;
type TypeKey = keyof typeof tokens.type;

export const DESIGNS: { id: DesignKey; name: string }[] = [
  { id: 'defter', name: 'Defter' },
  { id: 'kum', name: 'Kum' },
  { id: 'kar', name: 'Kar' },
  { id: 'orman', name: 'Orman' },
  { id: 'lavanta', name: 'Lavanta' },
  { id: 'deniz', name: 'Deniz' },
  { id: 'gul', name: 'Gül' },
  { id: 'kehribar', name: 'Kehribar' },
  { id: 'zeytin', name: 'Zeytin' },
  { id: 'murdum', name: 'Mürdüm' },
  { id: 'grafit', name: 'Grafit' },
];

export const FONTS: { id: Settings['fontId']; name: string }[] = [
  { id: 'sans', name: 'Inter (düz)' },
  { id: 'serif', name: 'Tırnaklı' },
  { id: 'mono', name: 'Daktilo' },
];

export const FONT_SCALES: { value: number; name: string }[] = [
  { value: 0.9, name: 'Küçük' },
  { value: 1, name: 'Normal' },
  { value: 1.15, name: 'Büyük' },
  { value: 1.3, name: 'Çok büyük' },
];

export interface Theme {
  dark: boolean;
  c: {
    bg: string; surface: string; raised: string; border: string; borderInput: string;
    text: string; muted: string; accent: string; onAccent: string;
    danger: string; success: string; overlay: string;
    /** Terrakota: bugün, şimdiki saat, önemli günler. */
    terra: string;
  };
  space: number[];
  radius: typeof tokens.radius;
  size: typeof tokens.size;
  motion: typeof tokens.motion;
  fontFamily: string | undefined;
  /** Kayıt metinleri için defter yazı tipi. */
  hand: string | undefined;
  scale: number;
  paper: Settings['paper'];
}

export function designColors(id: string, dark: boolean) {
  const d = tokens.color.design[(id in tokens.color.design ? id : 'kum') as DesignKey];
  return dark
    ? { bg: tokens.color.dark.bg, surface: tokens.color.dark.surface, accent: d['accent-dark'] }
    : { bg: d.bg, surface: d.surface, accent: d.accent };
}

export function makeTheme(settings: Settings, systemDark: boolean): Theme {
  const dark = settings.theme === 'dark' || (settings.theme === 'system' && systemDark);
  const d = tokens.color.design[
    (settings.designId in tokens.color.design ? settings.designId : 'kum') as DesignKey
  ];
  const L = tokens.color.light;
  const D = tokens.color.dark;
  return {
    dark,
    c: dark
      ? {
          bg: D.bg, surface: D.surface, raised: D.raised, border: D.border,
          borderInput: D['border-input'], text: D.text, muted: D['text-muted'],
          accent: d['accent-dark'], onAccent: D['on-accent'],
          danger: D.danger, success: D.success, overlay: tokens.overlay, terra: tokens.color.terra.dark,
        }
      : {
          bg: settings.paperTone === 'white' ? '#ffffff' : d.bg, surface: d.surface, raised: L.raised, border: d.border,
          borderInput: L['border-input'], text: settings.designId === 'defter' ? tokens.color.ink : L.text, muted: L['text-muted'],
          accent: d.accent, onAccent: L['on-accent'],
          danger: L.danger, success: L.success, overlay: tokens.overlay, terra: tokens.color.terra.light,
        },
    space: tokens.space,
    radius: tokens.radius,
    size: tokens.size,
    motion: tokens.motion,
    fontFamily:
      settings.fontId === 'serif' ? tokens.font.serif
        : settings.fontId === 'mono' ? tokens.font.mono : 'inter',
    hand: settings.handFont ? 'gelasio'
      : settings.fontId === 'serif' ? tokens.font.serif : settings.fontId === 'mono' ? tokens.font.mono : 'inter',
    scale: settings.fontScale,
    paper: settings.paper,
  };
}

/** Yazı stili: belirteçteki ölçü, kullanıcının yazı boyutu ayarıyla çarpılır. */
export function tx(t: Theme, key: TypeKey, color?: string): TextStyle {
  const s = tokens.type[key];
  return {
    fontSize: Math.round(s.size * t.scale),
    lineHeight: Math.round(s.line * t.scale),
    fontWeight: String(s.weight) as TextStyle['fontWeight'],
    fontFamily: t.fontFamily,
    color: color ?? t.c.text,
  };
}

export const ThemeContext = createContext<Theme>(null as unknown as Theme);
export const useTheme = () => useContext(ThemeContext);
