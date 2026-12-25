import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Play, Square, Circle, Repeat, Trash2, Download, HelpCircle, X, Volume2, Music, Drum, Piano, Save, FolderOpen, Star, Check, RotateCcw, Gauge, Disc3, ListMusic, Sparkles, ChevronLeft, ChevronRight, Zap, SlidersHorizontal, Music4, AudioLines, Target, Waves, Wind, BookOpen, Leaf, Timer, Hand, FolderGit2 } from 'lucide-react';
import { noiseBuffer } from '../../audio/synthesis';
import { BLAUEN_TITLE, freq, isBlack, noteName } from '../../core/piano-data';
import { Groove } from '../schlagzeug/data';
import { diatonic } from '../../notation/piano-sheet';

/* ============================== Steel Tongue Drum ============================== */

export const TONGUE_SCALES = [
  { id: 'penta', label: 'Dur-Pentatonik', desc: 'meditativ · alles passt', intervals: [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24] },
  { id: 'kurd', label: 'Kurd / Moll (Handpan)', desc: 'tief & melancholisch', intervals: [0, 2, 3, 5, 7, 8, 10, 12, 14, 15, 17, 19] },
  { id: 'akebono', label: 'Ake Bono (japanisch)', desc: 'Sakura-Stimmung', intervals: [0, 2, 3, 7, 8, 12, 14, 15, 19, 20, 24] },
  { id: 'pygmy', label: 'Pygmy', desc: 'erdig & warm', intervals: [0, 2, 3, 7, 9, 12, 14, 15, 19, 21] },
  { id: 'hijaz', label: 'Hijaz (orientalisch)', desc: 'exotisch, übermäßige Sekunde', intervals: [0, 1, 4, 5, 7, 8, 11, 12, 13, 16, 17, 19, 20] },
  { id: 'dur', label: 'Dur', desc: 'hell, 15 Zungen', intervals: [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19, 21, 23, 24] },
  { id: 'moll', label: 'Moll', desc: 'natürlich Moll, 15 Zungen', intervals: [0, 2, 3, 5, 7, 8, 10, 12, 14, 15, 17, 19, 20, 22, 24] },
  { id: 'blues', label: 'Blues', desc: 'Blue Note inklusive', intervals: [0, 3, 5, 6, 7, 10, 12, 15, 17, 18, 19, 22, 24] },
  { id: 'chromatisch', label: 'Chromatisch', desc: 'alle 15 Halbtöne', intervals: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14] },
] as const;
export type TongueScaleId = (typeof TONGUE_SCALES)[number]['id'];
export const tongueScaleOf = (id: string) => TONGUE_SCALES.find((s) => s.id === id) ?? TONGUE_SCALES[0];
export const TONGUE_ROOTS = [
  { label: 'C', midi: 60 }, { label: 'D', midi: 62 }, { label: 'E', midi: 64 },
  { label: 'F', midi: 65 }, { label: 'G', midi: 67 }, { label: 'A', midi: 69 },
];
export const TONGUE_VARIANTS = [
  { id: 'standard', label: 'Steel Tongue Drum', desc: 'Standard · warm', shift: 0, sustain: 1, bright: 1, metal: 1, gain: 1 },
  { id: 'hank', label: 'Hank Drum', desc: 'Propangasflasche · rau', shift: -2, sustain: 0.85, bright: 0.9, metal: 1.5, gain: 1.05 },
  { id: 'handpan', label: 'Handpan / Hang', desc: 'Ding + Tonfelder · tief', shift: -12, sustain: 1.35, bright: 0.8, metal: 0.7, gain: 1.15 },
  { id: 'rav', label: 'RAV Vast-artig', desc: 'sehr langer Sustain', shift: -7, sustain: 1.9, bright: 0.95, metal: 0.85, gain: 1.05 },
  { id: 'holz', label: 'Holz-Slit-Drum', desc: 'hölzern · kurz & trocken', shift: -5, sustain: 0.32, bright: 0.55, metal: 0.15, gain: 1 },
  { id: 'kristall', label: 'Kristall / Glas', desc: 'hell & ätherisch', shift: 7, sustain: 1.6, bright: 1.7, metal: 0.5, gain: 0.8 },
] as const;
export type TongueVariantId = (typeof TONGUE_VARIANTS)[number]['id'];
export const tongueVariantOf = (id: string) => TONGUE_VARIANTS.find((v) => v.id === id) ?? TONGUE_VARIANTS[0];
export const TONGUE_TECHNIQUES = ['Schlägel', 'Finger', 'Fingernägel', 'Dämpfen', 'Harmonics', 'Tremolo'] as const;
export type TongueTechnique = (typeof TONGUE_TECHNIQUES)[number];
export const TONGUE_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', 'Q', 'W', 'E', 'R', 'T'];
export const TONGUE_COLORS = [
  { id: 'kupfer', label: 'Kupfer', body: 'radial-gradient(circle at 38% 32%, #e8a06a 0%, #b0653a 42%, #6e3a1e 78%, #3d1f0e 100%)', tongue: 'linear-gradient(180deg,#f0b183,#a85a30)', edge: '#ffd9b0', ink: '#2a1408' },
  { id: 'tuerkis', label: 'Türkis', body: 'radial-gradient(circle at 38% 32%, #5fd4c4 0%, #1f8a7d 45%, #0f5249 80%, #07332e 100%)', tongue: 'linear-gradient(180deg,#7fe0d0,#177a6c)', edge: '#b8fff2', ink: '#04241f' },
  { id: 'schwarz', label: 'Schwarz matt', body: 'radial-gradient(circle at 38% 32%, #4a4a52 0%, #26262c 48%, #121216 82%, #060608 100%)', tongue: 'linear-gradient(180deg,#55555f,#1c1c21)', edge: '#9a9aa6', ink: '#f0ead8' },
] as const;
export type TongueColorId = (typeof TONGUE_COLORS)[number]['id'];
export const TONGUE_ROOMS = [
  { id: 'trocken', label: 'Trocken', wet: 0.02, len: 0.4 },
  { id: 'zimmer', label: 'Zimmer', wet: 0.22, len: 1.1 },
  { id: 'natur', label: 'Natur / Wald', wet: 0.38, len: 2.2 },
  { id: 'tempel', label: 'Tempel / Halle', wet: 0.6, len: 4.2 },
] as const;
export type TongueRoomId = (typeof TONGUE_ROOMS)[number]['id'];

