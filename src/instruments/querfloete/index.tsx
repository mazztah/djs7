import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Play, Square, Circle, Repeat, Trash2, Download, HelpCircle, X, Volume2, Music, Drum, Piano, Save, FolderOpen, Star, Check, RotateCcw, Gauge, Disc3, ListMusic, Sparkles, ChevronLeft, ChevronRight, Zap, SlidersHorizontal, Music4, AudioLines, Target, Waves, Wind, BookOpen, Leaf, Timer, Hand, FolderGit2 } from 'lucide-react';
import { noiseBuffer, playDrumSound, playKitSound, startTone } from '../../audio/synthesis';
import { BLAUEN_C, BLAUEN_TITLE, Instrument, NOTE_NAMES, Song, freq, isBlack, noteName, parseNotes, shiftNotes } from '../../core/piano-data';
import { tongueVerbBuffer } from '../tongue-drum/index';
import { diatonic } from '../../notation/piano-sheet';

/* ============================== Querflöte: Daten & Klang ============================== */

export const FLUTE_TYPES = [
  { id: 'silber', label: 'Silber Querflöte', transpose: 0, bright: 1, breath: 1, gain: 1, desc: 'C · Standard' },
  { id: 'gold', label: 'Goldflöte', transpose: 0, bright: 0.72, breath: 0.85, gain: 1.05, desc: 'warm & edel' },
  { id: 'barock', label: 'Holzflöte Barock', transpose: 0, bright: 0.5, breath: 1.3, gain: 0.9, desc: 'dunkel & weich' },
  { id: 'piccolo', label: 'Piccolo', transpose: 12, bright: 1.65, breath: 0.8, gain: 0.8, desc: 'klingend Oktave höher' },
  { id: 'alt', label: 'Altflöte in G', transpose: -5, bright: 0.85, breath: 1.1, gain: 1.1, desc: 'klingend Quarte tiefer' },
  { id: 'bass', label: 'Bassflöte', transpose: -12, bright: 0.7, breath: 1.25, gain: 1.15, desc: 'klingend Oktave tiefer' },
  { id: 'block', label: 'Blockflöte Sopran', transpose: 0, bright: 0.78, breath: 0.65, gain: 0.95, desc: 'Vergleich · weich & chiffonig' },
  { id: 'whistle', label: 'Tin Whistle Irish', transpose: 0, bright: 1.25, breath: 0.45, gain: 0.9, desc: 'D · 6 Löcher · Folk' },
  { id: 'pan', label: 'Panflöte', transpose: 0, bright: 1.1, breath: 0.9, gain: 0.95, desc: 'Rohre anblasen · G-Dur' },
] as const;
export type FluteTypeId = (typeof FLUTE_TYPES)[number]['id'];
export const fluteTypeOf = (id: string) => FLUTE_TYPES.find((t) => t.id === id) ?? FLUTE_TYPES[0];

export type FluteKeyId = 'L1' | 'L2' | 'L3' | 'R1' | 'R2' | 'R3' | 'GIS' | 'DIS' | 'CIS' | 'TR1' | 'TR2' | 'FC' | 'FH';
export const FLUTE_KEY_LABELS: Record<FluteKeyId, string> = {
  L1: 'Links 1', L2: 'Links 2', L3: 'Links 3', R1: 'Rechts 1', R2: 'Rechts 2', R3: 'Rechts 3',
  GIS: 'Gis', DIS: 'Dis', CIS: 'Cis', TR1: 'Triller 1', TR2: 'Triller 2', FC: 'Fuß C', FH: 'Fuß H',
};
/* Standard-Grifftabelle, Oktave 1 (C4–B4), Oktave 2 gleich, Oktave 3 + Triller 1 */
export const FLUTE_PC: Record<number, FluteKeyId[]> = {
  0: ['L1', 'L2', 'L3', 'R1', 'R2', 'R3', 'FC'],
  1: ['L1', 'L2', 'L3', 'R1', 'R2', 'R3', 'CIS'],
  2: ['L1', 'L2', 'L3', 'R1', 'R2', 'R3'],
  3: ['L1', 'L2', 'L3', 'R1', 'R2', 'R3', 'DIS'],
  4: ['L1'],
  5: ['L1', 'DIS'],
  6: ['L1', 'L2'],
  7: ['L1', 'L2', 'L3'],
  8: ['L1', 'L2', 'L3', 'GIS'],
  9: ['L1', 'L2', 'L3', 'R1'],
  10: ['L1', 'L2', 'L3', 'R1', 'GIS'],
  11: ['L1', 'L2', 'L3', 'R1', 'R2'],
};
export function whistleFingering(midi: number): FluteKeyId[] {
  /* Tin Whistle in D: D5 (74) alles zu, Oktave wiederholt */
  const rel = midi - 74;
  if (rel < 0 || rel > 21) return [];
  switch (rel % 12) {
    case 0: return ['L1', 'L2', 'L3', 'R1', 'R2', 'R3'];
    case 2: return ['L1', 'L2', 'L3', 'R1', 'R2'];
    case 4: return ['L1', 'L2', 'L3', 'R1'];
    case 5: return ['L1', 'L2', 'L3'];
    case 7: return ['L1', 'L2'];
    case 9: return ['L1'];
    case 11: return ['L2'];
    default: return [];
  }
}
export function fluteFingering(midi: number, typeId = 'silber'): FluteKeyId[] {
  if (typeId === 'whistle') return whistleFingering(midi);
  if (midi === 59) return ['L1', 'L2', 'L3', 'R1', 'R2', 'FH'];
  if (midi < 60 || midi > 96) return [];
  const base = FLUTE_PC[midi % 12] ?? [];
  return midi >= 84 ? [...base, 'TR1'] : [...base];
}
export const FLUTE_MAP = new Map<string, number>();
for (let m = 59; m <= 96; m++) FLUTE_MAP.set([...fluteFingering(m)].sort().join(','), m);
export const WHISTLE_MAP = new Map<string, number>();
for (let m = 74; m <= 95; m++) WHISTLE_MAP.set([...whistleFingering(m)].sort().join(','), m);
export function fluteMidiFromKeys(keys: FluteKeyId[], typeId: string): number | null {
  const map = typeId === 'whistle' ? WHISTLE_MAP : FLUTE_MAP;
  const exact = map.get([...keys].sort().join(','));
  const norm = (m: number) => {
    if (typeId === 'whistle') return m;
    let x = m;
    while (x > 71) x -= 12;
    return x;
  };
  if (exact !== undefined) return norm(exact);
  let best: number | null = null; let bestScore = 1e9;
  map.forEach((midi, keyStr) => {
    const ks = keyStr ? (keyStr.split(',') as FluteKeyId[]) : [];
    const score = ks.filter((k) => !keys.includes(k)).length + keys.filter((k) => !ks.includes(k)).length;
    if (score < bestScore) { bestScore = score; best = midi; }
  });
  if (best === null || bestScore > 3) return null;
  return norm(best);
}
export const FLUTE_KEYMAP: Record<string, number> = {
  a: 60, w: 61, s: 62, e: 63, d: 64, f: 65, g: 67, y: 68, h: 69, u: 70, j: 71,
  k: 72, o: 73, l: 74, p: 75, ö: 76, ä: 77,
};
export const FLUTE_MIDI_KEY: Record<number, string> = {};
Object.entries(FLUTE_KEYMAP).forEach(([k, v]) => { FLUTE_MIDI_KEY[v] = k.toUpperCase(); });
export const fluteFingLabel = (ks: FluteKeyId[]) => {
  const L = ['L1', 'L2', 'L3'].filter((k) => ks.includes(k as FluteKeyId)).map((k) => k[1]).join('');
  const R = ['R1', 'R2', 'R3'].filter((k) => ks.includes(k as FluteKeyId)).map((k) => k[1]).join('');
  const exMap: Partial<Record<FluteKeyId, string>> = { GIS: 'G', DIS: 'D', CIS: 'C', TR1: 'T1', TR2: 'T2', FC: 'FC', FH: 'FH' };
  const ex = ks.filter((k) => !['L1', 'L2', 'L3', 'R1', 'R2', 'R3'].includes(k)).map((k) => exMap[k] ?? '').filter(Boolean).join(' ');
  return `${L || '–'}/${R || '–'}${ex ? ' ' + ex : ''}`;
};

