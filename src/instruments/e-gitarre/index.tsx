import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Play, Square, Circle, Repeat, Trash2, Download, HelpCircle, X, Volume2, Music, Drum, Piano, Save, FolderOpen, Star, Check, RotateCcw, Gauge, Disc3, ListMusic, Sparkles, ChevronLeft, ChevronRight, Zap, SlidersHorizontal, Music4, AudioLines, Target, Waves, Wind, BookOpen, Leaf, Timer, Hand, FolderGit2 } from 'lucide-react';
import { noiseBuffer } from '../../audio/synthesis';
import { BLAUEN_TITLE, NOTE_NAMES, freq, isBlack } from '../../core/piano-data';
import { diatonic } from '../../notation/piano-sheet';

/* ============================== E-Gitarre: Daten ============================== */

export const GUITAR_TYPES = [
  { id: 'strat', label: 'Stratocaster-artig', desc: 'Single Coil · hell · 5-Wege-Schalter', bright: 1.35, gain: 0.85, sustain: 2.6, pickups: ['Neck', 'Neck+Mid', 'Middle', 'Mid+Bridge', 'Bridge'], shape: 'strat' },
  { id: 'lespaul', label: 'Les Paul-artig', desc: 'Humbucker · fett & warm', bright: 0.78, gain: 1.1, sustain: 3.6, pickups: ['Neck Humbucker', 'Beide', 'Bridge Humbucker'], shape: 'lp' },
  { id: 'tele', label: 'Telecaster-artig', desc: 'Twangy · knackig', bright: 1.55, gain: 0.9, sustain: 2.4, pickups: ['Neck', 'Beide', 'Bridge Twang'], shape: 'tele' },
  { id: 'sg', label: 'SG-artig', desc: 'Humbucker · bissig, dünner Korpus', bright: 1.0, gain: 1.12, sustain: 3.0, pickups: ['Neck', 'Beide', 'Bridge'], shape: 'sg' },
  { id: 'flyingv', label: 'Flying V / Metal', desc: 'Aktiv · scharf & tight', bright: 1.25, gain: 1.35, sustain: 3.2, pickups: ['Neck aktiv', 'Beide', 'Bridge aktiv'], shape: 'v' },
  { id: 'semi', label: 'Semi-Hollow Jazz', desc: 'Warm · rund · Resonanz', bright: 0.62, gain: 0.8, sustain: 3.8, pickups: ['Neck', 'Beide', 'Bridge'], shape: 'semi' },
  { id: 'seven', label: '7-Saiter Metal', desc: 'Tiefes B · modern', bright: 1.15, gain: 1.3, sustain: 3.1, pickups: ['Neck', 'Beide', 'Bridge'], shape: 'strat' },
  { id: 'bass', label: 'Bass-Modus', desc: '4 Saiten E-A-D-G · tief', bright: 0.7, gain: 1.0, sustain: 3.4, pickups: ['Neck', 'Beide', 'Bridge'], shape: 'bass' },
] as const;
export type GuitarTypeId = (typeof GUITAR_TYPES)[number]['id'];
export const guitarTypeOf = (id: string) => GUITAR_TYPES.find((t) => t.id === id) ?? GUITAR_TYPES[0];

export const GUITAR_COLORS = [
  { id: 'sunburst', label: 'Sunburst', body: 'radial-gradient(ellipse at 42% 42%, #f7c46a 0%, #d97b2f 38%, #8a3a14 68%, #2e1206 100%)', solid: '#b85a1e' },
  { id: 'schwarz', label: 'Schwarz', body: 'radial-gradient(ellipse at 42% 38%, #4a4a54 0%, #1c1c21 55%, #060608 100%)', solid: '#17171c' },
  { id: 'rot', label: 'Rot', body: 'radial-gradient(ellipse at 42% 38%, #ff6a55 0%, #d81f12 48%, #6e0d06 100%)', solid: '#c2180c' },
  { id: 'weiss', label: 'Weiß', body: 'radial-gradient(ellipse at 42% 38%, #ffffff 0%, #f0ead8 55%, #b8ab8c 100%)', solid: '#f0ead8' },
  { id: 'blau', label: 'Blau metallic', body: 'radial-gradient(ellipse at 42% 38%, #6ab8ff 0%, #1450c8 48%, #071e52 100%)', solid: '#1450c8' },
] as const;
export type GuitarColorId = (typeof GUITAR_COLORS)[number]['id'];

/* Offene Saiten, tief -> hoch (String-Index 0 = tiefste Saite) */
export const GUITAR_TUNINGS = [
  { id: 'standard', label: 'Standard E', open: [40, 45, 50, 55, 59, 64] },
  { id: 'dropd', label: 'Drop D', open: [38, 45, 50, 55, 59, 64] },
  { id: 'eb', label: 'Eb (Halbton tiefer)', open: [39, 44, 49, 54, 58, 63] },
  { id: 'dadgad', label: 'DADGAD', open: [38, 45, 50, 55, 57, 62] },
  { id: 'openg', label: 'Open G', open: [38, 43, 50, 55, 59, 62] },
  { id: 'seven', label: '7-Saiter (tiefes B)', open: [35, 40, 45, 50, 55, 59, 64] },
  { id: 'bass', label: 'Bass E-A-D-G', open: [28, 33, 38, 43] },
] as const;
export type GuitarTuningId = (typeof GUITAR_TUNINGS)[number]['id'];
export const guitarTuningOf = (id: string) => GUITAR_TUNINGS.find((t) => t.id === id) ?? GUITAR_TUNINGS[0];
export const gStringName = (open: number[], s: number) => NOTE_NAMES[open[s] % 12] + (s === open.length - 1 && open.length > 4 ? '' : '');

