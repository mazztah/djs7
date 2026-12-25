import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Play, Square, Circle, Repeat, Trash2, Download, HelpCircle, X, Volume2, Music, Drum, Piano, Save, FolderOpen, Star, Check, RotateCcw, Gauge, Disc3, ListMusic, Sparkles, ChevronLeft, ChevronRight, Zap, SlidersHorizontal, Music4, AudioLines, Target, Waves, Wind, BookOpen, Leaf, Timer, Hand, FolderGit2 } from 'lucide-react';
import { noiseBuffer } from '../../audio/synthesis';
import { BLAUEN_C, BLAUEN_TITLE, Song, freq, isBlack, noteName, parseNotes } from '../../core/piano-data';
import { diatonic } from '../../notation/piano-sheet';

/* ============================== Saxophon-Daten & Klang ============================== */

export const SAX_TYPES = [
  { id: 'Sopran', tuning: 'Bb', transpose: -2, bright: 1.35, gain: 0.9, desc: 'Bb · gerade · hell' },
  { id: 'Alt', tuning: 'Eb', transpose: -9, bright: 1, gain: 1, desc: 'Eb · Standard' },
  { id: 'Tenor', tuning: 'Bb', transpose: -14, bright: 0.78, gain: 1.05, desc: 'Bb · warm & tief' },
  { id: 'Bariton', tuning: 'Eb', transpose: -21, bright: 0.6, gain: 1.12, desc: 'Eb · sehr tief' },
] as const;
export type SaxTypeId = (typeof SAX_TYPES)[number]['id'];
export const saxTypeOf = (id: string) => SAX_TYPES.find((t) => t.id === id) ?? SAX_TYPES[1];

export const SAX_TECHNIQUES = ['Normal', 'Legato', 'Staccato', 'Subtone', 'Growl', 'Altissimo', 'Multiphonic'] as const;
export type SaxTechnique = (typeof SAX_TECHNIQUES)[number];
export const SAX_MOUTHPIECES = [
  { id: 'Klassik', bright: 0.72, gain: 0.85, desc: 'weich' },
  { id: 'Jazz', bright: 1, gain: 1, desc: 'warm' },
  { id: 'Rock/Funk', bright: 1.45, gain: 1.2, desc: 'scharf & laut' },
] as const;
export type SaxMouthpiece = (typeof SAX_MOUTHPIECES)[number]['id'];

export type SaxKeyId = 'oct' | 'L1' | 'bis' | 'L2' | 'L3' | 'R1' | 'R2' | 'R3' | 'gsharp'
  | 'lowBb' | 'lowB' | 'lowC' | 'lowCs' | 'lowEb' | 'sideBb' | 'sideC'
  | 'palmD' | 'palmEb' | 'palmE' | 'palmF';
export const SAX_KEY_LABELS: Record<SaxKeyId, string> = {
  oct: 'Oktav', L1: 'Links 1', bis: 'Bis', L2: 'Links 2', L3: 'Links 3',
  R1: 'Rechts 1', R2: 'Rechts 2', R3: 'Rechts 3', gsharp: 'Gis',
  lowBb: 'Tief Bb', lowB: 'Tief B', lowC: 'Tief C', lowCs: 'Tief Cis', lowEb: 'Eb-Klappe',
  sideBb: 'Seiten-Bb', sideC: 'Seiten-C',
  palmD: 'Palm D', palmEb: 'Palm Eb', palmE: 'Palm E', palmF: 'Palm F',
};