export type FluteSong = Song & { root: number; style: string };
export const FLUTE_SONGS: FluteSong[] = [
  { id: 'f-blaue-berge', title: BLAUEN_TITLE, composer: 'Traditionell · Kinderlied zum Mitsingen', level: 'Leicht', stars: 1, bpm: 120, keyLabel: 'C-Dur', root: 60, style: 'Kinderlied / Marsch',
    notes: parseNotes(shiftNotes(BLAUEN_C, 12)) },
  { id: 'f-ode', title: 'Ode an die Freude', composer: 'Ludwig van Beethoven', level: 'Leicht', stars: 1, bpm: 100, keyLabel: 'D-Dur', root: 50, style: 'Klassik',
    notes: parseNotes('66 66 67 69 69 67 66 64 62 62 64 66 66:1.5 64:0.5 64:2 66 66 67 69 69 67 66 64 62 62 64 66 64:1.5 62:0.5 62:2') },
  { id: 'f-haenschen', title: 'Hänschen klein', composer: 'Traditionell', level: 'Leicht', stars: 2, bpm: 104, keyLabel: 'D-Dur', root: 50, style: 'Volkslied',
    notes: parseNotes('62 62 66 67 69:2 69:2 67 66 64 62 64 66 67:2 0:2 62 62 66 67 69:2 69:2 67 66 64 62 64 66 62:2') },
  { id: 'f-elise', title: 'Für Elise (Anfang)', composer: 'Ludwig van Beethoven', level: 'Leicht', stars: 3, bpm: 104, keyLabel: 'a-Moll', root: 45, style: 'Klassik',
    notes: parseNotes('76:0.5 75:0.5 76:0.5 75:0.5 76:0.5 71:0.5 74:0.5 72:0.5 69:1 0:0.5 60:0.5 64:0.5 69:0.5 71:1 0:0.5 64:0.5 68:0.5 71:0.5 72:1 0:0.5 64:0.5 76:0.5 75:0.5 76:0.5 75:0.5 76:0.5 71:0.5 74:0.5 72:0.5 69:1 0:0.5 60:0.5') },
  { id: 'f-greensleeves', title: 'Greensleeves', composer: 'Traditionell (16. Jh.)', level: 'Mittel', stars: 4, bpm: 84, keyLabel: 'a-Moll', root: 45, style: 'Renaissance / Folk',
    notes: parseNotes('69:1.5 72:0.5 74:1 76:1 77:2 76:1 74:1 71:2 67:1 69:1 71:1 72:2 69:2 0:1 69:1.5 72:0.5 74:1 76:1 77:2 76:1 74:1 71:1 69:1 67:1 69:2 71:2') },
  { id: 'f-badinerie', title: 'Badinerie (Anfang)', composer: 'Johann Sebastian Bach', level: 'Mittel', stars: 5, bpm: 132, keyLabel: 'h-Moll', root: 47, style: 'Barock · Flöten-Suite',
    notes: parseNotes('71:0.5 69:0.5 67:0.5 66:0.5 64:0.5 66:0.5 67:0.5 69:0.5 71:1 74:0.5 73:0.5 71:0.5 69:0.5 67:0.5 66:0.5 64:0.5 66:1 69:0.5 71:0.5 74:0.5 76:0.5 78:0.5 76:0.5 74:0.5 71:1 69:1') },
  { id: 'f-mozart', title: 'Eine kleine Nachtmusik (Thema)', composer: 'W. A. Mozart', level: 'Mittel', stars: 6, bpm: 120, keyLabel: 'D-Dur', root: 50, style: 'Klassik',
    notes: parseNotes('74:1 78:1 81:1 86:2 81:1 78:1 74:1 78:1 81:1 86:2 81:1 78:1 81:1 86:1 88:1 86:1 81:1 78:1 74:2 0:1 73:1 78:1 81:1 86:2') },
  { id: 'f-syrinx', title: 'Syrinx (Anfang)', composer: 'Claude Debussy', level: 'Schwer', stars: 7, bpm: 66, keyLabel: 'h-Moll', root: 47, style: 'Impressionismus · Solo',
    notes: parseNotes('71:3 74:1 71:1 69:2 71:1 74:1 76:2 74:1 71:1 69:2 67:1 66:1 67:2 69:1 71:2 74:1 71:3') },
  { id: 'f-morrison', title: "Morrison's Jig", composer: 'Traditionell (Irish)', level: 'Schwer', stars: 8, bpm: 132, keyLabel: 'e-Moll · 6/8', root: 40, style: 'Irish Folk Reel / Jig',
    notes: parseNotes('64:0.5 67:0.5 71:0.5 71:0.5 67:0.5 64:0.5 64:0.5 67:0.5 71:0.5 74:0.5 71:0.5 67:0.5 64:0.5 67:0.5 69:0.5 67:0.5 64:0.5 62:0.5 64:1') },
  { id: 'f-loco', title: 'Locomotive Breath (Riff)', composer: 'Ian Anderson / Jethro Tull', level: 'Schwer', stars: 9, bpm: 126, keyLabel: 'e-Moll', root: 40, style: 'Rock · Flötenriff',
    notes: parseNotes('64:0.5 64:0.5 65:0.5 64:0.5 63:0.5 64:0.5 67:0.5 64:0.5 64:0.5 64:0.5 65:0.5 64:0.5 63:0.5 64:0.5 69:0.5 67:0.5 64:1 62:0.5 63:0.5 64:1.5') },
  { id: 'f-caprice', title: 'Caprice Nr. 24 (Flötenversion)', composer: 'Niccolò Paganini', level: 'Profi', stars: 10, bpm: 120, keyLabel: 'a-Moll', root: 45, style: 'Virtuose · wie Carmen Entr\u2019acte',
    notes: parseNotes('69:0.5 76:0.5 72:0.5 76:0.5 71:0.5 76:0.5 72:0.5 76:0.5 69:0.5 74:0.5 71:0.5 74:0.5 68:0.5 74:0.5 71:0.5 74:0.5 69:0.5 76:0.5 72:0.5 76:0.5 71:0.5 76:0.5 72:0.5 76:0.5 77:0.5 76:0.5 74:0.5 72:0.5 71:0.5 68:0.5 69:1') },
];

export type FluteVoice = {
  stop: (when?: number) => void;
  setMidi: (midi: number, glideSec?: number) => void;
  setLevel: (vel: number) => void;
  setVibrato: (depthCents: number) => void;
  bend: (cents: number) => void;
  tongue: () => void;
  setFlutter: (on: boolean) => void;
};

/* Querflöten-Klang: reiner Sinus-Grundton + Obertöne + Atemrauschen + Chiff, keine Samples */
export function startFluteTone(ctx: BaseAudioContext, dest: AudioNode, soundingMidi: number, vel: number,
  opts: { typeId: string; breathiness: number; brightness: number; vibratoDepth: number; technique?: string; whistle?: boolean; cents?: number },
  time: number, dur?: number): FluteVoice {
  const type = fluteTypeOf(opts.typeId);
  const whistle = Boolean(opts.whistle);
  const tech = opts.technique ?? 'Normal';
  const f0 = freq(soundingMidi) * Math.pow(2, (opts.cents ?? 0) / 1200);
  const bright = type.bright * (0.4 + opts.brightness / 75) * (0.6 + vel * 0.65);
  const out = ctx.createGain(); out.connect(dest);
  const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.Q.value = 0.6;
  filter.frequency.setValueAtTime(Math.min(10000, 800 + bright * 2800), time);
  const form1 = ctx.createBiquadFilter(); form1.type = 'peaking'; form1.frequency.value = 1250 * type.bright; form1.Q.value = 0.9; form1.gain.value = 4;
  const form2 = ctx.createBiquadFilter(); form2.type = 'peaking'; form2.frequency.value = 2700 * type.bright; form2.Q.value = 1.4; form2.gain.value = 2.2;
  const flutterGain = ctx.createGain(); flutterGain.gain.value = 1;
  filter.connect(form1); form1.connect(form2); form2.connect(flutterGain); flutterGain.connect(out);

  const oscs: OscillatorNode[] = [];
  const vibOsc = ctx.createOscillator(); vibOsc.type = 'sine'; vibOsc.frequency.value = 5.4;
  const vibGain = ctx.createGain();
  vibGain.gain.setValueAtTime(0, time);
  vibGain.gain.linearRampToValueAtTime(whistle ? 0 : opts.vibratoDepth, time + 0.4);
  vibOsc.connect(vibGain); vibOsc.start(time); oscs.push(vibOsc);
  const bendGain = ctx.createGain(); bendGain.gain.value = 0;
  const bendSrc = ctx.createConstantSource(); bendSrc.offset.value = 1;
  bendSrc.connect(bendGain); bendSrc.start(time);

  const mainOscs: { o: OscillatorNode; mult: number }[] = [];
  const addOsc = (oscType: OscillatorType, mult: number, amp: number) => {
    const o = ctx.createOscillator(); o.type = oscType;
    o.frequency.value = f0 * mult;
    vibGain.connect(o.detune); bendGain.connect(o.detune);
    const g = ctx.createGain(); g.gain.value = amp;
    o.connect(g); g.connect(filter); o.start(time);
    oscs.push(o); mainOscs.push({ o, mult });
    return o;
  };
  if (whistle) {
    addOsc('sine', 1, 0.9);
    addOsc('sine', 2, 0.06);
  } else {
    addOsc('sine', 1, 1);
    addOsc('sine', 2, 0.26 * bright);
    addOsc('sine', 3, 0.09 * bright);
    addOsc('sine', 4, 0.035 * bright);
    if (type.id !== 'barock') addOsc('triangle', 1, 0.12);
  }

  /* Atemrauschen (Luftanteil) */
  const noiseSrc = ctx.createBufferSource(); noiseSrc.buffer = noiseBuffer(ctx); noiseSrc.loop = true;
  const bp = ctx.createBiquadFilter(); bp.type = 'bandpass';
  bp.frequency.value = Math.min(9000, f0 * 2); bp.Q.value = 0.6;
  const ng = ctx.createGain();
  ng.gain.value = whistle ? 0 : (opts.breathiness / 100) * type.breath * (0.05 + vel * 0.09);
  noiseSrc.connect(bp); bp.connect(ng); ng.connect(out);
  noiseSrc.start(time);
  const chiff = (at: number, amt: number) => {
    if (whistle) return;
    const src = ctx.createBufferSource(); src.buffer = noiseBuffer(ctx);
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2300 * type.bright; f.Q.value = 0.8;
    const g = ctx.createGain();
    g.gain.setValueAtTime(amt, at);
    g.gain.exponentialRampToValueAtTime(0.001, at + 0.055);
    src.connect(f); f.connect(g); g.connect(out);
    src.start(at); src.stop(at + 0.08);
  };
  chiff(time, 0.16 + vel * 0.12);

  /* Flutterzunge: AM-LFO */
  const flOsc = ctx.createOscillator(); flOsc.type = 'sine'; flOsc.frequency.value = 27;
  const flGain = ctx.createGain(); flGain.gain.value = 0;
  flOsc.connect(flGain); flGain.connect(flutterGain.gain); flOsc.start(time); oscs.push(flOsc);

  const peak = whistle ? 0.16 : Math.max(0.02, vel) * 0.5 * type.gain;
  const attack = whistle ? 0.16 : type.id === 'barock' || type.id === 'block' ? 0.09 : 0.045;
  out.gain.setValueAtTime(0.0001, time);
  out.gain.exponentialRampToValueAtTime(peak, time + attack);
  out.gain.setTargetAtTime(peak * 0.92, time + attack, 0.35);

  let stopped = false;
  const stop = (when = ctx.currentTime) => {
    if (stopped) return; stopped = true;
    const rel = tech === 'Staccato' ? 0.05 : 0.13;
    try {
      out.gain.cancelScheduledValues(when);
      out.gain.setValueAtTime(Math.max(0.0001, out.gain.value), when);
      out.gain.exponentialRampToValueAtTime(0.0001, when + rel);
    } catch { /* noop */ }
    oscs.forEach((o) => { try { o.stop(when + rel + 0.1); } catch { /* noop */ } });
    try { noiseSrc.stop(when + rel + 0.1); } catch { /* noop */ }
    try { bendSrc.stop(when + rel + 0.1); } catch { /* noop */ }
  };
  if (dur !== undefined) stop(time + Math.max(0.08, dur));
  else if (tech === 'Staccato') stop(time + 0.26);
  else {
    oscs.forEach((o) => { try { o.stop(time + 16); } catch { /* noop */ } });
    try { noiseSrc.stop(time + 16); } catch { /* noop */ }
    try { bendSrc.stop(time + 16); } catch { /* noop */ }
  }
  return {
    stop,
    setMidi: (m, glideSec = 0.03) => {
      const f = freq(m);
      mainOscs.forEach(({ o, mult }) => {
        try { o.frequency.setTargetAtTime(f * mult, ctx.currentTime, Math.max(0.008, glideSec / 3)); } catch { /* noop */ }
      });
    },
    setLevel: (v) => {
      try { out.gain.setTargetAtTime(Math.max(0.015, v) * 0.5 * type.gain, ctx.currentTime, 0.05); } catch { /* noop */ }
    },
    setVibrato: (d) => { try { vibGain.gain.setTargetAtTime(d, ctx.currentTime, 0.08); } catch { /* noop */ } },
    bend: (c) => { try { bendGain.gain.setTargetAtTime(c, ctx.currentTime, 0.05); } catch { /* noop */ } },
    tongue: () => {
      const t = ctx.currentTime;
      try {
        out.gain.cancelScheduledValues(t);
        out.gain.setValueAtTime(Math.max(0.01, out.gain.value), t);
        out.gain.exponentialRampToValueAtTime(peak * 0.12, t + 0.022);
        out.gain.exponentialRampToValueAtTime(peak, t + 0.08);
      } catch { /* noop */ }
      chiff(t, 0.2);
    },
    setFlutter: (on) => { try { flGain.gain.setTargetAtTime(on ? 0.5 : 0, ctx.currentTime, 0.06); } catch { /* noop */ } },
  };
}

