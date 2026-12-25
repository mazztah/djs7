import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Play, Square, Circle, Repeat, Trash2, Download, HelpCircle, X, Volume2, Music, Drum, Piano, Save, FolderOpen, Star, Check, RotateCcw, Gauge, Disc3, ListMusic, Sparkles, ChevronLeft, ChevronRight, Zap, SlidersHorizontal, Music4, AudioLines, Target, Waves, Wind, BookOpen, Leaf, Timer, Hand, FolderGit2 } from 'lucide-react';
import { noiseBuffer } from '../../audio/synthesis';
import { BLAUEN_C, BLAUEN_TITLE, Song, freq, parseNotes } from '../../core/piano-data';

/* ============================== Geigen-Daten & Klang ============================== */

export const V_TECHNIQUES = ['Arco', 'Pizzicato', 'Staccato', 'Legato', 'Tremolo', 'Harmonics'] as const;
export type VTechnique = (typeof V_TECHNIQUES)[number];
export const V_VARIANTS = ['Solo-Geige', 'Bratsche', 'Cello', 'Streichorchester', 'Fiddle'] as const;
export type VVariant = (typeof V_VARIANTS)[number];
export const V_VARIANT_SHIFT: Record<VVariant, number> = {
  'Solo-Geige': 0, Bratsche: -7, Cello: -12, Streichorchester: 0, Fiddle: 0,
};
/* Saiten von tief nach hoch: G3 D4 A4 E5 */
export const V_STRINGS = [
  { name: 'G', midi: 55, roman: 'IV', label: 'G3' },
  { name: 'D', midi: 62, roman: 'III', label: 'D4' },
  { name: 'A', midi: 69, roman: 'II', label: 'A4' },
  { name: 'E', midi: 76, roman: 'I', label: 'E5' },
];
export const fingerFor = (pos: number) => (pos === 0 ? 0 : pos <= 2 ? 1 : pos <= 4 ? 2 : pos <= 7 ? 3 : 4);
export const bestStringPos = (midi: number): { stringIdx: number; pos: number } => {
  let best = { stringIdx: 3, pos: Math.max(0, midi - 76) };
  let bestScore = 1e9;
  V_STRINGS.forEach((s, i) => {
    const pos = midi - s.midi;
    if (pos < 0 || pos > 12) return;
    const score = pos === 0 ? -2 : pos <= 7 ? pos : pos + 6;
    if (score < bestScore) { bestScore = score; best = { stringIdx: i, pos }; }
  });
  return best;
};
export const V_DYNAMICS = [
  { label: 'pp', vel: 0.22 }, { label: 'p', vel: 0.38 }, { label: 'mp', vel: 0.55 },
  { label: 'mf', vel: 0.72 }, { label: 'f', vel: 0.88 }, { label: 'ff', vel: 1 },
];

