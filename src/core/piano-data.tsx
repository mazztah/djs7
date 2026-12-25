import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Play, Square, Circle, Repeat, Trash2, Download, HelpCircle, X, Volume2, Music, Drum, Piano, Save, FolderOpen, Star, Check, RotateCcw, Gauge, Disc3, ListMusic, Sparkles, ChevronLeft, ChevronRight, Zap, SlidersHorizontal, Music4, AudioLines, Target, Waves, Wind, BookOpen, Leaf, Timer, Hand, FolderGit2 } from 'lucide-react';

/* ============================== Piano-Daten ============================== */

export const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
export const isBlack = (m: number) => [1, 3, 6, 8, 10].includes(m % 12);
export const noteName = (m: number) => NOTE_NAMES[m % 12] + (Math.floor(m / 12) - 1);
export const freq = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

export type SongNote = { midi: number; dur: number; start?: number };
export const parseNotes = (s: string): SongNote[] =>
  s.trim().split(/\s+/).map((tok) => {
    const [m, d] = tok.split(':');
    return { midi: parseInt(m, 10), dur: d ? parseFloat(d) : 1 };
  });

export type Song = {
  id: string; title: string; composer: string; level: string; stars: number;
  bpm: number; keyLabel: string; notes: SongNote[];
};

/* 'Von den blauen Bergen kommen wir' – traditionelle Melodie (wie 'She'll Be Coming
   'Round the Mountain'), C-Dur, 120 BPM. Eine Melodie für alle melodischen Instrumente. */
export const BLAUEN_C =
  '60:1 64:0.5 67:0.5 67:0.5 69:0.5 67:1 64:0.5 62:0.5 60:2 0:1 ' +
  '60:0.5 64:0.5 67:0.5 67:0.5 69:0.5 67:0.5 64:0.5 62:0.5 64:0.5 62:0.5 60:2 0:1 ' +
  '64:0.5 64:0.5 65:0.5 65:0.5 67:0.5 67:0.5 69:0.5 67:0.5 69:0.5 69:0.5 67:0.5 67:0.5 64:0.5 62:0.5 64:0.5 62:0.5 60:2 0:1 ' +
  '67:0.5 67:0.5 69:0.5 67:0.5 64:0.5 62:0.5 64:0.5 62:0.5 60:2 0:1 ' +
  '67:0.5 67:0.5 69:0.5 67:0.5 64:0.5 62:0.5 64:0.5 62:0.5 60:3';
export const shiftNotes = (s: string, semis: number) => s.split(/\s+/).map((tok) => {
  const [m, d] = tok.split(':');
  const midi = parseInt(m, 10);
  return `${midi === 0 ? 0 : midi + semis}${d ? `:${d}` : ''}`;
}).join(' ');
export const BLAUEN_TITLE = 'Von den blauen Bergen kommen wir';