/* Akkord-Bibliothek: Bünde tief->hoch, -1 = gedämpft */
export const GUITAR_CHORDS: { name: string; frets: number[]; group: string }[] = [
  { name: 'Em', frets: [0, 2, 2, 0, 0, 0], group: 'Offen' },
  { name: 'Am', frets: [-1, 0, 2, 2, 1, 0], group: 'Offen' },
  { name: 'C', frets: [-1, 3, 2, 0, 1, 0], group: 'Offen' },
  { name: 'G', frets: [3, 2, 0, 0, 0, 3], group: 'Offen' },
  { name: 'D', frets: [-1, -1, 0, 2, 3, 2], group: 'Offen' },
  { name: 'E', frets: [0, 2, 2, 1, 0, 0], group: 'Offen' },
  { name: 'A', frets: [-1, 0, 2, 2, 2, 0], group: 'Offen' },
  { name: 'Dm', frets: [-1, -1, 0, 2, 3, 1], group: 'Offen' },
  { name: 'F (Barré)', frets: [1, 3, 3, 2, 1, 1], group: 'Barré' },
  { name: 'F#m (Barré)', frets: [2, 4, 4, 2, 2, 2], group: 'Barré' },
  { name: 'Bm (Barré)', frets: [-1, 2, 4, 4, 3, 2], group: 'Barré' },
  { name: 'G (Barré)', frets: [3, 5, 5, 4, 3, 3], group: 'Barré' },
  { name: 'E5', frets: [0, 2, 2, -1, -1, -1], group: 'Powerchords' },
  { name: 'A5', frets: [-1, 0, 2, 2, -1, -1], group: 'Powerchords' },
  { name: 'D5', frets: [-1, -1, 0, 2, 3, -1], group: 'Powerchords' },
  { name: 'G5', frets: [3, 5, 5, -1, -1, -1], group: 'Powerchords' },
  { name: 'E7', frets: [0, 2, 0, 1, 0, 0], group: '7er & Farbe' },
  { name: 'A7', frets: [-1, 0, 2, 0, 2, 0], group: '7er & Farbe' },
  { name: 'D7', frets: [-1, -1, 0, 2, 1, 2], group: '7er & Farbe' },
  { name: 'G7', frets: [3, 2, 0, 0, 0, 1], group: '7er & Farbe' },
  { name: 'B7', frets: [-1, 2, 1, 2, 0, 2], group: '7er & Farbe' },
  { name: 'Cmaj7', frets: [-1, 3, 2, 0, 0, 0], group: '7er & Farbe' },
  { name: 'Am7', frets: [-1, 0, 2, 0, 1, 0], group: '7er & Farbe' },
  { name: 'Asus4', frets: [-1, 0, 2, 2, 3, 0], group: '7er & Farbe' },
  { name: 'Cadd9', frets: [-1, 3, 2, 0, 3, 3], group: '7er & Farbe' },
];

export const GUITAR_AMPS = [
  { id: 'clean', label: 'Clean', gain: 18, bass: 55, mid: 52, treble: 62, presence: 55 },
  { id: 'crunch', label: 'Crunch', gain: 52, bass: 58, mid: 60, treble: 58, presence: 52 },
  { id: 'lead', label: 'Lead / High Gain', gain: 78, bass: 54, mid: 66, treble: 62, presence: 60 },
  { id: 'metal', label: 'Metal', gain: 92, bass: 68, mid: 34, treble: 70, presence: 72 },
  { id: 'jazz', label: 'Jazz Clean', gain: 12, bass: 62, mid: 58, treble: 38, presence: 34 },
  { id: 'funk', label: 'Funk', gain: 26, bass: 50, mid: 44, treble: 76, presence: 70 },
] as const;
export type GuitarAmpId = (typeof GUITAR_AMPS)[number]['id'];