export type TongueHitKind = 'note' | 'bass' | 'perc' | 'body' | 'gliss';
export type TongueHit = { kind: TongueHitKind; degs: number[]; glissFrom?: number; start: number; dur: number; tech?: string };
export function parseTongue(s: string): TongueHit[] {
  const out: TongueHit[] = [];
  let t = 0;
  s.trim().split(/\s+/).forEach((tok) => {
    const m = tok.match(/^(B|P|X|G(\d+)-(\d+)|\d+(?:\+\d+)*)(?::([\d.]+))?([~.h>])?$/);
    if (!m) return;
    const dur = parseFloat(m[4] || '1');
    const tech = m[5] === '~' ? 'Tremolo' : m[5] === '.' ? 'Dämpfen' : m[5] === 'h' ? 'Harmonics' : m[5] === '>' ? 'Akzent' : undefined;
    if (m[1] === 'B') out.push({ kind: 'bass', degs: [], start: t, dur, tech });
    else if (m[1] === 'P') out.push({ kind: 'perc', degs: [], start: t, dur, tech });
    else if (m[1] === 'X') out.push({ kind: 'body', degs: [], start: t, dur, tech });
    else if (m[2] !== undefined) out.push({ kind: 'gliss', degs: [parseInt(m[3], 10)], glissFrom: parseInt(m[2], 10), start: t, dur, tech });
    else out.push({ kind: 'note', degs: m[1].split('+').map((d) => parseInt(d, 10)), start: t, dur, tech });
    t += dur;
  });
  return out;
}
export type TongueSong = {
  id: string; title: string; style: string; bpm: number; level: string; stars: number;
  scale: TongueScaleId; root: string; variant?: TongueVariantId; timeSig: string; beatsPerBar: number; hits: TongueHit[];
};
export const TONGUE_SONGS: TongueSong[] = [
  { id: 'blaue-berge', title: BLAUEN_TITLE, style: 'Kinderlied · C-Dur · zum Mitsingen', bpm: 120, level: 'Leicht', stars: 1, scale: 'dur', root: 'C', timeSig: '4/4', beatsPerBar: 4,
    hits: parseTongue('0:1 2:.5 4:.5 4:.5 5:.5 4:1 2:.5 1:.5 0:3 0:.5 2:.5 4:.5 4:.5 5:.5 4:.5 2:.5 1:.5 2:.5 1:.5 0:3 2:.5 2:.5 3:.5 3:.5 4:.5 4:.5 5:.5 4:.5 5:.5 5:.5 4:.5 4:.5 2:.5 1:.5 2:.5 1:.5 0:3 4:.5 4:.5 5:.5 4:.5 2:.5 1:.5 2:.5 1:.5 0:3 4:.5 4:.5 5:.5 4:.5 2:.5 1:.5 2:.5 1:.5 0:3') },
  { id: 'klangreise', title: 'Einzelne Töne / Klangreise', style: 'Pentatonik rauf & runter · Meditation', bpm: 60, level: 'Leicht', stars: 1, scale: 'penta', root: 'C', timeSig: '4/4', beatsPerBar: 4,
    hits: parseTongue('B:2 0:1 1:1 2:1 3:1 4:1 5:1 6:1 7:1 8:1 9:1 10:2 9:1 8:1 7:1 6:1 5:1 4:1 3:1 2:1 1:1 0:2') },
  { id: 't-ode', title: 'Ode an die Freude', style: 'Beethoven · Dur', bpm: 100, level: 'Leicht', stars: 2, scale: 'dur', root: 'C', timeSig: '4/4', beatsPerBar: 4,
    hits: parseTongue('2 2 3 4 4 3 2 1 0 0 1 2 2:1.5 1:.5 1:2 2 2 3 4 4 3 2 1 0 0 1 2 1:1.5 0:.5 0:2') },
  { id: 't-twinkle', title: 'Twinkle, Twinkle', style: 'Traditionell · Dur', bpm: 92, level: 'Leicht', stars: 3, scale: 'dur', root: 'C', timeSig: '4/4', beatsPerBar: 4,
    hits: parseTongue('0 0 4 4 5 5 4:2 3 3 2 2 1 1 0:2 4 4 3 3 2 2 1:2 0 0 4 4 5 5 4:2') },
  { id: 'sakura', title: 'Sakura Sakura', style: 'Japanisch · Ake Bono', bpm: 72, level: 'Mittel', stars: 4, scale: 'akebono', root: 'A', timeSig: '4/4', beatsPerBar: 4,
    hits: parseTongue('3 3 4:2 3 2 3:2 1 2 3:2 4 3 2 1:2 0:2 3 3 4:2 5 4 3:2 2 1 0:3') },
  { id: 't-river', title: 'River Flows in You (Thema)', style: 'Yiruma · Pentatonik', bpm: 76, level: 'Mittel', stars: 5, scale: 'penta', root: 'A', timeSig: '4/4', beatsPerBar: 4,
    hits: parseTongue('4:.5 3:.5 2:1 1:.5 2:.5 3:1 1:.5 2:.5 3:1 4:.5 3:.5 2:1 1:.5 0:.5 1:1 0:2 4:.5 3:.5 2:1 1:.5 2:.5 3:1 5:.5 4:.5 3:1 2:.5 1:.5 2:2') },
  { id: 'comptine', title: "Comptine d'un autre été (Thema)", style: 'Yann Tiersen · Moll', bpm: 96, level: 'Mittel', stars: 6, scale: 'moll', root: 'E', timeSig: '4/4', beatsPerBar: 4,
    hits: parseTongue('7:.5 6:.5 7:.5 9:.5 7:1 4:1 5:.5 4:.5 5:.5 7:.5 5:1 2:1 3:.5 2:.5 3:.5 5:.5 3:1 0:1 2:.5 3:.5 5:.5 7:.5 9:1 7:2') },
  { id: 'hallelujah', title: 'Hallelujah (Melodie)', style: 'Leonard Cohen · 6/8', bpm: 72, level: 'Schwer', stars: 7, scale: 'dur', root: 'C', timeSig: '6/8', beatsPerBar: 3,
    hits: parseTongue('2 4 4 5 4 2 0:2 1 2 4 4 5 6 5 4:2 3 2 3 4:2 2 1 0:3') },
  { id: 'handpan-groove', title: 'Handpan-Groove', style: 'Bass + Akkorde + Gu-Percussion · Kurd', bpm: 84, level: 'Schwer', stars: 8, scale: 'kurd', root: 'D', variant: 'handpan', timeSig: '4/4', beatsPerBar: 4,
    hits: parseTongue('B:1 0+3:1 P:.5 4:.5 5:1 X:.5 3:.5 2:1 B:1 0+4:1 P:.5 6:.5 5:.5 4:1 3:.5 2:.5 B:1 0+3:1 P:.5 7:.5 8:1 X:.5 7:.5 5:1 4:.5 3:.5 2:1 0:2') },
  { id: 'hijaz-tanz', title: 'Orientalischer Hijaz-Tanz', style: 'Schnelle Läufe · Hijaz', bpm: 132, level: 'Schwer', stars: 9, scale: 'hijaz', root: 'D', timeSig: '4/4', beatsPerBar: 4,
    hits: parseTongue('0:.25 1:.25 2:.25 3:.25 4:.5 3:.25 2:.25 1:.25 2:.5 0:.5 4:.25 5:.25 6:.25 7:.25 8:.5 7:.25 6:.25 5:.25 4:.5 2:.5 3:.25 4:.25 5:.25 4:.25 3:.25 2:.25 1:.25 2:.25 0:2') },
  { id: 'tongue-solo', title: 'Virtuoses Tongue-Drum-Solo', style: 'Glissandi, Akkorde, Dämpfen, Tremolo', bpm: 112, level: 'Profi', stars: 10, scale: 'dur', root: 'C', variant: 'rav', timeSig: '4/4', beatsPerBar: 4,
    hits: parseTongue('G0-7:1 7:1~ 5:.5 4:.25 5:.25 7:1. 0+4+7:1.5 G7-14:1 14:1~ 12:.5 11:.25 12:.25 14:1h 9:.5 7:.5 5:.25 4:.25 2:.5 0+2+4:2 B:1 G14-0:1 0:2') },
];
export const tongueMidiOf = (rootMidi: number, scaleId: string, deg: number) =>
  rootMidi + (tongueScaleOf(scaleId).intervals[deg] ?? deg);

