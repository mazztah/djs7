import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Play, Square, Circle, Repeat, Trash2, Download, HelpCircle, X, Volume2, Music, Drum, Piano, Save, FolderOpen, Star, Check, RotateCcw, Gauge, Disc3, ListMusic, Sparkles, ChevronLeft, ChevronRight, Zap, SlidersHorizontal, Music4, AudioLines, Target, Waves, Wind, BookOpen, Leaf, Timer, Hand, FolderGit2 } from 'lucide-react';

/* ============================== Schlagzeug-Daten ============================== */

export type PieceId = 'kick' | 'snare' | 'rim' | 'hihat' | 'openhat' | 'pedal' | 'crash1' | 'crash2'
  | 'ride' | 'bell' | 'splash' | 'china' | 'tom1' | 'tom2' | 'floor' | 'cowbell' | 'tamb' | 'shaker';

export type PieceMeta = {
  label: string; short: string; key: string; group: string; color: string;
  staffY: number; symbol: 'x' | 'note' | 'diamond' | 'triangle'; stemUp: boolean; cymbal: boolean;
};
/* staffY: Linien bei 62/74/86/98/110 (Abstand 12) */
export const PIECES: Record<PieceId, PieceMeta> = {
  crash1:  { label: 'Crash 1', short: 'Crash', key: 'E', group: 'Becken', color: '#ffb020', staffY: 44, symbol: 'x', stemUp: true, cymbal: true },
  crash2:  { label: 'Crash 2', short: 'Crash 2', key: 'U', group: 'Becken', color: '#ffb020', staffY: 44, symbol: 'x', stemUp: true, cymbal: true },
  splash:  { label: 'Splash', short: 'Splash', key: 'Q', group: 'Becken', color: '#ffd60a', staffY: 50, symbol: 'x', stemUp: true, cymbal: true },
  china:   { label: 'China', short: 'China', key: 'O', group: 'Becken', color: '#ff7a1a', staffY: 38, symbol: 'x', stemUp: true, cymbal: true },
  ride:    { label: 'Ride', short: 'Ride', key: 'R', group: 'Becken', color: '#f4c95d', staffY: 56, symbol: 'x', stemUp: true, cymbal: true },
  bell:    { label: 'Ride Bell', short: 'Bell', key: 'T', group: 'Becken', color: '#ffe29a', staffY: 56, symbol: 'diamond', stemUp: true, cymbal: true },
  hihat:   { label: 'Hi-Hat zu', short: 'Hi-Hat', key: 'H', group: 'HiHat', color: '#e8dcc0', staffY: 62, symbol: 'x', stemUp: true, cymbal: true },
  openhat: { label: 'Hi-Hat offen', short: 'HH offen', key: 'J', group: 'HiHat', color: '#fff3d6', staffY: 62, symbol: 'x', stemUp: true, cymbal: true },
  pedal:   { label: 'HH-Pedal', short: 'Pedal', key: 'A', group: 'HiHat', color: '#cbbf9f', staffY: 128, symbol: 'x', stemUp: false, cymbal: false },
  snare:   { label: 'Snare', short: 'Snare', key: 'V', group: 'Snare', color: '#e8321e', staffY: 92, symbol: 'note', stemUp: false, cymbal: false },
  rim:     { label: 'Rimshot', short: 'Rim', key: 'N', group: 'Snare', color: '#ff4d6d', staffY: 92, symbol: 'note', stemUp: false, cymbal: false },
  tom1:    { label: 'Tom 1 High', short: 'Tom 1', key: 'F', group: 'Toms', color: '#ff7a1a', staffY: 74, symbol: 'note', stemUp: false, cymbal: false },
  tom2:    { label: 'Tom 2 Mid', short: 'Tom 2', key: 'G', group: 'Toms', color: '#fb8500', staffY: 86, symbol: 'note', stemUp: false, cymbal: false },
  floor:   { label: 'Floor Tom', short: 'Floor', key: 'M', group: 'Toms', color: '#c2570a', staffY: 98, symbol: 'note', stemUp: false, cymbal: false },
  kick:    { label: 'Kick / Bassdrum', short: 'Kick', key: 'B', group: 'Kick', color: '#e8321e', staffY: 116, symbol: 'note', stemUp: false, cymbal: false },
  cowbell: { label: 'Cowbell', short: 'Cowbell', key: 'K', group: 'Percussion', color: '#06d6a0', staffY: 68, symbol: 'diamond', stemUp: true, cymbal: false },
  tamb:    { label: 'Tambourine', short: 'Tamb.', key: 'X', group: 'Percussion', color: '#2ec4b6', staffY: 56, symbol: 'triangle', stemUp: true, cymbal: false },
  shaker:  { label: 'Shaker', short: 'Shaker', key: 'C', group: 'Percussion', color: '#8ac926', staffY: 50, symbol: 'triangle', stemUp: true, cymbal: false },
};
export const DRUM_KEYS: Record<string, PieceId> = {};
(Object.entries(PIECES) as [PieceId, PieceMeta][]).forEach(([id, m]) => { DRUM_KEYS[m.key.toLowerCase()] = id; });