export const SONGS: Song[] = [
  { id: 'blaue-berge', title: BLAUEN_TITLE, composer: 'Traditionell · Kinderlied zum Mitsingen', level: 'Leicht', stars: 1, bpm: 120, keyLabel: 'C-Dur',
    notes: parseNotes(BLAUEN_C) },
  { id: 'ode', title: 'Ode an die Freude', composer: 'Ludwig van Beethoven', level: 'Leicht', stars: 1, bpm: 100, keyLabel: 'C-Dur',
    notes: parseNotes('64 64 65 67 67 65 64 62 60 60 62 64 64:1.5 62:0.5 62:2 64 64 65 67 67 65 64 62 60 60 62 64 62:1.5 60:0.5 60:2') },
  { id: 'twinkle', title: 'Twinkle, Twinkle / Morgenstern', composer: 'Traditionell', level: 'Leicht', stars: 2, bpm: 92, keyLabel: 'C-Dur',
    notes: parseNotes('60 60 67 67 69 69 67:2 65 65 64 64 62 62 60:2 67 67 65 65 64 64 62:2 67 67 65 65 64 64 62:2 60 60 67 67 69 69 67:2 65 65 64 64 62 62 60:2') },
  { id: 'elise', title: 'Für Elise (Anfang)', composer: 'Ludwig van Beethoven', level: 'Leicht', stars: 3, bpm: 112, keyLabel: 'a-Moll',
    notes: parseNotes('76:0.5 75:0.5 76:0.5 75:0.5 76:0.5 71:0.5 74:0.5 72:0.5 69:1 0:0.5 60:0.5 64:0.5 69:0.5 71:1 0:0.5 64:0.5 68:0.5 71:0.5 72:1 0:0.5 64:0.5 76:0.5 75:0.5 76:0.5 75:0.5 76:0.5 71:0.5 74:0.5 72:0.5 69:1 0:0.5 60:0.5 64:0.5 69:0.5 71:1') },
  { id: 'canon', title: 'Canon in D (Melodie)', composer: 'Johann Pachelbel', level: 'Mittel', stars: 4, bpm: 72, keyLabel: 'D-Dur',
    notes: parseNotes('78:2 76:2 74:2 73:2 71:2 69:2 71:2 73:2 74:1 73:1 71:1 69:1 67:1 66:1 67:1 64:1 66:1 64:1 62:1 61:1 62:1 64:1 66:1 67:1 69:2 66:2') },
  { id: 'moon', title: 'Mondscheinsonate, 1. Satz', composer: 'Ludwig van Beethoven', level: 'Mittel', stars: 5, bpm: 66, keyLabel: 'cis-Moll',
    notes: parseNotes('56:0.5 61:0.5 64:0.5 56:0.5 61:0.5 64:0.5 56:0.5 61:0.5 64:0.5 56:0.5 61:0.5 64:0.5 57:0.5 61:0.5 64:0.5 57:0.5 61:0.5 64:0.5 56:0.5 61:0.5 63:0.5 56:0.5 61:0.5 63:0.5 54:0.5 59:0.5 63:0.5 54:0.5 59:0.5 63:0.5') },
  { id: 'turk', title: 'Türkischer Marsch', composer: 'W. A. Mozart', level: 'Mittel', stars: 6, bpm: 120, keyLabel: 'a-Moll',
    notes: parseNotes('71:0.5 69:0.5 68:0.5 69:0.5 72:1 0:0.5 74:0.5 72:0.5 71:0.5 72:0.5 76:1 0:0.5 77:0.5 76:0.5 75:0.5 76:0.5 71:0.5 75:0.5 76:0.5 77:0.5 72:1 72:0.5 74:0.5 72:0.5 71:0.5 69:0.5 68:0.5 69:1 0:1') },
  { id: 'nocturne', title: 'Nocturne Op. 9 Nr. 2', composer: 'Frédéric Chopin', level: 'Schwer', stars: 7, bpm: 72, keyLabel: 'Es-Dur',
    notes: parseNotes('70:1.5 68:0.5 67:1 65:1 63:2 0:1 67:1.5 65:0.5 63:1 62:1 63:2 0:1 70:1.5 68:0.5 67:1 65:1 67:1 68:1 70:2 72:1.5 70:0.5 68:1 67:1 65:2 63:2') },
  { id: 'river', title: 'River Flows in You', composer: 'Yiruma', level: 'Schwer', stars: 8, bpm: 76, keyLabel: 'A-Dur',
    notes: parseNotes('78:0.5 76:0.5 74:1 73:0.5 74:0.5 76:1 73:0.5 74:0.5 76:1 78:0.5 76:0.5 74:1 73:0.5 71:0.5 73:1 69:2 78:0.5 76:0.5 74:1 73:0.5 74:0.5 76:1 81:0.5 78:0.5 76:1 74:0.5 73:0.5 74:2') },
  { id: 'clair', title: 'Clair de Lune', composer: 'Claude Debussy', level: 'Profi', stars: 9, bpm: 60, keyLabel: 'Des-Dur',
    notes: parseNotes('77:1.5 75:0.5 73:1 72:1 70:2 68:1.5 65:0.5 68:1 70:1 72:2 73:1.5 72:0.5 70:1 68:1 65:2 0:1 77:1.5 75:0.5 73:1 72:1 75:2 73:1.5 70:0.5 72:1 73:1 75:2') },
  { id: 'fantaisie', title: 'Fantaisie-Impromptu', composer: 'Frédéric Chopin', level: 'Profi', stars: 10, bpm: 138, keyLabel: 'cis-Moll',
    notes: parseNotes('68:0.25 73:0.25 76:0.25 80:0.25 79:0.25 76:0.25 73:0.25 72:0.25 68:0.25 73:0.25 76:0.25 80:0.25 79:0.25 76:0.25 73:0.25 72:0.25 68:0.25 73:0.25 76:0.25 80:0.25 84:0.25 80:0.25 76:0.25 73:0.25 75:0.25 76:0.25 75:0.25 73:0.25 72:0.25 68:0.25 64:0.5 68:0.5') },
];