/* Echte Standard-Grifftabelle, gegriffene Töne Bb3 (58) bis Fis6 (90) */
export function saxFingering(midi: number): SaxKeyId[] {
  if (midi < 58 || midi > 90) return [];
  if (midi >= 86) {
    const palm: SaxKeyId[] = ['oct', 'palmD'];
    if (midi >= 87) palm.push('palmEb');
    if (midi >= 88) palm.push('palmE');
    if (midi >= 89) palm.push('palmF');
    if (midi >= 90) palm.push('sideC');
    return palm;
  }
  const oct = midi >= 74;
  const m = oct ? midi - 12 : midi;
  const all: SaxKeyId[] = ['L1', 'L2', 'L3', 'R1', 'R2', 'R3'];
  let base: SaxKeyId[];
  switch (m) {
    case 58: base = [...all, 'lowBb']; break;
    case 59: base = [...all, 'lowB']; break;
    case 60: base = [...all, 'lowC']; break;
    case 61: base = [...all, 'lowCs']; break;
    case 62: base = [...all]; break;
    case 63: base = [...all, 'lowEb']; break;
    case 64: base = ['L1', 'L2', 'L3', 'R1', 'R2']; break;
    case 65: base = ['L1', 'L2', 'L3', 'R1']; break;
    case 66: base = ['L1', 'L2', 'L3', 'R1', 'R3']; break;
    case 67: base = ['L1', 'L2', 'L3']; break;
    case 68: base = ['L1', 'L2', 'L3', 'gsharp']; break;
    case 69: base = ['L1', 'L2']; break;
    case 70: base = ['L1', 'bis']; break;
    case 71: base = ['L1']; break;
    case 72: base = ['L2']; break;
    default: base = []; break; /* 73 = Cis offen */
  }
  return oct ? ['oct', ...base] : base;
}
export const SAX_FINGERING_MAP = new Map<string, number>();
for (let m = 58; m <= 90; m++) SAX_FINGERING_MAP.set([...saxFingering(m)].sort().join(','), m);
export function saxMidiFromKeys(keys: string[]): number | null {
  const set = new Set(keys);
  const sideBb = set.delete('sideBb');
  const sideC = set.delete('sideC');
  let midi = SAX_FINGERING_MAP.get([...set].sort().join(',')) ?? null;
  if (midi === null) return null;
  if (sideBb && midi % 12 === 11) midi -= 1; /* B + Seiten-Bb = Bb */
  if (sideC && midi % 12 === 11) midi += 1; /* B + Seiten-C = C */
  return midi;
}