export type VSong = Song & { root: number };
export const V_SONGS: VSong[] = [
  { id: 'v-blaue-berge', title: BLAUEN_TITLE, composer: 'Traditionell · Kinderlied zum Mitsingen', level: 'Leicht', stars: 1, bpm: 120, keyLabel: 'C-Dur', root: 60,
    notes: parseNotes(BLAUEN_C) },
  { id: 'v-ode', title: 'Ode an die Freude', composer: 'Ludwig van Beethoven', level: 'Leicht', stars: 1, bpm: 100, keyLabel: 'D-Dur', root: 62,
    notes: parseNotes('66 66 67 69 69 67 66 64 62 62 64 66 66:1.5 64:0.5 64:2 66 66 67 69 69 67 66 64 62 62 64 66 64:1.5 62:0.5 62:2') },
  { id: 'v-twinkle', title: 'Twinkle, Twinkle (Ah vous dirai-je)', composer: 'W. A. Mozart / trad.', level: 'Leicht', stars: 2, bpm: 92, keyLabel: 'D-Dur', root: 62,
    notes: parseNotes('62 62 69 69 71 71 69:2 67 67 66 66 64 64 62:2 69 69 67 67 66 66 64:2 69 69 67 67 66 66 64:2 62 62 69 69 71 71 69:2 67 67 66 66 64 64 62:2') },
  { id: 'v-elise', title: 'Für Elise (Melodie)', composer: 'Ludwig van Beethoven', level: 'Leicht', stars: 3, bpm: 104, keyLabel: 'a-Moll', root: 57,
    notes: parseNotes('76:0.5 75:0.5 76:0.5 75:0.5 76:0.5 71:0.5 74:0.5 72:0.5 69:1 0:0.5 60:0.5 64:0.5 69:0.5 71:1 0:0.5 64:0.5 68:0.5 71:0.5 72:1 0:0.5 64:0.5 76:0.5 75:0.5 76:0.5 75:0.5 76:0.5 71:0.5 74:0.5 72:0.5 69:1 0:0.5 60:0.5 64:0.5 69:0.5 71:1') },
  { id: 'v-canon', title: 'Canon in D (Geigenstimme)', composer: 'Johann Pachelbel', level: 'Mittel', stars: 4, bpm: 72, keyLabel: 'D-Dur', root: 62,
    notes: parseNotes('78:2 76:2 74:2 73:2 71:2 69:2 71:2 73:2 74:1 73:1 71:1 69:1 67:1 66:1 67:1 64:1 66:1 64:1 62:1 61:1 62:1 64:1 66:1 67:1 69:2 66:2') },
  { id: 'v-air', title: 'Air auf der G-Saite', composer: 'Johann Sebastian Bach', level: 'Mittel', stars: 5, bpm: 60, keyLabel: 'D-Dur', root: 62,
    notes: parseNotes('66:2 69:1 71:1 73:2 71:1 69:1 67:2 66:1 64:1 62:2 64:1 66:1 67:2 66:1 64:1 62:3 0:1 66:2 64:1 62:1 61:2 62:1 64:1 66:2 67:1 66:1 64:2 62:2') },
  { id: 'v-spring', title: 'Frühling, 1. Satz (Hauptthema)', composer: 'Antonio Vivaldi', level: 'Mittel', stars: 6, bpm: 112, keyLabel: 'E-Dur', root: 64,
    notes: parseNotes('76:1 71:0.5 76:0.5 71:0.5 76:0.5 75:1 76:1 68:1 71:2 76:1 71:0.5 76:0.5 71:0.5 76:0.5 75:1 76:1 73:1 71:1 68:2 0:1 71:0.5 73:0.5 75:0.5 76:0.5 78:1 76:1 75:2') },
  { id: 'v-czardas', title: 'Csárdás (Anfang)', composer: 'Vittorio Monti', level: 'Schwer', stars: 7, bpm: 96, keyLabel: 'd-Moll', root: 62,
    notes: parseNotes('69:1.5 70:0.5 69:1 67:1 66:2 0:1 74:1.5 73:0.5 74:1 76:1 74:2 0:1 69:0.5 70:0.5 73:0.5 74:0.5 76:0.5 77:0.5 76:0.5 74:0.5 73:0.5 74:0.5 70:0.5 69:0.5 66:2') },
  { id: 'v-swan', title: 'Schwanensee (Thema)', composer: 'Pjotr Tschaikowsky', level: 'Schwer', stars: 8, bpm: 76, keyLabel: 'h-Moll', root: 59,
    notes: parseNotes('71:2 74:1 78:1 76:2 74:1 71:1 69:2 71:1 73:1 74:2 66:2 71:2 74:1 78:1 76:2 74:1 73:1 71:3 0:1 74:1 73:1 71:1 69:1 71:2') },
  { id: 'v-paganini', title: 'Caprice Nr. 24 (Thema)', composer: 'Niccolò Paganini', level: 'Profi', stars: 9, bpm: 120, keyLabel: 'a-Moll', root: 57,
    notes: parseNotes('69:0.5 76:0.5 72:0.5 76:0.5 71:0.5 76:0.5 72:0.5 76:0.5 69:0.5 74:0.5 71:0.5 74:0.5 68:0.5 74:0.5 71:0.5 74:0.5 69:0.5 76:0.5 72:0.5 76:0.5 71:0.5 76:0.5 72:0.5 76:0.5 77:0.5 76:0.5 74:0.5 72:0.5 71:0.5 68:0.5 69:1') },
  { id: 'v-carmen', title: 'Carmen / Zigeunerweisen (Habanera)', composer: 'Georges Bizet / Pablo de Sarasate', level: 'Profi', stars: 10, bpm: 92, keyLabel: 'd-Moll', root: 62,
    notes: parseNotes('74:1.5 73:0.5 72:1 71:1 70:1.5 69:0.5 68:1 69:1 62:2 0:1 74:1.5 73:0.5 72:1 71:1 70:1.5 69:0.5 68:1 69:1 74:1 77:1 76:1.5 74:0.5 73:2 74:2') },
];

export type VVoice = {
  stop: (when?: number) => void;
  setMidi: (midi: number, cents?: number) => void;
  setVibrato: (depthCents: number) => void;
  setLevel: (vel: number) => void;
};