export type GuitarFxState = {
  distOn: boolean; dist: number; chorusOn: boolean; chorus: number;
  delayOn: boolean; delayMs: number; delayFb: number; delayMix: number;
  verbOn: boolean; verb: number; wahOn: boolean; wahPos: number;
  phaserOn: boolean; phaser: number; compOn: boolean; comp: number;
};
export const GUITAR_PRESETS: { name: string; amp: GuitarAmpId; gain: number; fx: Partial<GuitarFxState> }[] = [
  { name: 'Clean Funk', amp: 'funk', gain: 24, fx: { distOn: false, chorusOn: true, chorus: 35, delayOn: false, verbOn: true, verb: 22, wahOn: true, wahPos: 55, phaserOn: false, compOn: true, comp: 70 } },
  { name: 'Blues Crunch', amp: 'crunch', gain: 48, fx: { distOn: true, dist: 35, chorusOn: false, delayOn: true, delayMs: 280, delayFb: 25, delayMix: 18, verbOn: true, verb: 30, wahOn: false, phaserOn: false, compOn: false } },
  { name: 'Rock Riff', amp: 'crunch', gain: 66, fx: { distOn: true, dist: 55, chorusOn: false, delayOn: false, verbOn: true, verb: 18, wahOn: false, phaserOn: false, compOn: true, comp: 40 } },
  { name: 'Metal Rhythm', amp: 'metal', gain: 90, fx: { distOn: true, dist: 80, chorusOn: false, delayOn: false, verbOn: true, verb: 12, wahOn: false, phaserOn: false, compOn: true, comp: 65 } },
  { name: 'Shred Lead', amp: 'lead', gain: 82, fx: { distOn: true, dist: 65, chorusOn: true, chorus: 22, delayOn: true, delayMs: 340, delayFb: 38, delayMix: 26, verbOn: true, verb: 34, wahOn: false, phaserOn: false, compOn: true, comp: 55 } },
  { name: 'Ambient Delay', amp: 'clean', gain: 20, fx: { distOn: false, chorusOn: true, chorus: 55, delayOn: true, delayMs: 520, delayFb: 58, delayMix: 42, verbOn: true, verb: 68, wahOn: false, phaserOn: true, phaser: 30, compOn: true, comp: 45 } },
  { name: 'Surf Reverb', amp: 'clean', gain: 30, fx: { distOn: false, chorusOn: false, delayOn: true, delayMs: 190, delayFb: 30, delayMix: 22, verbOn: true, verb: 82, wahOn: false, phaserOn: false, compOn: false } },
];

/* Riff-Notation: "Saite-Bund" mit Saite 6=tiefes E ... 1=hohes e, Akkorde mit +,
   optional :Dauer in Beats, Technik ~ Vibrato, b Bend, x Palm Mute, / Slide, t Tapping */