export type SaxSong = Song & { style: string; timeSig: number; swing: boolean };
export const SAX_SONGS: SaxSong[] = [
  { id: 's-blaue-berge', title: BLAUEN_TITLE, composer: 'Traditionell · Kinderlied zum Mitsingen', level: 'Leicht', stars: 1, bpm: 120, keyLabel: 'C-Dur (gegriffen)', style: 'Kinderlied / Marsch', timeSig: 4, swing: false,
    notes: parseNotes(BLAUEN_C) },
  { id: 's-ode', title: 'Ode an die Freude', composer: 'Ludwig van Beethoven', level: 'Leicht', stars: 1, bpm: 100, keyLabel: 'D-Dur (gegriffen)', style: 'Klassik / Simple Melody', timeSig: 4, swing: false,
    notes: parseNotes('66 66 67 69 69 67 66 64 62 62 64 66 66:1.5 64:0.5 64:2 66 66 67 69 69 67 66 64 62 62 64 66 64:1.5 62:0.5 62:2') },
  { id: 's-saints', title: 'When the Saints Go Marching In', composer: 'Traditionell / Louis Armstrong', level: 'Leicht', stars: 2, bpm: 112, keyLabel: 'G-Dur (gegriffen)', style: 'New Orleans / Dixieland', timeSig: 4, swing: true,
    notes: parseNotes('67 71 72 74:2 67 71 72 74:2 67 71 72 74:2 71 67 71 69:2 71 71 69 67:2 67 71 74 74:2 72 74 71 67 69:2 67:2 0:2') },
  { id: 's-careless', title: 'Careless Whisper (Intro)', composer: 'George Michael', level: 'Leicht', stars: 3, bpm: 76, keyLabel: 'd-Moll (gegriffen)', style: 'Pop-Ballade', timeSig: 4, swing: false,
    notes: parseNotes('74:1.5 73:0.5 74:1 76:1 79:2 76:1 74:1 72:1.5 71:0.5 72:1 74:1 69:2 0:1 74:1.5 73:0.5 74:1 76:1 81:2 79:1 76:1 74:1.5 76:0.5 74:2 0:1') },
  { id: 's-baker', title: 'Baker Street (Riff)', composer: 'Gerry Rafferty', level: 'Mittel', stars: 4, bpm: 106, keyLabel: 'D-Dur (gegriffen)', style: 'Rock / Pop', timeSig: 4, swing: false,
    notes: parseNotes('74:1 76:1 78:1.5 76:0.5 74:1 71:1 69:2 74:1 76:1 78:1.5 81:0.5 79:1 78:1 76:2 74:1 76:1 78:1.5 76:0.5 74:1 71:1 74:2 73:1 74:3 0:1') },
  { id: 's-panther', title: 'Pink Panther Theme', composer: 'Henry Mancini', level: 'Mittel', stars: 5, bpm: 120, keyLabel: 'e-Moll (gegriffen)', style: 'Jazz / Film', timeSig: 4, swing: true,
    notes: parseNotes('63:0.5 64:0.5 66:0.5 67:1.5 0:0.5 70:0.5 69:0.5 67:0.5 64:0.5 66:0.5 67:1.5 0:0.5 72:0.5 71:0.5 70:0.5 69:0.5 67:0.5 64:0.5 66:0.5 67:1 64:1 76:2 75:0.5 74:0.5 73:0.5 72:0.5 71:2') },
  { id: 's-take5', title: 'Take Five', composer: 'Paul Desmond / Dave Brubeck', level: 'Mittel', stars: 6, bpm: 132, keyLabel: 'eb-Moll (gegriffen)', style: 'Cool Jazz · 5/4', timeSig: 5, swing: true,
    notes: parseNotes('75:1 72:1 70:1 72:1 75:1 78:1 75:1 73:1 72:1 70:1 75:1 72:1 70:1 72:1 75:1 79:1 78:1 75:1 73:1 72:1 70:2 72:1 75:2') },
  { id: 's-misty', title: 'Misty', composer: 'Erroll Garner', level: 'Mittel', stars: 7, bpm: 72, keyLabel: 'Eb-Dur (gegriffen)', style: 'Jazz-Ballade', timeSig: 4, swing: true,
    notes: parseNotes('70:1.5 75:0.5 74:1 72:1 70:2 67:1 70:1 72:1.5 70:0.5 67:1 63:1 65:2 0:1 70:1.5 75:0.5 74:1 72:1 77:2 75:1 74:1 72:1.5 74:0.5 75:3 0:1') },
  { id: 's-fly', title: 'Fly Me to the Moon', composer: 'Bart Howard / Frank Sinatra', level: 'Schwer', stars: 8, bpm: 128, keyLabel: 'a-Moll (gegriffen)', style: 'Jazz-Standard / Swing', timeSig: 4, swing: true,
    notes: parseNotes('72:1 71:1 69:1 67:1 65:1 64:1 62:1 60:1 62:1 64:1 67:2 69:2 71:1 72:1 74:1 76:1 74:1 72:1 71:1 69:1 71:2 69:2 0:1 69:1 72:2 71:1 69:3') },
  { id: 's-parker', title: "Now's the Time / Billie's Bounce", composer: 'Charlie Parker', level: 'Schwer', stars: 9, bpm: 168, keyLabel: 'F-Dur (gegriffen)', style: 'Bebop-Blues', timeSig: 4, swing: true,
    notes: parseNotes('69:0.5 72:0.5 65:0.5 69:0.5 72:0.5 74:0.5 72:0.5 69:0.5 67:0.5 69:0.5 70:0.5 71:0.5 72:1 0:0.5 76:0.5 74:0.5 72:0.5 70:0.5 69:0.5 67:0.5 65:0.5 64:0.5 65:1.5 0:0.5 72:0.5 74:0.5 77:1 76:0.5 74:0.5 72:2') },
  { id: 's-giant', title: 'Giant Steps (Thema)', composer: 'John Coltrane', level: 'Profi', stars: 10, bpm: 180, keyLabel: 'H-Dur (gegriffen)', style: 'Hard Bop / Coltrane Changes', timeSig: 4, swing: true,
    notes: parseNotes('71:1 74:1 70:1 73:1 67:1 71:1 66:1 70:1 74:1 78:1 73:1 77:1 71:2 0:1 79:1 78:1 76:1 74:1 72:1 71:1 74:1 70:1 73:1 67:2 71:2 0:1') },
];

export type SaxVoice = {
  stop: (when?: number) => void;
  setMidi: (midi: number, cents?: number) => void;
  setLevel: (vel: number) => void;
  setVibrato: (depthCents: number) => void;
  bend: (cents: number, glideSec?: number) => void;
  tongue: () => void;
  fallOrDoit: (dir: 1 | -1) => void;
};