export const KITS = ['Studio', 'Rock', 'Jazz', 'Metal', 'Electronic/808', 'Lo-Fi'] as const;
export type KitName = (typeof KITS)[number];
export const KIT_PARAMS: Record<KitName, { pitch: number; decay: number; bright: number; gain: number }> = {
  Studio: { pitch: 1, decay: 1, bright: 1, gain: 1 },
  Rock: { pitch: 0.9, decay: 1.25, bright: 0.9, gain: 1.12 },
  Jazz: { pitch: 1.08, decay: 0.8, bright: 0.65, gain: 0.82 },
  Metal: { pitch: 1.05, decay: 0.9, bright: 1.35, gain: 1.1 },
  'Electronic/808': { pitch: 0.85, decay: 1.6, bright: 1.1, gain: 1.05 },
  'Lo-Fi': { pitch: 0.92, decay: 0.75, bright: 0.45, gain: 0.95 },
};
export const MIXER_GROUPS = ['Kick', 'Snare', 'HiHat', 'Toms', 'Becken', 'Percussion'] as const;

export const PAD_TO_PIECE: (PieceId | null)[] = ['kick', 'snare', 'hihat', 'openhat', null, 'floor', 'tom2', 'tom1',
  'crash1', 'ride', 'shaker', 'rim', 'cowbell', 'kick', 'tamb', 'rim'];
export const SEQ_TO_PIECE: (PieceId | null)[] = ['kick', 'snare', 'hihat', null, 'tom2', 'crash1'];