/* Raum-Hall je Raumtyp, Impulse wird gecacht */
export const tongueVerbCache = new WeakMap<BaseAudioContext, Map<string, AudioBuffer>>();
export function tongueVerbBuffer(ctx: BaseAudioContext, room: string, lenSec: number): AudioBuffer {
  let perCtx = tongueVerbCache.get(ctx);
  if (!perCtx) { perCtx = new Map(); tongueVerbCache.set(ctx, perCtx); }
  const hit = perCtx.get(room);
  if (hit) return hit;
  const len = Math.floor(ctx.sampleRate * lenSec);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      lp += 0.32 * (white - lp);
      d[i] = lp * Math.pow(1 - i / len, 2.2) * 1.6;
    }
  }
  perCtx.set(room, buf);
  return buf;
}

export function playTongueSound(ctx: BaseAudioContext, dest: AudioNode, midi: number, vel: number, time: number,
  opts: { variant: string; technique: string; sustainSec: number; brightness: number; hardness: number; room: string; kind?: string }): () => void {
  /* Ungültige Werte aus Skalen-/Stimmungswechseln dürfen nie zu NaN/0 Hz/Stille führen */
  midi = Number.isFinite(midi) ? Math.min(96, Math.max(24, Math.round(midi))) : 60;
  vel = Number.isFinite(vel) ? Math.min(1, Math.max(0.15, vel)) : 0.9;
  const v = tongueVariantOf(opts.variant);
  const room = TONGUE_ROOMS.find((r) => r.id === opts.room) ?? TONGUE_ROOMS[2];
  const tech = opts.technique;
  const out = ctx.createGain();
  /* Deutlich hörbarer Grundpegel; Dry geht direkt auf den Master, Hall ist nur Parallel-Send */
  out.gain.value = Math.max(0.12, vel) * v.gain * 1.55;
  out.connect(dest);
  const conv = ctx.createConvolver();
  conv.buffer = tongueVerbBuffer(ctx, room.id, room.len);
  const wet = ctx.createGain(); wet.gain.value = room.wet;
  out.connect(conv); conv.connect(wet); wet.connect(dest);
  const stopFns: (() => void)[] = [];
  const partial = (mult: number, amp: number, decay: number, type: OscillatorType = 'sine') => {
    const o = ctx.createOscillator(); o.type = type;
    o.frequency.value = freq(midi + v.shift) * mult;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, amp), time + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, time + Math.max(0.12, decay));
    o.connect(g); g.connect(out);
    o.start(time); o.stop(time + Math.max(0.15, decay) + 0.1);
    stopFns.push(() => {
      try {
        g.gain.cancelScheduledValues(ctx.currentTime);
        g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), ctx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.09);
        o.stop(ctx.currentTime + 0.16);
      } catch { /* noop */ }
    });
  };
  const noiseHit = (dur: number, fType: BiquadFilterType, f0: number, q: number, gain: number) => {
    const src = ctx.createBufferSource(); src.buffer = noiseBuffer(ctx); src.loop = true;
    const flt = ctx.createBiquadFilter(); flt.type = fType; flt.frequency.value = f0; flt.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + dur);
    src.connect(flt); flt.connect(g); g.connect(out);
    src.start(time); src.stop(time + dur + 0.05);
  };
  if (opts.kind === 'perc' || opts.kind === 'body') {
    /* Gu-Schlag / Körper-Klopfen: hohler Bass-Thump + Metall */
    partial(0.5, 0.9, 0.5);
    partial(1, 0.35, 0.3);
    noiseHit(0.09, 'bandpass', opts.kind === 'perc' ? 900 : 620, 1.1, 0.7);
    noiseHit(0.3, 'bandpass', 2600 * v.bright, 2.2, 0.16 * v.metal);
    return () => stopFns.forEach((f) => f());
  }
  const bright = v.bright * (0.4 + opts.brightness / 80) * (tech === 'Finger' ? 0.55 : tech === 'Fingernägel' ? 1.6 : 1)
    * (0.6 + vel * 0.6);
  const hard = opts.hardness / 100;
  const sustain = Math.max(0.6, (Number.isFinite(opts.sustainSec) ? opts.sustainSec : 3) * v.sustain * (tech === 'Finger' ? 0.7 : 1));
  const harm = tech === 'Harmonics';
  partial(1, harm ? 0.12 : 0.85, sustain);
  partial(2, harm ? 0.7 : 0.34 * bright, sustain * 0.72);
  partial(2.99, harm ? 0.42 : 0.16 * bright, sustain * 0.5);
  partial(4.16, 0.09 * bright * (0.5 + hard), sustain * 0.34);
  partial(5.43, 0.05 * bright * hard * v.metal, sustain * 0.22);
  partial(0.5, opts.kind === 'bass' ? 0.75 : 0.16, sustain * 0.9);
  /* Anschlag: Gummi weich, Nägel perkussiv, Holz klopfend */
  noiseHit(tech === 'Fingernägel' ? 0.035 : 0.06, 'bandpass',
    (tech === 'Fingernägel' ? 5200 : 1900 + hard * 2600) * v.bright, 1.2,
    (tech === 'Finger' ? 0.1 : 0.22 + hard * 0.3) * (0.5 + vel * 0.7));
  if (v.id === 'holz') noiseHit(0.07, 'bandpass', 780, 2.4, 0.55);
  if (v.id === 'hank') noiseHit(0.5, 'bandpass', 3400, 3.2, 0.13);
  return () => stopFns.forEach((f) => f());
}