export function startSaxTone(ctx: BaseAudioContext, dest: AudioNode, soundingMidi: number, vel: number,
  opts: {
    saxType: string; mouthpiece: string; technique: SaxTechnique;
    breathiness: number; brightness: number; vibratoDepth: number; cents?: number;
  },
  time: number, dur?: number): SaxVoice {
  const type = saxTypeOf(opts.saxType);
  const mp = SAX_MOUTHPIECES.find((m) => m.id === opts.mouthpiece) ?? SAX_MOUTHPIECES[1];
  const tech = opts.technique;
  const cents0 = opts.cents ?? 0;
  const f0 = freq(soundingMidi) * Math.pow(2, cents0 / 1200);
  const subtone = tech === 'Subtone';
  const bright = type.bright * mp.bright * (0.45 + opts.brightness / 90)
    * (subtone ? 0.38 : tech === 'Altissimo' ? 1.5 : tech === 'Growl' ? 1.15 : 1)
    * (0.65 + vel * 0.6);
  const out = ctx.createGain(); out.connect(dest);
  const growlGain = ctx.createGain(); growlGain.gain.value = 1; growlGain.connect(out);
  const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.Q.value = 0.8;
  filter.frequency.setValueAtTime(Math.min(9000, 650 + bright * 2400), time);
  const form1 = ctx.createBiquadFilter(); form1.type = 'peaking';
  form1.frequency.value = 1150 * type.bright; form1.Q.value = 1.0; form1.gain.value = 6;
  const form2 = ctx.createBiquadFilter(); form2.type = 'peaking';
  form2.frequency.value = 2500 * type.bright; form2.Q.value = 1.5; form2.gain.value = 4;
  const form3 = ctx.createBiquadFilter(); form3.type = 'peaking';
  form3.frequency.value = 3800 * type.bright; form3.Q.value = 2; form3.gain.value = tech === 'Growl' ? 5 : 2;
  filter.connect(form1); form1.connect(form2); form2.connect(form3); form3.connect(growlGain);

  const oscs: OscillatorNode[] = [];
  const vibOsc = ctx.createOscillator(); vibOsc.type = 'sine'; vibOsc.frequency.value = 5.2;
  const vibGain = ctx.createGain();
  vibGain.gain.setValueAtTime(0, time);
  vibGain.gain.linearRampToValueAtTime(subtone ? opts.vibratoDepth * 0.5 : opts.vibratoDepth, time + 0.55);
  vibOsc.connect(vibGain); vibOsc.start(time); oscs.push(vibOsc);
  const bendGain = ctx.createGain(); bendGain.gain.value = 0;
  const bendSrc = ctx.createConstantSource(); bendSrc.offset.value = 1;
  bendSrc.connect(bendGain); bendSrc.start(time);

  const mainOscs: { o: OscillatorNode; mult: number }[] = [];
  const addOsc = (oscType: OscillatorType, mult: number, amp: number, detune = 0) => {
    const o = ctx.createOscillator(); o.type = oscType;
    o.frequency.value = f0 * mult; o.detune.value = detune;
    vibGain.connect(o.detune); bendGain.connect(o.detune);
    const g = ctx.createGain(); g.gain.value = amp;
    o.connect(g); g.connect(filter); o.start(time);
    oscs.push(o); mainOscs.push({ o, mult });
    return o;
  };
  addOsc('sawtooth', 1, 0.95);
  addOsc('square', 1, subtone ? 0.18 : 0.34, 3);
  addOsc('sawtooth', 2, subtone ? 0.06 : 0.22);
  addOsc('sine', 3, tech === 'Altissimo' ? 0.3 : 0.08);
  if (tech === 'Multiphonic') {
    addOsc('sawtooth', 1.5, 0.4, -8);
    addOsc('sawtooth', Math.pow(2, 6 / 12), 0.3, 9);
    addOsc('square', 2.76, 0.14);
  }
  if (tech === 'Growl') {
    addOsc('sawtooth', 1, 0.4, 14);
    const am = ctx.createOscillator(); am.type = 'sine'; am.frequency.value = 27;
    const amGain = ctx.createGain(); amGain.gain.value = 0.38;
    growlGain.gain.value = 0.78;
    am.connect(amGain); amGain.connect(growlGain.gain);
    am.start(time); oscs.push(am);
  }
  /* Atemrauschen */
  const noiseSrc = ctx.createBufferSource(); noiseSrc.buffer = noiseBuffer(ctx); noiseSrc.loop = true;
  const bp = ctx.createBiquadFilter(); bp.type = 'bandpass';
  bp.frequency.value = 1800 * type.bright; bp.Q.value = 0.55;
  const ng = ctx.createGain();
  ng.gain.value = (opts.breathiness / 100) * (subtone ? 0.16 : 0.055) * (0.4 + vel);
  noiseSrc.connect(bp); bp.connect(ng); ng.connect(growlGain);
  noiseSrc.start(time);

  const peak = Math.max(0.02, vel) * 0.58 * type.gain * mp.gain * (subtone ? 0.55 : 1);
  const attack = tech === 'Staccato' ? 0.012 : subtone ? 0.14 : tech === 'Legato' ? 0.04 : 0.028;
  out.gain.setValueAtTime(0.0001, time);
  out.gain.exponentialRampToValueAtTime(peak, time + attack);
  out.gain.setTargetAtTime(peak * 0.92, time + attack, 0.4);

  let stopped = false;
  const stop = (when = ctx.currentTime) => {
    if (stopped) return; stopped = true;
    const rel = tech === 'Staccato' ? 0.06 : subtone ? 0.22 : 0.16;
    try {
      out.gain.cancelScheduledValues(when);
      out.gain.setValueAtTime(Math.max(0.0001, out.gain.value), when);
      out.gain.exponentialRampToValueAtTime(0.0001, when + rel);
    } catch { /* noop */ }
    oscs.forEach((o) => { try { o.stop(when + rel + 0.1); } catch { /* noop */ } });
    try { noiseSrc.stop(when + rel + 0.1); } catch { /* noop */ }
    try { bendSrc.stop(when + rel + 0.1); } catch { /* noop */ }
  };
  if (dur !== undefined) stop(time + Math.max(0.07, dur));
  else if (tech === 'Staccato') stop(time + 0.26);
  else {
    oscs.forEach((o) => { try { o.stop(time + 16); } catch { /* noop */ } });
    try { noiseSrc.stop(time + 16); } catch { /* noop */ }
  }
  return {
    stop,
    setMidi: (m, c = 0) => {
      const f = freq(m) * Math.pow(2, c / 1200);
      mainOscs.forEach(({ o, mult }) => {
        try { o.frequency.setTargetAtTime(f * mult, ctx.currentTime, tech === 'Legato' ? 0.07 : 0.03); } catch { /* noop */ }
      });
    },
    setLevel: (v) => {
      try {
        out.gain.setTargetAtTime(Math.max(0.015, v) * 0.58 * type.gain * mp.gain * (subtone ? 0.55 : 1), ctx.currentTime, 0.05);
        filter.frequency.setTargetAtTime(Math.min(9000, 650 + bright * (0.6 + v) * 2000), ctx.currentTime, 0.06);
      } catch { /* noop */ }
    },
    setVibrato: (d) => { try { vibGain.gain.setTargetAtTime(d, ctx.currentTime, 0.08); } catch { /* noop */ } },
    bend: (c, glideSec = 0.06) => {
      try { bendGain.gain.setTargetAtTime(c, ctx.currentTime, glideSec); } catch { /* noop */ }
    },
    tongue: () => {
      const t = ctx.currentTime;
      try {
        out.gain.cancelScheduledValues(t);
        out.gain.setValueAtTime(Math.max(0.01, out.gain.value), t);
        out.gain.exponentialRampToValueAtTime(peak * 0.12, t + 0.025);
        out.gain.exponentialRampToValueAtTime(peak, t + 0.085);
      } catch { /* noop */ }
    },
    fallOrDoit: (dir) => {
      const t = ctx.currentTime;
      try {
        bendGain.gain.cancelScheduledValues(t);
        bendGain.gain.setValueAtTime(bendGain.gain.value, t);
        bendGain.gain.linearRampToValueAtTime(dir * 520, t + 0.42);
        out.gain.cancelScheduledValues(t);
        out.gain.setValueAtTime(Math.max(0.01, out.gain.value), t);
        out.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
      } catch { /* noop */ }
      stop(t + 0.52);
    },
  };
}