export type Groove = {
  id: string; title: string; style: string; bpm: number; level: string; stars: number;
  tracks: Partial<Record<PieceId, string>>;
};
export const two = (a: string, b?: string) => a + (b ?? a);
export const GROOVES: Groove[] = [
  { id: 'blaue-berge-marsch', title: 'Von den blauen Bergen kommen wir (Marsch)', style: 'Kinderlied-Marsch · zum Mitsingen', bpm: 120, level: 'Leicht', stars: 1, tracks: {
    hihat: two('x.x.x.x.x.x.x.x.'), kick: two('x...x...x...x...'), snare: two('..x...x...x...x.'),
    crash1: 'x...............' + '........x.......', pedal: two('....x.......x...') } },
  { id: 'basic', title: 'Basic Rock Beat', style: 'Rock', bpm: 90, level: 'Leicht', stars: 1, tracks: {
    hihat: two('x.x.x.x.x.x.x.x.'), kick: two('x.......x.x.....'), snare: two('....x.......x...'),
    crash1: 'x...............' + '................' } },
  { id: 'floor4', title: 'Four on the Floor', style: 'Disco / House', bpm: 124, level: 'Leicht', stars: 2, tracks: {
    kick: two('x...x...x...x...'), openhat: two('..x...x...x...x.'), snare: two('....x.......x...'),
    hihat: two('x...x...x...x...') } },
  { id: 'acdc', title: 'Backbeat pur (AC/DC-Style)', style: 'Hard Rock', bpm: 92, level: 'Leicht', stars: 3, tracks: {
    hihat: two('x.x.x.x.x.x.x.x.'), kick: two('x.......x.......', 'x.....x.x.......'),
    snare: two('....x.......x...'), crash1: 'x...............' + '................' } },
  { id: 'pop', title: 'Pop Groove (Billie-Jean-Style)', style: 'Pop / Funk-Pop', bpm: 117, level: 'Mittel', stars: 4, tracks: {
    hihat: two('xxxxxxxxxxxxxxxx'), kick: two('x.....x.x.......'), snare: two('....x.......x...'),
    openhat: '..............x.' + '..............x.' } },
  { id: 'funk', title: 'Funky Drummer-Style', style: 'Funk', bpm: 98, level: 'Mittel', stars: 6, tracks: {
    hihat: two('xxxxxxxxxxxxxxxx'), kick: two('x..x....x..x....', 'x..x....x.......'),
    snare: two('....x..x....x..x', '....x..x....x...'), openhat: two('..............x.'),
    crash1: 'x...............' + '................' } },
  { id: 'onedrop', title: 'Reggae One Drop', style: 'Reggae', bpm: 72, level: 'Mittel', stars: 5, tracks: {
    hihat: two('x.x.x.x.x.x.x.x.'), kick: two('........x.......'), snare: two('........x.......'),
    rim: two('....x...........', '....x.......x...') } },
  { id: 'jazz', title: 'Jazz Swing Ride', style: 'Jazz / Swing', bpm: 132, level: 'Schwer', stars: 7, tracks: {
    ride: two('x..x.x..x..x.x..'), pedal: two('....x.......x...'), kick: two('x...x...x...x...'),
    snare: two('......x.........', '..........x..x..') } },
  { id: 'bossa', title: 'Bossa Nova', style: 'Latin / Bossa', bpm: 128, level: 'Schwer', stars: 8, tracks: {
    hihat: two('x.x.x.x.x.x.x.x.'), rim: two('x..x..x...x..x..', '..x...x..x..x...'),
    kick: two('x.....x.x.....x.'), pedal: two('....x.......x...') } },
  { id: 'metal', title: 'Metal Double-Kick', style: 'Metal', bpm: 160, level: 'Schwer', stars: 9, tracks: {
    kick: two('xxxxxxxxxxxxxxxx'), snare: two('....x.......x...'), china: two('x.x.x.x.x.x.x.x.'),
    crash1: 'x...............' + '................' } },
  { id: 'amen', title: 'Amen Break / Drum’n’Bass', style: 'Breakbeat / DnB', bpm: 174, level: 'Profi', stars: 10, tracks: {
    hihat: two('xxxxxxxxxxxxxxxx'), kick: two('x.....x...x.....', 'x.....x....x....'),
    snare: two('....x.....x..x..', '....x..x..x.....'), openhat: two('..............x.'),
    crash1: 'x...............' + '........x.......' } },
];

export type DrumSheetNote = { id: number; piece: PieceId; start: number; vel: number };
export const grooveNotes = (g: Groove): DrumSheetNote[] => {
  const out: DrumSheetNote[] = [];
  let id = 1;
  (Object.entries(g.tracks) as [PieceId, string][]).forEach(([piece, steps]) => {
    steps.split('').forEach((c, s) => {
      if (c === 'x') out.push({ id: id++, piece, start: s / 4, vel: s % 4 === 0 ? 1 : 0.82 });
    });
  });
  return out.sort((a, b) => a.start - b.start);
};