export type FluteLiveNote = { id: number; midi: number; written: number; start: number; dur: number; keys: FluteKeyId[]; tech?: string; typeId: string; key: string };
export type FluteSheetNote = { midi: number; start: number; dur: number; key: string; keys: FluteKeyId[] };

export function FluteSheet({ notes, currentKey, expectedKey, showFingering }: {
  notes: FluteSheetNote[]; currentKey: string | null; expectedKey: string | null; showFingering: boolean;
}) {
  const W = 980, H = 238, LEFT = 104, BEATS = 16;
  const beatW = (W - LEFT - 24) / BEATS;
  const maxStart = notes.length ? Math.max(...notes.map((n) => n.start)) : 0;
  const focus = notes.find((n) => n.key === (currentKey ?? expectedKey));
  const focusBeat = focus ? focus.start : maxStart;
  const windowStart = Math.max(0, Math.floor(focusBeat / BEATS) * BEATS);
  const visible = notes.filter((n) => n.start >= windowStart && n.start < windowStart + BEATS);
  const bottom = 142, gap = 11;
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
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto block" role="img" aria-label="Querflöten-Notenblatt">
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
          Greife Klappen und blase an – die Noten erscheinen hier.
        </text>
      )}
      {visible.map((n) => {
        const x = LEFT + (n.start - windowStart) * beatW + beatW * 0.42;
        const isCur = n.key === currentKey, isExp = n.key === expectedKey;
        const col = isCur ? '#e8321e' : isExp ? '#c2570a' : '#1c1814';
        if (n.midi === 0) {
          return (
            <g key={n.key}>
              {(isCur || isExp) && <circle cx={x} cy={bottom - 22} r={17} fill="#ffb020" opacity={0.45} />}
              <path d={`M ${x - 5} ${bottom - 34} q 12 4 4 12 q -8 7 3 12`} fill="none" stroke={col} strokeWidth={2.6} strokeLinecap="round" />
              <circle cx={x - 4} cy={bottom - 16} r={3.4} fill={col} />
            </g>
          );
        }
        const y = yFor(n.midi);
        const stemUp = n.midi < 71;
        const stemX = stemUp ? x + 6.4 : x - 6.4;
        const stemY2 = stemUp ? y - 36 : y + 36;
        const hollow = n.dur >= 2;
        return (
          <g key={n.key}>
            {(isCur || isExp) && <circle cx={x} cy={y} r={16} fill="#ffb020" opacity={isCur ? 0.55 : 0.4} className={isExp ? 'animate-pulse' : ''} />}
            {ledgerYs(n.midi).map((ly, i) => (
              <line key={i} x1={x - 12} x2={x + 12} y1={ly} y2={ly} stroke="#2b2620" strokeWidth={1.2} />
            ))}
            {isBlack(n.midi) && <text x={x - 21} y={y + 6} fontSize={19} fill={col} fontFamily="serif">♯</text>}
            {n.dur < 4 && <line x1={stemX} x2={stemX} y1={y} y2={stemY2} stroke={col} strokeWidth={1.7} />}
            {n.dur < 1 && (
              <path d={stemUp ? `M ${stemX} ${stemY2} q 11 3 9 15 q -3 -8 -9 -9` : `M ${stemX} ${stemY2} q 11 -3 9 -15 q -3 8 -9 9`}
                fill={col} stroke={col} strokeWidth={1} />
            )}
            {n.dur < 0.5 && (
              <path d={stemUp ? `M ${stemX} ${stemY2 + 9} q 11 3 9 15 q -3 -8 -9 -9` : `M ${stemX} ${stemY2 - 9} q 11 -3 9 -15 q -3 8 -9 9`}
                fill={col} stroke={col} strokeWidth={1} />
            )}
            <ellipse cx={x} cy={y} rx={7.2} ry={5} fill={hollow ? 'var(--paper)' : col}
              stroke={col} strokeWidth={hollow ? 2 : 1} transform={`rotate(-18 ${x} ${y})`} />
            {(n.dur === 1.5 || n.dur === 0.75 || n.dur === 3) && <circle cx={x + 14} cy={y - 2} r={2.4} fill={col} />}
            {n.dur <= 0.5 && <circle cx={x} cy={stemUp ? y - 18 : y + 18} r={2.6} fill={col} />}
            {n.start % 4 === 0 && n.dur >= 1 && (
              <text x={x} y={stemUp ? y - 24 : y + 30} textAnchor="middle" fontSize={16} fontWeight={700} fill={col}>&gt;</text>
            )}
            {showFingering && n.keys.length > 0 && (
              <text x={x} y={Math.min(y, stemY2) - 8} textAnchor="middle" fontSize={10.5} fontWeight={700} fill={isCur || isExp ? '#c2570a' : '#0f766e'} className="mono">
                {fluteFingLabel(n.keys)}
              </text>
            )}
            <text x={x} y={bottom + 36} textAnchor="middle" fontSize={11.5}
              fill={isCur || isExp ? '#c2570a' : '#8a7d66'} fontWeight={isCur || isExp ? 700 : 400}>
              {noteName(n.midi)}
            </text>
          </g>
        );
      })}
      <text x={W - 16} y={H - 10} textAnchor="end" fontSize={11} fill="#8a7d66">
        Griff über der Note: links/rechts · G Gis · D Dis · C Cis · T Triller · FC/FH Fuß
      </text>
    </svg>
  );
}

export const FLUTE_MIX = { Kick: 85, Snare: 85, HiHat: 85, Toms: 85, Becken: 85, Percussion: 85 };
export const FLUTE_TUN = { kick: 0, snare: 0, toms: 0 };
export const PAN_NOTES = [67, 69, 71, 72, 74, 76, 78, 79, 81, 83, 84, 86, 88, 90, 91];
export const FLUTE_BODY: Record<string, { body: string; right: string }> = {
  silber: { body: 'linear-gradient(#f2f2f5,#9a9aa2 45%,#e8e8ec 62%,#6a6a72)', right: '2%' },
  gold: { body: 'linear-gradient(#ffe9a8,#d4a017 45%,#f7d774 62%,#8a6410)', right: '2%' },
  barock: { body: 'linear-gradient(#c89858,#6e4423 50%,#e0b070 65%,#4a2c14)', right: '2%' },
  piccolo: { body: 'linear-gradient(#f2f2f5,#9a9aa2 45%,#e8e8ec 62%,#6a6a72)', right: '20%' },
  alt: { body: 'linear-gradient(#f2f2f5,#9a9aa2 45%,#e8e8ec 62%,#6a6a72)', right: '0%' },
  bass: { body: 'linear-gradient(#d8d8de,#8a8a92 45%,#c8c8ce 62%,#55555e)', right: '0%' },
  block: { body: 'linear-gradient(#a8703c,#6e4423 50%,#c89858 65%,#4a2c14)', right: '12%' },
  whistle: { body: 'linear-gradient(#5c5142,#3a332a 50%,#7a6f5c 65%,#241f18)', right: '26%' },
  pan: { body: 'linear-gradient(#f2f2f5,#9a9aa2 45%,#e8e8ec 62%,#6a6a72)', right: '2%' },
};
export const FLUTE_KEY_POS: { k: FluteKeyId; x: number; up?: boolean; small?: boolean }[] = [
  { k: 'L1', x: 27 }, { k: 'L2', x: 34 }, { k: 'L3', x: 41 },
  { k: 'R1', x: 55 }, { k: 'R2', x: 62 }, { k: 'R3', x: 69 },
  { k: 'GIS', x: 41, up: true }, { k: 'DIS', x: 55, up: true },
  { k: 'TR1', x: 62, up: true, small: true }, { k: 'TR2', x: 69, up: true, small: true },
  { k: 'CIS', x: 82, up: true, small: true },
  { k: 'FC', x: 87 }, { k: 'FH', x: 93 },
];