/* Saxophon-Notenblatt: Violinschlüssel, Artikulation, Dynamik */
export type SaxSheetNote = { midi: number; start: number; dur: number; key: string };
export function SaxSheet({ notes, currentKey, expectedKey, beatsPerBar, dynamic }: {
  notes: SaxSheetNote[]; currentKey: string | null; expectedKey: string | null;
  beatsPerBar: number; dynamic: string;
}) {
  const W = 980, H = 222, LEFT = 104;
  const BEATS = beatsPerBar * 4;
  const beatW = (W - LEFT - 24) / BEATS;
  const maxStart = notes.length ? Math.max(...notes.map((n) => n.start)) : 0;
  const focus = notes.find((n) => n.key === (currentKey ?? expectedKey));
  const focusBeat = focus ? focus.start : maxStart;
  const windowStart = Math.max(0, Math.floor(focusBeat / BEATS) * BEATS);
  const visible = notes.filter((n) => n.start >= windowStart && n.start < windowStart + BEATS);
  const bottom = 134, gap = 11;
  const yFor = (midi: number) => bottom - (diatonic(midi) - diatonic(64)) * (gap / 2);
  const ledgerYs = (midi: number): number[] => {
    const d = diatonic(midi); const ys: number[] = [];
    const lineDs = [64, 67, 71, 74, 77].map(diatonic);
    const top = Math.max(...lineDs), bot = Math.min(...lineDs);
    for (let ld = top + 2; ld <= d; ld += 2) ys.push(yFor(midi) + (d - ld) * (gap / 2));
    for (let ld = bot - 2; ld >= d; ld -= 2) ys.push(yFor(midi) + (d - ld) * (gap / 2));
    return [...new Set(ys)];
  };
  const xFor = (n: SaxSheetNote) => LEFT + (n.start - windowStart) * beatW + beatW * 0.42;
  /* Legato-Bögen über je 4 aufeinanderfolgende Töne */
  const slurs: { x1: number; x2: number; y: number }[] = [];
  const playable = visible.filter((n) => n.midi > 0);
  for (let i = 0; i + 3 < playable.length; i += 4) {
    const grp = playable.slice(i, i + 4);
    slurs.push({ x1: xFor(grp[0]), x2: xFor(grp[3]), y: Math.min(...grp.map((n) => yFor(n.midi))) - 30 });
  }
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto block" role="img" aria-label="Saxophon-Notenblatt">
      <rect x={0} y={0} width={W} height={H} fill="var(--paper)" rx={10} />
      {[0, 1, 2, 3, 4].map((i) => (
        <line key={i} x1={18} x2={W - 14} y1={bottom - i * gap} y2={bottom - i * gap} stroke="#2b2620" strokeWidth={1.1} />
      ))}
      <line x1={18} x2={18} y1={bottom - 4 * gap} y2={bottom} stroke="#2b2620" strokeWidth={2.4} />
      <text x={26} y={bottom + 10} fontSize={68} fill="#1c1814" fontFamily="serif">𝄞</text>
      <text x={76} y={bottom - 24} fontSize={21} fontWeight={700} fill="#1c1814" fontFamily="serif">{beatsPerBar}</text>
      <text x={76} y={bottom - 2} fontSize={21} fontWeight={700} fill="#1c1814" fontFamily="serif">4</text>
      <text x={LEFT + 2} y={bottom + 34} fontSize={19} fontWeight={700} fontStyle="italic" fill="#1c1814" fontFamily="serif">{dynamic}</text>
      {[0, 1, 2, 3, 4].map((m) => {
        const x = LEFT + m * beatsPerBar * beatW;
        return (
          <g key={m}>
            <line x1={x} x2={x} y1={bottom - 4 * gap} y2={bottom} stroke="#2b2620" strokeWidth={m === 4 ? 3 : 1.2} />
            {m < 4 && <text x={x + 4} y={bottom - 4 * gap - 30} fontSize={12} fill="#7a6f5c" className="mono">{windowStart / beatsPerBar + m + 1}</text>}
          </g>
        );
      })}
      {slurs.map((s, i) => (
        <path key={i} d={`M ${s.x1} ${s.y + 8} Q ${(s.x1 + s.x2) / 2} ${s.y - 12} ${s.x2} ${s.y + 8}`}
          fill="none" stroke="#5c5142" strokeWidth={1.6} />
      ))}
      {visible.length === 0 && (
        <text x={W / 2} y={H / 2 + 4} textAnchor="middle" fontSize={17} fill="#8a7d66">
          Greife einen Ton und blase an – die Noten erscheinen hier.
        </text>
      )}
      {visible.map((n) => {
        const x = xFor(n);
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
            {n.start % beatsPerBar === 0 && n.dur >= 1 && (
              <text x={x} y={stemUp ? y - 24 : y + 30} textAnchor="middle" fontSize={16} fontWeight={700} fill={col}>&gt;</text>
            )}
            <text x={x} y={bottom + 34} textAnchor="middle" fontSize={11.5}
              fill={isCur || isExp ? '#c2570a' : '#8a7d66'} fontWeight={isCur || isExp ? 700 : 400}>
              {noteName(n.midi)}
            </text>
          </g>
        );
      })}
      <text x={W - 16} y={H - 10} textAnchor="end" fontSize={11} fill="#8a7d66">
        · Staccato · &gt; Akzent · Bogen = Legato
      </text>
    </svg>
  );
}