export type TongueLiveNote = { id: number; midi: number; start: number; dur: number; tongue: number | null; kind: TongueHitKind; degs?: number[] };
export type TongueSheetNote = { midis: number[]; tongue: number | null; degs: number[]; kind: TongueHitKind; start: number; dur: number; key: string };

export function TongueSheet({ notes, currentKey, expectedKey, beatsPerBar, timeSig, dynamic }: {
  notes: TongueSheetNote[]; currentKey: string | null; expectedKey: string | null;
  beatsPerBar: number; timeSig: string; dynamic: string;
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
  const [num, den] = timeSig.split('/');
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto block" role="img" aria-label="Tongue-Drum-Notenblatt">
      <rect x={0} y={0} width={W} height={H} fill="var(--paper)" rx={10} />
      {[0, 1, 2, 3, 4].map((i) => (
        <line key={i} x1={18} x2={W - 14} y1={bottom - i * gap} y2={bottom - i * gap} stroke="#2b2620" strokeWidth={1.1} />
      ))}
      <line x1={18} x2={18} y1={bottom - 4 * gap} y2={bottom} stroke="#2b2620" strokeWidth={2.4} />
      <text x={26} y={bottom + 10} fontSize={68} fill="#1c1814" fontFamily="serif">𝄞</text>
      <text x={76} y={bottom - 24} fontSize={21} fontWeight={700} fill="#1c1814" fontFamily="serif">{num}</text>
      <text x={76} y={bottom - 2} fontSize={21} fontWeight={700} fill="#1c1814" fontFamily="serif">{den}</text>
      <text x={LEFT + 2} y={bottom + 36} fontSize={19} fontWeight={700} fontStyle="italic" fill="#1c1814" fontFamily="serif">{dynamic}</text>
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
          Schlage eine Zunge an – die Noten erscheinen hier.
        </text>
      )}
      {visible.map((n) => {
        const x = LEFT + (n.start - windowStart) * beatW + beatW * 0.42;
        const isCur = n.key === currentKey, isExp = n.key === expectedKey;
        const col = isCur ? '#0f766e' : isExp ? '#c2570a' : '#1c1814';
        const label = n.kind === 'bass' ? 'Bass' : n.kind === 'perc' ? 'Gu' : n.kind === 'body' ? 'Körper'
          : n.kind === 'gliss' ? `↗${(n.degs[0] ?? 0) + 1}` : n.degs.map((d) => d + 1).join('+');
        if (n.kind === 'perc' || n.kind === 'body') {
          const y = bottom - 22;
          return (
            <g key={n.key}>
              {(isCur || isExp) && <circle cx={x} cy={y} r={16} fill="#ffb020" opacity={0.5} className={isExp ? 'animate-pulse' : ''} />}
              <g stroke={col} strokeWidth={2.6} strokeLinecap="round">
                <line x1={x - 6} y1={y - 6} x2={x + 6} y2={y + 6} />
                <line x1={x - 6} y1={y + 6} x2={x + 6} y2={y - 6} />
              </g>
              <text x={x} y={y - 22} textAnchor="middle" fontSize={12.5} fontWeight={700} fill={col}>{label}</text>
              <text x={x} y={bottom + 36} textAnchor="middle" fontSize={11.5} fill="#8a7d66">{n.kind === 'perc' ? 'Percussion' : 'Klopfen'}</text>
            </g>
          );
        }
        const ys = n.midis.map(yFor);
        const topY = Math.min(...ys), botY = Math.max(...ys);
        const stemUp = (n.midis[0] ?? 60) < 71;
        const stemX = stemUp ? x + 6.4 : x - 6.4;
        const stemY2 = stemUp ? topY - 36 : botY + 36;
        const hollow = n.dur >= 2;
        return (
          <g key={n.key}>
            {(isCur || isExp) && <circle cx={x} cy={(topY + botY) / 2} r={17} fill="#ffb020" opacity={isCur ? 0.55 : 0.45} className={isExp ? 'animate-pulse' : ''} />}
            <text x={x} y={Math.min(topY, stemY2) - 10} textAnchor="middle" fontSize={13} fontWeight={700}
              fill={isCur || isExp ? '#c2570a' : '#0f766e'}>{label}</text>
            {n.dur < 4 && <line x1={stemX} x2={stemX} y1={stemUp ? botY : topY} y2={stemY2} stroke={col} strokeWidth={1.7} />}
            {n.dur < 1 && (
              <path d={stemUp ? `M ${stemX} ${stemY2} q 11 3 9 15 q -3 -8 -9 -9` : `M ${stemX} ${stemY2} q 11 -3 9 -15 q -3 8 -9 9`}
                fill={col} stroke={col} strokeWidth={1} />
            )}
            {n.dur < 0.5 && (
              <path d={stemUp ? `M ${stemX} ${stemY2 + 9} q 11 3 9 15 q -3 -8 -9 -9` : `M ${stemX} ${stemY2 - 9} q 11 -3 9 -15 q -3 8 -9 9`}
                fill={col} stroke={col} strokeWidth={1} />
            )}
            {n.midis.map((midi, i) => {
              const y = ys[i];
              return (
                <g key={i}>
                  {ledgerYs(midi).map((ly, k) => (
                    <line key={k} x1={x - 12} x2={x + 12} y1={ly} y2={ly} stroke="#2b2620" strokeWidth={1.2} />
                  ))}
                  {isBlack(midi) && <text x={x - 21} y={y + 6} fontSize={19} fill={col} fontFamily="serif">♯</text>}
                  <ellipse cx={x} cy={y} rx={7.2} ry={5} fill={hollow ? 'var(--paper)' : col}
                    stroke={col} strokeWidth={hollow ? 2 : 1} transform={`rotate(-18 ${x} ${y})`} />
                </g>
              );
            })}
            {(n.dur === 1.5 || n.dur === 0.75 || n.dur === 3) && <circle cx={x + 14} cy={topY - 2} r={2.4} fill={col} />}
            <text x={x} y={bottom + 36} textAnchor="middle" fontSize={11.5}
              fill={isCur || isExp ? '#c2570a' : '#8a7d66'} fontWeight={isCur || isExp ? 700 : 400}>
              {n.midis.map((m) => noteName(m)).join('·')}
            </text>
          </g>
        );
      })}
      <text x={W - 16} y={H - 10} textAnchor="end" fontSize={11} fill="#8a7d66">
        Zahl über der Note = Zunge · × = Gu/Körper · Bass = Mitte
      </text>
    </svg>
  );
}