export type GuitarHitNote = { s: number; fret: number };
export type GuitarHit = { notes: GuitarHitNote[]; start: number; dur: number; tech?: string };
export function parseGuitar(s: string): GuitarHit[] {
  const out: GuitarHit[] = [];
  let t = 0;
  s.trim().split(/\s+/).forEach((tok) => {
    const m = tok.match(/^([\d]-[\d]+(?:\+[\d]-[\d]+)*)(?::([\d.]+))?([~bx/t])?$/);
    if (!m) return;
    const dur = parseFloat(m[2] || '0.5');
    const tech = m[3] === '~' ? 'Vibrato' : m[3] === 'b' ? 'Bend' : m[3] === 'x' ? 'Palm Mute'
      : m[3] === '/' ? 'Slide' : m[3] === 't' ? 'Tapping' : undefined;
    out.push({
      notes: m[1].split('+').map((p) => {
        const [str, fret] = p.split('-').map((v) => parseInt(v, 10));
        return { s: 6 - str, fret };
      }),
      start: t, dur, tech,
    });
    t += dur;
  });
  return out;
}
export type GuitarSong = {
  id: string; title: string; artist: string; level: string; stars: number; bpm: number;
  keyLabel: string; amp: GuitarAmpId; preset: string; hits: GuitarHit[];
};
export const GUITAR_SONGS: GuitarSong[] = [
  { id: 'blaue-berge', title: BLAUEN_TITLE, artist: 'Traditionell · Kinderlied zum Mitsingen', level: 'Leicht', stars: 1, bpm: 120, keyLabel: 'C-Dur', amp: 'clean', preset: 'Clean Funk',
    hits: parseGuitar('2-1:1 1-0:.5 1-3:.5 1-3:.5 1-5:.5 1-3:1 1-0:.5 2-3:.5 2-1:3 2-1:.5 1-0:.5 1-3:.5 1-3:.5 1-5:.5 1-3:.5 1-0:.5 2-3:.5 1-0:.5 2-3:.5 2-1:3 1-0:.5 1-0:.5 1-1:.5 1-1:.5 1-3:.5 1-3:.5 1-5:.5 1-3:.5 1-5:.5 1-5:.5 1-3:.5 1-3:.5 1-0:.5 2-3:.5 1-0:.5 2-3:.5 2-1:3 1-3:.5 1-3:.5 1-5:.5 1-3:.5 1-0:.5 2-3:.5 1-0:.5 2-3:.5 2-1:3 1-3:.5 1-3:.5 1-5:.5 1-3:.5 1-0:.5 2-3:.5 1-0:.5 2-3:.5 2-1:3') },
  { id: 'smoke', title: 'Smoke on the Water (Riff)', artist: 'Deep Purple', level: 'Leicht', stars: 1, bpm: 112, keyLabel: 'g-Moll', amp: 'crunch', preset: 'Rock Riff',
    hits: parseGuitar('6-3+5-5:1 6-6+5-8:1 6-8+5-10:2 6-3+5-5:1 6-6+5-8:1 6-9+5-11:1 6-8+5-10:1 6-3+5-5:1 6-6+5-8:1 6-8+5-10:1 6-6+5-8:1 6-3+5-5:2 6-3+5-5:1 6-6+5-8:1 6-8+5-10:2') },
  { id: 'sevennation', title: 'Seven Nation Army (Riff)', artist: 'The White Stripes', level: 'Leicht', stars: 2, bpm: 124, keyLabel: 'E-Moll', amp: 'crunch', preset: 'Rock Riff',
    hits: parseGuitar('5-7:1 5-7:.5 5-10:.5 5-7:.5 5-5:.5 5-3:1 5-2:2 5-7:1 5-7:.5 5-10:.5 5-7:.5 5-5:.5 5-3:1 5-2:1 5-3:1 5-7:1 5-7:.5 5-10:.5 5-7:.5 5-5:.5 5-3:1 5-2:2') },
  { id: 'comeasyouare', title: 'Come As You Are (Riff)', artist: 'Nirvana', level: 'Leicht', stars: 3, bpm: 120, keyLabel: 'e-Moll', amp: 'clean', preset: 'Ambient Delay',
    hits: parseGuitar('6-0:.5 6-0:.5 6-1:.5 6-2:1 5-2:.5 5-0:.5 6-2:.5 6-1:.5 6-0:1 6-0:.5 6-0:.5 6-1:.5 6-2:1 5-2:.5 5-0:.5 4-2:.5 4-0:.5 5-2:1 6-2:.5 6-1:.5 6-0:2') },
  { id: 'sweetchild', title: "Sweet Child O' Mine (Intro)", artist: "Guns N' Roses", level: 'Mittel', stars: 4, bpm: 125, keyLabel: 'D-Dur', amp: 'lead', preset: 'Shred Lead',
    hits: parseGuitar('4-12:.5 3-12:.5 2-15:.5 1-15:.5 2-15:.5 3-12:.5 1-14:.5 2-15:.5 4-12:.5 3-12:.5 2-15:.5 1-15:.5 2-15:.5 3-12:.5 1-14:.5 2-15:.5 4-12:.5 3-12:.5 2-15:.5 1-15:.5 2-15:.5 3-12:.5 1-14:.5 2-15:.5 4-12:.5 3-14:.5 2-15:.5 1-15:.5 2-15:.5 3-14:.5 1-12:1') },
  { id: 'backinblack', title: 'Back in Black (Riff)', artist: 'AC/DC', level: 'Mittel', stars: 5, bpm: 92, keyLabel: 'E-Dur', amp: 'crunch', preset: 'Rock Riff',
    hits: parseGuitar('6-0+5-2+4-2:1 4-2:.5 3-2:.5 2-3:.5 2-0:.5 3-2:.5 3-0:.5 5-0+4-2+3-2:1 6-3+5-2+4-0:1 6-0+5-2+4-2:1 4-2:.5 3-2:.5 2-3:.5 2-0:.5 3-2:.5 3-0:.5 5-2+4-2+3-2:1 5-0+4-2+3-2:1 6-0+5-2+4-2:2') },
  { id: 'nothingelse', title: 'Nothing Else Matters (Intro)', artist: 'Metallica', level: 'Mittel', stars: 6, bpm: 142, keyLabel: 'e-Moll', amp: 'clean', preset: 'Ambient Delay',
    hits: parseGuitar('6-0:.5 3-0:.5 2-0:.5 1-0:.5 2-0:.5 3-0:.5 5-2:.5 3-0:.5 2-0:.5 1-0:.5 2-0:.5 3-0:.5 6-0:.5 3-0:.5 2-0:.5 1-0:.5 2-0:.5 3-0:.5 5-3:.5 3-0:.5 2-0:.5 1-3:.5 2-0:.5 3-0:.5 6-0:1 3-0:.5 2-0:.5 1-0:2') },
  { id: 'stairway', title: 'Stairway to Heaven (Intro)', artist: 'Led Zeppelin', level: 'Mittel', stars: 7, bpm: 82, keyLabel: 'a-Moll', amp: 'clean', preset: 'Surf Reverb',
    hits: parseGuitar('5-0:.5 4-2:.5 3-2:.5 2-1:.5 1-0:.5 2-1:.5 3-2:.5 4-2:.5 5-2:.5 4-0:.5 3-0:.5 2-0:.5 1-0:.5 2-0:.5 3-0:.5 4-0:.5 6-3:.5 4-0:.5 3-0:.5 2-0:.5 1-3:.5 2-0:.5 3-0:.5 4-0:.5 5-0:.5 4-2:.5 3-2:.5 2-1:1 1-0:2') },
  { id: 'hotel', title: 'Hotel California (Arpeggio)', artist: 'Eagles', level: 'Schwer', stars: 8, bpm: 75, keyLabel: 'h-Moll', amp: 'clean', preset: 'Ambient Delay',
    hits: parseGuitar('5-2:.5 4-4:.5 3-4:.5 2-3:.5 1-2:.5 2-3:.5 3-4:.5 4-4:.5 6-2:.5 5-4:.5 4-4:.5 3-3:.5 2-2:.5 3-3:.5 4-4:.5 5-4:.5 5-0:.5 4-2:.5 3-2:.5 2-2:.5 1-0:.5 2-2:.5 3-2:.5 4-2:.5 6-0:.5 5-2:.5 4-2:.5 3-1:.5 2-0:.5 3-1:.5 4-2:.5 5-2:.5') },
  { id: 'master', title: 'Master of Puppets (Riff)', artist: 'Metallica', level: 'Schwer', stars: 9, bpm: 212, keyLabel: 'e-Moll', amp: 'metal', preset: 'Metal Rhythm',
    hits: parseGuitar('6-0:.25x 6-0:.25x 6-1:.25 6-0:.25x 6-0:.25x 6-2:.25 6-0:.25x 6-0:.25x 6-3:.25 6-0:.25x 6-0:.25x 6-4:.25 6-3:.25 6-2:.25 6-1:.25 6-0:.5 6-0:.25x 6-0:.25x 6-1:.25 6-0:.25x 6-0:.25x 6-2:.25 6-0:.25x 6-0:.25x 6-3:.25 6-0:.25x 6-0:.25x 6-5:.25 6-4:.25 6-3:.25 6-2:.25 6-1:.5') },
  { id: 'eruption', title: 'Eruption (Tapping-Anfang)', artist: 'Van Halen', level: 'Profi', stars: 10, bpm: 160, keyLabel: 'E-Dur', amp: 'lead', preset: 'Shred Lead',
    hits: parseGuitar('2-12:.25t 2-5:.25 2-8:.25 2-12:.25t 2-5:.25 2-8:.25 2-12:.25t 2-5:.25 2-8:.25 2-10:.25t 2-3:.25 2-6:.25 2-10:.25t 2-3:.25 2-6:.25 2-10:.25t 2-3:.25 2-6:.25 2-8:.25t 2-1:.25 2-4:.25 2-8:.25t 2-1:.25 2-4:.25 1-12:.5t 1-12:1b 2-12:.25t 2-5:.25 2-8:.25 1-12:2~') },
];