export function FluteMode(props: {
  active: boolean;
  ensureCtx: () => AudioContext;
  getDest: () => AudioNode;
  bpm: number;
  setBpm: (b: number) => void;
  onRecord: (ev: { midi: number; vel: number; technique?: string; typeId: string }) => void;
  onLive: (notes: FluteLiveNote[]) => void;
  onHead: (title: string, sub: string) => void;
  clearNonce: number;
  externalLoad?: { idx: number; nonce: number };
  padsSection: React.ReactNode;
  seqSection: React.ReactNode;
}) {
  const btn = 'inline-flex items-center gap-1.5 px-3 py-2 rounded-lg font-semibold text-sm transition active:scale-95 disabled:opacity-40';
  const panel = 'rounded-2xl border border-[var(--line)] bg-[var(--panel)] shadow-[0_10px_30px_rgba(0,0,0,.45)]';
  const [typeId, setTypeId] = useState<FluteTypeId>('silber');
  const [mode, setMode] = useState<'free' | 'song'>('free');
  const [songIdx, setSongIdx] = useState(0);
  const [playState, setPlayState] = useState<'idle' | 'listen' | 'learn' | 'learnDone'>('idle');
  const [pos, setPos] = useState(-1);
  const [tempo, setTempo] = useState(0.9);
  const [loopSong, setLoopSong] = useState(false);
  const [keys, setKeys] = useState<FluteKeyId[]>(() => fluteFingering(74));
  const [breath, setBreath] = useState(55);
  const [blowing, setBlowing] = useState(false);
  const [technique, setTechnique] = useState<'Normal' | 'Legato' | 'Staccato' | 'Doppelzunge' | 'Flutterzunge' | 'Glissando'>('Normal');
  const [whistle, setWhistle] = useState(false);
  const [beatbox, setBeatbox] = useState(false);
  const [bend, setBend] = useState(0);
  const [vib, setVib] = useState(18);
  const [vibBoost, setVibBoost] = useState(false);
  const [breathiness, setBreathiness] = useState(35);
  const [brightness, setBrightness] = useState(55);
  const [room, setRoom] = useState<'saal' | 'kirche' | 'wald'>('saal');
  const [roomAmt, setRoomAmt] = useState(35);
  const [quantize, setQuantize] = useState<'aus' | '1/8' | '1/16' | 'swing'>('1/16');
  const [showFingeringSheet, setShowFingeringSheet] = useState(true);
  const [showChart, setShowChart] = useState(false);
  const [liveNotes, setLiveNotes] = useState<FluteLiveNote[]>([]);
  const [backing, setBacking] = useState<'aus' | 'klassik' | 'irish' | 'jazz' | 'film'>('aus');
  const [metronome, setMetronome] = useState(false);
  const [scaleType, setScaleType] = useState<'penta' | 'dur'>('penta');
  const [scaleRoot, setScaleRoot] = useState(2);
  const [showScale, setShowScale] = useState(true);
  const [last, setLast] = useState('—');
  const [feedback, setFeedback] = useState('');
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [errors, setErrors] = useState(0);
  const [airFx, setAirFx] = useState(0);
  const [panNote, setPanNote] = useState<number | null>(null);
  const [spaceHeld, setSpaceHeld] = useState(false);

  const type = fluteTypeOf(typeId);
  const isPan = typeId === 'pan';
  const song = FLUTE_SONGS[songIdx];
  useEffect(() => {
    const el = props.externalLoad;
    if (!el || el.nonce === 0 || !FLUTE_SONGS[el.idx]) return;
    setSongIdx(el.idx); setMode('song'); setPlayState('idle'); setPos(-1);
    props.setBpm(FLUTE_SONGS[el.idx].bpm); props.ensureCtx();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.externalLoad?.nonce]);
  const register = (breath < 38 ? 1 : breath < 72 ? 2 : 3) as 1 | 2 | 3;

  const cfgRef = useRef({ typeId, technique, whistle, beatbox, bend, vib, vibBoost, breathiness, brightness,
    mode, songIdx, tempo, quantize, loopSong, bpm: props.bpm });
  cfgRef.current = { typeId, technique, whistle, beatbox, bend, vib, vibBoost, breathiness, brightness,
    mode, songIdx, tempo, quantize, loopSong, bpm: props.bpm };
  const keysRef = useRef(keys); keysRef.current = keys;
  const breathRef = useRef(breath); breathRef.current = breath;
  const isPanRef = useRef(isPan); isPanRef.current = isPan;
  const onRecordRef = useRef(props.onRecord); onRecordRef.current = props.onRecord;
  const onLiveRef = useRef(props.onLive); onLiveRef.current = props.onLive;
  const voiceRef = useRef<FluteVoice | null>(null);
  const blowingRef = useRef(false);
  const soundingRef = useRef<number | null>(null);
  const liveRef = useRef<FluteLiveNote[]>([]);
  const anchorRef = useRef<number | null>(null);
  const lastHitRef = useRef(0);
  const idRef = useRef(1);
  const timersRef = useRef<number[]>([]);
  const learnRef = useRef({ active: false, idx: 0, lastAt: 0, lastStart: 0 });
  const verbRef = useRef<{ input: GainNode; conv: ConvolverNode; wet: GainNode } | null>(null);
  const doubleTongueRef = useRef<number | null>(null);
  const panVoiceRef = useRef<FluteVoice | null>(null);
  const panDownRef = useRef(false);
  const currentNoteRef = useRef<{ id: number; at: number } | null>(null);
  const spaceHeldRef = useRef(false);
  const blowDragRef = useRef<{ y: number; breath: number } | null>(null);

  const computeSounding = useCallback((ks: FluteKeyId[], breathVal: number, tid: string): { written: number; sounding: number } | null => {
    const base = fluteMidiFromKeys(ks, tid);
    if (base === null) return null;
    const reg = breathVal < 38 ? 1 : breathVal < 72 ? 2 : 3;
    const written = tid === 'whistle' ? base : base + (reg - 1) * 12;
    return { written, sounding: written + fluteTypeOf(tid).transpose };
  }, []);
  const cur = useMemo(() => computeSounding(keys, breath, typeId), [computeSounding, keys, breath, typeId]);

  const ensureVerb = useCallback((): GainNode => {
    const ctx = props.ensureCtx();
    if (!verbRef.current) {
      const input = ctx.createGain();
      const conv = ctx.createConvolver();
      conv.buffer = tongueVerbBuffer(ctx, 'flute-saal', 2.8);
      const wet = ctx.createGain(); wet.gain.value = 0.3;
      input.connect(conv); conv.connect(wet); wet.connect(props.getDest());
      verbRef.current = { input, conv, wet };
    }
    return verbRef.current.input;
  }, [props.ensureCtx, props.getDest]);

  useEffect(() => {
    const v = verbRef.current;
    if (!v) return;
    const ctx = props.ensureCtx();
    const len = room === 'kirche' ? 4.5 : room === 'wald' ? 1.8 : 2.8;
    v.conv.buffer = tongueVerbBuffer(ctx, `flute-${room}`, len);
    v.wet.gain.setTargetAtTime(roomAmt / 130, ctx.currentTime, 0.05);
  }, [room, roomAmt, props.ensureCtx]);

  const stopTimers = useCallback(() => {
    timersRef.current.forEach((t) => window.clearTimeout(t));
    timersRef.current = [];
  }, []);

  const finalizeNote = useCallback(() => {
    const c = currentNoteRef.current;
    if (!c) return;
    currentNoteRef.current = null;
    const secPerBeat = 60 / cfgRef.current.bpm;
    const dur = Math.max(0.25, Math.round(((performance.now() / 1000 - c.at) / secPerBeat) * 16) / 16);
    liveRef.current = liveRef.current.map((n) => (n.id === c.id ? { ...n, dur } : n));
    setLiveNotes(liveRef.current);
    onLiveRef.current(liveRef.current);
  }, []);

  const registerNoteOn = useCallback((written: number, sounding: number, noteKeys: FluteKeyId[], user: boolean) => {
    const cfg = cfgRef.current;
    const now = performance.now() / 1000;
    setLast(`${noteName(written)} → klingt ${noteName(sounding)} · ${noteKeys.length} Klappen`);
    if (!user) return;
    onRecordRef.current({
      midi: sounding, vel: Math.min(1, Math.max(0.25, breathRef.current / 100)),
      technique: cfg.whistle ? 'Whistle Tones' : cfg.technique, typeId: cfg.typeId,
    });
    if (cfg.mode === 'free') {
      finalizeNote();
      const secPerBeat = 60 / cfg.bpm;
      if (anchorRef.current === null || now - lastHitRef.current > secPerBeat * 8) {
        const lastStart = liveRef.current.length ? Math.max(...liveRef.current.map((n) => n.start)) : -4;
        const nextBar = Math.max(0, Math.ceil((lastStart + 0.01) / 4) * 4);
        anchorRef.current = now - nextBar * secPerBeat;
      }
      lastHitRef.current = now;
      const rawBeat = (now - anchorRef.current) / secPerBeat;
      const q = cfg.quantize;
      let start = q === '1/8' ? Math.round(rawBeat * 2) / 2
        : q === 'aus' ? Math.round(rawBeat * 16) / 16
        : Math.round(rawBeat * 4) / 4;
      if (q === 'swing' && Math.round(start * 4) % 2 === 1) start += 1 / 12;
      const nid = idRef.current++;
      const note: FluteLiveNote = {
        id: nid, midi: sounding, written, start: Math.max(0, start), dur: 0.5,
        keys: [...noteKeys], tech: cfg.whistle ? 'Whistle Tones' : cfg.technique,
        typeId: cfg.typeId, key: `f${nid}`,
      };
      currentNoteRef.current = { id: nid, at: now };
      liveRef.current = [...liveRef.current.slice(-255), note];
      setLiveNotes(liveRef.current);
      onLiveRef.current(liveRef.current);
    }
    const lr = learnRef.current;
    if (lr.active) {
      const sg = FLUTE_SONGS[cfg.songIdx];
      const expected = sg.notes[lr.idx];
      if (expected) {
        if (expected.midi === 0) { lr.idx += 1; setPos(lr.idx); return; }
        if (written === expected.midi) {
          const secPerBeat = 60 / (sg.bpm * cfg.tempo);
          let points = 100; let label = 'Perfect!';
          if (lr.lastAt > 0) {
            const expectedGap = (expected.start - lr.lastStart) * secPerBeat;
            if (expectedGap > 0.06) {
              const dev = Math.abs((now - lr.lastAt) - expectedGap) / expectedGap;
              if (dev > 0.45) { points = 35; label = 'Good – Timing üben'; }
              else if (dev > 0.2) { points = 65; label = 'Good!'; }
            }
          }
          setFeedback(label);
          setCombo((c) => { setScore((sc) => sc + points + c * 5); return c + 1; });
          lr.lastAt = now; lr.lastStart = expected.start;
          lr.idx += 1; setPos(lr.idx);
          if (lr.idx >= sg.notes.length) {
            lr.active = false;
            setPlayState('learnDone');
            setFeedback('Stück geschafft! 🎉');
            if (cfg.loopSong) timersRef.current.push(window.setTimeout(() => startLearnRef.current(), 1000));
          }
        } else if (written % 12 === expected.midi % 12) {
          setFeedback(`Richtiger Ton – Oktave wechseln (${written < expected.midi ? 'mehr Luft' : 'weniger Luft'})`);
        } else {
          setErrors((e) => e + 1);
          setCombo(0);
          setFeedback(`Miss – erwartet ${noteName(expected.midi)}`);
        }
      }
    }
  }, [finalizeNote]);

  const startBlow = useCallback((user = true) => {
    const cfg = cfgRef.current;
    const ctx = props.ensureCtx();
    const dest = ensureVerb();
    const cs = computeSounding(keysRef.current, breathRef.current, cfg.typeId);
    if (!cs) { setFeedback('Diese Griffkombination gibt keinen Ton – Grifftabelle hilft.'); return; }
    voiceRef.current?.stop();
    const vel = Math.min(1, Math.max(0.2, breathRef.current / 100));
    const voice = startFluteTone(ctx, dest, cs.sounding, vel, {
      typeId: cfg.typeId, breathiness: cfg.breathiness, brightness: cfg.brightness,
      vibratoDepth: cfg.vibBoost ? 45 : cfg.vib, technique: cfg.technique, whistle: cfg.whistle,
    }, ctx.currentTime);
    voice.bend(cfg.bend);
    voice.setFlutter(cfg.technique === 'Flutterzunge');
    voiceRef.current = voice;
    blowingRef.current = true;
    soundingRef.current = cs.sounding;
    setBlowing(true);
    setAirFx((n) => n + 1);
    if (doubleTongueRef.current) { window.clearInterval(doubleTongueRef.current); doubleTongueRef.current = null; }
    if (cfg.technique === 'Doppelzunge') {
      doubleTongueRef.current = window.setInterval(() => voiceRef.current?.tongue(), 150);
    }
    registerNoteOn(cs.written, cs.sounding, keysRef.current, user);
  }, [computeSounding, ensureVerb, registerNoteOn, props.ensureCtx]);
  const startBlowRef = useRef(startBlow); startBlowRef.current = startBlow;

  const stopBlow = useCallback(() => {
    if (doubleTongueRef.current) { window.clearInterval(doubleTongueRef.current); doubleTongueRef.current = null; }
    voiceRef.current?.stop();
    voiceRef.current = null;
    blowingRef.current = false;
    soundingRef.current = null;
    setBlowing(false);
    finalizeNote();
  }, [finalizeNote]);
  const stopBlowRef = useRef(stopBlow); stopBlowRef.current = stopBlow;

  const applyKeys = useCallback((newKeys: FluteKeyId[], user = true) => {
    setKeys(newKeys);
    keysRef.current = newKeys;
    if (!blowingRef.current) return;
    const cfg = cfgRef.current;
    const cs = computeSounding(newKeys, breathRef.current, cfg.typeId);
    if (!cs) return;
    const glide = cfg.technique === 'Glissando' ? 0.2 : cfg.technique === 'Legato' ? 0.06 : 0.025;
    voiceRef.current?.setMidi(cs.sounding, glide);
    soundingRef.current = cs.sounding;
    registerNoteOn(cs.written, cs.sounding, newKeys, user);
    if (cfg.technique === 'Staccato') {
      window.setTimeout(() => { if (blowingRef.current) stopBlowRef.current(); }, 270);
    }
  }, [computeSounding, registerNoteOn]);
  const applyKeysRef = useRef(applyKeys); applyKeysRef.current = applyKeys;

  const changeBreath = useCallback((v: number) => {
    const val = Math.min(100, Math.max(5, Math.round(v)));
    setBreath(val);
    breathRef.current = val;
    if (blowingRef.current) {
      const cfg = cfgRef.current;
      const cs = computeSounding(keysRef.current, val, cfg.typeId);
      if (cs && cs.sounding !== soundingRef.current) {
        voiceRef.current?.setMidi(cs.sounding, 0.04);
        soundingRef.current = cs.sounding;
        registerNoteOn(cs.written, cs.sounding, keysRef.current, true);
      }
      voiceRef.current?.setLevel(Math.min(1, Math.max(0.2, val / 100)));
    }
  }, [computeSounding, registerNoteOn]);
  const changeBreathRef = useRef(changeBreath); changeBreathRef.current = changeBreath;
  const breathForRegister = (r: number) => (r === 1 ? 25 : r === 2 ? 55 : 90);

  const toggleKey = (k: FluteKeyId) => {
    props.ensureCtx();
    const curKeys = keysRef.current;
    const next = curKeys.includes(k) ? curKeys.filter((x) => x !== k) : [...curKeys, k];
    applyKeys(next);
  };

  const pressNote = (midi: number) => {
    props.ensureCtx();
    const reg = midi >= 84 ? 3 : midi >= 72 ? 2 : 1;
    const b = breathForRegister(reg);
    setBreath(b); breathRef.current = b;
    applyKeys(fluteFingering(midi, cfgRef.current.typeId));
    if (!blowingRef.current) startBlow();
  };
  const releaseNote = () => { if (!spaceHeldRef.current) stopBlow(); };

  const startListen = useCallback(() => {
    const cfg = cfgRef.current;
    stopTimers();
    learnRef.current.active = false;
    setMode('song');
    setPlayState('listen');
    setFeedback('');
    const sg = FLUTE_SONGS[cfg.songIdx];
    const secPerBeat = 60 / (sg.bpm * cfg.tempo);
    sg.notes.forEach((n, i) => {
      timersRef.current.push(window.setTimeout(() => {
        setPos(i);
        if (n.midi === 0) { stopBlowRef.current(); return; }
        const reg = n.midi >= 84 ? 3 : n.midi >= 72 ? 2 : 1;
        const b = breathForRegister(reg);
        setBreath(b); breathRef.current = b;
        const ks = fluteFingering(n.midi, cfgRef.current.typeId);
        setKeys(ks); keysRef.current = ks;
        const cs = computeSounding(ks, b, cfgRef.current.typeId);
        if (cs) {
          if (blowingRef.current && voiceRef.current) {
            voiceRef.current.setMidi(cs.sounding, 0.02);
            soundingRef.current = cs.sounding;
          } else startBlowRef.current(false);
          setLast(`${noteName(n.midi)} → ${noteName(cs.sounding)}`);
        }
      }, n.start * secPerBeat * 1000));
    });
    const total = (sg.notes[sg.notes.length - 1].start + sg.notes[sg.notes.length - 1].dur) * secPerBeat;
    timersRef.current.push(window.setTimeout(() => {
      stopBlowRef.current();
      setPos(-1);
      if (cfgRef.current.loopSong) startListenRef.current();
      else setPlayState('idle');
    }, total * 1000 + 400));
  }, [computeSounding, stopTimers]);
  const startListenRef = useRef(startListen); startListenRef.current = startListen;

  const startLearn = useCallback(() => {
    stopTimers();
    stopBlowRef.current();
    setMode('song');
    setPlayState('learn');
    setScore(0); setCombo(0); setErrors(0);
    setFeedback('Greife die markierte Note und blase an – Oktave per Luftstärke wechseln.');
    learnRef.current = { active: true, idx: 0, lastAt: 0, lastStart: 0 };
    setPos(0);
    props.ensureCtx();
  }, [stopTimers, props.ensureCtx]);
  const startLearnRef = useRef(startLearn); startLearnRef.current = startLearn;

  const selectSong = (i: number) => {
    stopTimers();
    stopBlow();
    learnRef.current.active = false;
    setSongIdx(i);
    setMode('song');
    setPlayState('idle');
    setPos(-1);
    setFeedback('');
    props.setBpm(FLUTE_SONGS[i].bpm);
    props.ensureCtx();
  };

  const applyType = (id: FluteTypeId) => {
    stopBlow();
    stopPan();
    setTypeId(id);
    if (id === 'whistle') {
      const ks = whistleFingering(74);
      setKeys(ks); keysRef.current = ks;
    }
    props.ensureCtx();
  };

  /* Panflöte */
  const playPan = (midi: number) => {
    const ctx = props.ensureCtx();
    const dest = ensureVerb();
    panVoiceRef.current?.stop();
    const voice = startFluteTone(ctx, dest, midi, 0.85, {
      typeId: 'pan', breathiness: 30, brightness: 60, vibratoDepth: 8, technique: 'Normal',
    }, ctx.currentTime);
    panVoiceRef.current = voice;
    setPanNote(midi);
    registerNoteOn(midi, midi, [], true);
  };
  const stopPan = () => {
    panVoiceRef.current?.stop();
    panVoiceRef.current = null;
    setPanNote(null);
    finalizeNote();
  };

  const beatboxHit = (name: string) => {
    const ctx = props.ensureCtx();
    playDrumSound(ctx, props.getDest(), name, 0.95, ctx.currentTime, 'A');
  };

  /* Tastatur */
  useEffect(() => {
    if (!props.active) return;
    const down = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const k = e.key.toLowerCase();
      if (k === ' ') {
        e.preventDefault();
        spaceHeldRef.current = true; setSpaceHeld(true);
        props.ensureCtx();
        if (!blowingRef.current && !isPanRef.current) startBlowRef.current();
        return;
      }
      if (k === 't') { voiceRef.current?.tongue(); return; }
      if (k === 'v') { setVibBoost(true); voiceRef.current?.setVibrato(45); return; }
      if (k === 'arrowup' || k === 'arrowdown') {
        e.preventDefault();
        changeBreathRef.current(breathRef.current + (k === 'arrowup' ? 8 : -8));
        return;
      }
      const midi = FLUTE_KEYMAP[k];
      if (midi !== undefined && !isPanRef.current) {
        props.ensureCtx();
        const reg = midi >= 84 ? 3 : midi >= 72 ? 2 : 1;
        const b = breathForRegister(reg);
        setBreath(b); breathRef.current = b;
        applyKeysRef.current(fluteFingering(midi, cfgRef.current.typeId));
        if (!blowingRef.current) startBlowRef.current();
      }
    };
    const up = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === ' ') { spaceHeldRef.current = false; setSpaceHeld(false); stopBlowRef.current(); }
      if (k === 'v') { setVibBoost(false); voiceRef.current?.setVibrato(cfgRef.current.vib); }
      if (FLUTE_KEYMAP[k] !== undefined && !spaceHeldRef.current) stopBlowRef.current();
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); };
  }, [props.active, props.ensureCtx]);

  /* Inaktiv: alles stoppen */
  useEffect(() => {
    if (!props.active) {
      stopBlow();
      stopPan();
      stopTimers();
      learnRef.current.active = false;
      setPlayState((s) => (s === 'listen' || s === 'learn' ? 'idle' : s));
    }
  }, [props.active, stopBlow, stopTimers]);

  /* Kopfzeile / LCD */
  useEffect(() => {
    props.onHead(
      mode === 'free' ? `${type.label}-Freemode` : song.title,
      mode === 'free'
        ? `${type.desc} – greifen, anblasen, Notation füllt sich live.`
        : `${song.composer} · ${song.level} · ${song.keyLabel} · ${song.style}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, songIdx, typeId]);

  /* Blatt löschen (global) */
  useEffect(() => {
    if (props.clearNonce === 0) return;
    liveRef.current = [];
    setLiveNotes([]);
    anchorRef.current = null;
    currentNoteRef.current = null;
  }, [props.clearNonce]);

  /* Backing-Tracks */
  useEffect(() => {
    if (backing === 'aus' || !props.active) return;
    const ctx = props.ensureCtx();
    let beat = 0;
    const rootMidi = mode === 'song' ? FLUTE_SONGS[songIdx].root : 50;
    const playBeat = () => {
      const inBar = beat % 4;
      const bar = Math.floor(beat / 4);
      const secPerBeat = 60 / props.bpm;
      const dest = props.getDest();
      const prog = [0, 7, 9, 5];
      const chordRoot = rootMidi + prog[bar % 4];
      if (backing === 'klassik') {
        if (inBar === 0) [0, 4, 7, 11].forEach((iv) => startTone(ctx, dest, chordRoot + 12 + iv, 0.26, 'Grand Piano', ctx.currentTime, secPerBeat * 3.6));
        if (inBar === 2) startTone(ctx, dest, chordRoot + 12 + [0, 4, 7][bar % 3], 0.3, 'E-Piano', ctx.currentTime, secPerBeat * 1.6);
      } else if (backing === 'irish') {
        if (inBar === 0 || inBar === 2) playKitSound(ctx, dest, 'kick', 0.85, ctx.currentTime, 'Studio', FLUTE_MIX, FLUTE_TUN);
        if (inBar === 1 || inBar === 3) playKitSound(ctx, dest, 'snare', 0.75, ctx.currentTime, 'Studio', FLUTE_MIX, FLUTE_TUN);
        playKitSound(ctx, dest, 'hihat', 0.45, ctx.currentTime, 'Studio', FLUTE_MIX, FLUTE_TUN);
        if (inBar === 0) [0, 7, 12].forEach((iv, i) => window.setTimeout(() => startTone(ctx, dest, chordRoot + iv, 0.38, 'E-Piano', ctx.currentTime, secPerBeat * 0.9), i * 40));
      } else if (backing === 'jazz') {
        playKitSound(ctx, dest, 'ride', inBar % 2 ? 0.5 : 0.75, ctx.currentTime, 'Studio', FLUTE_MIX, FLUTE_TUN);
        if (inBar === 2) [0, 4, 7, 10].forEach((iv) => startTone(ctx, dest, chordRoot + 12 + iv, 0.2, 'E-Piano', ctx.currentTime, secPerBeat * 1.8));
        if (inBar === 0) startTone(ctx, dest, chordRoot, 0.55, 'Synth', ctx.currentTime, secPerBeat * 0.9);
      } else {
        if (inBar === 0) [0, 4, 7, 11].forEach((iv) => startTone(ctx, dest, chordRoot + 12 + iv, 0.18, 'Streicher', ctx.currentTime, secPerBeat * 3.8));
      }
      beat++;
    };
    playBeat();
    const timer = window.setInterval(playBeat, (60 / props.bpm) * 1000);
    return () => window.clearInterval(timer);
  }, [backing, props.active, props.bpm, mode, songIdx, props.ensureCtx, props.getDest]);

  /* Metronom */
  useEffect(() => {
    if (!metronome || !props.active) return;
    const ctx = props.ensureCtx();
    let beat = 0;
    const click = () => {
      const t = ctx.currentTime;
      const o = ctx.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(beat % 4 === 0 ? 980 : 740, t);
      o.frequency.exponentialRampToValueAtTime(420, t + 0.07);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.25, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      o.connect(g); g.connect(props.getDest());
      o.start(t); o.stop(t + 0.11);
      beat++;
    };
    click();
    const timer = window.setInterval(click, (60 / props.bpm) * 1000);
    return () => window.clearInterval(timer);
  }, [metronome, props.active, props.bpm, props.ensureCtx, props.getDest]);

  const sheetNotes: FluteSheetNote[] = mode === 'song'
    ? song.notes.map((n, i) => ({
      midi: n.midi === 0 ? 0 : n.midi + type.transpose, start: n.start, dur: n.dur,
      key: `s${i}`, keys: n.midi > 0 ? fluteFingering(n.midi, typeId) : [],
    }))
    : liveNotes.map((n) => ({ midi: n.midi, start: n.start, dur: n.dur, key: n.key, keys: n.keys }));
  const posKey = pos >= 0 && sheetNotes[pos] ? sheetNotes[pos].key : null;
  const scalePcs = (scaleType === 'penta' ? [0, 2, 4, 7, 9] : [0, 2, 4, 5, 7, 9, 11]).map((i) => (scaleRoot + i) % 12);
  const stripStart = typeId === 'whistle' ? 74 : 59;
  const stripEnd = typeId === 'whistle' ? 95 : 88;
  const body = FLUTE_BODY[typeId] ?? FLUTE_BODY.silber;

  return (
    <>
      {/* ===== LCD ===== */}
      <div className="mono rounded-xl px-4 py-2.5 border border-[#4a3205] bg-black shadow-[inset_0_0_24px_rgba(255,176,32,.15)] text-[var(--lcd)] text-xs sm:text-sm flex flex-wrap gap-x-4 gap-y-1 mt-1">
        <span>TYP <b className="uppercase">{type.label}</b></span>
        <span>GRIFF <b>{keys.length ? keys.map((k) => FLUTE_KEY_LABELS[k]).join(' · ') : 'offen'}</b></span>
        <span>NOTE <b>{cur ? `${noteName(cur.written)} → ${noteName(cur.sounding)}` : '—'}</b></span>
        <span>OKTAVE <b>{register}</b></span>
        <span>BPM <b>{Math.round(props.bpm)}</b></span>
        {blowing && <span>♪ BLÄST</span>}
        {whistle && <span>WHISTLE</span>}
        {beatbox && <span>BEATBOX</span>}
      </div>
      {feedback && <p className="mt-2 text-sm text-[var(--amber)]" role="status">{feedback}</p>}
      {(mode === 'song' && playState === 'learn') && (
        <p className="mt-1 text-sm mono">Score <b>{score}</b> · Combo <b>{combo}</b> · Fehler <b>{errors}</b> · Note {Math.min(pos + 1, song.notes.length)}/{song.notes.length}</p>
      )}

      {/* ===== Instrument ===== */}
      {isPan ? (
        <section className={`${panel} mt-4 p-3 sm:p-4`} aria-label="Panflöte">
          <div className="flex items-center gap-2 mb-3 flex-wrap">
            <Wind size={18} className="text-[var(--orange)]" />
            <h2 className="font-bold">Panflöte – Rohre anblasen</h2>
            <span className="text-xs text-[var(--muted)]">Rohre antippen oder darüber ziehen = Glissando · G-Dur, 15 Rohre</span>
          </div>
          <div className="flex items-end gap-1 h-[230px] select-none touch-none"
            onPointerDown={() => { panDownRef.current = true; }}
            onPointerUp={() => { panDownRef.current = false; stopPan(); }}
            onPointerLeave={() => { panDownRef.current = false; stopPan(); }}>
            {PAN_NOTES.map((midi, i) => {
              const h = 100 - i * 3.6;
              const active = panNote === midi;
              return (
                <button key={midi} aria-label={`Panflöten-Rohr ${noteName(midi)}`} aria-pressed={active}
                  onPointerDown={(e) => { e.preventDefault(); playPan(midi); }}
                  onPointerEnter={() => { if (panDownRef.current) playPan(midi); }}
                  className="flex-1 rounded-t-md border-2 transition relative"
                  style={{
                    height: `${h}%`,
                    background: active
                      ? 'linear-gradient(#ffe9a8,#ffb020 55%,#c2570a)'
                      : 'linear-gradient(#e8e8ec,#9a9aa2 55%,#55555e)',
                    borderColor: active ? '#fff' : 'rgba(0,0,0,.5)',
                    boxShadow: active ? '0 0 18px rgba(255,176,32,.7)' : 'inset 0 -8px 12px rgba(0,0,0,.35)',
                  }}>
                  <span className="absolute -bottom-6 left-1/2 -translate-x-1/2 mono text-[10px] text-[var(--muted)]">{noteName(midi)}</span>
                </button>
              );
            })}
          </div>
          <div className="h-7" />
        </section>
      ) : (
        <section className={`${panel} mt-4 p-3 sm:p-4`} aria-label="Querflöte">
          <div className="relative h-[218px] select-none">
            <div className="absolute inset-x-0 top-0 h-full rounded-xl pointer-events-none"
              style={{ background: 'radial-gradient(640px 170px at 50% 0%, rgba(255,176,32,.13), transparent 70%)' }} />
            {/* Korpus */}
            <div className="absolute top-[86px] h-[52px] rounded-full"
              style={{
                left: '1%', right: body.right, background: body.body,
                boxShadow: '0 10px 24px rgba(0,0,0,.6), inset 0 3px 4px rgba(255,255,255,.5), inset 0 -6px 10px rgba(0,0,0,.45)',
              }}>
              {/* Kopfstück + Mundloch */}
              <div className="absolute left-0 top-1/2 -translate-y-1/2 w-[11%] h-[132%] rounded-l-full"
                style={{ background: body.body, boxShadow: 'inset 0 3px 4px rgba(255,255,255,.4)' }} />
              <div className="absolute left-[4.5%] top-1/2 -translate-y-1/2 w-[5%] h-[48%] rounded-[50%] bg-[#0c0c0e] border-2 border-[#d8d8de]" aria-label="Mundloch" />
              {/* Luftstrom */}
              {blowing && (
                <div key={airFx} className="absolute left-[10%] top-1/2 pointer-events-none" aria-hidden>
                  {[0, 1, 2, 3, 4].map((i) => (
                    <span key={i} className="flute-air absolute rounded-full bg-[#bfe8ff]"
                      style={{ width: 5 + i, height: 5 + i, left: i * 8, top: (i % 3 - 1) * 9, animationDelay: `${i * 0.12}s` }} />
                  ))}
                </div>
              )}
              <span className="absolute left-[1%] -bottom-6 mono text-[9px] text-[var(--muted)]">MUNDLOCH</span>
              {/* Fußstück */}
              <div className="absolute right-0 top-1/2 -translate-y-1/2 w-[6%] h-[118%] rounded-r-full"
                style={{ background: body.body, boxShadow: 'inset 0 3px 4px rgba(255,255,255,.4)' }} />
              {/* Klappen */}
              {FLUTE_KEY_POS.map(({ k, x, up, small }) => {
                const pressed = keys.includes(k);
                const expected = mode === 'song' && playState === 'learn' && pos >= 0 && song.notes[pos]
                  ? fluteFingering(song.notes[pos].midi, typeId).includes(k) : false;
                return (
                  <button key={k} aria-label={FLUTE_KEY_LABELS[k]} aria-pressed={pressed}
                    onPointerDown={(e) => { e.preventDefault(); toggleKey(k); }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 font-black transition touch-none
                      ${small ? 'w-6 h-6 text-[8px]' : 'w-9 h-9 sm:w-10 sm:h-10 text-[10px]'}
                      ${pressed
                        ? 'bg-gradient-to-b from-[#ffe9a8] to-[var(--amber)] text-black border-white translate-y-[2px] shadow-[0_0_16px_rgba(255,176,32,.7)]'
                        : expected
                          ? 'bg-[#2a1c05] text-[var(--amber)] border-[var(--orange)] animate-pulse'
                          : 'bg-gradient-to-b from-[#3a3a44] to-[#17171c] text-[var(--ink)] border-[#55555e]'}`}
                    style={{ left: `${x}%`, top: up ? -16 : 26 }}>
                    {k === 'FC' ? 'C' : k === 'FH' ? 'H' : k === 'GIS' ? 'G♯' : k === 'DIS' ? 'D♯' : k === 'CIS' ? 'C♯' : k === 'TR1' ? 'T1' : k === 'TR2' ? 'T2' : k[1]}
                  </button>
                );
              })}
              <span className="absolute left-[27%] -translate-x-1/2 top-[54px] mono text-[9px] text-[var(--muted)]">LINKE HAND</span>
              <span className="absolute left-[62%] -translate-x-1/2 top-[54px] mono text-[9px] text-[var(--muted)]">RECHTE HAND</span>
            </div>
          </div>

          {/* Anblasen + Luftstärke */}
          <div className="flex flex-wrap items-center gap-3 mt-2">
            <button
              onPointerDown={(e) => {
                e.preventDefault();
                props.ensureCtx();
                blowDragRef.current = { y: e.clientY, breath: breathRef.current };
                if (!blowingRef.current) startBlow();
              }}
              onPointerMove={(e) => {
                const d = blowDragRef.current;
                if (d && blowingRef.current && e.buttons) changeBreath(d.breath + (d.y - e.clientY) / 2);
              }}
              onPointerUp={() => { blowDragRef.current = null; if (!spaceHeldRef.current) stopBlow(); }}
              onPointerLeave={() => { blowDragRef.current = null; if (!spaceHeldRef.current) stopBlow(); }}
              aria-pressed={blowing}
              className={`flex-1 min-w-[200px] py-4 rounded-xl font-black tracking-wider text-base transition touch-none select-none ${blowing
                ? 'bg-gradient-to-r from-[var(--amber)] to-[var(--orange)] text-black shadow-[0_0_28px_rgba(255,176,32,.6)]'
                : 'bg-[var(--red)] text-white'}`}>
              {blowing ? '♪ BLÄST – ziehen = Luftstärke' : 'ANBLASEN (halten) · Leertaste'}
            </button>
            <label className="text-sm min-w-[170px] flex-1">
              <span className="flex justify-between font-semibold">
                <span>Luftstärke / Überblasen</span>
                <span className="mono text-[var(--amber)]">{breath}% · Oktave {register}</span>
              </span>
              <input type="range" min={5} max={100} value={breath} className="w-full" aria-label="Luftstärke"
                onChange={(e) => changeBreath(parseInt(e.target.value, 10))} />
            </label>
            <div className="flex rounded-lg overflow-hidden border border-[var(--line)]" role="group" aria-label="Oktave">
              {[1, 2, 3].map((r) => (
                <button key={r} onClick={() => changeBreath(breathForRegister(r))} aria-pressed={register === r}
                  className={`px-3 py-2 font-bold text-sm ${register === r ? 'bg-[var(--amber)] text-black' : 'bg-[var(--panel2)]'}`}>
                  {r}. Okt
                </button>
              ))}
            </div>
          </div>
          <p className="text-xs text-[var(--muted)] mt-1.5">
            Klappen antippen = greifen · Griffwechsel beim Blasen = Legato · <b className="mono text-[var(--amber)]">A W S E D F G Y H U J K</b> = Noten · <b className="mono text-[var(--amber)]">T</b> Zungenstoß · <b className="mono text-[var(--amber)]">V</b> Vibrato · <b className="mono text-[var(--amber)]">↑↓</b> Luftstärke
          </p>
        </section>
      )}

      {/* ===== Notenleiste (Einfach-Modus) ===== */}
      {!isPan && (
        <section className={`${panel} mt-4 p-3 sm:p-4`} aria-label="Notenleiste">
          <div className="flex items-center gap-2 mb-2 flex-wrap">
            <Music size={18} className="text-[var(--orange)]" />
            <h2 className="font-bold">Notenleiste</h2>
            <span className="text-xs text-[var(--muted)]">Note halten – Klappen zeigen den Griff · {typeId === 'whistle' ? 'D5–B6' : 'H3–E6'}</span>
            <div className="ml-auto flex flex-wrap gap-1.5 items-center">
              <select value={scaleType} onChange={(e) => setScaleType(e.target.value as typeof scaleType)} aria-label="Impro-Skala"
                className="bg-[var(--panel2)] border border-[var(--line)] rounded-lg px-2 py-1.5 font-semibold text-sm">
                <option value="penta">Pentatonik</option>
                <option value="dur">Dur</option>
              </select>
              <select value={scaleRoot} onChange={(e) => setScaleRoot(parseInt(e.target.value, 10))} aria-label="Grundton"
                className="bg-[var(--panel2)] border border-[var(--line)] rounded-lg px-2 py-1.5 font-semibold text-sm">
                {NOTE_NAMES.map((n, i) => <option key={n} value={i}>{n}</option>)}
              </select>
              <button aria-pressed={showScale} onClick={() => setShowScale(!showScale)}
                className={`${btn} border ${showScale ? 'bg-[var(--amber)] text-black border-[var(--amber)]' : 'bg-[var(--panel2)] border-[var(--line)]'}`}>
                <Target size={14} /> Impro-Hilfe
              </button>
            </div>
          </div>
          <div className="flex gap-1 overflow-x-auto pb-2 no-scrollbar" role="group" aria-label="Chromatische Notenleiste">
            {Array.from({ length: stripEnd - stripStart + 1 }, (_, i) => stripStart + i).map((midi) => {
              const inScale = showScale && scalePcs.includes(midi % 12);
              const active = cur?.written === midi;
              return (
                <button key={midi} aria-label={`Note ${noteName(midi)}`} aria-pressed={active}
                  onPointerDown={(e) => { e.preventDefault(); pressNote(midi); }}
                  onPointerEnter={(e) => { if (e.buttons) pressNote(midi); }}
                  onPointerUp={releaseNote}
                  onPointerLeave={releaseNote}
                  className={`shrink-0 w-[52px] py-2 rounded-lg border font-bold transition touch-none select-none ${active
                    ? 'bg-[var(--amber)] text-black border-white shadow-[0_0_14px_rgba(255,176,32,.6)]'
                    : inScale
                      ? 'bg-[#2a1c05] text-[var(--amber)] border-[var(--orange)]'
                      : isBlack(midi)
                        ? 'bg-black text-[var(--ink)] border-[var(--line)]'
                        : 'bg-[var(--panel2)] text-[var(--ink)] border-[var(--line)]'}`}>
                  <span className="block text-[13px] leading-tight">{noteName(midi)}</span>
                  <span className="block mono text-[9px] opacity-75 leading-tight">{FLUTE_MIDI_KEY[midi] ?? '·'}</span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* ===== Stücke ===== */}
      <section className="mt-4" aria-label="Flöten-Stücke">
        <div className="flex items-center gap-2 mb-2 flex-wrap">
          <ListMusic size={18} className="text-[var(--orange)]" />
          <h2 className="font-bold text-lg">10 Flöten-Klassiker</h2>
          <button className={`${btn} ml-auto ${mode === 'free' ? 'bg-[var(--red)] text-white' : 'bg-[var(--panel2)] border border-[var(--line)]'}`}
            onClick={() => { stopTimers(); stopBlow(); learnRef.current.active = false; setMode('free'); setPlayState('idle'); setPos(-1); }}>
            <Sparkles size={15} /> Freemode
          </button>
        </div>
        <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar">
          {FLUTE_SONGS.map((s, i) => (
            <button key={s.id} onClick={() => selectSong(i)}
              className={`shrink-0 w-[178px] text-left rounded-xl border p-3 transition active:scale-[0.98] ${mode === 'song' && songIdx === i
                ? 'border-[var(--red)] bg-[#2a1210]' : 'border-[var(--line)] bg-[var(--panel)] hover:border-[#4a4a54]'}`}>
              <div className="mono text-[11px] text-[var(--muted)]">#{i + 1} · {s.bpm} BPM · {s.keyLabel}</div>
              <div className="font-bold leading-snug mt-0.5 [overflow-wrap:anywhere]">{s.title}</div>
              <div className="text-xs text-[var(--muted)] [overflow-wrap:anywhere]">{s.composer}</div>
              <div className="flex items-center gap-1 mt-1.5">
                <span className="flex" aria-label={`Schwierigkeit ${s.stars} von 10`}>
                  {Array.from({ length: 5 }, (_, k) => (
                    <Star key={k} size={12} className={k < Math.ceil(s.stars / 2) ? 'text-[var(--amber)]' : 'text-[#3a3a44]'}
                      fill={k < Math.ceil(s.stars / 2) ? 'currentColor' : 'none'} />
                  ))}
                </span>
                <span className="text-[11px] font-semibold text-[var(--orange)]">{s.level} · {s.stars}/10</span>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* ===== Notenblatt ===== */}
      <section className={`${panel} mt-2 p-3 sm:p-4`} aria-label="Flöten-Notenblatt">
        <div className="flex flex-wrap items-center gap-2 mb-3">
          <Music size={18} className="text-[var(--orange)]" />
          <h2 className="font-bold">Notenblatt</h2>
          <span className="mono text-xs sm:text-sm bg-black/50 border border-[#4a3205] rounded-lg px-2.5 py-1.5 text-[var(--lcd)]">{last}</span>
          {mode === 'song' ? (
            <>
              <button className={`${btn} bg-[var(--orange)] text-black ml-auto`} onClick={startListen}>
                <Play size={15} /> Anhören
              </button>
              <button className={`${btn} bg-[var(--red)] text-white`} onClick={startLearn}>
                <Zap size={15} /> Nachspielen
              </button>
              {(playState === 'listen' || playState === 'learn') && (
                <button className={`${btn} bg-[var(--panel2)] border border-[var(--line)]`}
                  onClick={() => { stopTimers(); stopBlow(); learnRef.current.active = false; setPlayState('idle'); setPos(-1); }}>
                  <Square size={15} /> Stopp
                </button>
              )}
              <label className="flex items-center gap-2 text-sm">
                <Gauge size={15} className="text-[var(--muted)]" />
                <span className="mono font-bold">{Math.round(tempo * 100)}%</span>
                <input type="range" min={50} max={120} value={Math.round(tempo * 100)}
                  onChange={(e) => setTempo(parseInt(e.target.value, 10) / 100)}
                  className="w-24" aria-label="Tempo in Prozent" />
              </label>
              <button aria-pressed={loopSong}
                className={`${btn} border ${loopSong ? 'bg-[var(--amber)] text-black border-[var(--amber)]' : 'bg-[var(--panel2)] border-[var(--line)]'}`}
                onClick={() => setLoopSong(!loopSong)}>
                <Repeat size={15} /> Loop
              </button>
            </>
          ) : (
            <>
              <label className="ml-auto flex items-center gap-2 text-sm">
                <span className="text-[var(--muted)]">Quantisierung</span>
                <select value={quantize} onChange={(e) => setQuantize(e.target.value as typeof quantize)}
                  className="bg-[var(--panel2)] border border-[var(--line)] rounded-lg px-2 py-1.5 font-semibold">
                  <option value="aus">Aus</option>
                  <option value="1/8">1/8</option>
                  <option value="1/16">1/16</option>
                  <option value="swing">Swing</option>
                </select>
              </label>
              <button aria-pressed={showFingeringSheet}
                className={`${btn} border ${showFingeringSheet ? 'bg-[var(--amber)] text-black border-[var(--amber)]' : 'bg-[var(--panel2)] border-[var(--line)]'}`}
                onClick={() => setShowFingeringSheet(!showFingeringSheet)}>
                <Hand size={14} /> Griffe
              </button>
              <button className={`${btn} bg-[var(--panel2)] border border-[var(--line)]`}
                onClick={() => { liveRef.current = []; setLiveNotes([]); anchorRef.current = null; }}>
                <RotateCcw size={15} /> Blatt leeren
              </button>
            </>
          )}
        </div>
        <FluteSheet notes={sheetNotes} currentKey={posKey} expectedKey={playState === 'learn' ? posKey : null} showFingering={showFingeringSheet} />
        <p className="text-xs text-[var(--muted)] mt-2">
          {mode === 'song'
            ? '„Anhören“ leuchtet Klappen + Blatt · „Nachspielen“ wartet auf die richtige Note (Oktave per Luftstärke).'
            : 'Freemode: Blatt füllt sich live – neue Takte kommen automatisch. Griffe über den Noten zeigen links/rechts + Zusatzklappen.'}
        </p>
      </section>

      {/* ===== Typen ===== */}
      <section className={`${panel} mt-4 p-3 sm:p-4`} aria-label="Flöten-Typen">
        <div className="flex items-center gap-2 mb-3 flex-wrap">
          <Wind size={18} className="text-[var(--orange)]" />
          <h2 className="font-bold">Instrument wählen</h2>
          <span className="text-xs text-[var(--muted)]">
            {type.transpose !== 0
              ? `Transposition: gegriffen → klingend ${type.transpose > 0 ? `+${type.transpose}` : type.transpose} Halbtöne`
              : 'Konzert-Tonhöhe (C)'}
          </span>
          <button className={`${btn} bg-[var(--panel2)] border border-[var(--line)] ml-auto`} onClick={() => setShowChart(true)}>
            <BookOpen size={15} /> Grifftabelle
          </button>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-2">
          {FLUTE_TYPES.map((t) => (
            <button key={t.id} onClick={() => applyType(t.id)} aria-pressed={typeId === t.id}
              className={`text-left rounded-xl border p-3 transition active:scale-[0.98] ${typeId === t.id
                ? 'border-[var(--amber)] bg-[#2a1c05]' : 'border-[var(--line)] bg-[var(--panel2)] hover:border-[#4a4a54]'}`}>
              <div className="font-bold leading-snug [overflow-wrap:anywhere]">{t.label}</div>
              <div className="text-xs text-[var(--muted)] [overflow-wrap:anywhere]">{t.desc}</div>
            </button>
          ))}
        </div>
      </section>

      {/* ===== Klang & Techniken ===== */}
      <section className={`${panel} mt-4 p-3 sm:p-4`} aria-label="Flöten-Klang und Techniken">
        <div className="flex items-center gap-2 mb-3 flex-wrap">
          <Volume2 size={18} className="text-[var(--orange)]" />
          <h2 className="font-bold">Klang &amp; Techniken</h2>
          <span className="text-xs text-[var(--muted)]">Volume = Regler oben · Raum = Hall hier</span>
        </div>
        <div className="flex flex-wrap gap-1.5 mb-3" role="group" aria-label="Blastechnik">
          {(['Normal', 'Legato', 'Staccato', 'Doppelzunge', 'Flutterzunge', 'Glissando'] as const).map((t) => (
            <button key={t} onClick={() => { setTechnique(t); if (blowingRef.current) { voiceRef.current?.setFlutter(t === 'Flutterzunge'); } }}
              aria-pressed={technique === t}
              className={`px-3 py-2 rounded-lg font-bold text-sm transition active:scale-95 ${technique === t
                ? 'bg-[var(--amber)] text-black' : 'bg-[var(--panel2)] border border-[var(--line)]'}`}>
              {t}
            </button>
          ))}
          <button aria-pressed={whistle} onClick={() => setWhistle(!whistle)}
            className={`px-3 py-2 rounded-lg font-bold text-sm transition active:scale-95 ${whistle
              ? 'bg-[#bfe8ff] text-black' : 'bg-[var(--panel2)] border border-[var(--line)]'}`}>
            Whistle Tones
          </button>
          <button aria-pressed={beatbox} onClick={() => setBeatbox(!beatbox)}
            className={`px-3 py-2 rounded-lg font-bold text-sm transition active:scale-95 ${beatbox
              ? 'bg-[var(--red)] text-white' : 'bg-[var(--panel2)] border border-[var(--line)]'}`}>
            Beatbox-Flöte
          </button>
        </div>
        {beatbox && (
          <div className="flex flex-wrap gap-2 mb-3" role="group" aria-label="Beatbox-Pads">
            {[['Kick', 'Kick'], ['Snare', 'Snare'], ['HiHat zu', 'HiHat'], ['HiHat offen', 'HiHat offen'], ['Clap', 'Clap'], ['Shaker', 'Shaker']].map(([label, sound]) => (
              <button key={label} onPointerDown={() => beatboxHit(sound)}
                className="px-4 py-3 rounded-xl font-black text-sm bg-[var(--panel2)] border border-[var(--line)] active:scale-90 active:bg-[var(--red)] active:text-white transition">
                {label}
              </button>
            ))}
            <span className="text-xs text-[var(--muted)] self-center">Pads + Flöte gleichzeitig – tu-ka-Style.</span>
          </div>
        )}
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-x-5 gap-y-3">
          <label className="text-sm">
            <span className="flex justify-between font-semibold"><span>Bend</span><span className="mono text-[var(--amber)]">{bend > 0 ? `+${bend}` : bend}¢</span></span>
            <input type="range" min={-150} max={150} value={bend} className="w-full" aria-label="Bend in Cent"
              onChange={(e) => { const v = parseInt(e.target.value, 10); setBend(v); voiceRef.current?.bend(v); }} />
          </label>
          <label className="text-sm">
            <span className="flex justify-between font-semibold"><span>Vibrato</span><span className="mono text-[var(--amber)]">{vib}¢</span></span>
            <input type="range" min={0} max={60} value={vib} className="w-full" aria-label="Vibrato-Tiefe"
              onChange={(e) => { const v = parseInt(e.target.value, 10); setVib(v); if (!vibBoost) voiceRef.current?.setVibrato(v); }} />
          </label>
          <label className="text-sm">
            <span className="flex justify-between font-semibold"><span>Atem / Luftanteil</span><span className="mono text-[var(--amber)]">{breathiness}%</span></span>
            <input type="range" min={0} max={100} value={breathiness} className="w-full" aria-label="Atemanteil"
              onChange={(e) => setBreathiness(parseInt(e.target.value, 10))} />
          </label>
          <label className="text-sm">
            <span className="flex justify-between font-semibold"><span>Helligkeit</span><span className="mono text-[var(--amber)]">{brightness}%</span></span>
            <input type="range" min={0} max={100} value={brightness} className="w-full" aria-label="Helligkeit"
              onChange={(e) => setBrightness(parseInt(e.target.value, 10))} />
          </label>
          <label className="text-sm">
            <span className="flex justify-between font-semibold"><span>Hall-Anteil</span><span className="mono text-[var(--amber)]">{roomAmt}%</span></span>
            <input type="range" min={0} max={100} value={roomAmt} className="w-full" aria-label="Hall-Anteil"
              onChange={(e) => setRoomAmt(parseInt(e.target.value, 10))} />
          </label>
          <label className="text-sm">
            <span className="block font-semibold mb-1">Raum</span>
            <select value={room} onChange={(e) => setRoom(e.target.value as typeof room)} aria-label="Raum"
              className="w-full bg-[var(--panel2)] border border-[var(--line)] rounded-lg px-2 py-1.5 font-semibold">
              <option value="saal">Konzertsaal</option>
              <option value="kirche">Kirche</option>
              <option value="wald">Wald</option>
            </select>
          </label>
        </div>
      </section>

      {/* ===== Begleitung ===== */}
      <section className={`${panel} mt-4 p-3 sm:p-4`} aria-label="Flöten-Begleitung">
        <div className="flex items-center gap-2 mb-3 flex-wrap">
          <Music4 size={18} className="text-[var(--orange)]" />
          <h2 className="font-bold">Begleitung &amp; Üben</h2>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {([['aus', 'Aus'], ['klassik', 'Klassik'], ['irish', 'Irish Folk Reel'], ['jazz', 'Jazz'], ['film', 'Filmmusik Streicher-Pad']] as const).map(([id, label]) => (
            <button key={id} onClick={() => setBacking(id)} aria-pressed={backing === id}
              className={`px-3 py-2 rounded-lg font-bold text-sm transition active:scale-95 ${backing === id
                ? 'bg-[var(--orange)] text-black' : 'bg-[var(--panel2)] border border-[var(--line)]'}`}>
              {label}
            </button>
          ))}
          <button aria-pressed={metronome} onClick={() => setMetronome(!metronome)}
            className={`${btn} border ${metronome ? 'bg-[var(--amber)] text-black border-[var(--amber)]' : 'bg-[var(--panel2)] border-[var(--line)]'}`}>
            <Timer size={15} /> Metronom
          </button>
          <span className="text-xs text-[var(--muted)] self-center">Aufnahme / Playback / Overdub / Loop / WAV-Export oben nehmen die Flöte mit auf.</span>
        </div>
      </section>

      {props.active && (
        <div className="grid lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] gap-4 mt-4">
          {props.seqSection}
          {props.padsSection}
        </div>
      )}

      {/* ===== Grifftabelle-Overlay ===== */}
      {showChart && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/80 pt-[max(1rem,var(--safe-area-inset-top))] pb-6 px-3"
          role="dialog" aria-modal="true" aria-label="Querflöten-Grifftabelle">
          <div className="min-h-full flex items-center justify-center">
            <div className="w-full max-w-2xl rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-5">
              <div className="flex items-center justify-between mb-2 gap-2">
                <h2 className="text-xl font-bold">Grifftabelle <span className="text-sm text-[var(--muted)] font-semibold">
                  {typeId === 'whistle' ? 'Tin Whistle D5–B6' : 'H3–C7 · Oktave 2 = gleicher Griff, mehr Luft'}
                </span></h2>
                <button className={`${btn} bg-[var(--panel2)] border border-[var(--line)] shrink-0`} onClick={() => setShowChart(false)} aria-label="Grifftabelle schließen">
                  <X size={16} />
                </button>
              </div>
              <p className="text-sm text-[var(--muted)] mb-3">Ton antippen: Griff wird gezeigt und kurz angeblasen.</p>
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5 max-h-[58dvh] overflow-y-auto pr-1">
                {Array.from({ length: (typeId === 'whistle' ? 95 : 96) - (typeId === 'whistle' ? 74 : 59) + 1 }, (_, i) => (typeId === 'whistle' ? 74 : 59) + i).map((midi) => {
                  const fing = fluteFingering(midi, typeId);
                  const active = cur?.written === midi;
                  return (
                    <button key={midi}
                      onClick={() => {
                        props.ensureCtx();
                        const reg = midi >= 84 ? 3 : midi >= 72 ? 2 : 1;
                        const b = breathForRegister(reg);
                        setBreath(b); breathRef.current = b;
                        setKeys(fing); keysRef.current = fing;
                        startBlowRef.current(false);
                        window.setTimeout(() => stopBlowRef.current(), 800);
                      }}
                      className={`text-left rounded-xl border p-2.5 transition active:scale-95 ${active
                        ? 'border-[var(--amber)] bg-[#2a1c05]' : 'border-[var(--line)] bg-[var(--panel2)]'}`}>
                      <span className="font-bold">{noteName(midi)}</span>
                      <span className="text-[11px] text-[var(--muted)]"> → {noteName(midi + type.transpose)}</span>
                      <span className="flex gap-1 mt-1.5" aria-hidden>
                        {(['L1', 'L2', 'L3', 'R1', 'R2', 'R3'] as FluteKeyId[]).map((k) => (
                          <span key={k} className="w-3.5 h-3.5 rounded-full border"
                            style={{
                              background: fing.includes(k) ? 'var(--amber)' : 'transparent',
                              borderColor: fing.includes(k) ? 'var(--amber)' : '#6a6a74',
                            }} />
                        ))}
                      </span>
                      <span className="block text-[10px] text-[var(--muted)] mt-1 leading-snug [overflow-wrap:anywhere]">
                        {fing.length ? fing.map((k) => FLUTE_KEY_LABELS[k]).join(' · ') : 'offen (keine Klappe)'}
                      </span>
                    </button>
                  );
                })}
              </div>
              <button className={`${btn} bg-[var(--amber)] text-black w-full justify-center mt-4`} onClick={() => setShowChart(false)}>
                Schließen &amp; spielen
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
