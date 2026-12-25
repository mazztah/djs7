import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Play, Square, Circle, Repeat, Trash2, Download, HelpCircle, X, Volume2, Music, Drum, Piano, Save, FolderOpen, Star, Check, RotateCcw, Gauge, Disc3, ListMusic, Sparkles, ChevronLeft, ChevronRight, Zap, SlidersHorizontal, Music4, AudioLines, Target, Waves, Wind, BookOpen, Leaf, Timer, Hand, FolderGit2 } from 'lucide-react';
import { noiseBuffer, playKitSound, startTone } from '../../audio/synthesis';
import { BLAUEN_C, BLAUEN_TITLE, NOTE_NAMES, freq, isBlack, noteName } from '../../core/piano-data';
import { Groove } from '../schlagzeug/data';
import { tongueVerbBuffer } from '../tongue-drum/index';
import { diatonic } from '../../notation/piano-sheet';

/* ============================== Plastikrohre: Boomwhackers & PVC-Orgel ============================== */

export const TUBE_PC_COLORS = ['#e8321e', '#a1123a', '#ff7a1a', '#c2570a', '#ffd60a', '#2fae4e',
  '#0f8a5f', '#06b6c9', '#118ab2', '#7b2ff7', '#b5179e', '#ff5d8f'];
export const tubeColor = (midi: number) => TUBE_PC_COLORS[((midi % 12) + 12) % 12];
export const tubeLengthCm = (midi: number) => Math.round(61 * Math.pow(2, -(midi - 60) / 12));
export const TUBE_KEYS = '1234567890qwertzuiopasdfg';
export const TUBE_MATERIALS = [
  { id: 'boom', label: 'Boomwhackers bunt', desc: 'dünn · ploppig · Schulset', bright: 1.15, decay: 1, metal: 0.05, gain: 1, body: '' },
  { id: 'pvc', label: 'PVC Abwasserrohr grau', desc: 'dick · tief · hohl', bright: 0.62, decay: 1.45, metal: 0.12, gain: 1.12, body: 'linear-gradient(90deg,#5a5f66,#9aa0a8 35%,#6b7078 70%,#3c4046)' },
  { id: 'ht', label: 'HT-Rohr weiß', desc: 'hell · Sanitär-Original', bright: 0.95, decay: 1.2, metal: 0.08, gain: 1.02, body: 'linear-gradient(90deg,#b9b4a8,#ffffff 35%,#ddd8cc 70%,#8f8a7e)' },
  { id: 'well', label: 'Drainage-Wellrohr', desc: 'geriffelt · Schwirren', bright: 0.85, decay: 1.1, metal: 0.1, gain: 0.95, body: 'repeating-linear-gradient(180deg,#2b2b30 0 7px,#55555e 7px 12px,#17171b 12px 17px)' },
  { id: 'pappe', label: 'Papprohr / Klorolle', desc: 'Spaß-Modus · dumpf', bright: 0.34, decay: 0.5, metal: 0, gain: 0.82, body: 'linear-gradient(90deg,#8a6a44,#c8a878 35%,#a8845c 70%,#6e5232)' },
  { id: 'kupfer', label: 'Kupferrohr', desc: 'metallisch · Vergleich', bright: 1.7, decay: 1.8, metal: 0.85, gain: 0.92, body: 'linear-gradient(90deg,#7a3a1c,#e89a62 35%,#b0653a 70%,#5c2a12)' },
  { id: 'bambus', label: 'Bambusrohr', desc: 'warm · natürlich', bright: 0.72, decay: 0.95, metal: 0.04, gain: 0.98, body: 'linear-gradient(90deg,#9a8a4a,#e0d096 35%,#c2b06e 70%,#7a6c36)' },
] as const;
export type TubeMaterialId = (typeof TUBE_MATERIALS)[number]['id'];
export const tubeMaterialOf = (id: string) => TUBE_MATERIALS.find((m) => m.id === id) ?? TUBE_MATERIALS[0];
export const TUBE_TECHNIQUES = ['Auf Tisch', 'Handfläche', 'Knie', 'Rohr gegen Rohr', 'Paddle (PVC)',
  'Schütteln', 'Anblasen', 'Schwirren', 'Kappe zu', 'Werfen'] as const;
export type TubeTechnique = (typeof TUBE_TECHNIQUES)[number];
export const TUBE_SCALES = [
  { id: 'diatonisch', label: 'C-Dur diatonisch (Schulset)', intervals: [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19, 21, 23, 24] },
  { id: 'chromatisch', label: 'Chromatisch', intervals: Array.from({ length: 25 }, (_, i) => i) },
  { id: 'pentatonik', label: 'Pentatonik', intervals: [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24] },
  { id: 'moll', label: 'Moll', intervals: [0, 2, 3, 5, 7, 8, 10, 12, 14, 15, 17, 19, 20, 22, 24] },
  { id: 'blues', label: 'Blues', intervals: [0, 3, 5, 6, 7, 10, 12, 15, 17, 18, 19, 22, 24] },
  { id: 'kinder', label: 'Kinderlieder-Set (benötigte markiert)', intervals: [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19, 21, 23, 24] },
] as const;
export type TubeScaleId = (typeof TUBE_SCALES)[number]['id'];
export const TUBE_ROOMS = [
  { id: 'klasse', label: 'Klassenzimmer', wet: 0.22, len: 0.9 },
  { id: 'turnhalle', label: 'Turnhalle', wet: 0.55, len: 2.8 },
  { id: 'strasse', label: 'Straße', wet: 0.08, len: 0.5 },
  { id: 'konzert', label: 'Konzert', wet: 0.42, len: 3.6 },
] as const;

export type TubeHit = { midis: number[]; start: number; dur: number; tech?: string };
export function parseTubeHits(s: string): TubeHit[] {
  const out: TubeHit[] = [];
  let t = 0;
  s.trim().split(/\s+/).forEach((tok) => {
    const gliss = tok.match(/^(\d+)>(\d+)(?::([\d.]+))?$/);
    if (gliss) {
      const a = parseInt(gliss[1], 10); const b = parseInt(gliss[2], 10);
      const total = parseFloat(gliss[3] || '1');
      const steps = Math.abs(b - a) + 1;
      for (let i = 0; i < steps; i++) {
        out.push({ midis: [a + Math.sign(b - a) * i], start: t + (total / steps) * i, dur: total / steps, tech: 'Glissando' });
      }
      t += total;
      return;
    }
    const m = tok.match(/^(\d+(?:\+\d+)*)(?::([\d.]+))?([cpwg])?$/);
    if (!m) return;
    const dur = parseFloat(m[2] || '1');
    const tech = m[3] === 'c' ? 'Kappe' : m[3] === 'p' ? 'Paddle (PVC)' : m[3] === 'w' ? 'Schwirren' : m[3] === 'g' ? 'Glissando' : undefined;
    out.push({ midis: m[1].split('+').map((v) => parseInt(v, 10)), start: t, dur, tech });
    t += dur;
  });
  return out;
}
export type TubeSong = {
  id: string; title: string; style: string; bpm: number; level: string; stars: number;
  timeSig: string; beatsPerBar: number; hits: TubeHit[];
  setup: { style: 'boom' | 'pvc'; material: TubeMaterialId; scale: TubeScaleId; chroma: boolean; capAll: boolean };
};
export const TUBE_SONGS: TubeSong[] = [
  { id: 'blaue-berge', title: BLAUEN_TITLE, style: 'Kinderlied · C-Dur · zum Mitsingen', bpm: 120, level: 'Leicht', stars: 1, timeSig: '4/4', beatsPerBar: 4,
    setup: { style: 'boom', material: 'boom', scale: 'diatonisch', chroma: false, capAll: false },
    hits: parseTubeHits(BLAUEN_C) },
  { id: 'entchen', title: 'Alle meine Entchen', style: 'Kinderlied · C-Dur', bpm: 104, level: 'Leicht', stars: 1, timeSig: '4/4', beatsPerBar: 4,
    setup: { style: 'boom', material: 'boom', scale: 'kinder', chroma: false, capAll: false },
    hits: parseTubeHits('60 62 64 65 67:2 67:2 69 69 69 69 67:4 69 69 69 69 67:2 65 65 65 65 64:2 64:2 62 62 62 62 60:4') },
  { id: 'haenschen', title: 'Hänschen klein', style: 'Kinderlied · C-Dur', bpm: 112, level: 'Leicht', stars: 2, timeSig: '4/4', beatsPerBar: 4,
    setup: { style: 'boom', material: 'boom', scale: 'kinder', chroma: false, capAll: false },
    hits: parseTubeHits('67 64 64:2 65 62 62:2 60 62 64 65 67 67 67:2 67 64 64:2 65 62 62:2 60 64 67 67 60:4') },
  { id: 't-ode', title: 'Ode an die Freude', style: 'Beethoven · Farbnoten', bpm: 100, level: 'Leicht', stars: 3, timeSig: '4/4', beatsPerBar: 4,
    setup: { style: 'boom', material: 'boom', scale: 'diatonisch', chroma: false, capAll: false },
    hits: parseTubeHits('64 64 65 67 67 65 64 62 60 60 62 64 64:1.5 62:0.5 62:2 64 64 65 67 67 65 64 62 60 60 62 64 62:1.5 60:0.5 60:2') },
  { id: 't-twinkle', title: 'Twinkle, Twinkle', style: 'Traditionell · C-Dur', bpm: 92, level: 'Leicht', stars: 4, timeSig: '4/4', beatsPerBar: 4,
    setup: { style: 'boom', material: 'boom', scale: 'diatonisch', chroma: false, capAll: false },
    hits: parseTubeHits('60 60 67 67 69 69 67:2 65 65 64 64 62 62 60:2 67 67 65 65 64 64 62:2 67 67 65 65 64 64 62:2 60 60 67 67 69 69 67:2') },
  { id: 'jakob', title: 'Bruder Jakob (Kanon)', style: 'Kanon 2–4 Stimmen · tiefes G mit Kappe', bpm: 108, level: 'Mittel', stars: 5, timeSig: '4/4', beatsPerBar: 4,
    setup: { style: 'boom', material: 'boom', scale: 'diatonisch', chroma: false, capAll: false },
    hits: parseTubeHits('60 62 64 60 60 62 64 60 64 65 67:2 64 65 67:2 67:0.5 69:0.5 67:0.5 65:0.5 64 60 67:0.5 69:0.5 67:0.5 65:0.5 64 60 60 55c 60:2 60 55c 60:2') },
  { id: 'pippi', title: 'Pippi Langstrumpf (Thema)', style: 'Freh & bunt · C-Dur', bpm: 132, level: 'Mittel', stars: 6, timeSig: '4/4', beatsPerBar: 4,
    setup: { style: 'boom', material: 'boom', scale: 'diatonisch', chroma: false, capAll: false },
    hits: parseTubeHits('67:0.5 72:0.5 76:0.5 79:1 76:0.5 77:0.5 76:0.5 74:1 72:0.5 74:0.5 76:0.5 74:0.5 72:2 67:0.5 72:0.5 76:0.5 79:1 81:0.5 79:0.5 76:0.5 74:1 76:2 74:0.5 72:0.5 74:0.5 76:0.5 72:2') },
  { id: 'hedwig', title: "Harry Potter – Hedwig's Theme", style: 'Chromatik-Set nötig · e-Moll', bpm: 96, level: 'Mittel', stars: 7, timeSig: '3/4', beatsPerBar: 3,
    setup: { style: 'boom', material: 'boom', scale: 'chromatisch', chroma: true, capAll: false },
    hits: parseTubeHits('71:1 76:1.5 79:0.5 78:1 76:1 83:1 81:2 78:2 76:1.5 79:0.5 78:1 75:1 76:2 71:1 76:1.5 79:0.5 78:1 76:1 83:1 86:1 85:2 84:1 82:1 81:1 80:1 83:2') },
  { id: 'pirate', title: "Pirates of the Caribbean – He's a Pirate", style: 'd-Moll · schnell', bpm: 140, level: 'Schwer', stars: 8, timeSig: '6/8', beatsPerBar: 3,
    setup: { style: 'boom', material: 'boom', scale: 'moll', chroma: false, capAll: false },
    hits: parseTubeHits('62:0.5 62:0.5 64:0.5 65:1 65:0.5 65:0.5 67:0.5 64:0.5 62:0.5 60:0.5 62:1 62:0.5 62:0.5 64:0.5 65:1 65:0.5 65:0.5 67:0.5 64:0.5 62:0.5 60:0.5 62:1 64:0.5 65:0.5 64:0.5 62:2') },
  { id: 'blueman', title: 'Blue-Man-PVC-Groove', style: 'PVC-Orgel · Paddles · Drumbone-Glissandi', bpm: 118, level: 'Schwer', stars: 9, timeSig: '4/4', beatsPerBar: 4,
    setup: { style: 'pvc', material: 'pvc', scale: 'chromatisch', chroma: true, capAll: true },
    hits: parseTubeHits('48p:0.5 48p:0.5 55p:0.5 48p:0.5 50p:0.5 53p:0.5 48p:1 43>55:1 48p:0.5 48p:0.5 58p:0.5 55p:0.5 53p:0.5 50p:0.5 48p:1 55>43:1 48p:0.5 60p:0.5 58p:0.5 55p:1 53p:0.5 50p:0.5 48p:2') },
  { id: 'rohrsolo', title: 'Virtuoses Rohr-Solo', style: 'Akkorde · Glissando · Kappenwechsel · Schwirren', bpm: 120, level: 'Profi', stars: 10, timeSig: '4/4', beatsPerBar: 4,
    setup: { style: 'boom', material: 'well', scale: 'chromatisch', chroma: true, capAll: false },
    hits: parseTubeHits('60+64+67:1 62+65+69:1 64+67+72:1 60>72:1 72w:2 48c:1 55c:0.5 60c:0.5 64:0.5 67:0.5 72:1 71:0.25 69:0.25 67:0.25 65:0.25 64:0.5 62:0.5 60+64+67+72:2 72>60:1 60:2') },
];