export type GuitarLiveNote = { id: number; notes: { s: number; fret: number; midi: number }[]; start: number; dur: number; tech?: string };
export type GuitarSheetNote = { notes: { s: number; fret: number; midi: number }[]; start: number; dur: number; key: string; tech?: string };
export const guitarTechSymbol = (tech?: string) => tech === 'Hammer-on' ? 'h' : tech === 'Pull-off' ? 'p'
  : tech === 'Slide' ? '/' : tech === 'Bend' ? 'b' : tech === 'Vibrato' ? '~'
  : tech === 'Palm Mute' ? 'x' : tech === 'Pinch Harmonic' ? 'PH' : tech === 'Tapping' ? 'T' : '';

/* Karplus-Strong: gezupfte Saite wird als Buffer gerendert und gecacht */
export const ksCache = new Map<string, AudioBuffer>();
export function ksBuffer(ctx: BaseAudioContext, midi: number, bright: number, palm: boolean): AudioBuffer {
  const key = `${midi}-${Math.round(bright * 4)}-${palm ? 1 : 0}-${ctx.sampleRate}`;
  const hit = ksCache.get(key);
  if (hit) return hit;
  const sr = ctx.sampleRate;
  const len = Math.floor(sr * (palm ? 0.5 : 3));
  const buf = ctx.createBuffer(1, len, sr);
  const d = buf.getChannelData(0);
  const period = Math.max(2, Math.round(sr / freq(midi)));
  const damp = palm ? 0.86 : Math.min(0.998, 0.992 + bright * 0.004);
  for (let i = 0; i < period; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / period * 0.4);
  for (let i = period; i < len; i++) {
    const a = d[i - period];
    const b = i - period - 1 >= 0 ? d[i - period - 1] : a;
    d[i] = damp * 0.5 * (a + b) * (bright > 1.2 ? 1.0 : 0.999);
  }
  if (ksCache.size > 220) ksCache.clear();
  ksCache.set(key, buf);
  return buf;
}
export function driveCurve(amount: number): Float32Array<ArrayBuffer> {
  const n = 512;
  const curve: Float32Array<ArrayBuffer> = new Float32Array(new ArrayBuffer(n * 4));
  const k = 1 + amount * 1.4;
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    curve[i] = Math.tanh(k * x) / Math.tanh(k * 0.72);
  }
  return curve;
}
export type GuitarVoice = {
  stop: (when?: number) => void;
  setBend: (cents: number) => void;
  setWhammy: (cents: number) => void;
  setVibrato: (depthCents: number) => void;
  glideTo: (midi: number) => void;
};
export function playGuitarNote(ctx: BaseAudioContext, dest: AudioNode, midi: number, vel: number, time: number,
  opts: {
    typeId: string; pickupPos: number; volKnob: number; toneKnob: number;
    palm?: boolean; pinch?: boolean; tech?: string; dur?: number;
    simple?: { drive: number; bass: number; mid: number; treble: number; presence: number };
  }): GuitarVoice {
  const type = guitarTypeOf(opts.typeId);
  const pinch = Boolean(opts.pinch || opts.tech === 'Pinch Harmonic');
  const palm = Boolean(opts.palm || opts.tech === 'Palm Mute');
  const playMidi = pinch ? midi + 12 : midi;
  const bright = type.bright * (0.55 + opts.pickupPos * 0.85) * (0.45 + opts.toneKnob / 110)
    * (pinch ? 1.7 : palm ? 0.45 : 1) * (0.7 + vel * 0.5);
  const src = ctx.createBufferSource();
  src.buffer = ksBuffer(ctx, playMidi, bright, palm);
  const tone = ctx.createBiquadFilter(); tone.type = 'lowpass';
  tone.frequency.value = Math.min(11000, 700 + bright * 4200);
  const pickupPeak = ctx.createBiquadFilter(); pickupPeak.type = 'peaking';
  pickupPeak.frequency.value = 900 + opts.pickupPos * 2600 * type.bright;
  pickupPeak.Q.value = 1.1; pickupPeak.gain.value = type.bright > 1.1 ? 4.5 : 2.5;
  const g = ctx.createGain();
  const peak = Math.max(0.02, vel) * 0.62 * type.gain * (opts.volKnob / 100) * (pinch ? 0.75 : 1);
  const sustain = opts.dur !== undefined ? Math.max(0.1, opts.dur)
    : type.sustain * (palm ? 0.14 : opts.tech === 'Tapping' || opts.tech === 'Hammer-on' || opts.tech === 'Pull-off' ? 0.75 : 1);
  g.gain.setValueAtTime(0.0001, time);
  g.gain.exponentialRampToValueAtTime(peak, time + (opts.tech === 'Hammer-on' || opts.tech === 'Tapping' ? 0.012 : 0.004));
  g.gain.exponentialRampToValueAtTime(0.0001, time + sustain);
  src.connect(tone); tone.connect(pickupPeak);
  let tail: AudioNode = pickupPeak;
  if (opts.simple) {
    const pre = ctx.createGain(); pre.gain.value = 1 + opts.simple.drive / 38;
    const shaper = ctx.createWaveShaper(); shaper.curve = driveCurve(opts.simple.drive);
    const bass = ctx.createBiquadFilter(); bass.type = 'lowshelf'; bass.frequency.value = 180;
    bass.gain.value = (opts.simple.bass - 50) / 4;
    const mid = ctx.createBiquadFilter(); mid.type = 'peaking'; mid.frequency.value = 750; mid.Q.value = 0.9;
    mid.gain.value = (opts.simple.mid - 50) / 4;
    const treble = ctx.createBiquadFilter(); treble.type = 'highshelf'; treble.frequency.value = 3200;
    treble.gain.value = (opts.simple.treble - 50) / 4;
    const cab = ctx.createBiquadFilter(); cab.type = 'lowpass';
    cab.frequency.value = 4200 + opts.simple.presence * 45;
    pickupPeak.connect(pre); pre.connect(shaper); shaper.connect(bass);
    bass.connect(mid); mid.connect(treble); treble.connect(cab);
    tail = cab;
  }
  tail.connect(g); g.connect(dest);
  /* Pick-Geräusch */
  if (opts.tech !== 'Hammer-on' && opts.tech !== 'Pull-off' && opts.tech !== 'Tapping') {
    const noise = ctx.createBufferSource(); noise.buffer = noiseBuffer(ctx);
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 2600;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(vel * (palm ? 0.16 : 0.1), time);
    ng.gain.exponentialRampToValueAtTime(0.001, time + 0.035);
    noise.connect(hp); hp.connect(ng); ng.connect(dest);
    noise.start(time); noise.stop(time + 0.06);
  }
  const vibOsc = ctx.createOscillator(); vibOsc.type = 'sine'; vibOsc.frequency.value = 5.6;
  const vibGain = ctx.createGain(); vibGain.gain.value = opts.tech === 'Vibrato' ? 32 : 0;
  vibOsc.connect(vibGain); vibGain.connect(src.detune);
  vibOsc.start(time);
  src.start(time);
  src.stop(time + sustain + 0.15);
  vibOsc.stop(time + sustain + 0.15);
  let bendC = 0; let whammyC = 0; let stopped = false;
  const applyDetune = (glide = 0.05) => {
    try { src.detune.setTargetAtTime(bendC + whammyC, ctx.currentTime, glide); } catch { /* noop */ }
  };
  return {
    stop: (when = ctx.currentTime) => {
      if (stopped) return; stopped = true;
      try {
        g.gain.cancelScheduledValues(when);
        g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), when);
        g.gain.exponentialRampToValueAtTime(0.0001, when + (palm ? 0.04 : 0.14));
        src.stop(when + 0.25); vibOsc.stop(when + 0.25);
      } catch { /* noop */ }
    },
    setBend: (cents) => { bendC = cents; applyDetune(0.07); },
    setWhammy: (cents) => { whammyC = cents; applyDetune(0.03); },
    setVibrato: (depth) => {
      try { vibGain.gain.setTargetAtTime(depth, ctx.currentTime, 0.08); } catch { /* noop */ }
    },
    glideTo: (m) => { bendC = (m - playMidi) * 100; applyDetune(0.09); },
  };
}