export const INSTRUMENTS = ['Grand Piano', 'E-Piano', 'Orgel', 'Synth', 'Streicher'] as const;
export type Instrument = (typeof INSTRUMENTS)[number];

export const PAD_SOUNDS_A = ['Kick', 'Snare', 'HiHat zu', 'HiHat offen', 'Clap', 'Tom tief', 'Tom mittel', 'Tom hoch',
  'Crash', 'Ride', 'Shaker', 'Rim', 'Cowbell', '808 Bass', 'Perc', 'Snap'];
export const PAD_SOUNDS_B = ['Kick Deep', 'Snare Fat', 'Hat Tight', 'Hat Wash', 'Clap Hall', 'Floor Tom', 'Rack Tom', 'Hi Tom',
  'China', 'Bell', 'Tamburin', 'Woodblock', 'Agogo', 'Sub 808', 'Bongo', 'Finger Snap'];
export const PAD_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '=', 'ß', '´', '#', '+'];
export const PAD_COLORS = ['#e8321e', '#ff7a1a', '#ffb020', '#ffd60a', '#8ac926', '#06d6a0', '#118ab2', '#4361ee',
  '#7209b7', '#b5179e', '#f72585', '#ff4d6d', '#fb8500', '#e8321e', '#2ec4b6', '#ffbe0b'];

export const SEQ_TRACKS = [
  { name: 'Kick', sound: 'Kick', color: '#e8321e' },
  { name: 'Snare', sound: 'Snare', color: '#ff7a1a' },
  { name: 'HiHat', sound: 'HiHat zu', color: '#ffb020' },
  { name: 'Clap', sound: 'Clap', color: '#06d6a0' },
  { name: 'Tom', sound: 'Tom mittel', color: '#4361ee' },
  { name: 'Crash', sound: 'Crash', color: '#b5179e' },
];

export const pat = (rows: string[]): boolean[][] =>
  rows.map((r) => r.replace(/\s/g, '').split('').map((c) => c === 'x'));
export const SEQ_PRESETS: Record<string, boolean[][]> = {
  Leer: pat(['................', '................', '................', '................', '................', '................']),
  House: pat(['x...x...x...x...', '....x.......x...', '..x...x...x...x.', '................', '................', 'x...............']),
  'Hip-Hop': pat(['x......x..x.....', '....x.......x...', 'x.x.x.x.x.x.x.x.', '................', '..............x.', '................']),
  Techno: pat(['x...x...x...x...', '................', '..x...x...x...x.', '....x.......x...', '..........x.....', 'x.......x.......']),
  Rock: pat(['x.......x.......', '....x.......x...', 'x.x.x.x.x.x.x.x.', '................', '............x.x.', 'x...............']),
  Funk: pat(['x..x....x..x....', '....x..x....x...', 'xxxxxxxxxxxxxxxx', '..............x.', '..x.......x.....', '................']),
};

export const KEY_MAP: Record<string, number> = {
  a: 60, w: 61, s: 62, e: 63, d: 64, f: 65, t: 66, g: 67, y: 68, h: 69, u: 70, j: 71,
  k: 72, o: 73, l: 74, p: 75, ö: 76, ä: 77,
};
export const MIDI_TO_KEY: Record<number, string> = {};
Object.entries(KEY_MAP).forEach(([k, v]) => { MIDI_TO_KEY[v] = k.toUpperCase(); });

export type RecEvent = {
  t: number; type: 'note' | 'drum' | 'violin' | 'sax' | 'blech' | 'tongue' | 'guitar' | 'bass' | 'flute' | 'trumpet' | 'harp' | 'xylo'; midi?: number; pad?: string; bank?: 'A' | 'B'; fluteType?: string;
  bassType?: string; trumpetType?: string; mute?: string; valves?: string;
  dur: number; vel: number; instrument?: string; piece?: string; kit?: string;
  technique?: string; variant?: string; stringIdx?: number; cents?: number;
  saxType?: string; mouthpiece?: string;
  zone?: string; blechType?: string; stick?: string; filling?: string; hand?: string;
  tongue?: number; scale?: string; rootMidi?: number;
  gString?: number; gFret?: number; guitarType?: string; amp?: string;
};
export type LiveNote = { id: number; midi: number; start: number; dur: number };