/* Synthetisierter Rohrklang: Luftsäule (ungerade Obertöne) + Anschlag-Plopp */
export function playTubeSound(ctx: BaseAudioContext, dest: AudioNode, midi: number, vel: number, time: number,
  opts: { material?: string; technique?: string; plopp?: number; damping?: number; cents?: number; volume?: number }) {
  const mat = tubeMaterialOf(opts.material ?? 'boom');
  const tech = opts.technique ?? 'Auf Tisch';
  const f0 = freq(Math.min(96, Math.max(24, midi))) * Math.pow(2, (opts.cents ?? 0) / 1200);
  const damp = Math.min(1, (opts.damping ?? 25) / 100);
  const techDecay = tech === 'Handfläche' ? 0.62 : tech === 'Knie' ? 0.8 : tech === 'Paddle (PVC)' ? 1.5
    : tech === 'Kappe zu' || tech === 'Kappe' ? 0.75 : tech === 'Rohr gegen Rohr' ? 0.9 : 1;
  const decay = Math.max(0.14, (0.55 + 90 / Math.max(40, f0)) * mat.decay * techDecay * (1 - damp * 0.62));
  const bright = mat.bright * (tech === 'Handfläche' ? 0.55 : tech === 'Knie' ? 0.75
    : tech === 'Rohr gegen Rohr' ? 1.5 : tech === 'Paddle (PVC)' ? 0.7 : 1) * (0.65 + vel * 0.55);
  const out = ctx.createGain();
  out.gain.value = Math.max(0.03, vel) * mat.gain * ((opts.volume ?? 85) / 85) * 1.05;
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass';
  lp.frequency.value = Math.min(9500, 500 + bright * 3600);
  out.connect(lp); lp.connect(dest);
  const partial = (mult: number, amp: number, dec: number, type: OscillatorType = 'sine') => {
    const o = ctx.createOscillator(); o.type = type; o.frequency.value = f0 * mult;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, amp), time + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, time + Math.max(0.08, dec));
    o.connect(g); g.connect(out); o.start(time); o.stop(time + dec + 0.1);
  };
  if (tech === 'Schütteln') {
    for (let i = 0; i < 9; i++) {
      const src = ctx.createBufferSource(); src.buffer = noiseBuffer(ctx); src.loop = true;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass';
      bp.frequency.value = f0 * (2.2 + Math.random() * 2.4); bp.Q.value = 2.4;
      const g = ctx.createGain(); const at = time + i * 0.055 + Math.random() * 0.02;
      g.gain.setValueAtTime(vel * 0.5, at);
      g.gain.exponentialRampToValueAtTime(0.001, at + 0.07);
      src.connect(bp); bp.connect(g); g.connect(out);
      src.start(at); src.stop(at + 0.1);
    }
    partial(1, 0.32, decay * 0.7);
    return;
  }
  partial(1, 0.95, decay);
  partial(3, 0.34 * bright, decay * 0.55);
  partial(5, 0.15 * bright, decay * 0.36);
  partial(2, tech === 'Paddle (PVC)' ? 0.2 : 0.07 * bright, decay * 0.5, 'triangle');
  if (tech === 'Paddle (PVC)') partial(0.5, 0.55, decay * 0.9);
  if (mat.metal > 0.2) {
    partial(2.76, 0.22 * mat.metal * bright, decay * 0.8);
    partial(5.43, 0.12 * mat.metal * bright, decay * 0.5);
    partial(8.21, 0.06 * mat.metal * bright, decay * 0.3);
  }
  if (opts.material === 'well' || tech === 'Schwirren') {
    const src = ctx.createBufferSource(); src.buffer = noiseBuffer(ctx); src.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 5;
    bp.frequency.setValueAtTime(f0 * 2, time);
    bp.frequency.exponentialRampToValueAtTime(f0 * 5.2, time + 0.32);
    bp.frequency.exponentialRampToValueAtTime(f0 * 2.4, time + 0.7);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(vel * 0.4, time + 0.16);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.78);
    src.connect(bp); bp.connect(g); g.connect(out);
    src.start(time); src.stop(time + 0.85);
  }
  /* Plopp: kurzer Luftstoß an der Öffnung */
  const ploppAmt = (opts.plopp ?? 65) / 100;
  if (ploppAmt > 0.02) {
    const src = ctx.createBufferSource(); src.buffer = noiseBuffer(ctx); src.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.6;
    bp.frequency.setValueAtTime(f0 * 3.4, time);
    bp.frequency.exponentialRampToValueAtTime(Math.max(80, f0 * 1.1), time + 0.09);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vel * ploppAmt * (tech === 'Handfläche' ? 0.35 : 0.85), time);
    g.gain.exponentialRampToValueAtTime(0.001, time + 0.1);
    src.connect(bp); bp.connect(g); g.connect(out);
    src.start(time); src.stop(time + 0.14);
    const th = ctx.createOscillator(); th.type = 'sine';
    th.frequency.setValueAtTime(f0 * 1.9, time);
    th.frequency.exponentialRampToValueAtTime(f0, time + 0.07);
    const tg = ctx.createGain();
    tg.gain.setValueAtTime(vel * ploppAmt * 0.5, time);
    tg.gain.exponentialRampToValueAtTime(0.001, time + 0.11);
    th.connect(tg); tg.connect(out); th.start(time); th.stop(time + 0.14);
  }
}

/* Gehaltene Techniken: Anblasen (Flaschen-Luftton) & Schwirren (Whoosh) */
export function startTubeBlow(ctx: BaseAudioContext, dest: AudioNode, midi: number, kind: 'blow' | 'whoosh', cents = 0) {
  const f0 = freq(midi) * Math.pow(2, cents / 1200);
  const out = ctx.createGain(); out.gain.value = 0.0001; out.connect(dest);
  out.gain.exponentialRampToValueAtTime(kind === 'blow' ? 0.34 : 0.26, ctx.currentTime + 0.12);
  const osc = ctx.createOscillator(); osc.type = 'sine'; osc.frequency.value = f0;
  const og = ctx.createGain(); og.gain.value = kind === 'blow' ? 0.85 : 0.4;
  osc.connect(og); og.connect(out); osc.start();
  const osc2 = ctx.createOscillator(); osc2.type = 'triangle'; osc2.frequency.value = f0 * 2;
  const og2 = ctx.createGain(); og2.gain.value = 0.12;
  osc2.connect(og2); og2.connect(out); osc2.start();
  const noise = ctx.createBufferSource(); noise.buffer = noiseBuffer(ctx); noise.loop = true;
  const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = kind === 'blow' ? 7 : 3.2;
  bp.frequency.value = f0 * (kind === 'blow' ? 2.02 : 3);
  const ng = ctx.createGain(); ng.gain.value = kind === 'blow' ? 0.34 : 0.8;
  noise.connect(bp); bp.connect(ng); ng.connect(out); noise.start();
  let lfo: OscillatorNode | null = null;
  if (kind === 'whoosh') {
    lfo = ctx.createOscillator(); lfo.frequency.value = 6.5;
    const lg = ctx.createGain(); lg.gain.value = 55;
    lfo.connect(lg); lg.connect(osc.detune);
    const lg2 = ctx.createGain(); lg2.gain.value = f0 * 1.5;
    lfo.connect(lg2); lg2.connect(bp.frequency);
    lfo.start();
  }
  let stopped = false;
  return {
    setLevel: (v: number) => {
      try { out.gain.setTargetAtTime(0.05 + v * 0.42, ctx.currentTime, 0.05); } catch { /* noop */ }
    },
    setMidi: (m: number) => {
      const f = freq(m) * Math.pow(2, cents / 1200);
      try {
        osc.frequency.setTargetAtTime(f, ctx.currentTime, 0.045);
        osc2.frequency.setTargetAtTime(f * 2, ctx.currentTime, 0.045);
        bp.frequency.setTargetAtTime(f * (kind === 'blow' ? 2.02 : 3), ctx.currentTime, 0.045);
      } catch { /* noop */ }
    },
    stop: () => {
      if (stopped) return; stopped = true;
      const t = ctx.currentTime;
      try {
        out.gain.cancelScheduledValues(t);
        out.gain.setValueAtTime(Math.max(0.0001, out.gain.value), t);
        out.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
        osc.stop(t + 0.25); osc2.stop(t + 0.25); noise.stop(t + 0.25); lfo?.stop(t + 0.25);
      } catch { /* noop */ }
    },
  };
}

export type TubeLiveNote = { id: number; midi: number; tube: number; start: number; dur: number; tech?: string };
export type TubeSheetNote = { midis: number[]; start: number; dur: number; key: string; tech?: string };

export function TubeSheet({ notes, currentKey, expectedKey, beatsPerBar, letters }: {
  notes: TubeSheetNote[]; currentKey: string | null; expectedKey: string | null;
  beatsPerBar: number; letters: boolean;
}) {
  const W = 980, H = 224, LEFT = 104;
  const BEATS = beatsPerBar * 4;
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
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto block" role="img" aria-label="Farb-Notenblatt der Plastikrohre">
      <rect x={0} y={0} width={W} height={H} fill="var(--paper)" rx={10} />
      {[0, 1, 2, 3, 4].map((i) => (
        <line key={i} x1={18} x2={W - 14} y1={bottom - i * gap} y2={bottom - i * gap} stroke="#2b2620" strokeWidth={1.1} />
      ))}
      <line x1={18} x2={18} y1={bottom - 4 * gap} y2={bottom} stroke="#2b2620" strokeWidth={2.4} />
      <text x={26} y={bottom + 10} fontSize={68} fill="#1c1814" fontFamily="serif">𝄞</text>
      <text x={76} y={bottom - 24} fontSize={21} fontWeight={700} fill="#1c1814" fontFamily="serif">{beatsPerBar}</text>
      <text x={76} y={bottom - 2} fontSize={21} fontWeight={700} fill="#1c1814" fontFamily="serif">{beatsPerBar === 3 ? 4 : 4}</text>
      {[0, 1, 2, 3, 4].map((m) => {
        const x = LEFT + m * beatsPerBar * beatW;
        return (
          <g key={m}>
            <line x1={x} x2={x} y1={bottom - 4 * gap} y2={bottom} stroke="#2b2620" strokeWidth={m === 4 ? 3 : 1.2} />
            {m < 4 && <text x={x + 4} y={bottom - 4 * gap - 34} fontSize={12} fill="#7a6f5c" className="mono">{windowStart / beatsPerBar + m + 1}</text>}
          </g>
        );
      })}
      {visible.length === 0 && (
        <text x={W / 2} y={H / 2 + 4} textAnchor="middle" fontSize={17} fill="#8a7d66">
          Haue auf ein Rohr – die Farbnoten erscheinen hier.
        </text>
      )}
      {visible.map((n) => {
        const x = LEFT + (n.start - windowStart) * beatW + beatW * 0.42;
        const isCur = n.key === currentKey, isExp = n.key === expectedKey;
        if (n.midis.length === 1 && n.midis[0] === 0) {
          return (
            <g key={n.key}>
              {(isCur || isExp) && <circle cx={x} cy={bottom - 22} r={17} fill="#ffb020" opacity={0.45} />}
              <path d={`M ${x - 5} ${bottom - 34} q 12 4 4 12 q -8 7 3 12`} fill="none" stroke="#1c1814" strokeWidth={2.6} strokeLinecap="round" />
              <circle cx={x - 4} cy={bottom - 16} r={3.4} fill="#1c1814" />
            </g>
          );
        }
        const ys = n.midis.map(yFor);
        const topY = Math.min(...ys), botY = Math.max(...ys);
        const stemUp = (n.midis[0] ?? 60) < 71;
        const stemX = stemUp ? x + 7 : x - 7;
        const stemY2 = stemUp ? topY - 36 : botY + 36;
        const hollow = n.dur >= 2;
        return (
          <g key={n.key}>
            {(isCur || isExp) && <circle cx={x} cy={(topY + botY) / 2} r={18} fill="#ffb020" opacity={isCur ? 0.55 : 0.45} className={isExp ? 'animate-pulse' : ''} />}
            {n.tech && (
              <text x={x} y={Math.min(topY, stemY2) - 10} textAnchor="middle" fontSize={11} fontWeight={800} fill="#c2570a">
                {n.tech === 'Kappe' ? '🧢' : n.tech === 'Paddle (PVC)' ? 'P' : n.tech === 'Schwirren' ? '~' : n.tech === 'Glissando' ? '/' : ''}
              </text>
            )}
            {n.dur < 4 && <line x1={stemX} x2={stemX} y1={stemUp ? botY : topY} y2={stemY2} stroke="#1c1814" strokeWidth={1.7} />}
            {n.dur < 1 && (
              <path d={stemUp ? `M ${stemX} ${stemY2} q 11 3 9 15 q -3 -8 -9 -9` : `M ${stemX} ${stemY2} q 11 -3 9 -15 q -3 8 -9 9`}
                fill="#1c1814" />
            )}
            {n.midis.map((midi, i) => {
              const y = ys[i]; const col = tubeColor(midi);
              return (
                <g key={i}>
                  {ledgerYs(midi).map((ly, k) => (
                    <line key={k} x1={x - 13} x2={x + 13} y1={ly} y2={ly} stroke="#2b2620" strokeWidth={1.2} />
                  ))}
                  {isBlack(midi) && <text x={x - 22} y={y + 6} fontSize={19} fill="#1c1814" fontFamily="serif">♯</text>}
                  <ellipse cx={x} cy={y} rx={8.4} ry={6} fill={hollow ? 'var(--paper)' : col}
                    stroke={col} strokeWidth={hollow ? 3 : 1.4} transform={`rotate(-18 ${x} ${y})`} />
                  {letters && (
                    <text x={x} y={y + 3.5} textAnchor="middle" fontSize={9.5} fontWeight={800}
                      fill={hollow ? col : '#fff'} style={{ textShadow: '0 1px 2px rgba(0,0,0,.6)' }}>
                      {NOTE_NAMES[midi % 12]}
                    </text>
                  )}
                </g>
              );
            })}
            {(n.dur === 1.5 || n.dur === 0.75 || n.dur === 3) && <circle cx={x + 15} cy={topY - 2} r={2.4} fill="#1c1814" />}
            <text x={x} y={bottom + 36} textAnchor="middle" fontSize={11.5}
              fill={isCur || isExp ? '#c2570a' : '#8a7d66'} fontWeight={isCur || isExp ? 700 : 400}>
              {n.midis.map((m) => noteName(m)).join('·')}
            </text>
          </g>
        );
      })}
      <text x={W - 16} y={H - 10} textAnchor="end" fontSize={11} fill="#8a7d66">
        Notenfarbe = Rohrfarbe · C rot · D orange · E gelb · F grün · G türkis · A violett · H rosa
      </text>
    </svg>
  );
}