/* Gitarrentabulatur: Linien hoch -> tief (e B G D A E), Bundzahlen + Technikzeichen */
export function GuitarTab({ notes, currentKey, expectedKey, open }: {
  notes: GuitarSheetNote[]; currentKey: string | null; expectedKey: string | null; open: number[];
}) {
  const W = 980, LEFT = 64, BEATS = 16;
  const rows = open.length;
  const H = 64 + rows * 26;
  const beatW = (W - LEFT - 24) / BEATS;
  const maxStart = notes.length ? Math.max(...notes.map((n) => n.start)) : 0;
  const focus = notes.find((n) => n.key === (currentKey ?? expectedKey));
  const windowStart = Math.max(0, Math.floor((focus ? focus.start : maxStart) / BEATS) * BEATS);
  const visible = notes.filter((n) => n.start >= windowStart && n.start < windowStart + BEATS);
  const yFor = (s: number) => 44 + (rows - 1 - s) * 26;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto block" role="img" aria-label="Gitarrentabulatur">
      <rect x={0} y={0} width={W} height={H} fill="var(--paper)" rx={10} />
      <text x={16} y={40} fontSize={15} fontWeight={800} fill="#1c1814" className="mono">TAB</text>
      {open.map((o, s) => (
        <g key={s}>
          <line x1={LEFT - 8} x2={W - 14} y1={yFor(s)} y2={yFor(s)} stroke="#2b2620" strokeWidth={1.1} />
          <text x={LEFT - 16} y={yFor(s) + 4} textAnchor="end" fontSize={13} fontWeight={700} fill="#5c5142" className="mono">
            {NOTE_NAMES[o % 12]}
          </text>
        </g>
      ))}
      {[0, 1, 2, 3, 4].map((m) => {
        const x = LEFT + m * 4 * beatW;
        return (
          <g key={m}>
            <line x1={x} x2={x} y1={yFor(rows - 1)} y2={yFor(0)} stroke="#2b2620" strokeWidth={m === 4 ? 3 : 1.2} />
            {m < 4 && <text x={x + 4} y={24} fontSize={12} fill="#7a6f5c" className="mono">{windowStart / 4 + m + 1}</text>}
          </g>
        );
      })}
      {visible.length === 0 && (
        <text x={W / 2} y={H / 2 + 4} textAnchor="middle" fontSize={17} fill="#8a7d66">
          Spiele eine Saite – die Tabulatur füllt sich hier.
        </text>
      )}
      {visible.map((n) => {
        const x = LEFT + (n.start - windowStart) * beatW + beatW * 0.42;
        const isCur = n.key === currentKey, isExp = n.key === expectedKey;
        const col = isCur ? '#e8321e' : isExp ? '#c2570a' : '#1c1814';
        return (
          <g key={n.key}>
            {(isCur || isExp) && (
              <rect x={x - 13} y={yFor(rows - 1) - 14} width={26} height={(rows - 1) * 26 + 28} rx={8}
                fill="#ffb020" opacity={isCur ? 0.4 : 0.32} className={isExp ? 'animate-pulse' : ''} />
            )}
            {guitarTechSymbol(n.tech) && (
              <text x={x} y={yFor(rows - 1) - 20} textAnchor="middle" fontSize={13} fontWeight={800} fill={col} className="mono">
                {guitarTechSymbol(n.tech)}
              </text>
            )}
            {n.notes.map((nn, i) => (
              <g key={i}>
                <rect x={x - 10} y={yFor(nn.s) - 10} width={20} height={20} rx={5} fill="var(--paper)" />
                <text x={x} y={yFor(nn.s) + 5} textAnchor="middle" fontSize={15} fontWeight={800} fill={col} className="mono">
                  {n.tech === 'Palm Mute' ? 'x' : nn.fret}
                </text>
              </g>
            ))}
            <line x1={x} x2={x} y1={yFor(0) + 8} y2={yFor(0) + (n.dur >= 1 ? 26 : 20)} stroke={col} strokeWidth={1.6} />
            {n.dur < 1 && <path d={`M ${x} ${yFor(0) + 20} q 10 2 8 12 q -3 -7 -8 -8`} fill={col} />}
          </g>
        );
      })}
      <text x={W - 16} y={H - 8} textAnchor="end" fontSize={11} fill="#8a7d66">
        Zahl = Bund · h Hammer-on · p Pull-off · / Slide · b Bend · ~ Vibrato · x Palm Mute · T Tapping
      </text>
    </svg>
  );
}