export function startViolinTone(ctx: BaseAudioContext, dest: AudioNode, midi: number, vel: number,
  opts: {
    technique: VTechnique; variant: VVariant; vibratoDepth: number; vibratoRate: number;
    brightness: number; cents?: number; crescendo?: boolean;
  },
  time: number, dur?: number): VVoice {
  const shift = V_VARIANT_SHIFT[opts.variant];
  const cents = opts.cents ?? 0;
  const f0 = freq(midi + shift) * Math.pow(2, cents / 1200);
  const tech = opts.technique;
  const dark = opts.variant === 'Bratsche' ? 0.62 : opts.variant === 'Cello' ? 0.5 : opts.variant === 'Fiddle' ? 1.25 : 1;
  const out = ctx.createGain(); out.connect(dest);
  const trem = ctx.createGain(); trem.gain.value = 1; trem.connect(out);
  const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.Q.value = 0.7;
  const brightHz = (900 + opts.brightness * 42 + vel * 2600) * dark;
  filter.frequency.setValueAtTime(tech === 'Pizzicato' ? brightHz * 1.3 : brightHz, time);
  if (tech === 'Pizzicato') filter.frequency.exponentialRampToValueAtTime(Math.max(300, brightHz * 0.32), time + 0.55);
  /* Korpus-Formanten */
  const form1 = ctx.createBiquadFilter(); form1.type = 'peaking'; form1.frequency.value = 1150 * dark; form1.Q.value = 1.1; form1.gain.value = 5;
  const form2 = ctx.createBiquadFilter(); form2.type = 'peaking'; form2.frequency.value = 2600 * dark; form2.Q.value = 1.6; form2.gain.value = 3.5;
  filter.connect(form1); form1.connect(form2); form2.connect(trem);

  const oscs: OscillatorNode[] = [];
  const vibOsc = ctx.createOscillator(); vibOsc.type = 'sine';
  vibOsc.frequency.value = opts.variant === 'Fiddle' ? opts.vibratoRate * 1.25 : opts.vibratoRate;
  const vibGain = ctx.createGain();
  const vibTarget = tech === 'Pizzicato' || tech === 'Harmonics' ? 0 : opts.vibratoDepth;
  vibGain.gain.setValueAtTime(0, time);
  vibGain.gain.linearRampToValueAtTime(vibTarget, time + 0.45);
  vibOsc.connect(vibGain); vibOsc.start(time); oscs.push(vibOsc);

  const addOsc = (type: OscillatorType, mult: number, amp: number, detuneCents = 0) => {
    const o = ctx.createOscillator(); o.type = type;
    o.frequency.value = f0 * mult; o.detune.value = detuneCents;
    vibGain.connect(o.detune);
    const g = ctx.createGain(); g.gain.value = amp;
    o.connect(g); g.connect(filter); o.start(time); oscs.push(o);
    return o;
  };
  const mainOscs: OscillatorNode[] = [];
  if (tech === 'Harmonics') {
    mainOscs.push(addOsc('sine', 2, 0.85));
    mainOscs.push(addOsc('sine', 3, 0.18));
    mainOscs.push(addOsc('sine', 1, 0.1));
  } else if (tech === 'Pizzicato') {
    mainOscs.push(addOsc('triangle', 1, 1));
    mainOscs.push(addOsc('sawtooth', 1, 0.32));
    mainOscs.push(addOsc('sine', 2, 0.3));
  } else if (opts.variant === 'Streichorchester') {
    [-9, -4, 0, 5, 10].forEach((d, i) => mainOscs.push(addOsc('sawtooth', 1, i === 2 ? 0.5 : 0.34, d)));
    mainOscs.push(addOsc('sawtooth', 2, 0.1));
  } else {
    mainOscs.push(addOsc('sawtooth', 1, 0.92));
    mainOscs.push(addOsc('sawtooth', 1, 0.3, 4));
    mainOscs.push(addOsc('triangle', 2, 0.22));
    mainOscs.push(addOsc('sine', 3, 0.07));
  }

  /* Bogen-Rauschen */
  let noiseSrc: AudioBufferSourceNode | null = null;
  if (tech === 'Arco' || tech === 'Legato' || tech === 'Tremolo' || tech === 'Staccato') {
    noiseSrc = ctx.createBufferSource(); noiseSrc.buffer = noiseBuffer(ctx); noiseSrc.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass';
    bp.frequency.value = 2800 * dark + opts.brightness * 18; bp.Q.value = 0.65;
    const ng = ctx.createGain(); ng.gain.value = 0.028 + vel * 0.05;
    noiseSrc.connect(bp); bp.connect(ng); ng.connect(trem);
    noiseSrc.start(time);
  }

  if (tech === 'Tremolo') {
    const lfo = ctx.createOscillator(); lfo.type = 'sine'; lfo.frequency.value = 11;
    const lg = ctx.createGain(); lg.gain.value = 0.42;
    trem.gain.value = 0.62;
    lfo.connect(lg); lg.connect(trem.gain); lfo.start(time); oscs.push(lfo);
  }

  const peak = Math.max(0.02, vel) * (tech === 'Harmonics' ? 0.34 : tech === 'Pizzicato' ? 0.62 : 0.4);
  const attack = tech === 'Pizzicato' ? 0.003 : tech === 'Staccato' ? 0.012 : tech === 'Legato' ? 0.16 : 0.055;
  out.gain.setValueAtTime(0.0001, time);
  out.gain.exponentialRampToValueAtTime(peak, time + attack);
  if (tech === 'Pizzicato') {
    out.gain.exponentialRampToValueAtTime(0.0001, time + 0.85);
  } else if (opts.crescendo) {
    out.gain.linearRampToValueAtTime(Math.min(0.62, peak * 1.9), time + 2.2);
  } else {
    out.gain.setTargetAtTime(peak * 0.88, time + attack, 0.5);
  }

  let stopped = false;
  const stop = (when = ctx.currentTime) => {
    if (stopped) return; stopped = true;
    const rel = tech === 'Pizzicato' ? 0.05 : tech === 'Staccato' ? 0.07 : 0.28;
    try {
      out.gain.cancelScheduledValues(when);
      out.gain.setValueAtTime(Math.max(0.0001, out.gain.value), when);
      out.gain.exponentialRampToValueAtTime(0.0001, when + rel);
    } catch { /* noop */ }
    oscs.forEach((o) => { try { o.stop(when + rel + 0.1); } catch { /* noop */ } });
    if (noiseSrc) { try { noiseSrc.stop(when + rel + 0.1); } catch { /* noop */ } }
  };
  if (dur !== undefined) stop(time + Math.max(0.07, dur));
  else if (tech === 'Staccato') stop(time + 0.24);
  else if (tech === 'Pizzicato') stop(time + 0.95);
  else {
    oscs.forEach((o) => { try { o.stop(time + 14); } catch { /* noop */ } });
    if (noiseSrc) { try { noiseSrc.stop(time + 14); } catch { /* noop */ } }
  }
  return {
    stop,
    setMidi: (m, c = 0) => {
      const f = freq(m + shift) * Math.pow(2, c / 1200);
      const mults = tech === 'Harmonics' ? [2, 3, 1] : tech === 'Pizzicato' ? [1, 1, 2]
        : opts.variant === 'Streichorchester' ? [1, 1, 1, 1, 1, 2] : [1, 1, 2, 3];
      mainOscs.forEach((o, i) => {
        try { o.frequency.setTargetAtTime(f * (mults[i] ?? 1), ctx.currentTime, 0.045); } catch { /* noop */ }
      });
    },
    setVibrato: (depthCents) => {
      try { vibGain.gain.setTargetAtTime(depthCents, ctx.currentTime, 0.08); } catch { /* noop */ }
    },
    setLevel: (v) => {
      try { out.gain.setTargetAtTime(Math.max(0.015, v) * 0.4, ctx.currentTime, 0.05); } catch { /* noop */ }
    },
  };
}

export function encodeWAV(buffer: AudioBuffer): Blob {
  const ch = Math.min(2, buffer.numberOfChannels);
  const len = buffer.length * ch * 2 + 44;
  const ab = new ArrayBuffer(len); const v = new DataView(ab);
  const wstr = (off: number, s: string) => { for (let i = 0; i < s.length; i++) v.setUint8(off + i, s.charCodeAt(i)); };
  wstr(0, 'RIFF'); v.setUint32(4, len - 8, true); wstr(8, 'WAVEfmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, ch, true);
  v.setUint32(24, buffer.sampleRate, true); v.setUint32(28, buffer.sampleRate * ch * 2, true);
  v.setUint16(32, ch * 2, true); v.setUint16(34, 16, true); wstr(36, 'data');
  v.setUint32(40, len - 44, true);
  const chans: Float32Array[] = [];
  for (let c = 0; c < ch; c++) chans.push(buffer.getChannelData(c));
  let off = 44;
  for (let i = 0; i < buffer.length; i++) for (let c = 0; c < ch; c++) {
    const s = Math.max(-1, Math.min(1, chans[c][i]));
    v.setInt16(off, s * 0x7fff, true); off += 2;
  }
  return new Blob([ab], { type: 'audio/wav' });
}