export function TongueTab({ notes, currentIdx, expectedIdx, beatsPerBar }: {
  notes: TongueSheetNote[]; currentIdx: number; expectedIdx: number; beatsPerBar: number;
}) {
  const bars = new Map<number, { n: TongueSheetNote; i: number }[]>();
  notes.forEach((n, i) => {
    const bar = Math.floor(n.start / beatsPerBar);
    bars.set(bar, [...(bars.get(bar) ?? []), { n, i }]);
  });
  const focusIdx = currentIdx >= 0 ? currentIdx : expectedIdx;
  const focusBar = focusIdx >= 0 && notes[focusIdx] ? Math.floor(notes[focusIdx].start / beatsPerBar)
    : notes.length ? Math.floor(notes[notes.length - 1].start / beatsPerBar) : 0;
  const shownBars = [...bars.entries()].filter(([b]) => b >= Math.max(0, focusBar - 1) && b <= focusBar + 2);
  const labelOf = (n: TongueSheetNote) => n.kind === 'bass' ? 'BASS' : n.kind === 'perc' ? 'GU' : n.kind === 'body' ? 'KÖRPER'
    : n.kind === 'gliss' ? `↗${(n.degs[0] ?? 0) + 1}` : n.degs.map((d) => d + 1).join('+');
  return (
    <div className="rounded-[10px] bg-[var(--paper)] text-[#1c1814] p-3 sm:p-4 min-h-[150px]" role="img" aria-label="Tongue-Drum-Tabulatur">
      <div className="mono text-[11px] font-bold tracking-wider text-[#7a6f5c] mb-2">TABULATUR · ZUNGEN-NUMMERN IN REIHENFOLGE</div>
      {notes.length === 0 ? (
        <p className="text-center text-[#8a7d66] py-8">Schlage eine Zunge an – die Tabulatur füllt sich hier.</p>
      ) : (
        <div className="flex flex-wrap gap-x-5 gap-y-3">
          {shownBars.map(([bar, items]) => (
            <div key={bar} className="border-l-2 border-[#2b2620] pl-2.5">
              <div className="mono text-[10px] text-[#7a6f5c] mb-1">Takt {bar + 1}</div>
              <div className="flex flex-wrap gap-1.5">
                {items.map(({ n, i }) => (
                  <span key={n.key}
                    className={`mono inline-flex flex-col items-center rounded-lg px-2 py-1 font-bold text-sm border ${i === currentIdx
                      ? 'bg-[#0f766e] text-white border-[#0f766e]'
                      : i === expectedIdx ? 'bg-[#ffb020] text-black border-[#c2570a] animate-pulse'
                        : 'bg-white/60 border-[#c9bda0]'}`}>
                    {labelOf(n)}
                    <span className="text-[9px] font-semibold opacity-70">{n.dur >= 2 ? '𝅗𝅥' : n.dur >= 1 ? '𝅘𝅥' : n.dur >= 0.5 ? '𝅘𝅥𝅮' : '𝅘𝅥𝅯'}</span>
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