/* Gitarren-Notation: Violinschlüssel (klingend), Akkorde übereinander, Technikzeichen */
export function GuitarSheet({ notes, currentKey, expectedKey }: {
  notes: GuitarSheetNote[]; currentKey: string | null; expectedKey: string | null;
}) {
  const W = 980, H = 224, LEFT = 104, BEATS = 16;
  const beatW = (W - LEFT - 24) / BEATS;
  const maxStart = notes.length ? Math.max(...notes.map((n) => n.start)) : 0;
  const focus = notes.find((n) => n.key === (currentKey ?? expectedKey));
  const windowStart = Math.max(0, Math.floor((focus ? focus.start : maxStart) / BEATS) * BEATS);
  const visible = notes.filter((n) => n.start >= windowStart && n.start < windowStart + BEATS);
  const bottom = 136, gap = 11;
  const yFor = (midi: number) => bottom - (diatonic(midi) - diatonic(64)) * (gap / 2);
  const ledgerYs = (midi: number): number[] => {
    const d = diatonic(midi); const ys: number[] = [];
    const lineDs = [64, 67, 71, 74, 77].map(diatonic);
    const top = Math.max(...lineDs), bot = Math.min(...lineDs);
    for (let ld = top + 2; ld <= d; ld += 2) ys.push(yFor(midi) + (d - ld) * (gap / 2));
    for (let ld = bot - 2; ld >= d; ld -= 2) ys.push(yFor(midi) + (d - ld) * (gap / 2));
    return [...new Set(ys)];
  };
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto block" role="img" aria-label="Gitarren-Notenblatt">
      <rect x={0} y={0} width={W} height={H} fill="var(--paper)" rx={10} />
      {[0, 1, 2, 3, 4].map((i) => (
        <line key={i} x1={18} x2={W - 14} y1={bottom - i * gap} y2={bottom - i * gap} stroke="#2b2620" strokeWidth={1.1} />
      ))}
      <line x1={18} x2={18} y1={bottom - 4 * gap} y2={bottom} stroke="#2b2620" strokeWidth={2.4} />
      <text x={26} y={bottom + 10} fontSize={68} fill="#1c1814" fontFamily="serif">𝄞</text>
      <text x={76} y={bottom - 24} fontSize={21} fontWeight={700} fill="#1c1814" fontFamily="serif">4</text>
      <text x={76} y={bottom - 2} fontSize={21} fontWeight={700} fill="#1c1814" fontFamily="serif">4</text>
      {[0, 1, 2, 3, 4].map((m) => {
        const x = LEFT + m * 4 * beatW;
        return (
          <g key={m}>
            <line x1={x} x2={x} y1={bottom - 4 * gap} y2={bottom} stroke="#2b2620" strokeWidth={m === 4 ? 3 : 1.2} />
            {m < 4 && <text x={x + 4} y={bottom - 4 * gap - 34} fontSize={12} fill="#7a6f5c" className="mono">{windowStart / 4 + m + 1}</text>}
          </g>
        );
      })}
      {visible.length === 0 && (
        <text x={W / 2} y={H / 2 + 4} textAnchor="middle" fontSize={17} fill="#8a7d66">
          Spiele eine Saite – die Noten erscheinen hier.
        </text>
      )}
      {visible.map((n) => {
        const x = LEFT + (n.start - windowStart) * beatW + beatW * 0.42;
        const isCur = n.key === currentKey, isExp = n.key === expectedKey;
        const col = isCur ? '#e8321e' : isExp ? '#c2570a' : '#1c1814';
        const ys = n.notes.map((nn) => yFor(nn.midi));
        const topY = Math.min(...ys), botY = Math.max(...ys);
        const stemUp = (n.notes[0]?.midi ?? 60) < 71;
        const stemX = stemUp ? x + 6.4 : x - 6.4;
        const stemY2 = stemUp ? topY - 36 : botY + 36;
        const hollow = n.dur >= 2;
        return (
          <g key={n.key}>
            {(isCur || isExp) && <circle cx={x} cy={(topY + botY) / 2} r={17} fill="#ffb020" opacity={isCur ? 0.55 : 0.45} className={isExp ? 'animate-pulse' : ''} />}
            {guitarTechSymbol(n.tech) && (
              <text x={x} y={Math.min(topY, stemY2) - 10} textAnchor="middle" fontSize={13} fontWeight={800} fill={col} className="mono">
                {guitarTechSymbol(n.tech)}
              </text>
            )}
            {n.dur < 4 && <line x1={stemX} x2={stemX} y1={stemUp ? botY : topY} y2={stemY2} stroke={col} strokeWidth={1.7} />}
            {n.dur < 1 && (
              <path d={stemUp ? `M ${stemX} ${stemY2} q 11 3 9 15 q -3 -8 -9 -9` : `M ${stemX} ${stemY2} q 11 -3 9 -15 q -3 8 -9 9`}
                fill={col} stroke={col} strokeWidth={1} />
            )}
            {n.dur < 0.5 && (
              <path d={stemUp ? `M ${stemX} ${stemY2 + 9} q 11 3 9 15 q -3 -8 -9 -9` : `M ${stemX} ${stemY2 - 9} q 11 -3 9 -15 q -3 8 -9 9`}
                fill={col} stroke={col} strokeWidth={1} />
            )}
            {n.notes.map((nn, i) => {
              const y = ys[i];
              return (
                <g key={i}>
                  {ledgerYs(nn.midi).map((ly, k) => (
                    <line key={k} x1={x - 12} x2={x + 12} y1={ly} y2={ly} stroke="#2b2620" strokeWidth={1.2} />
                  ))}
                  {isBlack(nn.midi) && <text x={x - 21} y={y + 6} fontSize={19} fill={col} fontFamily="serif">♯</text>}
                  {n.tech === 'Palm Mute'
                    ? <g stroke={col} strokeWidth={2.4} strokeLinecap="round">
                        <line x1={x - 5} y1={y - 5} x2={x + 5} y2={y + 5} />
                        <line x1={x - 5} y1={y + 5} x2={x + 5} y2={y - 5} />
                      </g>
                    : <ellipse cx={x} cy={y} rx={7.2} ry={5} fill={hollow ? 'var(--paper)' : col}
                        stroke={col} strokeWidth={hollow ? 2 : 1} transform={`rotate(-18 ${x} ${y})`} />}
                </g>
              );
            })}
            <text x={x} y={bottom + 36} textAnchor="middle" fontSize={11} fill={isCur || isExp ? '#c2570a' : '#8a7d66'}
              fontWeight={isCur || isExp ? 700 : 400}>
              {n.notes.map((nn) => `${NOTE_NAMES[nn.midi % 12]}${nn.fret}`).join('·')}
            </text>
          </g>
        );
      })}
      <text x={W - 16} y={H - 10} textAnchor="end" fontSize={11} fill="#8a7d66">
        Unter der Note: Tonname + Bund · h/p/b/~/x wie in der Tabulatur
      </text>
    </svg>
  );
}