export function TubesMode(props: {
  active: boolean;
  ensureCtx: () => AudioContext;
  getDest: () => AudioNode;
  bpm: number;
  setBpm: (b: number) => void;
  onRecord: (ev: { midi: number; tube: number; tech?: string; vel: number; material: string }) => void;
  onLive: (notes: TubeLiveNote[]) => void;
  onHead: (title: string, sub: string) => void;
  clearNonce: number;
  externalLoad?: { idx: number; nonce: number };
  loaded: { notes: TubeLiveNote[]; nonce: number };
  padsSection: React.ReactNode;
  seqSection: React.ReactNode;
}) {
  const btn = 'inline-flex items-center gap-1.5 px-3 py-2 rounded-lg font-semibold text-sm transition active:scale-95 disabled:opacity-40';
  const panel = 'rounded-2xl border border-[var(--line)] bg-[var(--panel)] shadow-[0_10px_30px_rgba(0,0,0,.45)]';
  const [style, setStyle] = useState<'boom' | 'pvc'>('boom');
  const [material, setMaterial] = useState<TubeMaterialId>('boom');
  const [technique, setTechnique] = useState<TubeTechnique>('Auf Tisch');
  const [scaleId, setScaleId] = useState<TubeScaleId>('diatonisch');
  const [rootPc, setRootPc] = useState(0);
  const [chroma, setChroma] = useState(false);
  const [capAll, setCapAll] = useState(false);
  const [caps, setCaps] = useState<Set<number>>(new Set());
  const [mode, setMode] = useState<'free' | 'song'>('free');
  const [songIdx, setSongIdx] = useState(0);
  const [playState, setPlayState] = useState<'idle' | 'listen' | 'learn' | 'learnDone'>('idle');
  const [pos, setPos] = useState(-1);
  const [tempo, setTempo] = useState(0.9);
  const [loopSong, setLoopSong] = useState(false);
  const [canon, setCanon] = useState(1);
  const [countIn, setCountIn] = useState(false);
  const [quantize, setQuantize] = useState<'aus' | '1/4' | '1/8'>('1/8');
  const [timeSig, setTimeSig] = useState<'4/4' | '3/4' | '6/8'>('4/4');
  const [sheetView, setSheetView] = useState<'noten' | 'farbe'>('noten');
  const [letters, setLetters] = useState(true);
  const [liveNotes, setLiveNotes] = useState<TubeLiveNote[]>([]);
  const [volume, setVolume] = useState(85);
  const [plopp, setPlopp] = useState(65);
  const [nachklang, setNachklang] = useState(45);
  const [stimmung, setStimmung] = useState(0);
  const [daempfung, setDaempfung] = useState(25);
  const [room, setRoom] = useState<string>('turnhalle');
  const [backing, setBacking] = useState<'aus' | 'beat' | 'kinder' | 'klavier'>('aus');
  const [metronome, setMetronome] = useState(false);
  const [players, setPlayers] = useState(0);
  const [myPlayer, setMyPlayer] = useState(1);
  const [last, setLast] = useState('—');
  const [feedback, setFeedback] = useState('');
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [errors, setErrors] = useState(0);
  const [fx, setFx] = useState<Record<number, number>>({});
  const [throwFx, setThrowFx] = useState<{ midi: number; n: number }>({ midi: -1, n: 0 });
  const [drumboneMidi, setDrumboneMidi] = useState(55);
  const [drumboneOn, setDrumboneOn] = useState(false);
  const [echo, setEcho] = useState<{ level: number; seq: number[]; idx: number; phase: 'idle' | 'listen' | 'play' }>(
    { level: 1, seq: [], idx: 0, phase: 'idle' });
  const [liveLoop, setLiveLoop] = useState(false);

  const song = TUBE_SONGS[songIdx];
  useEffect(() => {
    const el = props.externalLoad;
    if (!el || el.nonce === 0 || !TUBE_SONGS[el.idx]) return;
    const s = TUBE_SONGS[el.idx];
    setSongIdx(el.idx); setMode('song'); setPlayState('idle'); setPos(-1);
    setStyle(s.setup.style); setMaterial(s.setup.material); setScaleId(s.setup.scale);
    setChroma(s.setup.chroma); setCapAll(s.setup.capAll); setRootPc(0);
    props.setBpm(s.bpm); props.ensureCtx();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.externalLoad?.nonce]);
  const beatsPerBar = mode === 'song' ? song.beatsPerBar : timeSig === '4/4' ? 4 : 3;
  const intervals = chroma || scaleId === 'chromatisch'
    ? Array.from({ length: 25 }, (_, i) => i)
    : [...(TUBE_SCALES.find((s) => s.id === scaleId)?.intervals ?? [])];
  const tubes = intervals.map((iv) => 60 + rootPc + iv);
  const needed = useMemo(() => [...new Set(song.hits.flatMap((h) => h.midis))].sort((a, b) => a - b), [song]);
  const playerColors = ['#e8321e', '#ffb020', '#06d6a0', '#4361ee'];

  const cfgRef = useRef({ style, material, technique, tubes, capAll, caps, mode, songIdx, tempo, quantize,
    volume, plopp, nachklang, stimmung, daempfung, room, loopSong, canon, countIn, players, myPlayer,
    bpm: props.bpm, beatsPerBar, active: props.active, backing, metronome });
  cfgRef.current = { style, material, technique, tubes, capAll, caps, mode, songIdx, tempo, quantize,
    volume, plopp, nachklang, stimmung, daempfung, room, loopSong, canon, countIn, players, myPlayer,
    bpm: props.bpm, beatsPerBar, active: props.active, backing, metronome };
  const timersRef = useRef<number[]>([]);
  const liveRef = useRef<TubeLiveNote[]>([]);
  const anchorRef = useRef<number | null>(null);
  const lastHitRef = useRef(0);
  const idRef = useRef(1);
  const learnRef = useRef<{ active: boolean; idx: number; remaining: Set<number>; lastAt: number; lastStart: number }>(
    { active: false, idx: 0, remaining: new Set(), lastAt: 0, lastStart: 0 });
  const echoRef = useRef(echo); echoRef.current = echo;
  const lastTubeRef = useRef<number>(60);
  const sustainedRef = useRef<Map<string, { stop: () => void; setLevel: (v: number) => void; setMidi: (m: number) => void }>>(new Map());
  const drumboneVoiceRef = useRef<{ stop: () => void; setLevel: (v: number) => void; setMidi: (m: number) => void } | null>(null);
  const pointerTubeRef = useRef<Map<number, number>>(new Map());
  const busRef = useRef<{ input: GainNode; wet: GainNode; conv: ConvolverNode; room: string } | null>(null);

  const ensureBus = useCallback((): GainNode => {
    const ctx = props.ensureCtx();
    const cfg = cfgRef.current;
    if (!busRef.current) {
      const input = ctx.createGain();
      input.connect(props.getDest());
      const conv = ctx.createConvolver();
      const wet = ctx.createGain();
      input.connect(conv); conv.connect(wet); wet.connect(props.getDest());
      busRef.current = { input, wet, conv, room: '' };
    }
    const roomDef = TUBE_ROOMS.find((r) => r.id === cfg.room) ?? TUBE_ROOMS[1];
    if (busRef.current.room !== roomDef.id) {
      busRef.current.conv.buffer = tongueVerbBuffer(ctx, `tube-${roomDef.id}`, roomDef.len);
      busRef.current.room = roomDef.id;
    }
    busRef.current.wet.gain.setTargetAtTime(roomDef.wet * (cfg.nachklang / 55), ctx.currentTime, 0.03);
    return busRef.current.input;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.ensureCtx, props.getDest]);

  const effectiveOf = useCallback((nominal: number, tech?: string) => {
    const cfg = cfgRef.current;
    const capped = cfg.capAll || cfg.caps.has(nominal);
    return nominal - (capped ? 12 : 0) - (tech === 'Kappe zu' ? 12 : 0);
  }, []);
  const nominalFor = useCallback((sounding: number) => {
    const cfg = cfgRef.current;
    const hitTube = cfg.tubes.find((t) => effectiveOf(t) === sounding);
    if (hitTube !== undefined) return hitTube;
    const cappedTube = cfg.tubes.find((t) => t - 12 === sounding);
    return cappedTube ?? sounding;
  }, [effectiveOf]);

  const stopTimers = useCallback(() => {
    timersRef.current.forEach((t) => window.clearTimeout(t));
    timersRef.current = [];
  }, []);
  const stopSustained = useCallback(() => {
    sustainedRef.current.forEach((v) => v.stop());
    sustainedRef.current.clear();
    drumboneVoiceRef.current?.stop();
    drumboneVoiceRef.current = null;
    setDrumboneOn(false);
  }, []);

  const hit = useCallback((nominal: number, vel = 0.92,
    o: { user?: boolean; tech?: string; sounding?: number; noNeighbor?: boolean } = {}) => {
    const cfg = cfgRef.current;
    const user = o.user ?? true;
    const tech = o.tech ?? cfg.technique;
    const sounding = o.sounding ?? effectiveOf(nominal, tech);
    const ctx = props.ensureCtx();
    if (ctx.state !== 'running') void ctx.resume().catch(() => {});
    const dest = ensureBus();
    const tubeIdx = cfg.tubes.indexOf(nominal);
    const blocked = user && cfg.players > 0 && tubeIdx >= 0 && (tubeIdx % cfg.players) + 1 !== cfg.myPlayer;
    const playNow = () => {
      if (tech === 'Anblasen' || tech === 'Schwirren') {
        const key = `hold-${nominal}-${tech}`;
        sustainedRef.current.get(key)?.stop();
        sustainedRef.current.set(key, startTubeBlow(ctx, dest, sounding,
          tech === 'Anblasen' ? 'blow' : 'whoosh', cfg.stimmung));
        timersRef.current.push(window.setTimeout(() => {
          sustainedRef.current.get(key)?.stop();
          sustainedRef.current.delete(key);
        }, tech === 'Schwirren' ? 900 : 1400));
      } else {
        playTubeSound(ctx, dest, sounding, blocked ? vel * 0.35 : vel, ctx.currentTime, {
          material: cfg.material, technique: tech, plopp: cfg.plopp,
          damping: cfg.daempfung, cents: cfg.stimmung, volume: cfg.volume,
        });
      }
      setFx((h) => ({ ...h, [nominal]: (h[nominal] ?? 0) + 1 }));
    };
    if (tech === 'Werfen' && user) {
      setThrowFx((t) => ({ midi: nominal, n: t.n + 1 }));
      timersRef.current.push(window.setTimeout(playNow, 380));
      timersRef.current.push(window.setTimeout(() => {
        playTubeSound(ctx, dest, sounding, vel * 0.45, ctx.currentTime, {
          material: cfg.material, technique: 'Handfläche', plopp: cfg.plopp,
          damping: cfg.daempfung, cents: cfg.stimmung, volume: cfg.volume,
        });
      }, 620));
    } else playNow();
    if (tech === 'Rohr gegen Rohr' && !o.noNeighbor && tubeIdx >= 0) {
      const neighbor = cfg.tubes[tubeIdx + 1] ?? cfg.tubes[tubeIdx - 1];
      if (neighbor !== undefined) {
        timersRef.current.push(window.setTimeout(() => {
          playTubeSound(ctx, dest, effectiveOf(neighbor), vel * 0.55, ctx.currentTime, {
            material: cfg.material, technique: 'Rohr gegen Rohr', plopp: cfg.plopp,
            damping: cfg.daempfung, cents: cfg.stimmung, volume: cfg.volume,
          });
          setFx((h) => ({ ...h, [neighbor]: (h[neighbor] ?? 0) + 1 }));
        }, 45));
      }
    }
    lastTubeRef.current = nominal;
    const capped = cfg.capAll || cfg.caps.has(nominal);
    setLast(`${noteName(sounding)} · Rohr ${noteName(nominal)} · ${tubeLengthCm(sounding)} cm${capped ? ' · Kappe' : ''} · ${tech}`);
    if (!user) return;
    if (blocked) {
      setFeedback(`Das ist das Rohr von Spieler ${(tubeIdx % cfg.players) + 1} – du bist Spieler ${cfg.myPlayer} (${['Rot', 'Gelb', 'Grün', 'Blau'][cfg.myPlayer - 1]}).`);
      return;
    }
    props.onRecord({ midi: sounding, tube: nominal, tech, vel, material: cfg.material });
    const now = performance.now() / 1000;
    if (cfg.mode === 'free' && echoRef.current.phase !== 'play') {
      const secPerBeat = 60 / cfg.bpm;
      if (anchorRef.current === null || now - lastHitRef.current > secPerBeat * 8) {
        const lastStart = liveRef.current.length ? Math.max(...liveRef.current.map((n) => n.start)) : -cfg.beatsPerBar;
        const nextBar = Math.max(0, Math.ceil((lastStart + 0.01) / cfg.beatsPerBar) * cfg.beatsPerBar);
        anchorRef.current = now - nextBar * secPerBeat;
      }
      lastHitRef.current = now;
      const rawBeat = (now - anchorRef.current) / secPerBeat;
      const start = cfg.quantize === '1/4' ? Math.round(rawBeat)
        : cfg.quantize === '1/8' ? Math.round(rawBeat * 2) / 2
        : Math.round(rawBeat * 16) / 16;
      const note: TubeLiveNote = {
        id: idRef.current++, midi: sounding, tube: nominal,
        start: Math.max(0, start), dur: cfg.quantize === '1/4' ? 1 : 0.5, tech,
      };
      liveRef.current = [...liveRef.current.slice(-383), note];
      setLiveNotes(liveRef.current);
      props.onLive(liveRef.current);
    }
    /* Echo-Spiel */
    const ec = echoRef.current;
    if (ec.phase === 'play') {
      if (sounding === ec.seq[ec.idx]) {
        const idx = ec.idx + 1;
        if (idx >= ec.seq.length) {
          const level = ec.level + 1;
          setEcho({ level, seq: [], idx: 0, phase: 'idle' });
          setFeedback(`Echo geschafft! 🎉 Level ${level} – drücke „Echo starten“.`);
          setScore((s) => s + ec.level * 100);
        } else {
          setEcho({ ...ec, idx });
          setFeedback(`Richtig! Noch ${ec.seq.length - idx} Töne …`);
        }
      } else {
        setEcho({ ...ec, idx: 0 });
        setFeedback(`Nicht ganz – erwartet war ${noteName(ec.seq[ec.idx])}. Nochmal von vorn hören?`);
        setErrors((e) => e + 1);
      }
      return;
    }
    /* Lernmodus */
    const lr = learnRef.current;
    if (lr.active) {
      const sg = TUBE_SONGS[cfg.songIdx];
      const exp = sg.hits[lr.idx];
      if (exp) {
        if (exp.midis.includes(0) && sounding === 0) return;
        if (lr.remaining.has(sounding)) {
          lr.remaining.delete(sounding);
          if (lr.remaining.size === 0) {
            const secPerBeat = 60 / (sg.bpm * cfg.tempo);
            let points = 100; let label = 'Perfect! 🎉';
            if (lr.lastAt > 0) {
              const expectedGap = (exp.start - lr.lastStart) * secPerBeat;
              if (expectedGap > 0.06) {
                const dev = Math.abs((now - lr.lastAt) - expectedGap) / expectedGap;
                if (dev > 0.45) { points = 35; label = 'Good – Timing üben'; }
                else if (dev > 0.2) { points = 65; label = 'Good!'; }
              }
            }
            setFeedback(label);
            setCombo((c) => { setScore((s) => s + points + c * 5); return c + 1; });
            lr.lastAt = now; lr.lastStart = exp.start;
            lr.idx += 1;
            while (lr.idx < sg.hits.length && sg.hits[lr.idx].midis.every((m) => m === 0)) lr.idx += 1;
            setPos(lr.idx);
            if (lr.idx >= sg.hits.length) {
              lr.active = false;
              setPlayState('learnDone');
              setFeedback('Stück geschafft! 🎉 Alle Rohre haben geploppt.');
              if (cfg.loopSong) timersRef.current.push(window.setTimeout(() => startLearnRef.current(), 1100));
            } else {
              lr.remaining = new Set(sg.hits[lr.idx].midis);
            }
          } else {
            setFeedback(`Akkord: noch ${[...lr.remaining].map((m) => noteName(m)).join(' + ')}`);
          }
        } else {
          setErrors((e) => e + 1);
          setCombo(0);
          setFeedback(`Miss – erwartet: ${[...lr.remaining].map((m) => `${noteName(m)} (${tubeColor(m) === '#ffd60a' ? 'gelb' : 'Farbe im Blatt'})`).join(' + ')}`);
        }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ensureBus, effectiveOf, props.ensureCtx, props.onRecord, props.onLive]);
  const hitRef = useRef(hit); hitRef.current = hit;
  const hitSounding = useCallback((sounding: number, vel = 0.92, o: { user?: boolean; tech?: string } = {}) => {
    hitRef.current(nominalFor(sounding), vel, { ...o, sounding });
  }, [nominalFor]);

  const woodClick = useCallback((accent: boolean, when = 0) => {
    const ctx = props.ensureCtx();
    const dest = ensureBus();
    const t = ctx.currentTime + when;
    const o = ctx.createOscillator(); o.type = 'square';
    o.frequency.value = accent ? 1568 : 1046;
    const g = ctx.createGain();
    g.gain.setValueAtTime(accent ? 0.32 : 0.22, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
    o.connect(g); g.connect(dest); o.start(t); o.stop(t + 0.09);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ensureBus, props.ensureCtx]);

  const startListen = useCallback(() => {
    const cfg = cfgRef.current;
    stopTimers(); stopSustained();
    learnRef.current.active = false;
    setMode('song'); setPlayState('listen'); setFeedback('');
    props.ensureCtx();
    const sg = TUBE_SONGS[cfg.songIdx];
    const secPerBeat = 60 / (sg.bpm * cfg.tempo);
    const countBeats = cfg.countIn ? cfg.beatsPerBar : 0;
    for (let i = 0; i < countBeats; i++) {
      timersRef.current.push(window.setTimeout(() => woodClick(i === 0), i * secPerBeat * 1000));
    }
    const voices = Math.max(1, cfg.canon);
    for (let v = 0; v < voices; v++) {
      sg.hits.forEach((h, i) => {
        const at = (countBeats + h.start + v * 8) * secPerBeat * 1000;
        timersRef.current.push(window.setTimeout(() => {
          if (v === 0) setPos(i);
          h.midis.forEach((m, k) => {
            if (m === 0) return;
            window.setTimeout(() => hitSounding(m, v === 0 ? 0.95 : 0.68,
              { user: false, tech: h.tech ?? (cfg.style === 'pvc' ? 'Paddle (PVC)' : 'Auf Tisch') }), k * 35);
          });
        }, at));
      });
    }
    const total = sg.hits.length ? sg.hits[sg.hits.length - 1].start + sg.hits[sg.hits.length - 1].dur : 0;
    timersRef.current.push(window.setTimeout(() => {
      setPos(-1);
      if (cfgRef.current.loopSong) startListenRef.current();
      else setPlayState('idle');
    }, (countBeats + total + (voices - 1) * 8) * secPerBeat * 1000 + 500));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stopTimers, stopSustained, hitSounding, woodClick, props.ensureCtx]);
  const startListenRef = useRef(startListen); startListenRef.current = startListen;

  const startLearn = useCallback(() => {
    const cfg = cfgRef.current;
    stopTimers(); stopSustained();
    setMode('song'); setPlayState('learn');
    setScore(0); setCombo(0); setErrors(0);
    const sg = TUBE_SONGS[cfg.songIdx];
    let idx = 0;
    while (idx < sg.hits.length && sg.hits[idx].midis.every((m) => m === 0)) idx += 1;
    learnRef.current = { active: true, idx, remaining: new Set(sg.hits[idx]?.midis ?? []), lastAt: 0, lastStart: sg.hits[idx]?.start ?? 0 };
    setPos(idx);
    setFeedback(cfg.players > 0
      ? `Gruppen-Modus: Wer dran ist, steht unten – du bist Spieler ${cfg.myPlayer}.`
      : 'Haue auf das leuchtende Rohr – Farbe im Blatt = Rohrfarbe.');
    props.ensureCtx();
    if (cfg.countIn) {
      const secPerBeat = 60 / (sg.bpm * cfg.tempo);
      for (let i = 0; i < cfg.beatsPerBar; i++) {
        timersRef.current.push(window.setTimeout(() => woodClick(i === 0), i * secPerBeat * 1000));
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stopTimers, stopSustained, woodClick, props.ensureCtx]);
  const startLearnRef = useRef(startLearn); startLearnRef.current = startLearn;

  const stopAll = useCallback(() => {
    stopTimers(); stopSustained();
    learnRef.current.active = false;
    setPlayState('idle'); setPos(-1); setLiveLoop(false);
  }, [stopTimers, stopSustained]);

  const selectSong = (i: number) => {
    stopAll();
    const sg = TUBE_SONGS[i];
    setSongIdx(i);
    setStyle(sg.setup.style); setMaterial(sg.setup.material);
    setScaleId(sg.setup.scale); setChroma(sg.setup.chroma);
    setCapAll(sg.setup.capAll); setCaps(new Set()); setRootPc(0);
    setTechnique(sg.setup.style === 'pvc' ? 'Paddle (PVC)' : 'Auf Tisch');
    setMode('song'); setFeedback('');
    props.setBpm(sg.bpm);
    props.ensureCtx();
  };

  const playLive = useCallback((loopIt: boolean) => {
    stopTimers();
    const notes = [...liveRef.current].sort((a, b) => a.start - b.start);
    if (!notes.length) { setFeedback('Noch leer – erst frei auf die Rohre hauen.'); return; }
    props.ensureCtx();
    setLiveLoop(loopIt);
    const secPerBeat = 60 / cfgRef.current.bpm;
    notes.forEach((n) => {
      timersRef.current.push(window.setTimeout(() => {
        hitRef.current(n.tube, 0.92, { user: false, tech: n.tech, sounding: n.midi });
      }, n.start * secPerBeat * 1000));
    });
    const total = Math.max(...notes.map((n) => n.start + n.dur)) * secPerBeat;
    timersRef.current.push(window.setTimeout(() => {
      if (loopIt) playLiveRef.current(true);
      else setLiveLoop(false);
    }, total * 1000 + 400));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stopTimers, props.ensureCtx]);
  const playLiveRef = useRef(playLive); playLiveRef.current = playLive;

  const startEcho = () => {
    stopAll();
    setMode('free');
    const cfg = cfgRef.current;
    const pool = cfg.tubes.map((t) => effectiveOf(t)).filter((m) => m >= 55 && m <= 79);
    const len = Math.min(10, 2 + echo.level);
    const seq = Array.from({ length: len }, () => pool[Math.floor(Math.random() * pool.length)] ?? 60);
    setEcho({ level: echo.level, seq, idx: 0, phase: 'listen' });
    setFeedback(`Echo Level ${echo.level}: Hör gut zu (${len} Töne) …`);
    props.ensureCtx();
    seq.forEach((m, i) => {
      timersRef.current.push(window.setTimeout(() => hitSounding(m, 0.95, { user: false, tech: 'Auf Tisch' }), 450 + i * 560));
    });
    timersRef.current.push(window.setTimeout(() => {
      setEcho((e) => ({ ...e, phase: 'play', idx: 0 }));
      setFeedback('Jetzt du! Spiele die Töne in derselben Reihenfolge nach.');
    }, 450 + len * 560 + 250));
  };

  const randomMelody = () => {
    stopAll();
    setMode('free');
    const cfg = cfgRef.current;
    const pool = cfg.tubes.filter((t) => effectiveOf(t) >= 60 && effectiveOf(t) <= 79);
    let idx = Math.floor(pool.length / 2);
    const notes: TubeLiveNote[] = [];
    for (let i = 0; i < 16; i++) {
      idx = Math.min(pool.length - 1, Math.max(0, idx + [0, 1, -1, 2, -2, 3, -3][Math.floor(Math.random() * 7)]));
      const nominal = pool[idx] ?? 60;
      notes.push({ id: idRef.current++, midi: effectiveOf(nominal), tube: nominal, start: i * 0.5, dur: 0.5, tech: 'Auf Tisch' });
    }
    liveRef.current = notes;
    setLiveNotes(notes);
    props.onLive(notes);
    anchorRef.current = null;
    setFeedback('Zufalls-Melodie erfunden – hört sie euch an und spielt sie nach!');
    window.setTimeout(() => playLiveRef.current(false), 60);
  };

  /* Kopfzeile + Aufräumen */
  useEffect(() => {
    props.onHead(
      mode === 'free' ? 'Plastikrohre-Freemode' : song.title,
      mode === 'free'
        ? `${style === 'boom' ? 'Boomwhackers' : 'PVC-Rohr-Orgel'} · ${tubeMaterialOf(material).label} · ${tubes.length} Rohre – hauen, ziehen, Akkorde, Farbnoten füllen sich live.`
        : `${song.style} · ${song.level} · ${song.bpm} BPM · ${song.timeSig} · benötigte Rohre: ${needed.map((m) => noteName(m)).join(' ')}`,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, songIdx, style, material, tubes.length]);
  useEffect(() => {
    if (!props.active) { stopAll(); setBacking('aus'); setMetronome(false); }
  }, [props.active, stopAll]);
  const clearNonceRef = useRef(props.clearNonce);
  useEffect(() => {
    if (props.clearNonce !== clearNonceRef.current) {
      clearNonceRef.current = props.clearNonce;
      liveRef.current = []; setLiveNotes([]); anchorRef.current = null;
    }
  }, [props.clearNonce]);
  const loadedNonceRef = useRef(props.loaded.nonce);
  useEffect(() => {
    if (props.loaded.nonce !== loadedNonceRef.current) {
      loadedNonceRef.current = props.loaded.nonce;
      liveRef.current = props.loaded.notes;
      setLiveNotes(props.loaded.notes);
      anchorRef.current = null;
    }
  }, [props.loaded]);

  /* Globale Wiedergabe animiert die Rohre mit */
  useEffect(() => {
    const onTubeHit = (e: Event) => {
      const midi = (e as CustomEvent<{ midi: number }>).detail?.midi;
      if (typeof midi !== 'number' || !cfgRef.current.active) return;
      const nominal = nominalFor(midi);
      setFx((h) => ({ ...h, [nominal]: (h[nominal] ?? 0) + 1 }));
      setLast(`${noteName(midi)} · Rohr ${noteName(nominal)} · ${tubeLengthCm(midi)} cm · Playback`);
    };
    window.addEventListener('tube-playback-hit', onTubeHit);
    return () => window.removeEventListener('tube-playback-hit', onTubeHit);
  }, [nominalFor]);

  /* Metronom (Holzblock) + Begleitung */
  useEffect(() => {
    if (!props.active || (!metronome && backing === 'aus')) return;
    const ctx = props.ensureCtx();
    let beat = 0;
    const tick = () => {
      const cfg = cfgRef.current;
      const inBar = beat % cfg.beatsPerBar;
      const bar = Math.floor(beat / cfg.beatsPerBar);
      const dest = ensureBus();
      if (cfg.metronome) woodClick(inBar === 0);
      if (cfg.backing === 'beat') {
        const mix: Record<string, number> = { Kick: 90, Snare: 85, HiHat: 75, Toms: 80, Becken: 70, Percussion: 80 };
        const tun = { kick: 0, snare: 0, toms: 0 };
        if (inBar === 0 || inBar === 2) playKitSound(ctx, dest, 'kick', 0.95, ctx.currentTime, 'Studio', mix, tun);
        if (inBar === 1 || inBar === 3) playKitSound(ctx, dest, 'snare', 0.85, ctx.currentTime, 'Studio', mix, tun);
        playKitSound(ctx, dest, 'hihat', inBar % 2 ? 0.5 : 0.7, ctx.currentTime, 'Studio', mix, tun);
      } else if (cfg.backing !== 'aus' && inBar === 0) {
        const roots = cfg.backing === 'kinder' ? [48, 53, 55, 48] : [48, 45, 53, 55];
        const root = roots[bar % 4];
        const chord = cfg.backing === 'klavier' && bar % 4 === 1 ? [0, 3, 7] : [0, 4, 7];
        chord.forEach((iv) => startTone(ctx, dest, root + 12 + iv, 0.42, 'Grand Piano', ctx.currentTime, (60 / cfg.bpm) * cfg.beatsPerBar * 0.95));
        startTone(ctx, dest, root, 0.55, 'Grand Piano', ctx.currentTime, (60 / cfg.bpm) * cfg.beatsPerBar * 0.95);
        if (cfg.backing === 'kinder') {
          for (let b = 0; b < cfg.beatsPerBar; b++) {
            window.setTimeout(() => woodClick(b === 0), b * (60 / cfg.bpm) * 1000);
          }
        }
      }
      beat += 1;
    };
    tick();
    const iv = window.setInterval(tick, (60 / props.bpm) * 1000);
    return () => window.clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.active, metronome, backing, props.bpm, ensureBus, woodClick]);

  /* Tastatur: 1-9 0 Q W E … Rohre · Leertaste Kappe · Pfeile Drumbone */
  useEffect(() => {
    if (!props.active) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'SELECT' || target.tagName === 'TEXTAREA')) return;
      const cfg = cfgRef.current;
      if (e.key === ' ') {
        e.preventDefault(); e.stopPropagation();
        const nominal = lastTubeRef.current;
        setCaps((prev) => {
          const next = new Set(prev);
          if (next.has(nominal)) next.delete(nominal); else next.add(nominal);
          return next;
        });
        setFeedback(`Oktavkappe auf Rohr ${noteName(nominal)} ${caps.has(nominal) ? 'abgenommen' : 'aufgesetzt – klingt eine Oktave tiefer'}.`);
        return;
      }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault(); e.stopPropagation();
        const delta = (e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 12 : 1);
        setDrumboneMidi((m) => {
          const next = Math.min(72, Math.max(36, m + delta));
          drumboneVoiceRef.current?.setMidi(next);
          return next;
        });
        return;
      }
      const idx = TUBE_KEYS.indexOf(e.key.toLowerCase());
      if (idx >= 0 && idx < cfg.tubes.length && !e.repeat) {
        e.preventDefault(); e.stopPropagation();
        hitRef.current(cfg.tubes[idx], 0.95);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.active, caps]);

  const sheetNotes: TubeSheetNote[] = useMemo(() => {
    if (mode === 'song') return song.hits.map((h, i) => ({ midis: h.midis, start: h.start, dur: h.dur, key: `ts${i}`, tech: h.tech }));
    return liveNotes.map((n) => ({ midis: [n.midi], start: n.start, dur: n.dur, key: `tl${n.id}`, tech: n.tech }));
  }, [mode, song, liveNotes]);
  const expectedHit = mode === 'song' && playState === 'learn' ? song.hits[pos] : undefined;
  const expectedNominals = new Set((expectedHit?.midis ?? []).map((m) => nominalFor(m)));
  const currentNominals = new Set(mode === 'song' && playState === 'listen' && pos >= 0
    ? (song.hits[pos]?.midis ?? []).map((m) => nominalFor(m)) : []);
  const donePct = song.hits.length ? Math.round((Math.max(0, pos) / song.hits.length) * 100) : 0;
  const whoseTurn = expectedHit && players > 0
    ? ((tubes.indexOf(nominalFor(expectedHit.midis[0])) % players) + players) % players + 1 : null;

  const toggleCap = (nominal: number) => {
    props.ensureCtx();
    setCaps((prev) => {
      const next = new Set(prev);
      if (next.has(nominal)) next.delete(nominal); else next.add(nominal);
      return next;
    });
    lastTubeRef.current = nominal;
    window.setTimeout(() => hitRef.current(nominal, 0.85), 40);
  };

  const tubePointerDown = (e: React.PointerEvent, nominal: number) => {
    e.preventDefault();
    props.ensureCtx();
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const vel = 0.62 + 0.38 * Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
    pointerTubeRef.current.set(e.pointerId, nominal);
    if (technique === 'Anblasen' || technique === 'Schwirren') {
      const ctx = props.ensureCtx();
      const key = `ptr-${e.pointerId}`;
      sustainedRef.current.get(key)?.stop();
      sustainedRef.current.set(key, startTubeBlow(ctx, ensureBus(), effectiveOf(nominal),
        technique === 'Anblasen' ? 'blow' : 'whoosh', stimmung));
      setFx((h) => ({ ...h, [nominal]: (h[nominal] ?? 0) + 1 }));
      lastTubeRef.current = nominal;
      setLast(`${noteName(effectiveOf(nominal))} · Rohr ${noteName(nominal)} · ${technique} – ziehen = Stärke`);
      props.onRecord({ midi: effectiveOf(nominal), tube: nominal, tech: technique, vel, material });
      return;
    }
    hit(nominal, vel);
  };
  const tubePointerUp = (e: React.PointerEvent) => {
    const key = `ptr-${e.pointerId}`;
    sustainedRef.current.get(key)?.stop();
    sustainedRef.current.delete(key);
    pointerTubeRef.current.delete(e.pointerId);
  };
  const stagePointerMove = (e: React.PointerEvent) => {
    if (e.buttons === 0) return;
    if (technique === 'Anblasen' || technique === 'Schwirren') {
      const v = sustainedRef.current.get(`ptr-${e.pointerId}`);
      if (v) v.setLevel(Math.min(1, Math.max(0.1, 1 - e.clientY / Math.max(300, window.innerHeight))));
      return;
    }
    const el = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-tube]') as HTMLElement | null;
    if (!el) return;
    const nominal = parseInt(el.dataset.tube ?? '', 10);
    if (Number.isNaN(nominal)) return;
    if (pointerTubeRef.current.get(e.pointerId) !== nominal) {
      pointerTubeRef.current.set(e.pointerId, nominal);
      hit(nominal, 0.82, { tech: technique === 'Werfen' ? 'Auf Tisch' : technique });
    }
  };

  const renderTube = (nominal: number, idx: number, stageH: number) => {
    const min = tubes[0]; const max = tubes[tubes.length - 1];
    const frac = max > min ? (max - nominal) / (max - min) : 0.5;
    const h = Math.round(stageH * (0.42 + frac * 0.56));
    const capped = capAll || caps.has(nominal);
    const sounding = effectiveOf(nominal);
    const col = tubeColor(nominal);
    const mat = tubeMaterialOf(material);
    const isExpected = expectedNominals.has(nominal);
    const isCurrent = currentNominals.has(nominal);
    const dimmed = (scaleId === 'kinder' && mode === 'song' && !needed.includes(sounding) && !needed.includes(nominal))
      || (players > 0 && (idx % players) + 1 !== myPlayer);
    const body = material === 'boom'
      ? `linear-gradient(90deg, ${col}99, ${col} 32%, ${col}dd 62%, ${col}77)`
      : mat.body;
    return (
      <div key={nominal} className="flex flex-col items-center justify-end shrink-0" style={{ width: tubes.length > 15 ? 52 : undefined, flex: tubes.length > 15 ? undefined : '1 1 0', minWidth: 44 }}>
        {players > 0 && (
          <span className="mono text-[10px] font-bold rounded-full px-1.5 py-0.5 mb-1 text-black"
            style={{ background: playerColors[idx % players] }}>S{(idx % players) + 1}</span>
        )}
        <div data-tube={nominal} role="button" tabIndex={0}
          aria-label={`Rohr ${noteName(nominal)}, klingt ${noteName(sounding)}, ${tubeLengthCm(sounding)} Zentimeter${capped ? ', mit Oktavkappe' : ''}`}
          className={`relative w-full max-w-[64px] rounded-t-[10px] rounded-b-[4px] cursor-pointer touch-none select-none outline-none ${dimmed ? 'opacity-35' : ''}`}
          style={{
            height: h, background: body,
            boxShadow: isExpected ? `0 0 0 3px #ffb020, 0 0 26px #ffb020`
              : isCurrent ? `0 0 0 3px #fff, 0 0 24px ${col}`
              : 'inset -6px 0 10px rgba(0,0,0,.35), inset 5px 0 8px rgba(255,255,255,.28), 0 8px 14px rgba(0,0,0,.5)',
          }}
          onPointerDown={(e) => tubePointerDown(e, nominal)}
          onPointerUp={tubePointerUp}
          onPointerCancel={tubePointerUp}
          onKeyDown={(e) => { if (e.key === 'Enter') hit(nominal, 0.95); }}
          onContextMenu={(e) => e.preventDefault()}>
          <div key={fx[nominal] ?? 0} className={(fx[nominal] ?? 0) > 0 ? 'tube-hit absolute inset-0' : 'absolute inset-0'}
            style={throwFx.midi === nominal && throwFx.n > 0 ? undefined : undefined}>
            {/* Öffnung */}
            <div className="absolute top-0 left-[6%] right-[6%] h-[13px] rounded-[50%] bg-black/75 border-2"
              style={{ borderColor: material === 'boom' ? col : '#888' }} />
            {style === 'pvc' && (
              <>
                <div className="absolute top-[16px] left-[-3px] right-[-3px] h-[10px] rounded bg-black/25 border-y border-white/25" />
                <div className="absolute bottom-[18%] left-[-3px] right-[-3px] h-[12px] rounded bg-black/25 border-y border-white/25" />
                <div className="absolute top-[34px] left-1/2 -translate-x-1/2 w-[70%] h-[7px] rounded-full" style={{ background: col }} />
              </>
            )}
            {material === 'bambus' && [0.3, 0.58, 0.84].map((p) => (
              <div key={p} className="absolute left-0 right-0 h-[5px] bg-[#7a6c36]/70" style={{ top: `${p * 100}%` }} />
            ))}
            {capped && (
              <div className="absolute -top-[15px] left-[2%] right-[2%] h-[19px] rounded-t-[9px] rounded-b-[3px] bg-[#17171c] border-2 border-[#ffb020] flex items-center justify-center z-10">
                <span className="mono text-[8px] font-bold text-[#ffb020]">−8ve</span>
              </div>
            )}
            {isExpected && <div className="absolute -top-9 left-1/2 -translate-x-1/2 text-[#ffb020] font-black text-xl animate-bounce z-10">▼</div>}
            <div className="absolute inset-x-0 bottom-2 flex flex-col items-center pointer-events-none px-0.5">
              <span className="font-black text-white leading-none" style={{ fontSize: tubes.length > 15 ? 15 : 19, textShadow: '0 2px 4px rgba(0,0,0,.65)' }}>
                {NOTE_NAMES[nominal % 12]}{Math.floor(nominal / 12) - 1}
              </span>
              <span className="mono text-[9px] font-bold text-white/90 leading-tight" style={{ textShadow: '0 1px 3px rgba(0,0,0,.7)' }}>
                {tubeLengthCm(sounding)} cm
              </span>
              <span className="mono text-[9px] font-bold bg-black/45 text-white rounded px-1 leading-tight">
                {TUBE_KEYS[idx]?.toUpperCase() ?? ''}
              </span>
            </div>
          </div>
          <button type="button" aria-label={`Oktavkappe auf Rohr ${noteName(nominal)} ${capped ? 'abnehmen' : 'aufsetzen'}`}
            aria-pressed={capped}
            className="absolute -top-2 -right-1 z-20 w-6 h-6 rounded-full bg-black/70 border border-white/40 text-[11px] leading-none active:scale-90"
            onPointerDown={(e) => { e.preventDefault(); e.stopPropagation(); toggleCap(nominal); }}>
            🧢
          </button>
        </div>
      </div>
    );
  };

  const rows = tubes.length > 15
    ? [tubes.slice(13), tubes.slice(0, 13)]
    : [tubes];
  const drumboneFrac = (drumboneMidi - 36) / 36;

  return (
    <>
      {/* ===== Stücke ===== */}
      <section className="mt-4">
        <div className="flex items-center gap-2 mb-2 flex-wrap">
          <ListMusic size={18} className="text-[var(--orange)]" />
          <h2 className="font-bold text-lg">10 Rohr-Stücke zum Nachspielen</h2>
          <button className={`${btn} ml-auto ${mode === 'free' ? 'bg-[var(--red)] text-white' : 'bg-[var(--panel2)] border border-[var(--line)]'}`}
            onClick={() => { stopAll(); setMode('free'); setFeedback(''); }}>
            <Sparkles size={15} /> Freemode
          </button>
        </div>
        <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar">
          {TUBE_SONGS.map((s, i) => (
            <button key={s.id} onClick={() => selectSong(i)}
              className={`shrink-0 w-[188px] text-left rounded-xl border p-3 transition active:scale-[0.98] ${mode === 'song' && songIdx === i
                ? 'border-[var(--amber)] bg-[#2a1e08]' : 'border-[var(--line)] bg-[var(--panel)] hover:border-[#4a4a54]'}`}>
              <div className="mono text-[11px] text-[var(--muted)]">#{i + 1} · {s.bpm} BPM · {s.timeSig}</div>
              <div className="font-bold leading-snug mt-0.5 [overflow-wrap:anywhere]">{s.title}</div>
              <div className="text-xs text-[var(--muted)] [overflow-wrap:anywhere]">{s.style}</div>
              <div className="flex flex-wrap gap-1 mt-1.5">
                {[...new Set(s.hits.flatMap((h) => h.midis))].filter((m) => m > 0).sort((a, b) => a - b).slice(0, 10).map((m) => (
                  <span key={m} className="mono text-[9px] font-bold text-white rounded px-1 py-0.5" style={{ background: tubeColor(m) }}>
                    {NOTE_NAMES[m % 12]}
                  </span>
                ))}
              </div>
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

      {/* ===== Farb-Notenblatt ===== */}
      <section className={`${panel} mt-2 p-3 sm:p-4`}>
        <div className="flex flex-wrap items-center gap-2 mb-3">
          <Music size={18} className="text-[var(--orange)]" />
          <h2 className="font-bold">Farb-Notenblatt</h2>
          <div className="flex rounded-lg overflow-hidden border border-[var(--line)]" role="group" aria-label="Blatt-Ansicht">
            {([['noten', 'Farbnoten'], ['farbe', 'Farb-Tabulatur']] as const).map(([v, label]) => (
              <button key={v} onClick={() => setSheetView(v)} aria-pressed={sheetView === v}
                className={`px-3 py-1.5 text-sm font-bold ${sheetView === v ? 'bg-[var(--red)] text-white' : 'bg-[var(--panel2)]'}`}>
                {label}
              </button>
            ))}
          </div>
          <button aria-pressed={letters} onClick={() => setLetters(!letters)}
            className={`${btn} !py-1.5 !text-xs border ${letters ? 'bg-[var(--amber)] text-black border-[var(--amber)]' : 'bg-[var(--panel2)] border-[var(--line)]'}`}>
            Buchstaben {letters ? 'an' : 'aus'}
          </button>
          {mode === 'free' && (
            <div className="flex rounded-lg overflow-hidden border border-[var(--line)]" role="group" aria-label="Taktart">
              {(['4/4', '3/4', '6/8'] as const).map((ts) => (
                <button key={ts} onClick={() => setTimeSig(ts)} aria-pressed={timeSig === ts}
                  className={`px-3 py-1.5 font-bold text-sm ${timeSig === ts ? 'bg-[var(--red)] text-white' : 'bg-[var(--panel2)]'}`}>{ts}</button>
              ))}
            </div>
          )}
          {mode === 'song' ? (
            <>
              <button className={`${btn} bg-[var(--orange)] text-black ml-auto`} onClick={startListen}>
                <Play size={15} /> Anhören
              </button>
              <button className={`${btn} bg-[var(--red)] text-white`} onClick={startLearn}>
                <Target size={15} /> Nachspielen
              </button>
              {(playState === 'listen' || playState === 'learn') && (
                <button className={`${btn} bg-[var(--panel2)] border border-[var(--line)]`} onClick={stopAll}>
                  <Square size={15} /> Stopp
                </button>
              )}
              <label className="flex items-center gap-2 text-sm">
                <Gauge size={15} className="text-[var(--muted)]" />
                <span className="mono font-bold">{Math.round(tempo * 100)}%</span>
                <input type="range" min={50} max={120} value={Math.round(tempo * 100)}
                  onChange={(e) => setTempo(parseInt(e.target.value, 10) / 100)} className="w-24" aria-label="Tempo in Prozent" />
              </label>
              <button aria-pressed={loopSong} onClick={() => setLoopSong(!loopSong)}
                className={`${btn} border ${loopSong ? 'bg-[var(--amber)] text-black border-[var(--amber)]' : 'bg-[var(--panel2)] border-[var(--line)]'}`}>
                <Repeat size={15} /> Loop
              </button>
              <label className="flex items-center gap-1.5 text-sm">
                Kanon
                <select value={canon} aria-label="Kanon-Stimmen" onChange={(e) => setCanon(parseInt(e.target.value, 10))}
                  className="rounded-lg bg-[var(--panel2)] border border-[var(--line)] px-2 py-1.5 font-semibold">
                  {[1, 2, 3, 4].map((v) => <option key={v} value={v}>{v} Stimme{v > 1 ? 'n' : ''}</option>)}
                </select>
              </label>
            </>
          ) : (
            <div className="flex flex-wrap items-center gap-2 ml-auto">
              <label className="flex items-center gap-2 text-sm">
                Quantisierung
                <select value={quantize} aria-label="Quantisierung" onChange={(e) => setQuantize(e.target.value as typeof quantize)}
                  className="rounded-lg bg-[var(--panel2)] border border-[var(--line)] px-2 py-1.5 font-semibold">
                  <option value="aus">aus</option>
                  <option value="1/4">1/4</option>
                  <option value="1/8">1/8</option>
                </select>
              </label>
              <button className={`${btn} bg-[var(--orange)] text-black`} onClick={() => playLive(false)}>
                <Play size={15} /> Blatt abspielen
              </button>
              <button aria-pressed={liveLoop} onClick={() => (liveLoop ? stopAll() : playLive(true))}
                className={`${btn} border ${liveLoop ? 'bg-[var(--amber)] text-black border-[var(--amber)]' : 'bg-[var(--panel2)] border-[var(--line)]'}`}>
                <Repeat size={15} /> {liveLoop ? 'Loop läuft – dazu spielen!' : 'Loop / Overdub'}
              </button>
              {liveNotes.length > 0 && (
                <button className={`${btn} bg-[var(--panel2)] border border-[var(--line)]`}
                  onClick={() => { liveRef.current = []; setLiveNotes([]); anchorRef.current = null; props.onLive([]); }}>
                  <Trash2 size={15} /> Löschen
                </button>
              )}
            </div>
          )}
        </div>
        {sheetView === 'noten' ? (
          <TubeSheet notes={sheetNotes}
            currentKey={mode === 'song' && playState === 'listen' && pos >= 0 ? `ts${pos}` : null}
            expectedKey={mode === 'song' && playState === 'learn' && pos >= 0 ? `ts${pos}` : null}
            beatsPerBar={beatsPerBar} letters={letters} />
        ) : (
          <div className="rounded-[10px] bg-[var(--paper)] text-[#1c1814] p-3 sm:p-4 min-h-[150px]" role="img" aria-label="Farb-Tabulatur">
            <div className="mono text-[11px] font-bold tracking-wider text-[#7a6f5c] mb-2">FARB-TABULATUR · BALKEN IN REIHENFOLGE · BREITE = DAUER</div>
            {sheetNotes.length === 0 ? (
              <p className="text-center text-[#8a7d66] py-8">Haue auf ein Rohr – die Farbbalken erscheinen hier.</p>
            ) : (
              <div className="flex flex-wrap gap-1.5 items-stretch">
                {sheetNotes.map((n, i) => (
                  <span key={n.key}
                    className={`inline-flex flex-col items-center justify-center rounded-lg px-1 py-1.5 font-black text-white border-2 ${mode === 'song' && i === pos && playState !== 'idle' ? 'border-black scale-110' : 'border-transparent'}`}
                    style={{
                      background: n.midis.length > 1
                        ? `linear-gradient(90deg, ${n.midis.map((m) => tubeColor(m)).join(', ')})`
                        : tubeColor(n.midis[0]),
                      width: Math.max(38, n.dur * 52), textShadow: '0 1px 3px rgba(0,0,0,.6)',
                    }}>
                    {n.midis.map((m) => NOTE_NAMES[m % 12]).join('+')}
                    <span className="mono text-[9px] font-bold">{n.midis.map((m) => noteName(m)).join('·')}</span>
                  </span>
                ))}
              </div>
            )}
          </div>
        )}
        {mode === 'song' && (playState === 'learn' || playState === 'learnDone') && (
          <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2">
            <div className="flex items-center gap-2 flex-1 min-w-[180px]">
              <div className="h-2.5 flex-1 rounded-full bg-black/60 overflow-hidden border border-[var(--line)]">
                <div className="h-full bg-gradient-to-r from-[var(--amber)] to-[var(--red)] transition-all" style={{ width: `${playState === 'learnDone' ? 100 : donePct}%` }} />
              </div>
              <span className="mono text-sm font-bold">{playState === 'learnDone' ? 100 : donePct}%</span>
            </div>
            <span className="mono text-sm">Punkte <b className="text-[var(--amber)]">{score}</b></span>
            <span className="mono text-sm">Combo <b className="text-[var(--orange)]">×{combo}</b></span>
            <span className="mono text-sm">Fehler <b className="text-[var(--red)]">{errors}</b></span>
            {expectedHit && (
              <span className="text-sm">Nächstes Rohr: <b className="text-[var(--amber)]">
                {expectedHit.midis.map((m) => noteName(m)).join(' + ')}
                {expectedHit.tech ? ` · ${expectedHit.tech}` : ''}
              </b></span>
            )}
            {whoseTurn !== null && (
              <span className="mono text-sm font-bold rounded-full px-2.5 py-1 text-black" style={{ background: playerColors[whoseTurn - 1] }}>
                Spieler {whoseTurn} ist dran!
              </span>
            )}
            {playState === 'learnDone' && (
              <button className={`${btn} bg-[var(--red)] text-white`} onClick={startLearn}>Nochmal</button>
            )}
          </div>
        )}
        {feedback && <p className="mt-2 text-sm font-semibold text-[var(--amber)]" role="status">{feedback}</p>}
      </section>

      {/* ===== Spielart / Technik / Material ===== */}
      <section className="mt-4 flex flex-wrap items-center gap-2">
        <div className="flex rounded-xl overflow-hidden border border-[var(--line)]" role="group" aria-label="Spielart">
          <button aria-pressed={style === 'boom'} onClick={() => { setStyle('boom'); setMaterial('boom'); setTechnique('Auf Tisch'); props.ensureCtx(); }}
            className={`px-4 py-2.5 font-black text-sm ${style === 'boom' ? 'bg-gradient-to-r from-[#e8321e] via-[#ffb020] to-[#06b6c9] text-black' : 'bg-[var(--panel)]'}`}>
            BOOMWHACKERS
          </button>
          <button aria-pressed={style === 'pvc'} onClick={() => { setStyle('pvc'); setMaterial('ht'); setTechnique('Paddle (PVC)'); props.ensureCtx(); }}
            className={`px-4 py-2.5 font-black text-sm ${style === 'pvc' ? 'bg-[#e8e4da] text-black' : 'bg-[var(--panel)]'}`}>
            PVC-ROHR-ORGEL
          </button>
        </div>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Spieltechnik">
          {TUBE_TECHNIQUES.map((t) => (
            <button key={t} aria-pressed={technique === t}
              onClick={() => { setTechnique(t); props.ensureCtx(); if (t === 'Schwirren') setMaterial('well'); }}
              className={`px-3 py-2 rounded-lg font-semibold text-sm transition active:scale-95 ${technique === t
                ? 'bg-[var(--red)] text-white' : 'bg-[var(--panel)] border border-[var(--line)] hover:border-[#4a4a54]'}`}>
              {t}
            </button>
          ))}
        </div>
      </section>
      <section className="mt-2 flex flex-wrap items-center gap-1.5" role="group" aria-label="Rohrmaterial">
        {TUBE_MATERIALS.map((m) => (
          <button key={m.id} aria-pressed={material === m.id} title={m.desc}
            onClick={() => { setMaterial(m.id); props.ensureCtx(); window.setTimeout(() => hitRef.current(lastTubeRef.current, 0.9), 30); }}
            className={`px-3 py-2 rounded-lg font-semibold text-sm transition active:scale-95 ${material === m.id
              ? 'bg-[var(--amber)] text-black' : 'bg-[var(--panel)] border border-[var(--line)] hover:border-[#4a4a54]'}`}>
            {m.label}
          </button>
        ))}
        <span className="text-xs text-[var(--muted)]">{tubeMaterialOf(material).desc} · Technik: {technique}
          {technique === 'Anblasen' ? ' – Rohr gedrückt halten, ziehen = Anblasstärke' : ''}
          {technique === 'Schwirren' ? ' – Rohr gedrückt halten / schwingen, Tonhöhe wabert' : ''}
          {technique === 'Kappe zu' ? ' – Endkappe zuhalten: Ton springt eine Oktave tiefer' : ''}
        </span>
      </section>

      {/* ===== Große Rohre XXL ===== */}
      <section className={`${panel} mt-3 p-3 sm:p-4 overflow-hidden`} aria-label={style === 'boom' ? 'Boomwhackers-Set' : 'PVC-Rohr-Orgel'}>
        <div className="flex flex-wrap items-center gap-2 mb-2">
          <h2 className="font-bold text-lg">{style === 'boom' ? 'Boomwhackers XXL' : 'PVC-Rohr-Orgel / Drumbone'}</h2>
          <span className="mono text-[11px] font-bold bg-black/70 text-[#5eead4] rounded-lg px-2.5 py-1.5 [overflow-wrap:anywhere]">
            {last.toUpperCase()} · {Math.round(props.bpm)} BPM
          </span>
          <div className="ml-auto flex flex-wrap gap-1.5">
            <button className={`${btn} !py-1.5 !text-xs bg-[var(--panel2)] border border-[var(--line)]`}
              onClick={() => { props.ensureCtx(); tubes.forEach((t, i) => window.setTimeout(() => hitRef.current(t, 0.85, { tech: 'Auf Tisch' }), i * 70)); }}>
              Glissando ↑
            </button>
            <button className={`${btn} !py-1.5 !text-xs bg-[var(--panel2)] border border-[var(--line)]`}
              onClick={() => { props.ensureCtx(); [...tubes].reverse().forEach((t, i) => window.setTimeout(() => hitRef.current(t, 0.85, { tech: 'Auf Tisch' }), i * 70)); }}>
              Glissando ↓
            </button>
            <button className={`${btn} !py-1.5 !text-xs bg-[var(--panel2)] border border-[var(--line)]`}
              onClick={() => { props.ensureCtx(); [60, 64, 67].forEach((m, i) => window.setTimeout(() => hitSounding(m + rootPc, 0.95, { tech: 'Auf Tisch' }), i * 45)); }}>
              Akkord {NOTE_NAMES[rootPc]}-Dur
            </button>
            <button className={`${btn} !py-1.5 !text-xs bg-[var(--panel2)] border border-[var(--line)]`}
              onClick={() => hit(lastTubeRef.current, 0.95, { tech: 'Werfen' })}>
              Rohr werfen &amp; fangen
            </button>
          </div>
        </div>
        <div className="relative rounded-2xl overflow-x-auto overflow-y-hidden"
          style={{ background: 'radial-gradient(900px 340px at 50% 0%, rgba(255,176,32,.16), transparent 60%), linear-gradient(180deg,#1a1a20,#0c0c0f)' }}
          onPointerMove={stagePointerMove}>
          <div style={{ minWidth: tubes.length > 15 ? 13 * 54 : undefined }} className="px-2 pt-12">
            {rows.map((row, ri) => (
              <div key={ri} className="relative">
                <div className="flex items-end gap-1 sm:gap-1.5">
                  {row.map((nominal) => renderTube(nominal, tubes.indexOf(nominal), tubes.length > 15 ? 215 : 330))}
                </div>
                <div className="h-[14px] rounded-b-lg mt-0"
                  style={{ background: style === 'boom'
                    ? 'linear-gradient(180deg,#8a5a34,#5c3a1e 55%,#3a2412)'
                    : 'linear-gradient(180deg,#4a4a54,#26262c 55%,#121216)' }} />
                {style === 'boom' && ri === rows.length - 1 && (
                  <div className="text-center mono text-[10px] tracking-[0.25em] text-[#c8a878] py-1">TISCH · AUF DIE TISCHKANTE HAUEN = PLOPP</div>
                )}
                {style === 'pvc' && ri === rows.length - 1 && (
                  <div className="text-center mono text-[10px] tracking-[0.25em] text-[var(--muted)] py-1">GESTELL · MIT PADDLES AUF DIE ROHRÖFFNUNGEN SCHLAGEN</div>
                )}
              </div>
            ))}
          </div>
          {throwFx.n > 0 && (
            <div key={throwFx.n} className="tube-throw absolute left-1/2 bottom-16 z-30 pointer-events-none">
              <div className="w-9 h-28 rounded-t-lg rounded-b border-2 border-white/50"
                style={{ background: `linear-gradient(90deg, ${tubeColor(throwFx.midi)}99, ${tubeColor(throwFx.midi)})` }} />
            </div>
          )}
        </div>
        <p className="mt-2 text-xs text-[var(--muted)] flex items-center gap-1.5 flex-wrap">
          <Volume2 size={13} /> Anklicken/Tippen = schlagen (Rohr hüpft) · über Rohre ziehen = Glissando-Lauf ·
          zwei Rohre gleichzeitig (Multi-Touch) = Akkord · 🧢 oben am Rohr = Oktavkappe an/aus ·
          Tastatur <b className="mono text-[var(--amber)]">1–9 0 Q W E …</b> · <b className="mono text-[var(--amber)]">Leertaste</b> Kappe aufs letzte Rohr.
        </p>

        {/* Drumbone-Zug */}
        <div className="mt-3 rounded-2xl border border-[var(--line)] bg-black/40 p-3">
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <Wind size={17} className="text-[#5eead4]" />
            <h3 className="font-bold">Drumbone-Zug</h3>
            <span className="mono text-sm text-[var(--amber)] font-bold">
              {noteName(Math.round(drumboneMidi))} · {Math.round(freq(drumboneMidi))} Hz · Rohrlänge {tubeLengthCm(drumboneMidi)} cm
            </span>
            <button className={`${btn} !py-1.5 !text-xs bg-[var(--orange)] text-black ml-auto`}
              onClick={() => {
                const ctx = props.ensureCtx();
                playTubeSound(ctx, ensureBus(), drumboneMidi, 1, ctx.currentTime, {
                  material: 'pvc', technique: 'Paddle (PVC)', plopp, damping: daempfung, cents: stimmung, volume,
                });
                setLast(`Drumbone ${noteName(Math.round(drumboneMidi))} · Paddle-Schlag`);
                props.onRecord({ midi: Math.round(drumboneMidi), tube: Math.round(drumboneMidi), tech: 'Drumbone', vel: 1, material: 'pvc' });
              }}>
              Drumbone schlagen
            </button>
            <button className={`${btn} !py-1.5 !text-xs bg-[var(--panel2)] border border-[var(--line)]`}
              onClick={() => {
                const ctx = props.ensureCtx();
                const voice = startTubeBlow(ctx, ensureBus(), 43, 'whoosh', stimmung);
                drumboneVoiceRef.current = voice;
                setDrumboneOn(true);
                const t0 = performance.now();
                const iv = window.setInterval(() => {
                  const p = (performance.now() - t0) / 1600;
                  if (p >= 1) {
                    window.clearInterval(iv);
                    voice.stop();
                    if (drumboneVoiceRef.current === voice) drumboneVoiceRef.current = null;
                    setDrumboneOn(false);
                    setDrumboneMidi(55);
                    return;
                  }
                  const m = 43 + Math.sin(p * Math.PI) * 24;
                  voice.setMidi(m);
                  setDrumboneMidi(Math.round(m));
                }, 40);
                timersRef.current.push(iv as unknown as number);
              }}>
              Glissando-Sirene
            </button>
          </div>
          <div className="relative h-20 rounded-xl overflow-hidden touch-none select-none cursor-ew-resize"
            role="slider" aria-label="Drumbone-Zug: ziehen verändert stufenlos die Tonhöhe"
            aria-valuemin={36} aria-valuemax={72} aria-valuenow={Math.round(drumboneMidi)} tabIndex={0}
            style={{ background: 'linear-gradient(180deg,#1e1e24,#101014)' }}
            onPointerDown={(e) => {
              e.preventDefault();
              (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
              const ctx = props.ensureCtx();
              drumboneVoiceRef.current?.stop();
              drumboneVoiceRef.current = startTubeBlow(ctx, ensureBus(), drumboneMidi, 'whoosh', stimmung);
              setDrumboneOn(true);
            }}
            onPointerMove={(e) => {
              if (e.buttons === 0) return;
              const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
              const frac = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
              const m = 36 + frac * 36;
              setDrumboneMidi(Math.round(m));
              drumboneVoiceRef.current?.setMidi(m);
            }}
            onPointerUp={() => { drumboneVoiceRef.current?.stop(); drumboneVoiceRef.current = null; setDrumboneOn(false); }}
            onPointerCancel={() => { drumboneVoiceRef.current?.stop(); drumboneVoiceRef.current = null; setDrumboneOn(false); }}>
            <div className="absolute left-3 top-1/2 -translate-y-1/2 h-12 rounded-l-lg border-2 border-[#8f8a7e]"
              style={{ width: `${18 + drumboneFrac * 62}%`, background: 'linear-gradient(180deg,#ffffff,#cfc9ba 45%,#8f8a7e)' }} />
            <div className="absolute top-1/2 -translate-y-1/2 h-14 w-16 rounded-lg border-2 border-[#5a5f66] flex items-center justify-center font-black text-black"
              style={{ left: `calc(${18 + drumboneFrac * 62}% - 8px)`, background: `linear-gradient(180deg,#e8e4da,${tubeColor(Math.round(drumboneMidi))})` }}>
              {noteName(Math.round(drumboneMidi))}
            </div>
            <div className="absolute right-3 top-1/2 -translate-y-1/2 text-right">
              <div className="mono text-[10px] text-[var(--muted)]">ZIEHEN = TONHÖHE</div>
              <div className="mono text-[10px] text-[var(--muted)]">← → Pfeile auch</div>
              {drumboneOn && <div className="mono text-[10px] font-bold text-[#5eead4]">SINGT…</div>}
            </div>
            <div className="absolute left-3 bottom-1 mono text-[10px] text-[var(--muted)]">lang = tief (C2)</div>
            <div className="absolute right-3 bottom-1 mono text-[10px] text-[var(--muted)]">kurz = hoch (C5)</div>
          </div>
        </div>
      </section>

      {/* ===== Set / Skala / Kappen / Gruppen ===== */}
      <div className="grid lg:grid-cols-3 gap-4 mt-4">
        <section className={`${panel} p-3 sm:p-4`} aria-label="Rohr-Set und Stimmung">
          <h2 className="font-bold flex items-center gap-2"><SlidersHorizontal size={17} className="text-[var(--orange)]" /> Set &amp; Stimmung</h2>
          <label className="block text-sm mt-2">
            <span className="font-semibold">Skala</span>
            <select value={scaleId} aria-label="Skala" onChange={(e) => setScaleId(e.target.value as TubeScaleId)}
              className="mt-1 w-full rounded-lg bg-[var(--panel2)] border border-[var(--line)] px-2 py-2 font-semibold">
              {TUBE_SCALES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
            </select>
          </label>
          <div className="flex flex-wrap items-center gap-2 mt-2">
            <label className="flex items-center gap-1.5 text-sm">
              Grundton
              <select value={rootPc} aria-label="Grundton" onChange={(e) => setRootPc(parseInt(e.target.value, 10))}
                className="rounded-lg bg-[var(--panel2)] border border-[var(--line)] px-2 py-1.5 font-semibold">
                {[0, 2, 4, 5, 7, 9].map((pc) => <option key={pc} value={pc}>{NOTE_NAMES[pc]}</option>)}
              </select>
            </label>
            <button aria-pressed={chroma} onClick={() => setChroma(!chroma)}
              className={`${btn} !py-1.5 !text-xs border ${chroma ? 'bg-[var(--amber)] text-black border-[var(--amber)]' : 'bg-[var(--panel2)] border-[var(--line)]'}`}>
              Chromatik-Set {chroma ? 'an (25 Rohre)' : 'aus'}
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5 mt-2">
            <button aria-pressed={capAll} onClick={() => { setCapAll(!capAll); props.ensureCtx(); }}
              className={`${btn} !py-1.5 !text-xs border ${capAll ? 'bg-[var(--amber)] text-black border-[var(--amber)]' : 'bg-[var(--panel2)] border-[var(--line)]'}`}>
              🧢 Alle Oktavkappen {capAll ? 'an (−1 Oktave)' : 'aus'}
            </button>
            <button className={`${btn} !py-1.5 !text-xs bg-[var(--panel2)] border border-[var(--line)]`}
              onClick={() => { setCaps(new Set()); setCapAll(false); }}>
              Kappen abnehmen
            </button>
          </div>
          <p className="text-xs text-[var(--muted)] mt-2">
            {tubes.length} Rohre · {noteName(tubes[0])} ({tubeLengthCm(effectiveOf(tubes[0]))} cm) bis {noteName(tubes[tubes.length - 1])} ({tubeLengthCm(effectiveOf(tubes[tubes.length - 1]))} cm).
            Lang = tief, kurz = hoch. Kappe drauf = eine Oktave tiefer.
          </p>
          <div className="flex flex-wrap gap-1 mt-2" aria-label="Boomwhacker-Farben">
            {[60, 62, 64, 65, 67, 69, 71, 72].map((m) => (
              <button key={m} className="mono text-[10px] font-bold text-white rounded px-1.5 py-1 active:scale-90"
                style={{ background: tubeColor(m), textShadow: '0 1px 2px rgba(0,0,0,.6)' }}
                onClick={() => hitSounding(m, 0.9, { tech: 'Auf Tisch' })}
                aria-label={`Farbe ${NOTE_NAMES[m % 12]} vorhören`}>
                {NOTE_NAMES[m % 12]} {m === 60 ? 'rot' : m === 62 ? 'orange' : m === 64 ? 'gelb' : m === 65 ? 'grün' : m === 67 ? 'türkis' : m === 69 ? 'violett' : m === 71 ? 'rosa' : 'rot hell'}
              </button>
            ))}
          </div>
        </section>

        <section className={`${panel} p-3 sm:p-4`} aria-label="Klangregler">
          <h2 className="font-bold flex items-center gap-2"><Volume2 size={17} className="text-[var(--orange)]" /> Klang &amp; Raum</h2>
          {([
            ['Volume', volume, setVolume, 0, 120, ''],
            ['Plopp / Attack', plopp, setPlopp, 0, 100, ''],
            ['Nachklang / Hall', nachklang, setNachklang, 0, 100, ''],
            ['Stimmung fein', stimmung, setStimmung, -50, 50, ' ct'],
            ['Dämpfung', daempfung, setDaempfung, 0, 100, ''],
          ] as [string, number, (v: number) => void, number, number, string][]).map(([label, val, set, min, max, unit]) => (
            <label key={label} className="block text-sm mt-1.5">
              <span className="flex justify-between font-semibold">
                <span>{label}</span><span className="mono text-[var(--amber)]">{val}{unit}</span>
              </span>
              <input type="range" min={min} max={max} value={val} className="w-full" aria-label={label}
                onChange={(e) => { props.ensureCtx(); set(parseInt(e.target.value, 10)); }} />
            </label>
          ))}
          <div className="flex flex-wrap gap-1.5 mt-2" role="group" aria-label="Raum">
            {TUBE_ROOMS.map((r) => (
              <button key={r.id} aria-pressed={room === r.id} onClick={() => { setRoom(r.id); props.ensureCtx(); }}
                className={`px-3 py-1.5 rounded-lg text-sm font-bold transition active:scale-95 ${room === r.id
                  ? 'bg-[var(--red)] text-white' : 'bg-[var(--panel2)] border border-[var(--line)]'}`}>
                {r.label}
              </button>
            ))}
          </div>
          <label className="flex items-center gap-2 text-sm mt-3">
            <span className="mono font-bold whitespace-nowrap">{Math.round(props.bpm)} BPM</span>
            <input type="range" min={40} max={220} value={props.bpm} className="flex-1" aria-label="BPM"
              onChange={(e) => props.setBpm(parseInt(e.target.value, 10))} />
          </label>
          <div className="flex flex-wrap gap-1.5 mt-2">
            <button aria-pressed={metronome} onClick={() => { setMetronome(!metronome); props.ensureCtx(); }}
              className={`${btn} !py-1.5 !text-xs border ${metronome ? 'bg-[var(--amber)] text-black border-[var(--amber)]' : 'bg-[var(--panel2)] border-[var(--line)]'}`}>
              <Timer size={14} /> Metronom (Holzblock)
            </button>
            <button aria-pressed={countIn} onClick={() => setCountIn(!countIn)}
              className={`${btn} !py-1.5 !text-xs border ${countIn ? 'bg-[var(--amber)] text-black border-[var(--amber)]' : 'bg-[var(--panel2)] border-[var(--line)]'}`}>
              Count-in {countIn ? 'an' : 'aus'}
            </button>
          </div>
        </section>

        <section className={`${panel} p-3 sm:p-4`} aria-label="Gruppe, Begleitung und Spiele">
          <h2 className="font-bold flex items-center gap-2"><Sparkles size={17} className="text-[var(--orange)]" /> Gruppe · Begleitung · Spiele</h2>
          <div className="flex flex-wrap items-center gap-1.5 mt-2" role="group" aria-label="Gruppen-Modus">
            <span className="text-sm font-semibold">Spieler:</span>
            {[0, 2, 3, 4].map((p) => (
              <button key={p} aria-pressed={players === p} onClick={() => setPlayers(p)}
                className={`px-3 py-1.5 rounded-lg text-sm font-bold transition active:scale-95 ${players === p
                  ? 'bg-[var(--red)] text-white' : 'bg-[var(--panel2)] border border-[var(--line)]'}`}>
                {p === 0 ? 'Solo' : p}
              </button>
            ))}
            {players > 0 && Array.from({ length: players }, (_, i) => (
              <button key={i} aria-pressed={myPlayer === i + 1} onClick={() => setMyPlayer(i + 1)}
                className="px-2.5 py-1.5 rounded-full text-xs font-black text-black transition active:scale-95"
                style={{ background: playerColors[i], outline: myPlayer === i + 1 ? '3px solid #fff' : undefined }}>
                Ich: S{i + 1}
              </button>
            ))}
          </div>
          <p className="text-xs text-[var(--muted)] mt-1.5">
            Wie im Musikunterricht: Rohre werden farbig auf Spieler 1–4 aufgeteilt, jeder spielt nur seine Farbe.
            Im Lernmodus steht oben, wer dran ist.
          </p>
          <div className="flex flex-wrap gap-1.5 mt-2" role="group" aria-label="Begleitung">
            {([['aus', 'Keine'], ['beat', 'Beat'], ['kinder', 'Kinderlied-Backing'], ['klavier', 'Klavier-Akkorde']] as const).map(([b, label]) => (
              <button key={b} aria-pressed={backing === b} onClick={() => { setBacking(b); props.ensureCtx(); }}
                className={`px-3 py-1.5 rounded-lg text-sm font-bold transition active:scale-95 ${backing === b
                  ? 'bg-[var(--red)] text-white' : 'bg-[var(--panel2)] border border-[var(--line)]'}`}>
                {label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-1.5 mt-3">
            <button className={`${btn} bg-[#0f766e] text-white`} onClick={randomMelody}>
              <Sparkles size={15} /> Zufalls-Melodie
            </button>
            <button className={`${btn} bg-[var(--amber)] text-black`} onClick={startEcho}>
              <Repeat size={15} /> Echo-Spiel (Level {echo.level})
            </button>
            {echo.phase !== 'idle' && (
              <button className={`${btn} bg-[var(--panel2)] border border-[var(--line)]`}
                onClick={() => { stopAll(); setEcho((e) => ({ ...e, phase: 'idle', seq: [], idx: 0 })); }}>
                Echo stoppen
              </button>
            )}
            <button className={`${btn} bg-[var(--panel2)] border border-[var(--line)]`}
              onClick={() => {
                const data = {
                  modus: 'Plastikrohre', spielart: style, material, technik: technique,
                  skala: scaleId, grundton: NOTE_NAMES[rootPc], chromatisch: chroma,
                  kappenAlle: capAll, bpm: props.bpm,
                  stueck: mode === 'song' ? song.title : null,
                  noten: liveNotes.map((n) => ({ note: noteName(n.midi), midi: n.midi, rohr: noteName(n.tube), startBeat: n.start, dauerBeats: n.dur, technik: n.tech })),
                };
                const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
                const a = document.createElement('a');
                a.href = url; a.download = 'plastikrohre.json'; a.click();
                window.setTimeout(() => URL.revokeObjectURL(url), 2000);
                setFeedback('JSON exportiert (Noten, Rohre, Technik, BPM).');
              }}>
              <Download size={15} /> Export JSON
            </button>
          </div>
          <p className="text-xs text-[var(--muted)] mt-2">
            Aufnahme, Playback, Overdub, Loop und WAV-Export oben nehmen die Rohre mit auf – beim Abspielen hüpfen die Rohre mit.
            Echo: App spielt vor, du spielst nach, Level steigt.
          </p>
        </section>
      </div>

      {props.active && (
        <div className="grid lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] gap-4 mt-4">
          {props.seqSection}
          {props.padsSection}
        </div>
      )}
    </>
  );
}

