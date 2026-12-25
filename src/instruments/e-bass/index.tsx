import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Play, Square, Circle, Repeat, Trash2, Download, HelpCircle, X, Volume2, Music, Drum, Piano, Save, FolderOpen, Star, Check, RotateCcw, Gauge, Disc3, ListMusic, Sparkles, ChevronLeft, ChevronRight, Zap, SlidersHorizontal, Music4, AudioLines, Target, Waves, Wind, BookOpen, Leaf, Timer, Hand, FolderGit2 } from 'lucide-react';
import { noiseBuffer, playDrumSound, startTone } from '../../audio/synthesis';
import { Knob } from '../../components/Knob';
import { BLAUEN_TITLE, KEY_MAP, NOTE_NAMES, freq, isBlack, noteName } from '../../core/piano-data';
import { driveCurve, ksBuffer } from '../e-gitarre/index';
import { Groove } from '../schlagzeug/data';
import { tongueVerbBuffer } from '../tongue-drum/index';
import { diatonic } from '../../notation/piano-sheet';

/* ============================== E-Bass: Daten & Klang ============================== */

export const BASS_TYPES = [
  { id: 'precision', label: 'Precision Bass-artig', desc: 'fett & rund · Split-Coil', bright: 0.72, gain: 1.1, sustain: 2.8, pickups: 1, shape: 'p' },
  { id: 'jazz', label: 'Jazz Bass-artig', desc: 'knurrig · 2 Pickups · Balance', bright: 1.05, gain: 1, sustain: 2.7, pickups: 2, shape: 'j' },
  { id: 'stingray', label: 'Music Man / Stingray-artig', desc: 'aktiv · Slap-Maschine', bright: 1.45, gain: 1.18, sustain: 2.6, pickups: 1, shape: 'mm' },
  { id: 'rickenbacker', label: 'Rickenbacker-artig', desc: 'treibend · Rock · Stereo-Charakter', bright: 1.3, gain: 1.05, sustain: 3, pickups: 2, shape: 'rick' },
  { id: 'hoefner', label: 'Höfner Violin Bass', desc: 'Beatles · weich · kurze Mensur', bright: 0.55, gain: 0.88, sustain: 1.7, pickups: 2, shape: 'violin' },
  { id: 'fretless', label: 'Fretless', desc: 'bundlos · Mwah · Glissando', bright: 0.85, gain: 1, sustain: 3.4, pickups: 2, shape: 'j' },
  { id: 'five', label: '5-Saiter', desc: 'tiefes B · modern', bright: 1.1, gain: 1.12, sustain: 2.9, pickups: 2, shape: 'j' },
  { id: 'six', label: '6-Saiter', desc: 'tiefes B + hohes C · Solo', bright: 1.15, gain: 1.05, sustain: 2.9, pickups: 2, shape: 'j' },
] as const;
export type BassTypeId = (typeof BASS_TYPES)[number]['id'];
export const bassTypeOf = (id: string) => BASS_TYPES.find((t) => t.id === id) ?? BASS_TYPES[0];
export const BASS_COLORS = [
  { id: 'sunburst', label: 'Sunburst', body: 'radial-gradient(ellipse at 40% 42%, #f7c46a 0%, #d97b2f 38%, #8a3a14 68%, #2e1206 100%)', solid: '#b85a1e' },
  { id: 'schwarz', label: 'Schwarz', body: 'radial-gradient(ellipse at 40% 38%, #4a4a54 0%, #1c1c21 55%, #060608 100%)', solid: '#17171c' },
  { id: 'weiss', label: 'Weiß', body: 'radial-gradient(ellipse at 40% 38%, #ffffff 0%, #f0ead8 55%, #b8ab8c 100%)', solid: '#f0ead8' },
  { id: 'rot', label: 'Rot', body: 'radial-gradient(ellipse at 40% 38%, #ff6a55 0%, #d81f12 48%, #6e0d06 100%)', solid: '#c2180c' },
  { id: 'natur', label: 'Natur', body: 'radial-gradient(ellipse at 40% 38%, #f0d0a0 0%, #c89858 52%, #7a5226 100%)', solid: '#c89858' },
] as const;
export const BASS_TUNINGS = [
  { id: 'standard', label: 'Standard E-A-D-G', open: [28, 33, 38, 43] },
  { id: 'dropd', label: 'Drop D (D-A-D-G)', open: [26, 33, 38, 43] },
  { id: 'eb', label: 'Eb (Halbton tiefer)', open: [27, 32, 37, 42] },
  { id: 'five', label: '5-Saiter B-E-A-D-G', open: [23, 28, 33, 38, 43] },
  { id: 'six', label: '6-Saiter B-E-A-D-G-C', open: [23, 28, 33, 38, 43, 48] },
] as const;
export type BassTuningId = (typeof BASS_TUNINGS)[number]['id'];
export const bassTuningOf = (id: string) => BASS_TUNINGS.find((t) => t.id === id) ?? BASS_TUNINGS[0];
export const BASS_AMPS = [
  { id: 'di', label: 'Clean DI', gain: 16, bass: 55, mid: 52, treble: 58 },
  { id: 'vintage', label: 'Vintage Röhre', gain: 42, bass: 62, mid: 60, treble: 46 },
  { id: 'funk', label: 'Funk Slap (scooped)', gain: 30, bass: 72, mid: 30, treble: 76 },
  { id: 'rock', label: 'Rock Drive', gain: 62, bass: 58, mid: 66, treble: 60 },
  { id: 'metal', label: 'Metal', gain: 80, bass: 66, mid: 42, treble: 72 },
  { id: 'dub', label: 'Reggae Dub', gain: 24, bass: 88, mid: 44, treble: 26 },
] as const;
export type BassAmpId = (typeof BASS_AMPS)[number]['id'];
export const BASS_TECHNIQUES = ['Fingerstyle', 'Plektrum', 'Daumen', 'Slap', 'Pop', 'Hammer-on', 'Pull-off',
  'Slide', 'Ghost Note', 'Dead Note', 'Harmonics', 'Tapping'] as const;
export type BassTechnique = (typeof BASS_TECHNIQUES)[number];
export const bassTechSymbol = (tech?: string) => tech === 'Slap' ? 'S' : tech === 'Pop' ? 'P'
  : tech === 'Hammer-on' ? 'h' : tech === 'Pull-off' ? 'p' : tech === 'Slide' ? '/'
  : tech === 'Ghost Note' || tech === 'Dead Note' ? 'x' : tech === 'Harmonics' ? '◇'
  : tech === 'Tapping' ? 'T' : tech === 'Vibrato' ? '~' : tech === 'Bend' ? 'b' : '';

export type BassHit = { midi: number; start: number; dur: number; tech?: string };
export function parseBass(s: string): BassHit[] {
  const out: BassHit[] = [];
  let t = 0;
  s.trim().split(/\s+/).forEach((tok) => {
    const m = tok.match(/^(\d+)(?::([\d.]+))?([SPxohp\/~bt])?$/);
    if (!m) return;
    const dur = parseFloat(m[2] || '0.5');
    const tech = m[3] === 'S' ? 'Slap' : m[3] === 'P' ? 'Pop' : m[3] === 'x' ? 'Ghost Note'
      : m[3] === 'o' ? 'Harmonics' : m[3] === 'h' ? 'Hammer-on' : m[3] === 'p' ? 'Pull-off'
      : m[3] === '/' ? 'Slide' : m[3] === '~' ? 'Vibrato' : m[3] === 'b' ? 'Bend'
      : m[3] === 't' ? 'Tapping' : undefined;
    out.push({ midi: parseInt(m[1], 10), start: t, dur, tech });
    t += dur;
  });
  return out;
}
export type BassSong = {
  id: string; title: string; artist: string; level: string; stars: number; bpm: number;
  keyLabel: string; preset: string; typeId: BassTypeId; hits: BassHit[];
};
export const BASS_SONGS: BassSong[] = [
  { id: 'b-blaue-berge', title: BLAUEN_TITLE, artist: 'Traditionell · Kinderlied zum Mitsingen', level: 'Leicht', stars: 1, bpm: 120, keyLabel: 'C-Dur', preset: 'Motown', typeId: 'precision',
    hits: parseBass('48:1 52:.5 55:.5 55:.5 57:.5 55:1 52:.5 50:.5 48:2 0:1x 48:.5 52:.5 55:.5 55:.5 57:.5 55:.5 52:.5 50:.5 52:.5 50:.5 48:2 0:1x 52:.5 52:.5 53:.5 53:.5 55:.5 55:.5 57:.5 55:.5 57:.5 57:.5 55:.5 55:.5 52:.5 50:.5 52:.5 50:.5 48:2 0:1x 55:.5 55:.5 57:.5 55:.5 52:.5 50:.5 52:.5 50:.5 48:2 0:1x 55:.5 55:.5 57:.5 55:.5 52:.5 50:.5 52:.5 50:.5 48:3') },
  { id: 'b-smoke', title: 'Smoke on the Water (Grundton-Groove)', artist: 'Deep Purple', level: 'Leicht', stars: 1, bpm: 112, keyLabel: 'g-Moll', preset: 'Rock P-Bass', typeId: 'precision',
    hits: parseBass('43:1 46:1 48:2 43:1 46:1 49:1 48:1 43:1 46:1 48:1 46:1 43:2 43:1 46:1 48:2 55:1 53:1 51:1 50:1') },
  { id: 'b-another', title: 'Another One Bites the Dust', artist: 'Queen · John Deacon', level: 'Leicht', stars: 2, bpm: 110, keyLabel: 'e-Moll', preset: 'Motown', typeId: 'precision',
    hits: parseBass('40:1 40:.5 43:.5 45:1 40:1 38:.5 40:.5 43:1 45:.5 47:.5 45:1 43:1 40:1 40:.5 43:.5 45:1 40:1 38:.5 40:.5 43:2') },
  { id: 'b-billie', title: 'Billie Jean', artist: 'Michael Jackson · Louis Johnson', level: 'Leicht', stars: 3, bpm: 117, keyLabel: 'Fis-Moll', preset: 'Funk Slap', typeId: 'stingray',
    hits: parseBass('42:.5 37:.5 40:.5 42:.5 40:.5 37:.5 35:.5 37:.5 42:.5 37:.5 40:.5 42:.5 40:.5 37:.5 35:.5 37:.5 42:.5 37:.5 40:.5 42:.5 40:.5 37:.5 35:.5 37:.5 42:.5 37:.5 40:.5 42:.5 40:.5 37:.5 35:.5 37:.5') },
  { id: 'b-come', title: 'Come Together', artist: 'The Beatles · Paul McCartney', level: 'Mittel', stars: 4, bpm: 82, keyLabel: 'd-Moll', preset: 'Motown', typeId: 'hoefner',
    hits: parseBass('38:1.5 45:.5 48:.5 50:1 48:.5 45:.5 43:1 45:1 38:1.5 45:.5 48:.5 50:1 48:.5 45:.5 43:1 41:1 38:2') },
  { id: 'b-pressure', title: 'Under Pressure / Ice Ice Baby', artist: 'Queen & David Bowie · John Deacon', level: 'Mittel', stars: 5, bpm: 114, keyLabel: 'D-Dur', preset: 'Rock P-Bass', typeId: 'precision',
    hits: parseBass('38:.5 38:.5 38:.5 38:.5 38:.5 38:.5 45:.5 43:.5 38:.5 38:.5 38:.5 38:.5 38:.5 38:.5 45:.5 43:.5 38:.5 38:.5 38:.5 38:.5 38:.5 38:.5 50:.5 49:.5 47:.5 45:1.5') },
  { id: 'b-feelgood', title: 'Feel Good Inc / Seven Nation Army', artist: 'Gorillaz / The White Stripes', level: 'Mittel', stars: 6, bpm: 138, keyLabel: 'Eb-Moll / e-Moll', preset: 'Rock P-Bass', typeId: 'precision',
    hits: parseBass('39:1 39:.5 51:.5 49:.5 46:.5 44:.5 42:1 39:1 39:.5 51:.5 49:.5 46:.5 44:.5 42:1 40:1 40:.5 47:.5 45:.5 43:.5 38:1 40:2') },
  { id: 'b-goodtimes', title: 'Good Times (Disco-Funk)', artist: 'Chic · Bernard Edwards', level: 'Mittel', stars: 7, bpm: 112, keyLabel: 'e-Moll', preset: 'Funk Slap', typeId: 'stingray',
    hits: parseBass('40S:.5 52P:.5 47:.5 45:.5 43:.5 40S:.5 0:.5x 43:.5 45:.5 47:.5 45:.5 43:.5 40S:.5 52P:.5 50:.5 47:.5 45:1 43:.5 40S:1.5') },
  { id: 'b-hysteria', title: 'Hysteria (schnell)', artist: 'Muse · Chris Wolstenholme', level: 'Schwer', stars: 8, bpm: 160, keyLabel: 'a-Moll', preset: 'Metal Pick', typeId: 'jazz',
    hits: parseBass('45:.25 45:.25 48:.25 45:.25 50:.25 45:.25 52:.25 50:.25 48:.25 45:.25 48:.25 45:.25 43:.25 45:.25 47:.25 48:.25 45:.25 45:.25 48:.25 45:.25 50:.25 45:.25 53:.25 52:.25 50:.25 48:.25 47:.25 45:.25 43:.25 42:.25 40:.5') },
  { id: 'b-cantstop', title: "Can't Stop (Slap/Funk)", artist: 'Red Hot Chili Peppers · Flea', level: 'Schwer', stars: 9, bpm: 92, keyLabel: 'e-Moll', preset: 'Funk Slap', typeId: 'stingray',
    hits: parseBass('40S:.5 52P:.5 0:.25x 40S:.25 50P:.5 43S:.5 55P:.5 0:.25x 43S:.25 52P:.5 40S:.5 52P:.5 0:.25x 40S:.25 50P:.5 38S:.5 50P:.5 47:.5 45:.5 43S:1') },
  { id: 'b-tracy', title: 'Portrait of Tracy (Harmonics)', artist: 'Jaco Pastorius · Fretless', level: 'Profi', stars: 10, bpm: 72, keyLabel: 'A-Dur · Flageolett', preset: 'Fretless Jazz', typeId: 'fretless',
    hits: parseBass('57:1o 64:1o 69:1o 73:1o 76:2o 73:1o 69:1o 64:1o 62:1o 66:1o 69:1o 74:1o 78:2o 74:1o 69:1o 66:1o 57:1o 64:1o 69:1.5o 71:.5o 73:2o 69:2o') },
];
export const BASS_PRESETS: { name: string; amp: BassAmpId; gain: number; fx: Partial<BassFxState> }[] = [
  { name: 'Motown', amp: 'vintage', gain: 34, fx: { driveOn: false, chorusOn: false, octaverOn: false, wahOn: false, delayOn: false, verbOn: true, verb: 18, comp: 55 } },
  { name: 'Funk Slap', amp: 'funk', gain: 32, fx: { driveOn: false, chorusOn: false, octaverOn: false, wahOn: true, wah: 55, delayOn: false, verbOn: true, verb: 14, comp: 70 } },
  { name: 'Rock P-Bass', amp: 'rock', gain: 58, fx: { driveOn: true, drive: 38, chorusOn: false, octaverOn: false, wahOn: false, delayOn: false, verbOn: true, verb: 16, comp: 45 } },
  { name: 'Metal Pick', amp: 'metal', gain: 78, fx: { driveOn: true, drive: 66, chorusOn: false, octaverOn: false, wahOn: false, delayOn: false, verbOn: true, verb: 10, comp: 65 } },
  { name: 'Dub', amp: 'dub', gain: 26, fx: { driveOn: false, chorusOn: false, octaverOn: true, octaver: 45, wahOn: false, delayOn: true, delayMs: 420, delayMix: 30, verbOn: true, verb: 42, comp: 60 } },
  { name: 'Fretless Jazz', amp: 'di', gain: 22, fx: { driveOn: false, chorusOn: true, chorus: 38, octaverOn: false, wahOn: false, delayOn: true, delayMs: 300, delayMix: 16, verbOn: true, verb: 38, comp: 50 } },
];
export type BassFxState = {
  driveOn: boolean; drive: number; chorusOn: boolean; chorus: number;
  octaverOn: boolean; octaver: number; wahOn: boolean; wah: number;
  delayOn: boolean; delayMs: number; delayMix: number; verbOn: boolean; verb: number; comp: number;
};
export type BassLiveNote = { id: number; notes: { s: number; fret: number; midi: number }[]; start: number; dur: number; tech?: string };
export type BassSheetNote = { notes: { s: number; fret: number; midi: number }[]; start: number; dur: number; key: string; tech?: string };

export function bassAssign(midi: number, open: number[]): { s: number; fret: number } {
  let best = { s: 0, fret: Math.max(0, midi - open[0]) };
  let bestScore = 1e9;
  open.forEach((o, s) => {
    const fret = midi - o;
    if (fret < 0 || fret > 24) return;
    const score = Math.abs(fret - 5) + (fret === 0 ? 2 : 0) + s * 0.4;
    if (score < bestScore) { bestScore = score; best = { s, fret }; }
  });
  return best;
}

export type BassVoice = {
  stop: (when?: number) => void;
  setBend: (cents: number) => void;
  setVibrato: (depthCents: number) => void;
  glideTo: (midi: number) => void;
};
export function playBassNote(ctx: BaseAudioContext, dest: AudioNode, midi: number, vel: number, time: number,
  opts: { typeId: string; tech?: string; balance?: number; octaver?: number; dur?: number; simple?: boolean }): BassVoice {
  const type = bassTypeOf(opts.typeId);
  const tech = opts.tech ?? 'Fingerstyle';
  const ghost = tech === 'Ghost Note' || tech === 'Dead Note';
  const harm = tech === 'Harmonics';
  const slap = tech === 'Slap';
  const pop = tech === 'Pop';
  const balance = opts.balance ?? 50;
  const bright = type.bright * (0.55 + balance / 90)
    * (slap || pop ? 1.7 : tech === 'Plektrum' ? 1.35 : tech === 'Daumen' ? 0.55 : ghost ? 0.4 : 1)
    * (0.65 + vel * 0.55);
  const out = ctx.createGain();
  const peak = Math.max(0.02, vel) * 0.95 * type.gain * (ghost ? 0.5 : harm ? 0.7 : 1);
  const sustain = opts.dur !== undefined ? Math.max(0.12, opts.dur)
    : type.sustain * (ghost ? 0.09 : slap || pop ? 0.55 : 1);
  out.gain.setValueAtTime(0.0001, time);
  out.gain.exponentialRampToValueAtTime(peak, time + (slap || pop ? 0.003 : 0.008));
  out.gain.exponentialRampToValueAtTime(0.0001, time + sustain);
  let tail: AudioNode = out;
  if (opts.simple) {
    const pre = ctx.createGain(); pre.gain.value = 1.7;
    const shaper = ctx.createWaveShaper(); shaper.curve = driveCurve(34);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3200;
    out.connect(pre); pre.connect(shaper); shaper.connect(lp); tail = lp;
  }
  tail.connect(dest);
  const detunables: AudioNode[] = [];
  const vibOsc = ctx.createOscillator(); vibOsc.type = 'sine'; vibOsc.frequency.value = 5.2;
  const vibGain = ctx.createGain(); vibGain.gain.value = tech === 'Vibrato' ? 26 : 0;
  vibOsc.connect(vibGain); vibOsc.start(time); vibOsc.stop(time + sustain + 0.2);
  let bendC = 0;
  const applyDetune = (glide = 0.06) => {
    detunables.forEach((n) => {
      try { (n as AudioBufferSourceNode).detune.setTargetAtTime(bendC, ctx.currentTime, glide); } catch { /* noop */ }
    });
  };
  if (harm) {
    [1, 2, 3, 4].forEach((mult, i) => {
      const o = ctx.createOscillator(); o.type = 'sine';
      o.frequency.value = freq(midi) * mult;
      const g = ctx.createGain(); g.gain.value = 0.55 / (i + 1);
      o.connect(g); g.connect(out); o.start(time); o.stop(time + sustain + 0.1);
      vibGain.connect(o.detune); detunables.push(o);
    });
  } else if (!ghost) {
    const src = ctx.createBufferSource();
    src.buffer = ksBuffer(ctx, midi, Math.min(2.2, bright), false);
    const tone = ctx.createBiquadFilter(); tone.type = 'lowpass';
    tone.frequency.setValueAtTime(Math.min(9000, 500 + bright * 3400), time);
    if (opts.typeId === 'fretless') {
      tone.frequency.setValueAtTime(420, time);
      tone.frequency.exponentialRampToValueAtTime(1900, time + 0.22);
      tone.frequency.exponentialRampToValueAtTime(900, time + 0.8);
    }
    const sg = ctx.createGain(); sg.gain.value = 0.85;
    src.connect(tone); tone.connect(sg); sg.connect(out);
    vibGain.connect(src.detune); detunables.push(src);
    src.start(time); src.stop(time + sustain + 0.15);
    /* Tiefer Grundton + Oktave für Druck */
    const sub = ctx.createOscillator(); sub.type = 'sine'; sub.frequency.value = freq(midi);
    const subG = ctx.createGain();
    subG.gain.setValueAtTime(0.62, time);
    subG.gain.exponentialRampToValueAtTime(0.001, time + Math.min(sustain, 1.6));
    sub.connect(subG); subG.connect(out);
    vibGain.connect(sub.detune); detunables.push(sub);
    sub.start(time); sub.stop(time + sustain + 0.1);
    const oct = ctx.createOscillator(); oct.type = 'triangle'; oct.frequency.value = freq(midi) * 2;
    const octG = ctx.createGain();
    octG.gain.setValueAtTime(0.16 * bright, time);
    octG.gain.exponentialRampToValueAtTime(0.001, time + Math.min(sustain, 0.9));
    oct.connect(octG); octG.connect(out);
    vibGain.connect(oct.detune); detunables.push(oct);
    oct.start(time); oct.stop(time + sustain + 0.1);
    if ((opts.octaver ?? 0) > 0) {
      const subOct = ctx.createOscillator(); subOct.type = 'sine'; subOct.frequency.value = freq(midi) / 2;
      const soG = ctx.createGain();
      soG.gain.setValueAtTime((opts.octaver ?? 0) / 100 * 0.7, time);
      soG.gain.exponentialRampToValueAtTime(0.001, time + Math.min(sustain, 1.4));
      subOct.connect(soG); soG.connect(out);
      vibGain.connect(subOct.detune); detunables.push(subOct);
      subOct.start(time); subOct.stop(time + sustain + 0.1);
    }
  } else {
    const thump = ctx.createOscillator(); thump.type = 'sine';
    thump.frequency.setValueAtTime(120, time);
    thump.frequency.exponentialRampToValueAtTime(55, time + 0.09);
    const tg = ctx.createGain(); tg.gain.value = 0.8;
    thump.connect(tg); tg.connect(out); thump.start(time); thump.stop(time + 0.16);
  }
  /* Attack / Fret-Clank / Slap-Thump / Pop-Snap */
  const noise = ctx.createBufferSource(); noise.buffer = noiseBuffer(ctx); noise.loop = true;
  const nf = ctx.createBiquadFilter();
  nf.type = slap || pop ? 'bandpass' : 'highpass';
  nf.frequency.value = slap ? 2400 : pop ? 3400 : 1800 + bright * 1600;
  nf.Q.value = slap || pop ? 1.1 : 0.7;
  const ng = ctx.createGain();
  ng.gain.setValueAtTime(vel * (slap ? 0.85 : pop ? 0.7 : ghost ? 0.5 : tech === 'Plektrum' ? 0.32 : 0.16), time);
  ng.gain.exponentialRampToValueAtTime(0.001, time + (slap ? 0.07 : pop ? 0.05 : 0.035));
  noise.connect(nf); nf.connect(ng); ng.connect(dest);
  noise.start(time); noise.stop(time + 0.12);
  if (slap) {
    const th = ctx.createOscillator(); th.type = 'sine';
    th.frequency.setValueAtTime(150, time);
    th.frequency.exponentialRampToValueAtTime(48, time + 0.12);
    const thG = ctx.createGain();
    thG.gain.setValueAtTime(vel * 0.9, time);
    thG.gain.exponentialRampToValueAtTime(0.001, time + 0.16);
    th.connect(thG); thG.connect(dest); th.start(time); th.stop(time + 0.2);
  }
  let stopped = false;
  return {
    stop: (when = ctx.currentTime) => {
      if (stopped) return; stopped = true;
      try {
        out.gain.cancelScheduledValues(when);
        out.gain.setValueAtTime(Math.max(0.0001, out.gain.value), when);
        out.gain.exponentialRampToValueAtTime(0.0001, when + 0.12);
      } catch { /* noop */ }
    },
    setBend: (cents) => { bendC = cents; applyDetune(0.07); },
    setVibrato: (depth) => {
      try { vibGain.gain.setTargetAtTime(depth, ctx.currentTime, 0.08); } catch { /* noop */ }
    },
    glideTo: (m) => { bendC = (m - midi) * 100; applyDetune(0.1); },
  };
}

/* Bass-Tabulatur: Linien hoch -> tief, Bundzahlen + S/P/h/p/x */
export function BassTab({ notes, currentKey, expectedKey, open }: {
  notes: BassSheetNote[]; currentKey: string | null; expectedKey: string | null; open: number[];
}) {
  const W = 980, LEFT = 64, BEATS = 16;
  const rows = open.length;
  const H = 66 + rows * 27;
  const beatW = (W - LEFT - 24) / BEATS;
  const maxStart = notes.length ? Math.max(...notes.map((n) => n.start)) : 0;
  const focus = notes.find((n) => n.key === (currentKey ?? expectedKey));
  const windowStart = Math.max(0, Math.floor((focus ? focus.start : maxStart) / BEATS) * BEATS);
  const visible = notes.filter((n) => n.start >= windowStart && n.start < windowStart + BEATS);
  const yFor = (s: number) => 46 + (rows - 1 - s) * 27;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto block" role="img" aria-label="Bass-Tabulatur">
      <rect x={0} y={0} width={W} height={H} fill="var(--paper)" rx={10} />
      <text x={14} y={42} fontSize={15} fontWeight={800} fill="#1c1814" className="mono">TAB</text>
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
          Spiele eine Saite – die Bass-Tabulatur füllt sich hier.
        </text>
      )}
      {visible.map((n) => {
        const x = LEFT + (n.start - windowStart) * beatW + beatW * 0.42;
        const isCur = n.key === currentKey, isExp = n.key === expectedKey;
        const col = isCur ? '#e8321e' : isExp ? '#c2570a' : '#1c1814';
        return (
          <g key={n.key}>
            {(isCur || isExp) && (
              <rect x={x - 13} y={yFor(rows - 1) - 15} width={26} height={(rows - 1) * 27 + 30} rx={8}
                fill="#ffb020" opacity={isCur ? 0.42 : 0.34} className={isExp ? 'animate-pulse' : ''} />
            )}
            {bassTechSymbol(n.tech) && (
              <text x={x} y={yFor(rows - 1) - 21} textAnchor="middle" fontSize={14} fontWeight={800} fill={col} className="mono">
                {bassTechSymbol(n.tech)}
              </text>
            )}
            {n.notes.map((nn, i) => (
              <g key={i}>
                <rect x={x - 10} y={yFor(nn.s) - 10} width={20} height={20} rx={5} fill="var(--paper)" />
                <text x={x} y={yFor(nn.s) + 5} textAnchor="middle" fontSize={15} fontWeight={800} fill={col} className="mono">
                  {n.tech === 'Ghost Note' || n.tech === 'Dead Note' ? 'x' : nn.fret}
                </text>
              </g>
            ))}
            <line x1={x} x2={x} y1={yFor(0) + 8} y2={yFor(0) + (n.dur >= 1 ? 27 : 21)} stroke={col} strokeWidth={1.6} />
            {n.dur < 1 && <path d={`M ${x} ${yFor(0) + 21} q 10 2 8 12 q -3 -7 -8 -8`} fill={col} />}
          </g>
        );
      })}
      <text x={W - 16} y={H - 8} textAnchor="end" fontSize={11} fill="#8a7d66">
        Zahl = Bund · S Slap · P Pop · h/p Hammer/Pull · / Slide · x Ghost Note · ◇ Harmonics
      </text>
    </svg>
  );
}

/* Bassschlüssel-Notation */
export function BassSheet({ notes, currentKey, expectedKey }: {
  notes: BassSheetNote[]; currentKey: string | null; expectedKey: string | null;
}) {
  const W = 980, H = 224, LEFT = 104, BEATS = 16;
  const beatW = (W - LEFT - 24) / BEATS;
  const maxStart = notes.length ? Math.max(...notes.map((n) => n.start)) : 0;
  const focus = notes.find((n) => n.key === (currentKey ?? expectedKey));
  const windowStart = Math.max(0, Math.floor((focus ? focus.start : maxStart) / BEATS) * BEATS);
  const visible = notes.filter((n) => n.start >= windowStart && n.start < windowStart + BEATS);
  const bottom = 128, gap = 11;
  const yFor = (midi: number) => bottom - (diatonic(midi) - diatonic(43)) * (gap / 2);
  const ledgerYs = (midi: number): number[] => {
    const d = diatonic(midi); const ys: number[] = [];
    const lineDs = [43, 47, 50, 53, 57].map(diatonic);
    const top = Math.max(...lineDs), bot = Math.min(...lineDs);
    for (let ld = top + 2; ld <= d; ld += 2) ys.push(yFor(midi) + (d - ld) * (gap / 2));
    for (let ld = bot - 2; ld >= d; ld -= 2) ys.push(yFor(midi) + (d - ld) * (gap / 2));
    return [...new Set(ys)];
  };
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto block" role="img" aria-label="Bass-Notenblatt im Bassschlüssel">
      <rect x={0} y={0} width={W} height={H} fill="var(--paper)" rx={10} />
      {[0, 1, 2, 3, 4].map((i) => (
        <line key={i} x1={18} x2={W - 14} y1={bottom - i * gap} y2={bottom - i * gap} stroke="#2b2620" strokeWidth={1.1} />
      ))}
      <line x1={18} x2={18} y1={bottom - 4 * gap} y2={bottom} stroke="#2b2620" strokeWidth={2.4} />
      <text x={28} y={bottom - 8} fontSize={58} fill="#1c1814" fontFamily="serif">𝄢</text>
      <text x={76} y={bottom - 24} fontSize={21} fontWeight={700} fill="#1c1814" fontFamily="serif">4</text>
      <text x={76} y={bottom - 2} fontSize={21} fontWeight={700} fill="#1c1814" fontFamily="serif">4</text>
      {[0, 1, 2, 3, 4].map((m) => {
        const x = LEFT + m * 4 * beatW;
        return (
          <g key={m}>
            <line x1={x} x2={x} y1={bottom - 4 * gap} y2={bottom} stroke="#2b2620" strokeWidth={m === 4 ? 3 : 1.2} />
            {m < 4 && <text x={x + 4} y={bottom - 4 * gap - 36} fontSize={12} fill="#7a6f5c" className="mono">{windowStart / 4 + m + 1}</text>}
          </g>
        );
      })}
      {visible.length === 0 && (
        <text x={W / 2} y={H / 2 + 4} textAnchor="middle" fontSize={17} fill="#8a7d66">
          Spiele eine Saite – die Bassnoten erscheinen hier.
        </text>
      )}
      {visible.map((n) => {
        const x = LEFT + (n.start - windowStart) * beatW + beatW * 0.42;
        const isCur = n.key === currentKey, isExp = n.key === expectedKey;
        const col = isCur ? '#e8321e' : isExp ? '#c2570a' : '#1c1814';
        const ys = n.notes.map((nn) => yFor(nn.midi));
        const topY = Math.min(...ys), botY = Math.max(...ys);
        const stemUp = (n.notes[0]?.midi ?? 40) < 50;
        const stemX = stemUp ? x + 6.4 : x - 6.4;
        const stemY2 = stemUp ? topY - 36 : botY + 36;
        const hollow = n.dur >= 2;
        return (
          <g key={n.key}>
            {(isCur || isExp) && <circle cx={x} cy={(topY + botY) / 2} r={17} fill="#ffb020" opacity={isCur ? 0.55 : 0.45} className={isExp ? 'animate-pulse' : ''} />}
            {bassTechSymbol(n.tech) && (
              <text x={x} y={Math.min(topY, stemY2) - 10} textAnchor="middle" fontSize={14} fontWeight={800} fill={col} className="mono">
                {bassTechSymbol(n.tech)}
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
                  {n.tech === 'Ghost Note' || n.tech === 'Dead Note'
                    ? <g stroke={col} strokeWidth={2.4} strokeLinecap="round">
                        <line x1={x - 5} y1={y - 5} x2={x + 5} y2={y + 5} />
                        <line x1={x - 5} y1={y + 5} x2={x + 5} y2={y - 5} />
                      </g>
                    : <ellipse cx={x} cy={y} rx={7.2} ry={5} fill={hollow ? 'var(--paper)' : col}
                        stroke={col} strokeWidth={hollow ? 2 : 1} transform={`rotate(-18 ${x} ${y})`} />}
                </g>
              );
            })}
            <text x={x} y={bottom + 38} textAnchor="middle" fontSize={11} fill={isCur || isExp ? '#c2570a' : '#8a7d66'}
              fontWeight={isCur || isExp ? 700 : 400}>
              {n.notes.map((nn) => `${NOTE_NAMES[nn.midi % 12]}${nn.fret}`).join('·')}
            </text>
          </g>
        );
      })}
      <text x={W - 16} y={H - 10} textAnchor="end" fontSize={11} fill="#8a7d66">
        Bassschlüssel · unter der Note: Tonname + Bund · S Slap · P Pop · x Ghost
      </text>
    </svg>
  );
}

export function BassMode(props: {
  active: boolean;
  ensureCtx: () => AudioContext;
  getDest: () => AudioNode;
  bpm: number;
  setBpm: (b: number) => void;
  onRecord: (ev: { midi: number; s: number; fret: number; tech?: string; vel: number; typeId: string }) => void;
  onLive: (notes: BassLiveNote[]) => void;
  onHead: (title: string, sub: string) => void;
  clearNonce: number;
  externalLoad?: { idx: number; nonce: number };
  padsSection: React.ReactNode;
  seqSection: React.ReactNode;
}) {
  const btn = 'inline-flex items-center gap-1.5 px-3 py-2 rounded-lg font-semibold text-sm transition active:scale-95 disabled:opacity-40';
  const panel = 'rounded-2xl border border-[var(--line)] bg-[var(--panel)] shadow-[0_10px_30px_rgba(0,0,0,.45)]';
  const [typeId, setTypeId] = useState<BassTypeId>('jazz');
  const [colorId, setColorId] = useState('sunburst');
  const [tuningId, setTuningId] = useState<BassTuningId>('standard');
  const [balance, setBalance] = useState(55);
  const [pickup, setPickup] = useState('Beide');
  const [technique, setTechnique] = useState<BassTechnique>('Fingerstyle');
  const [mode, setMode] = useState<'free' | 'song'>('free');
  const [songIdx, setSongIdx] = useState(2);
  const [playState, setPlayState] = useState<'idle' | 'listen' | 'learn' | 'learnDone'>('idle');
  const [pos, setPos] = useState(-1);
  const [tempo, setTempo] = useState(0.9);
  const [loopSong, setLoopSong] = useState(false);
  const [quantize, setQuantize] = useState<'aus' | '1/8' | '1/16' | 'swing' | 'funk'>('1/16');
  const [sheetView, setSheetView] = useState<'tab' | 'notation'>('tab');
  const [liveNotes, setLiveNotes] = useState<BassLiveNote[]>([]);
  const [ampId, setAmpId] = useState<BassAmpId>('funk');
  const [gain, setGain] = useState(32);
  const [eq, setEq] = useState({ bass: 70, mid: 34, treble: 74, master: 82 });
  const [fx, setFx] = useState<BassFxState>({
    driveOn: false, drive: 40, chorusOn: false, chorus: 38, octaverOn: false, octaver: 45,
    wahOn: false, wah: 55, delayOn: false, delayMs: 340, delayMix: 22, verbOn: true, verb: 20, comp: 60,
  });
  const [preset, setPreset] = useState('Funk Slap');
  const [backing, setBacking] = useState<'aus' | 'rock' | 'funk' | 'reggae' | 'disco'>('aus');
  const [keyPc, setKeyPc] = useState(4);
  const [progression, setProgression] = useState<'I-IV-V' | 'II-V-I'>('I-IV-V');
  const [scaleType, setScaleType] = useState<'mollpenta' | 'durpenta' | 'walking'>('mollpenta');
  const [showScale, setShowScale] = useState(true);
  const [trainer, setTrainer] = useState(false);
  const [trainerStep, setTrainerStep] = useState(-1);
  const [last, setLast] = useState('—');
  const [feedback, setFeedback] = useState('');
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [errors, setErrors] = useState(0);
  const [activeNotes, setActiveNotes] = useState<{ s: number; fret: number }[]>([]);
  const [stringFx, setStringFx] = useState<Record<number, number>>({});
  const [handFx, setHandFx] = useState<{ n: number; kind: string; finger: string }>({ n: 0, kind: '', finger: 'Zeige' });
  const [selFrets, setSelFrets] = useState<number[]>([0, 0, 0, 0, 0, 0]);
  const [bend, setBend] = useState(0);
  const [vibratoOn, setVibratoOn] = useState(false);
  const [octaveShift, setOctaveShift] = useState(0);
  const [tunerString, setTunerString] = useState<number | null>(null);
  const [loopBars, setLoopBars] = useState(2);
  const [looperState, setLooperState] = useState<'idle' | 'rec' | 'play' | 'overdub'>('idle');
  const [chordBar, setChordBar] = useState(0);

  const open = bassTuningOf(tuningId).open as unknown as number[];
  const song = BASS_SONGS[songIdx];
  useEffect(() => {
    const el = props.externalLoad;
    if (!el || el.nonce === 0 || !BASS_SONGS[el.idx]) return;
    setSongIdx(el.idx); setMode('song'); setPlayState('idle'); setPos(-1);
    setTypeId(BASS_SONGS[el.idx].typeId); props.setBpm(BASS_SONGS[el.idx].bpm); props.ensureCtx();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.externalLoad?.nonce]);
  const type = bassTypeOf(typeId);
  const color = BASS_COLORS.find((c) => c.id === colorId) ?? BASS_COLORS[0];

  const cfgRef = useRef({ typeId, open, technique, mode, songIdx, tempo, quantize, balance, fx, ampId, gain, eq, loopSong, bpm: props.bpm, keyPc, progression, backing, trainer });
  cfgRef.current = { typeId, open, technique, mode, songIdx, tempo, quantize, balance, fx, ampId, gain, eq, loopSong, bpm: props.bpm, keyPc, progression, backing, trainer };
  const voicesRef = useRef<Map<number, BassVoice>>(new Map());
  const liveRef = useRef<BassLiveNote[]>([]);
  const anchorRef = useRef<number | null>(null);
  const lastHitRef = useRef(0);
  const idRef = useRef(1);
  const timersRef = useRef<number[]>([]);
  const learnRef = useRef({ active: false, idx: 0, lastAt: 0, lastStart: 0 });
  const fingerRef = useRef(0);
  const busRef = useRef<{
    input: GainNode; comp: DynamicsCompressorNode; pre: GainNode; shaper: WaveShaperNode;
    bass: BiquadFilterNode; mid: BiquadFilterNode; treble: BiquadFilterNode;
    wah: BiquadFilterNode; chorusDelay: DelayNode; chorusGain: GainNode; chorusLfoGain: GainNode;
    delay: DelayNode; delayFb: GainNode; delayWet: GainNode; verbWet: GainNode; master: GainNode;
  } | null>(null);
  const looperRef = useRef<{ events: { t: number; s: number; fret: number; vel: number; tech?: string }[];
    state: string; startAt: number; dur: number; timeout: number | null }>(
    { events: [], state: 'idle', startAt: 0, dur: 0, timeout: null });
  const trainerRef = useRef({ step: 0, lastKickAt: 0 });
  const KICK_PATTERN = [0, 3, 6, 8, 11, 14];

  const ensureBus = useCallback((): GainNode => {
    const ctx = props.ensureCtx();
    if (!busRef.current) {
      const input = ctx.createGain();
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -18; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.18;
      const pre = ctx.createGain();
      const shaper = ctx.createWaveShaper(); shaper.curve = driveCurve(20);
      const bass = ctx.createBiquadFilter(); bass.type = 'lowshelf'; bass.frequency.value = 120;
      const mid = ctx.createBiquadFilter(); mid.type = 'peaking'; mid.frequency.value = 500; mid.Q.value = 0.9;
      const treble = ctx.createBiquadFilter(); treble.type = 'highshelf'; treble.frequency.value = 2800;
      const wah = ctx.createBiquadFilter(); wah.type = 'lowpass'; wah.frequency.value = 9000; wah.Q.value = 6;
      const master = ctx.createGain();
      input.connect(comp); comp.connect(pre); pre.connect(shaper); shaper.connect(bass);
      bass.connect(mid); mid.connect(treble); treble.connect(wah); wah.connect(master);
      master.connect(props.getDest());
      const chorusDelay = ctx.createDelay(0.06); chorusDelay.delayTime.value = 0.018;
      const chorusGain = ctx.createGain(); chorusGain.gain.value = 0;
      const lfo = ctx.createOscillator(); lfo.frequency.value = 0.7;
      const chorusLfoGain = ctx.createGain(); chorusLfoGain.gain.value = 0.004;
      lfo.connect(chorusLfoGain); chorusLfoGain.connect(chorusDelay.delayTime); lfo.start();
      wah.connect(chorusDelay); chorusDelay.connect(chorusGain); chorusGain.connect(master);
      const delay = ctx.createDelay(1.2); delay.delayTime.value = 0.34;
      const delayFb = ctx.createGain(); delayFb.gain.value = 0.32;
      const delayWet = ctx.createGain(); delayWet.gain.value = 0;
      wah.connect(delay); delay.connect(delayFb); delayFb.connect(delay);
      delay.connect(delayWet); delayWet.connect(master);
      const conv = ctx.createConvolver();
      conv.buffer = tongueVerbBuffer(ctx, 'bassroom', 1.6);
      const verbWet = ctx.createGain(); verbWet.gain.value = 0.12;
      wah.connect(conv); conv.connect(verbWet); verbWet.connect(master);
      busRef.current = { input, comp, pre, shaper, bass, mid, treble, wah, chorusDelay, chorusGain, chorusLfoGain, delay, delayFb, delayWet, verbWet, master };
    }
    return busRef.current.input;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.ensureCtx, props.getDest]);

  const applyBus = useCallback(() => {
    const bus = busRef.current;
    if (!bus) return;
    const cfg = cfgRef.current;
    const ctx = props.ensureCtx();
    const t = ctx.currentTime;
    bus.comp.threshold.setTargetAtTime(-6 - cfg.fx.comp * 0.28, t, 0.03);
    bus.comp.ratio.setTargetAtTime(1.5 + cfg.fx.comp / 14, t, 0.03);
    bus.pre.gain.setTargetAtTime(1 + cfg.gain / 30 + (cfg.fx.driveOn ? cfg.fx.drive / 34 : 0), t, 0.03);
    bus.shaper.curve = driveCurve(cfg.gain * 0.55 + (cfg.fx.driveOn ? cfg.fx.drive : 0));
    bus.bass.gain.setTargetAtTime((cfg.eq.bass - 50) / 3.2, t, 0.03);
    bus.mid.gain.setTargetAtTime((cfg.eq.mid - 50) / 3.2, t, 0.03);
    bus.treble.gain.setTargetAtTime((cfg.eq.treble - 50) / 3.2, t, 0.03);
    if (!cfg.fx.wahOn) bus.wah.frequency.setTargetAtTime(9000, t, 0.03);
    bus.chorusGain.gain.setTargetAtTime(cfg.fx.chorusOn ? cfg.fx.chorus / 220 : 0, t, 0.03);
    bus.delay.delayTime.setTargetAtTime(cfg.fx.delayMs / 1000, t, 0.03);
    bus.delayWet.gain.setTargetAtTime(cfg.fx.delayOn ? cfg.fx.delayMix / 130 : 0, t, 0.03);
    bus.verbWet.gain.setTargetAtTime(cfg.fx.verbOn ? cfg.fx.verb / 160 : 0, t, 0.03);
    bus.master.gain.setTargetAtTime((cfg.eq.master / 100) * 0.95, t, 0.03);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.ensureCtx]);

  useEffect(() => { applyBus(); }, [ampId, gain, eq, fx, applyBus]);

  const triggerWah = useCallback((vel: number) => {
    const bus = busRef.current;
    const cfg = cfgRef.current;
    if (!bus || !cfg.fx.wahOn) return;
    const ctx = props.ensureCtx();
    const t = ctx.currentTime;
    const peak = 350 + cfg.fx.wah * 22 * (0.5 + vel);
    bus.wah.frequency.cancelScheduledValues(t);
    bus.wah.frequency.setValueAtTime(240, t);
    bus.wah.frequency.exponentialRampToValueAtTime(Math.min(4200, peak), t + 0.045);
    bus.wah.frequency.exponentialRampToValueAtTime(320, t + 0.34);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.ensureCtx]);

  const stopTimers = useCallback(() => {
    timersRef.current.forEach((t) => window.clearTimeout(t));
    timersRef.current = [];
  }, []);

  const hit = useCallback((s: number, fret: number, vel = 0.92, o: { tech?: string; user?: boolean; midiOverride?: number } = {}) => {
    const cfg = cfgRef.current;
    const user = o.user ?? true;
    const tech = o.tech ?? cfg.technique;
    const midi = o.midiOverride ?? (cfg.open[s] + fret);
    const ctx = props.ensureCtx();
    const dest = ensureBus();
    applyBus();
    const ghost = tech === 'Ghost Note' || tech === 'Dead Note';
    const legato = (tech === 'Hammer-on' || tech === 'Pull-off' || tech === 'Slide') && voicesRef.current.has(s) && !ghost;
    if (legato) {
      voicesRef.current.get(s)?.glideTo(midi);
    } else {
      voicesRef.current.get(s)?.stop();
      const voice = playBassNote(ctx, dest, midi, vel, ctx.currentTime, {
        typeId: cfg.typeId, tech, balance: cfg.balance,
        octaver: cfg.fx.octaverOn ? cfg.fx.octaver : 0,
      });
      voicesRef.current.set(s, voice);
      triggerWah(vel);
    }
    fingerRef.current += 1;
    const finger = tech === 'Slap' ? 'Daumen' : tech === 'Pop' ? 'Zeige (reißen)'
      : tech === 'Plektrum' ? 'Plektrum' : tech === 'Daumen' ? 'Daumen'
      : fingerRef.current % 2 ? 'Zeige' : 'Mittel';
    setHandFx((h) => ({ n: h.n + 1, kind: tech, finger }));
    setStringFx((h) => ({ ...h, [s]: (h[s] ?? 0) + 1 }));
    setActiveNotes([{ s, fret }]);
    window.setTimeout(() => setActiveNotes([]), 650);
    setSelFrets((prev) => { const next = [...prev]; next[s] = fret; return next; });
    setLast(ghost ? 'Ghost Note x' : `${noteName(midi)} · Saite ${NOTE_NAMES[cfg.open[s] % 12]} Bund ${fret} · ${tech}`);
    if (user) {
      props.onRecord({ midi, s, fret, tech, vel, typeId: cfg.typeId });
      const lp = looperRef.current;
      if (lp.state === 'rec' || lp.state === 'overdub') {
        lp.events.push({ t: performance.now() / 1000 - lp.startAt, s, fret, vel, tech });
      }
    }
    const now = performance.now() / 1000;
    /* Live-Notation im Freemode */
    if (user && cfg.mode === 'free') {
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
      if ((q === 'swing' || q === 'funk') && Math.round(start * 4) % 2 === 1) {
        start += q === 'swing' ? 1 / 12 : 0.045;
      }
      const dur = q === '1/8' ? 0.5 : 0.25;
      const note: BassLiveNote = {
        id: idRef.current++, notes: [{ s, fret, midi }], start: Math.max(0, start), dur, tech,
      };
      liveRef.current = [...liveRef.current.slice(-255), note];
      setLiveNotes(liveRef.current);
      props.onLive(liveRef.current);
    }
    /* Lernmodus */
    const lr = learnRef.current;
    if (user && lr.active) {
      const sg = BASS_SONGS[cfg.songIdx];
      const expected = sg.hits[lr.idx];
      if (expected) {
        const expGhost = expected.midi === 0;
        if ((expGhost && ghost) || (!expGhost && midi === expected.midi)) {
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
          if (expected.tech && tech !== expected.tech && expected.tech !== 'Fingerstyle') {
            label += ` (Technik: ${expected.tech})`;
            points = Math.round(points * 0.8);
          }
          setFeedback(label);
          setCombo((c) => { setScore((sc) => sc + points + c * 5); return c + 1; });
          lr.lastAt = now; lr.lastStart = expected.start;
          lr.idx += 1;
          setPos(lr.idx);
          if (lr.idx >= sg.hits.length) {
            lr.active = false;
            setPlayState('learnDone');
            setFeedback('Groove geschafft! 🎉');
            if (cfg.loopSong) timersRef.current.push(window.setTimeout(() => startLearnRef.current(), 1000));
          }
        } else {
          setErrors((e) => e + 1);
          setCombo(0);
          setFeedback(expGhost ? 'Miss – hier eine Ghost Note (x) spielen' : `Miss – erwartet ${noteName(expected.midi)}${expected.tech ? ` (${expected.tech})` : ''}`);
        }
      }
    }
    /* Groove-Trainer: auf der Kick spielen */
    if (user && cfg.trainer) {
      const dev = Math.abs(now - trainerRef.current.lastKickAt);
      if (dev < 0.09) { setFeedback('🎯 Genau auf der Kick!'); setScore((sc) => sc + 50); }
      else if (dev < 0.18) setFeedback('Knapp an der Kick – noch enger!');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ensureBus, applyBus, triggerWah, props.ensureCtx, props.onRecord, props.onLive]);

  const startListen = useCallback(() => {
    const cfg = cfgRef.current;
    stopTimers();
    learnRef.current.active = false;
    setMode('song');
    setPlayState('listen');
    setFeedback('');
    const sg = BASS_SONGS[cfg.songIdx];
    const secPerBeat = 60 / (sg.bpm * cfg.tempo);
    sg.hits.forEach((h, i) => {
      timersRef.current.push(window.setTimeout(() => {
        setPos(i);
        if (h.midi === 0) {
          const a = bassAssign(40, cfgRef.current.open);
          hit(a.s, a.fret, 0.8, { tech: 'Ghost Note', user: false });
        } else {
          const a = bassAssign(h.midi, cfgRef.current.open);
          hit(a.s, a.fret, h.tech === 'Slap' || h.tech === 'Pop' ? 1 : 0.92,
            { tech: h.tech ?? 'Fingerstyle', user: false, midiOverride: h.midi });
        }
      }, h.start * secPerBeat * 1000));
    });
    const total = (sg.hits.length ? sg.hits[sg.hits.length - 1].start + sg.hits[sg.hits.length - 1].dur : 0) * secPerBeat;
    timersRef.current.push(window.setTimeout(() => {
      setPos(-1);
      if (cfgRef.current.loopSong) startListenRef.current();
      else setPlayState('idle');
    }, total * 1000 + 400));
  }, [hit, stopTimers]);
  const startListenRef = useRef(startListen);
  startListenRef.current = startListen;

  const startLearn = useCallback(() => {
    stopTimers();
    setMode('song');
    setPlayState('learn');
    setScore(0); setCombo(0); setErrors(0);
    setFeedback('Spiele die markierte Note – Slap S, Pop P, Ghost x stehen in der Tab.');
    learnRef.current = { active: true, idx: 0, lastAt: 0, lastStart: 0 };
    setPos(0);
    props.ensureCtx();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stopTimers, props.ensureCtx]);
  const startLearnRef = useRef(startLearn);
  startLearnRef.current = startLearn;

  const selectSong = (i: number) => {
    stopTimers();
    learnRef.current.active = false;
    setSongIdx(i);
    setMode('song');
    setPlayState('idle');
    setPos(-1);
    props.setBpm(BASS_SONGS[i].bpm);
    setTypeId(BASS_SONGS[i].typeId);
    if (BASS_SONGS[i].typeId === 'fretless') setTuningId('standard');
    applyPreset(BASS_SONGS[i].preset);
    props.ensureCtx();
  };

  const applyPreset = (name: string) => {
    const p = BASS_PRESETS.find((x) => x.name === name);
    if (!p) return;
    setPreset(name);
    setAmpId(p.amp);
    setGain(p.gain);
    const amp = BASS_AMPS.find((a) => a.id === p.amp);
    if (amp) setEq((e) => ({ ...e, bass: amp.bass, mid: amp.mid, treble: amp.treble }));
    setFx((f) => ({ ...f, ...p.fx }));
    props.ensureCtx();
  };

  const applyAmp = (id: BassAmpId) => {
    setAmpId(id);
    const amp = BASS_AMPS.find((a) => a.id === id);
    if (amp) { setGain(amp.gain); setEq((e) => ({ ...e, bass: amp.bass, mid: amp.mid, treble: amp.treble })); }
    setPreset('');
    props.ensureCtx();
  };

  const applyType = (id: BassTypeId) => {
    setTypeId(id);
    if (id === 'five') setTuningId('five');
    else if (id === 'six') setTuningId('six');
    else if (tuningId === 'five' || tuningId === 'six') setTuningId('standard');
    if (id === 'stingray') { setBalance(72); setPickup('Bridge (aktiv)'); }
    else if (id === 'precision') { setBalance(38); setPickup('Split-Coil'); }
    else if (id === 'jazz' || id === 'fretless') { setBalance(55); setPickup('Beide'); }
    else if (id === 'hoefner') { setBalance(30); setPickup('Neck'); }
    else setPickup('Beide');
    props.ensureCtx();
  };

  /* Kopfzeile / LCD in der App */
  useEffect(() => {
    props.onHead(
      mode === 'free' ? 'E-Bass-Freemode' : song.title,
      mode === 'free'
        ? `${type.label} · ${bassTuningOf(tuningId).label} – Grooves, Slap & Pop, Tab & Bassschlüssel füllen sich live.`
        : `${song.artist} · ${song.level} · ${song.keyLabel} · Preset ${song.preset}`,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, songIdx, typeId, tuningId]);

  useEffect(() => {
    if (props.clearNonce > 0) {
      liveRef.current = [];
      setLiveNotes([]);
      anchorRef.current = null;
      props.onLive([]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.clearNonce]);

  useEffect(() => {
    if (!props.active) {
      stopTimers();
      learnRef.current.active = false;
      setPlayState((p) => (p === 'listen' || p === 'learn' ? 'idle' : p));
      setBacking('aus');
      setTrainer(false);
    }
  }, [props.active, stopTimers]);

  /* Tastatur */
  useEffect(() => {
    if (!props.active) return;
    const down = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.repeat) return;
      const cfg = cfgRef.current;
      if (e.code === 'Space') {
        e.preventDefault();
        hit(0, 0, 0.95, { tech: cfg.technique === 'Pop' ? 'Slap' : cfg.technique });
        return;
      }
      if (e.key === 'ArrowUp') { e.preventDefault(); setOctaveShift((o) => Math.min(1, o + 1)); return; }
      if (e.key === 'ArrowDown') { e.preventDefault(); setOctaveShift((o) => Math.max(-1, o - 1)); return; }
      if (e.key === '1') { setTechnique('Slap'); return; }
      if (e.key === '2') { setTechnique('Pop'); return; }
      if (e.key === '3') { setTechnique('Ghost Note'); return; }
      if (e.key === '4') { setTechnique('Fingerstyle'); return; }
      const base = KEY_MAP[e.key.toLowerCase()];
      if (base !== undefined) {
        const midi = base - 20 + octaveShift * 12;
        const a = bassAssign(midi, cfg.open);
        hit(a.s, a.fret, 0.92, { midiOverride: midi });
      }
    };
    window.addEventListener('keydown', down);
    return () => window.removeEventListener('keydown', down);
  }, [props.active, hit, octaveShift]);

  /* Backing: Drums + Akkorde, Tonart & Akkordfolge */
  useEffect(() => {
    if (backing === 'aus' || !props.active) return;
    const ctx = props.ensureCtx();
    let beat = 0;
    const progRoots = progression === 'I-IV-V' ? [0, 5, 7, 5] : [2, 7, 0, 0];
    const playBeat = () => {
      const cfg = cfgRef.current;
      const inBar = beat % 4;
      const bar = Math.floor(beat / 4);
      setChordBar(bar % 4);
      const dest = props.getDest();
      const secPerBeat = 60 / cfg.bpm;
      const kick = (v: number, delay = 0) => window.setTimeout(() => playDrumSound(ctx, dest, 'Kick', v, ctx.currentTime, 'A'), delay * 1000);
      const snare = (v: number) => playDrumSound(ctx, dest, 'Snare', v, ctx.currentTime, 'A');
      const hat = (v: number, delay = 0, openHat = false) => window.setTimeout(
        () => playDrumSound(ctx, dest, openHat ? 'HiHat offen' : 'HiHat zu', v, ctx.currentTime, 'A'), delay * 1000);
      if (backing === 'rock') {
        if (inBar === 0 || inBar === 2) kick(1);
        if (inBar === 1 || inBar === 3) snare(0.95);
        hat(inBar % 2 ? 0.55 : 0.75); hat(0.45, secPerBeat / 2);
      } else if (backing === 'funk') {
        if (inBar === 0) kick(1);
        if (inBar === 2) kick(0.9, secPerBeat / 2);
        if (inBar === 3) kick(0.7, secPerBeat * 0.75);
        if (inBar === 1 || inBar === 3) snare(0.95);
        for (let i = 0; i < 4; i++) hat(i % 2 ? 0.45 : 0.7, secPerBeat * i / 4);
      } else if (backing === 'reggae') {
        if (inBar === 2) { kick(0.95); snare(0.7); }
        hat(0.5); hat(0.65, secPerBeat / 2, true);
      } else {
        kick(1);
        if (inBar === 1 || inBar === 3) snare(0.9);
        hat(0.55, secPerBeat / 2, true);
        hat(0.4);
      }
      if (inBar === 0 || (backing === 'reggae' && inBar === 2)) {
        const root = 48 + ((keyPc - 0 + 12) % 12) + progRoots[bar % 4];
        const minor = progression === 'II-V-I' && bar % 4 === 0;
        [0, minor ? 3 : 4, 7].forEach((iv) => startTone(ctx, dest, root + iv, 0.32, 'E-Piano', ctx.currentTime, secPerBeat * 1.7));
      }
      beat++;
    };
    playBeat();
    const timer = window.setInterval(playBeat, (60 / props.bpm) * 1000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [backing, props.active, props.bpm, keyPc, progression]);

  /* Groove-Trainer: Kick-Muster in 16teln */
  useEffect(() => {
    if (!trainer || !props.active) { setTrainerStep(-1); return; }
    const ctx = props.ensureCtx();
    trainerRef.current.step = 0;
    const tick = () => {
      const step = trainerRef.current.step % 16;
      setTrainerStep(step);
      if (KICK_PATTERN.includes(step)) {
        playDrumSound(ctx, props.getDest(), 'Kick', 1, ctx.currentTime, 'A');
        trainerRef.current.lastKickAt = performance.now() / 1000;
      }
      if (step % 4 === 0) playDrumSound(ctx, props.getDest(), 'HiHat zu', 0.4, ctx.currentTime, 'A');
      trainerRef.current.step++;
    };
    tick();
    const timer = window.setInterval(tick, (60 / props.bpm / 4) * 1000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trainer, props.active, props.bpm]);

  /* Looper */
  const scheduleLoopCycle = useCallback(() => {
    const lp = looperRef.current;
    lp.events.forEach((ev) => {
      window.setTimeout(() => {
        if (looperRef.current.state === 'play' || looperRef.current.state === 'overdub') {
          hit(ev.s, ev.fret, ev.vel, { tech: ev.tech, user: false });
        }
      }, ev.t * 1000);
    });
    lp.timeout = window.setTimeout(scheduleLoopCycle, lp.dur * 1000);
  }, [hit]);
  const toggleLooper = () => {
    props.ensureCtx();
    const lp = looperRef.current;
    if (looperState === 'idle') {
      lp.events = [];
      lp.state = 'rec';
      lp.startAt = performance.now() / 1000;
      lp.dur = loopBars * 4 * (60 / props.bpm);
      setLooperState('rec');
      lp.timeout = window.setTimeout(() => {
        lp.state = 'play';
        setLooperState('play');
        scheduleLoopCycle();
      }, lp.dur * 1000);
    } else if (looperState === 'play') {
      lp.state = 'overdub';
      lp.startAt = performance.now() / 1000;
      setLooperState('overdub');
    } else if (looperState === 'overdub') {
      lp.state = 'play';
      setLooperState('play');
    } else {
      if (lp.timeout) window.clearTimeout(lp.timeout);
      lp.state = 'idle';
      lp.events = [];
      setLooperState('idle');
    }
  };
  const clearLooper = () => {
    const lp = looperRef.current;
    if (lp.timeout) window.clearTimeout(lp.timeout);
    lp.events = []; lp.state = 'idle';
    setLooperState('idle');
  };

  const sheetNotes: BassSheetNote[] = mode === 'song'
    ? song.hits.map((h, i) => {
        const a = h.midi === 0 ? bassAssign(40, open) : bassAssign(h.midi, open);
        return {
          notes: [{ s: a.s, fret: a.fret, midi: h.midi === 0 ? 40 : h.midi }],
          start: h.start, dur: h.dur, key: `bs${i}`, tech: h.tech,
        };
      })
    : liveNotes.map((n) => ({ notes: n.notes, start: n.start, dur: n.dur, key: `bl${n.id}`, tech: n.tech }));
  const currentKey = mode === 'song' && playState === 'listen' && pos >= 0 ? `bs${pos}` : null;
  const expectedKey = mode === 'song' && playState === 'learn' && pos >= 0 && pos < song.hits.length ? `bs${pos}` : null;
  const expectedHit = playState === 'learn' && pos >= 0 ? song.hits[pos] : undefined;
  const expectedAssign = expectedHit && expectedHit.midi > 0 ? bassAssign(expectedHit.midi, open) : null;
  const learnPct = song.hits.length
    ? Math.round(((playState === 'learnDone' ? song.hits.length : Math.max(0, pos)) / song.hits.length) * 100) : 0;

  const progRoots = progression === 'I-IV-V' ? [0, 5, 7, 5] : [2, 7, 0, 0];
  const chordRootPc = (keyPc + progRoots[chordBar % 4]) % 12;
  const scalePcs = new Set((scaleType === 'durpenta' ? [0, 2, 4, 7, 9]
    : scaleType === 'walking' ? [0, 4, 7, 9, 11] : [0, 3, 5, 7, 10]).map((i) => (chordRootPc + i) % 12));
  const chordLabel = `${NOTE_NAMES[chordRootPc]}${progression === 'II-V-I' && chordBar % 4 === 0 ? 'm' : ''}`;

  const playOctaveDouble = () => {
    const s = Math.min(open.length - 2, 0);
    const fret = selFrets[s] ?? 0;
    hit(s, fret, 0.95);
    window.setTimeout(() => hit(s + 2, fret + 2, 0.9, { tech: 'Pop' }), 30);
  };
  const playHarmonic = (fret: number) => {
    const s = open.length - 1;
    hit(s, fret, 0.9, { tech: 'Harmonics', midiOverride: open[s] + (fret === 12 ? 12 : fret === 7 ? 19 : 24) });
  };

  return (
    <>
      {/* ===== Klassiker ===== */}
      <section className="mt-4">
        <div className="flex items-center gap-2 mb-2 flex-wrap">
          <ListMusic size={18} className="text-[var(--orange)]" />
          <h2 className="font-bold text-lg">10 E-Bass-Klassiker &amp; Grooves</h2>
          <button className={`${btn} ml-auto ${mode === 'free' ? 'bg-[var(--red)] text-white' : 'bg-[var(--panel2)] border border-[var(--line)]'}`}
            onClick={() => { stopTimers(); learnRef.current.active = false; setMode('free'); setPlayState('idle'); setPos(-1); }}>
            <Sparkles size={15} /> Freemode
          </button>
        </div>
        <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar">
          {BASS_SONGS.map((s, i) => (
            <button key={s.id} onClick={() => selectSong(i)}
              className={`shrink-0 w-[178px] text-left rounded-xl border p-3 transition active:scale-[0.98] ${mode === 'song' && songIdx === i
                ? 'border-[var(--red)] bg-[#2a1210]' : 'border-[var(--line)] bg-[var(--panel)] hover:border-[#4a4a54]'}`}>
              <div className="mono text-[11px] text-[var(--muted)]">#{i + 1} · {s.bpm} BPM · {s.keyLabel}</div>
              <div className="font-bold leading-snug mt-0.5 [overflow-wrap:anywhere]">{s.title}</div>
              <div className="text-xs text-[var(--muted)] [overflow-wrap:anywhere]">{s.artist}</div>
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
        {mode === 'song' && (
          <div className={`${panel} p-3 flex flex-wrap items-center gap-2`}>
            <button className={`${btn} bg-[var(--red)] text-white`} onClick={startListen}>
              <Play size={15} /> Anhören
            </button>
            <button className={`${btn} bg-[var(--amber)] text-black`} onClick={startLearn}>
              <Target size={15} /> Nachspielen
            </button>
            <button className={`${btn} bg-[var(--panel2)] border border-[var(--line)]`}
              onClick={() => { stopTimers(); learnRef.current.active = false; setPlayState('idle'); setPos(-1); }}>
              <Square size={15} /> Stopp
            </button>
            <label className="flex items-center gap-2 text-sm">
              Tempo <b className="mono text-[var(--amber)]">{Math.round(tempo * 100)}%</b>
              <input type="range" min={50} max={120} value={Math.round(tempo * 100)} className="w-28" aria-label="Übe-Tempo"
                onChange={(e) => setTempo(parseInt(e.target.value, 10) / 100)} />
            </label>
            <button aria-pressed={loopSong}
              className={`${btn} border ${loopSong ? 'bg-[var(--amber)] text-black border-[var(--amber)]' : 'bg-[var(--panel2)] border-[var(--line)]'}`}
              onClick={() => setLoopSong(!loopSong)}>
              <Repeat size={15} /> Loop
            </button>
            <span className="mono text-sm">Punkte <b className="text-[var(--amber)]">{score}</b> · Combo <b>{combo}</b> · Fehler <b>{errors}</b></span>
            <div className="flex items-center gap-2 flex-1 min-w-[140px]">
              <div className="h-2.5 flex-1 rounded-full bg-black/60 overflow-hidden border border-[var(--line)]">
                <div className="h-full bg-gradient-to-r from-[var(--orange)] to-[var(--red)] transition-all" style={{ width: `${learnPct}%` }} />
              </div>
              <span className="mono text-xs">{learnPct}%</span>
            </div>
            {feedback && <span className="text-sm font-semibold text-[var(--amber)] [overflow-wrap:anywhere]" role="status">{feedback}</span>}
          </div>
        )}
      </section>

      {/* ===== Bass-Typen & Farben ===== */}
      <section className="mt-3">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Bass-Typ">
          {BASS_TYPES.map((t) => (
            <button key={t.id} onClick={() => applyType(t.id)} aria-pressed={typeId === t.id}
              className={`px-3 py-2 rounded-lg font-semibold text-sm transition active:scale-95 ${typeId === t.id
                ? 'bg-[var(--orange)] text-black' : 'bg-[var(--panel)] border border-[var(--line)] hover:border-[#4a4a54]'}`}>
              {t.label} <span className="text-[11px] opacity-75">{t.desc}</span>
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-1.5 mt-2">
          {BASS_COLORS.map((c) => (
            <button key={c.id} onClick={() => setColorId(c.id)} aria-pressed={colorId === c.id}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border transition active:scale-95 ${colorId === c.id ? 'border-white text-white' : 'border-[var(--line)] text-[var(--muted)]'}`}
              style={{ background: c.body }}>
              <span className="drop-shadow-[0_1px_2px_rgba(0,0,0,.9)]">{c.label}</span>
            </button>
          ))}
          <select value={tuningId} aria-label="Stimmung"
            onChange={(e) => { setTuningId(e.target.value as BassTuningId); props.ensureCtx(); }}
            className="ml-1 rounded-lg bg-[var(--panel)] border border-[var(--line)] px-2.5 py-2 text-sm font-semibold">
            {BASS_TUNINGS.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select>
          <span className="mono text-xs text-[var(--muted)]">Pickup: <b className="text-[var(--amber)]">{pickup}</b></span>
          {type.pickups > 1 && (
            <label className="flex items-center gap-2 text-sm">
              Balance Neck↔Bridge <b className="mono text-[var(--amber)]">{balance}</b>
              <input type="range" min={0} max={100} value={balance} className="w-24" aria-label="Pickup-Balance"
                onChange={(e) => { setBalance(parseInt(e.target.value, 10)); setPickup(parseInt(e.target.value, 10) < 35 ? 'Neck' : parseInt(e.target.value, 10) > 68 ? 'Bridge' : 'Beide'); }} />
            </label>
          )}
        </div>
      </section>

      {/* ===== Bass XXL + Amp-Stack ===== */}
      <div className="grid lg:grid-cols-[minmax(0,8fr)_minmax(0,4fr)] gap-4 mt-3">
        <section className={`${panel} p-2 sm:p-3`} aria-label="E-Bass">
          <div className="relative w-full rounded-xl overflow-hidden select-none"
            style={{ background: 'radial-gradient(900px 420px at 50% 0%, #3a1712 0%, #171114 52%, #0a0a0c 100%)' }}>
            <div className="spotlight absolute inset-y-0 left-[8%] w-[30%] pointer-events-none"
              style={{ background: 'linear-gradient(rgba(255,176,32,.22), transparent 72%)', clipPath: 'polygon(42% 0,58% 0,100% 100%,0 100%)' }} />
            <div className="absolute top-2 left-3 mono text-[11px] sm:text-xs text-[var(--lcd)] bg-black/70 border border-[#4a3205] rounded-lg px-2.5 py-1.5 z-20 max-w-[92%] [overflow-wrap:anywhere]">
              {type.label} · {pickup} · {BASS_AMPS.find((a) => a.id === ampId)?.label} · {Math.round(props.bpm)} BPM · {last}
            </div>
            <svg viewBox="0 0 980 380" className="w-full h-auto block" role="img" aria-label={`${type.label} mit ${open.length} Saiten`}>
              <defs>
                <radialGradient id="bassbody" cx="40%" cy="42%" r="75%">
                  <stop offset="0%" stopColor={color.solid} />
                  <stop offset="100%" stopColor="#140806" />
                </radialGradient>
                <linearGradient id="bassneck" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#4a2e18" />
                  <stop offset="100%" stopColor="#1c1008" />
                </linearGradient>
              </defs>
              {/* Hals */}
              <polygon points="300,158 852,168 852,212 300,222" fill="url(#bassneck)" />
              <polygon points="308,164 850,173 850,207 308,216" fill={typeId === 'fretless' ? '#2a1a0e' : '#17100a'} />
              {typeId !== 'fretless' && Array.from({ length: 18 }, (_, i) => {
                const x = 340 + i * 28;
                return <line key={i} x1={x} y1={165 + i * 0.28} x2={x} y2={215 - i * 0.28} stroke="#8a8a94" strokeWidth={1.6} opacity={0.65} />;
              })}
              {[3, 5, 7, 9, 12, 15, 17].map((f) => (
                <circle key={f} cx={326 + f * 28} cy={190} r={f === 12 ? 5 : 4} fill="#e8dcc0" opacity={0.85} />
              ))}
              {/* Kopfplatte */}
              <path d="M852,162 L938,146 Q966,150 958,182 Q950,214 918,218 L852,218 Z" fill={color.solid} stroke="#140806" strokeWidth={3} />
              {open.map((o, i) => (
                <g key={i}>
                  <circle cx={880 + i * 18} cy={i % 2 ? 206 : 160} r={8} fill="#c9c9d2" stroke="#55555f" strokeWidth={2} />
                  <text x={880 + i * 18} y={i % 2 ? 232 : 142} textAnchor="middle" fontSize={13} fontWeight={700} fill="#e8dcc0" className="mono">
                    {NOTE_NAMES[o % 12]}
                  </text>
                </g>
              ))}
              {/* Korpus */}
              {type.shape === 'violin' ? (
                <path d="M96,86 C44,86 22,132 40,168 C50,188 50,192 40,212 C22,248 44,294 96,294 C138,294 152,262 178,252 C202,262 224,286 268,278 C318,269 334,232 320,204 C313,190 313,190 320,176 C334,148 318,111 268,102 C224,94 202,118 178,128 C152,118 138,86 96,86 Z"
                  fill="url(#bassbody)" stroke="#140806" strokeWidth={3} />
              ) : type.shape === 'rick' ? (
                <path d="M70,120 C40,150 48,210 78,248 C104,282 160,300 214,288 L330,252 L336,196 L300,150 L214,104 C158,86 98,92 70,120 Z"
                  fill="url(#bassbody)" stroke="#140806" strokeWidth={3} />
              ) : (
                <path d="M64,128 C38,168 52,238 96,272 C140,306 216,308 272,282 L344,244 L348,190 L306,140 L220,96 C156,78 92,90 64,128 Z"
                  fill="url(#bassbody)" stroke="#140806" strokeWidth={3} />
              )}
              <path d="M84,140 C66,172 76,226 108,254 C144,286 208,288 256,266" fill="none" stroke="#ffffff" strokeWidth={2} opacity={0.28} />
              {type.shape === 'violin' && (
                <>
                  <path d="M238,132 q14,10 7,24 q-6,13 4,24" fill="none" stroke="#140806" strokeWidth={6} strokeLinecap="round" />
                  <path d="M238,248 q14,-10 7,-24 q-6,-13 4,-24" fill="none" stroke="#140806" strokeWidth={6} strokeLinecap="round" />
                </>
              )}
              {/* Pickguard */}
              <path d="M150,150 L300,168 L306,216 L196,262 C150,240 132,190 150,150 Z" fill="#f4f1ea" opacity={colorId === 'weiss' ? 0.35 : 0.88} />
              {/* Tonabnehmer */}
              {type.shape === 'mm' ? (
                <rect x={196} y={158} width={52} height={64} rx={8} fill="#17171c" stroke="#55555f" strokeWidth={2} />
              ) : type.pickups === 1 ? (
                <g fill="#17171c" stroke="#55555f" strokeWidth={2}>
                  <rect x={206} y={156} width={30} height={34} rx={5} />
                  <rect x={222} y={190} width={30} height={34} rx={5} />
                </g>
              ) : (
                <g fill="#17171c" stroke="#55555f" strokeWidth={2}>
                  <rect x={238} y={158} width={26} height={64} rx={6} />
                  <rect x={178} y={158} width={26} height={64} rx={6} />
                </g>
              )}
              {open.map((o, s) => {
                const yBody = 190 + (s - (open.length - 1) / 2) * 17;
                return [196, 252].map((x) => (
                  <circle key={`${s}-${x}`} cx={x} cy={yBody} r={3.2} fill="#c9c9d2" />
                ));
              })}
              {/* Brücke + Potis */}
              <rect x={118} y={152} width={30} height={76} rx={6} fill="#9a9aa6" stroke="#55555f" strokeWidth={2} />
              {[0, 1, 2].map((i) => (
                <g key={i}>
                  <circle cx={150 + i * 44} cy={292 - i * 8} r={15} fill="#26262e" stroke="#8a8a94" strokeWidth={2.5} />
                  <line x1={150 + i * 44} y1={292 - i * 8} x2={150 + i * 44 + 9} y2={292 - i * 8 - 10} stroke="#ffb020" strokeWidth={3} strokeLinecap="round" />
                </g>
              ))}
              {/* Saiten */}
              {open.map((o, s) => {
                const y = 190 + (s - (open.length - 1) / 2) * 15;
                const yHead = 190 + (s - (open.length - 1) / 2) * 9;
                const active = activeNotes.some((a) => a.s === s);
                const expected = expectedAssign?.s === s;
                return (
                  <g key={s} className={active ? 'string-vibrate' : ''}>
                    <line x1={126} y1={y} x2={880 + s * 14} y2={yHead}
                      stroke={active ? '#ffb020' : expected ? '#ff7a1a' : '#e8dcc0'}
                      strokeWidth={active ? 4.6 : 1.6 + (open.length - 1 - s) * 0.8}
                      opacity={active || expected ? 1 : 0.9} />
                  </g>
                );
              })}
              {expectedAssign && (
                <circle cx={326 + expectedAssign.fret * 28} cy={190 + (expectedAssign.s - (open.length - 1) / 2) * 15} r={13}
                  fill="none" stroke="#ffb020" strokeWidth={4} className="animate-pulse" />
              )}
            </svg>
            {/* Hand-Animation über den Pickups */}
            {handFx.n > 0 && (
              <div key={handFx.n} aria-hidden
                className={`absolute z-20 pointer-events-none text-4xl sm:text-5xl ${handFx.kind === 'Slap' ? 'bass-slap' : handFx.kind === 'Pop' ? 'bass-pop' : 'bass-finger'}`}
                style={{ left: '23%', top: '42%' }}>
                {handFx.kind === 'Slap' ? '👍' : handFx.kind === 'Pop' ? '☝️' : handFx.kind === 'Plektrum' ? '🔻' : '🖐️'}
              </div>
            )}
            {/* Anschlag-Zone über den Pickups */}
            <div className="absolute z-10 flex flex-col justify-center gap-1" style={{ left: '15%', top: '34%', width: '17%', height: '38%' }}
              role="group" aria-label="Anschlag-Zone über den Pickups">
              {[...open].map((o, s) => s).reverse().map((s) => (
                <button key={s} aria-label={`Saite ${NOTE_NAMES[open[s] % 12]} anschlagen, Bund ${selFrets[s] ?? 0}, ${technique}`}
                  className="flex-1 min-h-[26px] rounded-md border border-white/25 bg-white/5 hover:bg-[var(--amber)]/30 active:bg-[var(--amber)]/50 touch-none select-none mono text-[10px] sm:text-xs font-bold text-white/90"
                  onPointerDown={(e) => { e.preventDefault(); hit(s, selFrets[s] ?? 0, 0.95); }}
                  onPointerEnter={(e) => { if (e.buttons > 0) hit(s, selFrets[s] ?? 0, 0.85); }}
                  onContextMenu={(e) => e.preventDefault()}>
                  {NOTE_NAMES[open[s] % 12]}·{selFrets[s] ?? 0}
                </button>
              ))}
            </div>
          </div>
          <p className="mt-2 text-xs text-[var(--muted)]">
            Anschlag-Zone über den Pickups: antippen oder darüber ziehen (Rake). Fingerstyle wechselt Zeige-/Mittelfinger
            ({handFx.finger}), Slap = Daumen schlägt die Saite, Pop = Saite reißen. Ton startet beim ersten Klick/Touch.
          </p>
          {/* Techniken */}
          <div className="flex flex-wrap gap-1.5 mt-2" role="group" aria-label="Spieltechnik">
            {BASS_TECHNIQUES.map((t) => (
              <button key={t} onClick={() => { setTechnique(t); props.ensureCtx(); }} aria-pressed={technique === t}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition active:scale-95 ${technique === t
                  ? 'bg-[var(--red)] text-white' : 'bg-[var(--panel2)] border border-[var(--line)]'}`}>
                {t}{bassTechSymbol(t) ? ` ${bassTechSymbol(t)}` : ''}
              </button>
            ))}
            <button className={`${btn} bg-[var(--panel2)] border border-[var(--line)] !py-1.5 !text-xs`} onClick={playOctaveDouble}>
              Oktav-Doppelgriff
            </button>
            {[5, 7, 12].map((f) => (
              <button key={f} className={`${btn} bg-[var(--panel2)] border border-[var(--line)] !py-1.5 !text-xs`}
                onClick={() => playHarmonic(f)} title={`Flageolett über dem ${f}. Bund`}>
                ◇ {f}. Bund
              </button>
            ))}
            <button aria-pressed={vibratoOn}
              className={`${btn} border !py-1.5 !text-xs ${vibratoOn ? 'bg-[var(--amber)] text-black border-[var(--amber)]' : 'bg-[var(--panel2)] border-[var(--line)]'}`}
              onClick={() => {
                const next = !vibratoOn;
                setVibratoOn(next);
                voicesRef.current.forEach((v) => v.setVibrato(next ? 34 : 0));
              }}>
              Vibrato ~
            </button>
            <label className="flex items-center gap-2 text-xs font-semibold">
              Bend <b className="mono text-[var(--amber)]">{bend} ct</b>
              <input type="range" min={0} max={100} value={bend} className="w-24" aria-label="Bend in Cent"
                onChange={(e) => {
                  const v = parseInt(e.target.value, 10);
                  setBend(v);
                  voicesRef.current.forEach((voice) => voice.setBend(v));
                }} />
            </label>
          </div>
        </section>

        {/* Amp-Stack */}
        <section className={`${panel} p-3 sm:p-4`} aria-label="Bass-Amp und Effekte"
          style={{ background: 'linear-gradient(180deg,#241a12,#14100c)' }}>
          <div className="flex items-center gap-2 flex-wrap">
            <SlidersHorizontal size={18} className="text-[var(--orange)]" />
            <h2 className="font-bold">Amp-Stack</h2>
            <span className="mono text-xs text-[var(--lcd)] bg-black border border-[#4a3205] rounded px-2 py-1">
              {BASS_AMPS.find((a) => a.id === ampId)?.label}{preset ? ` · ${preset}` : ''}
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5 mt-2.5" role="group" aria-label="Amp-Modell">
            {BASS_AMPS.map((a) => (
              <button key={a.id} onClick={() => applyAmp(a.id)} aria-pressed={ampId === a.id}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition active:scale-95 ${ampId === a.id
                  ? 'bg-[var(--amber)] text-black' : 'bg-black/50 border border-[var(--line)]'}`}>
                {a.label}
              </button>
            ))}
          </div>
          <div className="flex justify-around flex-wrap gap-2 mt-3">
            <Knob label="Gain" value={gain} min={0} max={100} color="#e8321e"
              onChange={(v) => { setGain(Math.round(v)); setPreset(''); }} />
            <Knob label="Bass" value={eq.bass} min={0} max={100} color="#ff7a1a"
              onChange={(v) => setEq((e) => ({ ...e, bass: Math.round(v) }))} />
            <Knob label="Mid" value={eq.mid} min={0} max={100} color="#ffb020"
              onChange={(v) => setEq((e) => ({ ...e, mid: Math.round(v) }))} />
            <Knob label="Treble" value={eq.treble} min={0} max={100} color="#ffd60a"
              onChange={(v) => setEq((e) => ({ ...e, treble: Math.round(v) }))} />
            <Knob label="Kompressor" value={fx.comp} min={0} max={100} color="#06d6a0"
              onChange={(v) => setFx((f) => ({ ...f, comp: Math.round(v) }))} />
            <Knob label="Master" value={eq.master} min={0} max={100} color="#f4f1ea"
              onChange={(v) => setEq((e) => ({ ...e, master: Math.round(v) }))} />
          </div>
          {/* Box */}
          <div className="mt-3 rounded-xl border border-[#3a2a18] bg-black/60 p-3 grid grid-cols-2 gap-3" aria-hidden>
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="aspect-square rounded-full mx-auto w-full max-w-[110px]"
                style={{ background: 'radial-gradient(circle at 50% 45%, #3a3a42 0%, #17171c 42%, #26262e 62%, #0a0a0c 100%)', border: '3px solid #2c2c34', boxShadow: 'inset 0 0 24px rgba(0,0,0,.9)' }} />
            ))}
          </div>
          <div className="flex flex-wrap gap-1.5 mt-3" role="group" aria-label="Presets">
            {BASS_PRESETS.map((p) => (
              <button key={p.name} onClick={() => applyPreset(p.name)} aria-pressed={preset === p.name}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition active:scale-95 ${preset === p.name
                  ? 'bg-[var(--red)] text-white' : 'bg-black/50 border border-[var(--line)]'}`}>
                {p.name}
              </button>
            ))}
          </div>
          <div className="mt-3 space-y-2">
            {([
              ['driveOn', 'drive', 'Overdrive / Fuzz'],
              ['chorusOn', 'chorus', 'Chorus'],
              ['octaverOn', 'octaver', 'Octaver (Sub-Oktave)'],
              ['wahOn', 'wah', 'Envelope Filter / Auto-Wah'],
              ['delayOn', 'delayMix', 'Delay'],
              ['verbOn', 'verb', 'Reverb'],
            ] as const).map(([onKey, valKey, label]) => (
              <div key={onKey} className="flex items-center gap-2">
                <button aria-pressed={fx[onKey]}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-bold w-[172px] text-left transition active:scale-95 ${fx[onKey]
                    ? 'bg-[var(--orange)] text-black' : 'bg-black/50 border border-[var(--line)] text-[var(--muted)]'}`}
                  onClick={() => { setFx((f) => ({ ...f, [onKey]: !f[onKey] })); props.ensureCtx(); }}>
                  {fx[onKey] ? '●' : '○'} {label}
                </button>
                <input type="range" min={0} max={100} value={fx[valKey]} className="flex-1 min-w-[70px]"
                  aria-label={`${label} Stärke`}
                  onChange={(e) => setFx((f) => ({ ...f, [valKey]: parseInt(e.target.value, 10) }))} />
                <span className="mono text-xs w-8 text-right">{fx[valKey]}</span>
              </div>
            ))}
            <label className="flex items-center gap-2 text-xs font-semibold">
              Delay-Zeit <b className="mono text-[var(--amber)]">{fx.delayMs} ms</b>
              <input type="range" min={80} max={800} value={fx.delayMs} className="flex-1" aria-label="Delay-Zeit"
                onChange={(e) => setFx((f) => ({ ...f, delayMs: parseInt(e.target.value, 10) }))} />
            </label>
          </div>
        </section>
      </div>

      {/* ===== Griffbrett XXL ===== */}
      <section className={`${panel} p-3 sm:p-4 mt-4`} aria-label="Bass-Griffbrett">
        <div className="flex items-center gap-2 flex-wrap mb-2">
          <Music4 size={18} className="text-[var(--orange)]" />
          <h2 className="font-bold">Griffbrett XXL · 24 Bünde{typeId === 'fretless' ? ' · bundlos' : ''}</h2>
          <span className="mono text-sm text-[var(--amber)] [overflow-wrap:anywhere]">{last}</span>
          <div className="ml-auto flex flex-wrap items-center gap-1.5">
            <button aria-pressed={showScale}
              className={`${btn} border !py-1.5 !text-xs ${showScale ? 'bg-[var(--amber)] text-black border-[var(--amber)]' : 'bg-[var(--panel2)] border-[var(--line)]'}`}
              onClick={() => setShowScale(!showScale)}>
              Impro-Hilfe
            </button>
            <select value={keyPc} aria-label="Tonart"
              onChange={(e) => setKeyPc(parseInt(e.target.value, 10))}
              className="rounded-lg bg-[var(--panel2)] border border-[var(--line)] px-2 py-1.5 text-sm font-semibold">
              {NOTE_NAMES.map((n, i) => <option key={n} value={i}>Tonart {n}</option>)}
            </select>
            <select value={progression} aria-label="Akkordfolge"
              onChange={(e) => setProgression(e.target.value as 'I-IV-V' | 'II-V-I')}
              className="rounded-lg bg-[var(--panel2)] border border-[var(--line)] px-2 py-1.5 text-sm font-semibold">
              <option value="I-IV-V">I–IV–V</option>
              <option value="II-V-I">II–V–I</option>
            </select>
            <select value={scaleType} aria-label="Skala"
              onChange={(e) => setScaleType(e.target.value as 'mollpenta' | 'durpenta' | 'walking')}
              className="rounded-lg bg-[var(--panel2)] border border-[var(--line)] px-2 py-1.5 text-sm font-semibold">
              <option value="mollpenta">Moll-Pentatonik</option>
              <option value="durpenta">Dur-Pentatonik</option>
              <option value="walking">Walking Bass</option>
            </select>
            <span className="mono text-xs bg-black border border-[#4a3205] text-[var(--lcd)] rounded px-2 py-1.5">
              Akkord: {chordLabel} ({progression})
            </span>
          </div>
        </div>
        <div className="overflow-x-auto pb-1">
          <div className="min-w-[980px]">
            <div className="grid gap-[3px] mb-1" style={{ gridTemplateColumns: '44px repeat(25, 1fr)' }}>
              <span />
              {Array.from({ length: 25 }, (_, f) => (
                <span key={f} className={`mono text-center text-[10px] ${[3, 5, 7, 9, 12, 15, 17, 19, 21, 24].includes(f) ? 'text-[var(--amber)] font-bold' : 'text-[var(--muted)]'}`}>
                  {f}{f === 12 || f === 24 ? ' ●●' : [3, 5, 7, 9, 15, 17, 19, 21].includes(f) ? ' ●' : ''}
                </span>
              ))}
            </div>
            {[...open].map((o, s) => s).reverse().map((s) => (
              <div key={s} className="grid gap-[3px] mb-[3px] items-stretch" style={{ gridTemplateColumns: '44px repeat(25, 1fr)' }}>
                <span className="mono flex items-center justify-center font-bold text-sm text-[var(--amber)]">
                  {NOTE_NAMES[open[s] % 12]}
                </span>
                {Array.from({ length: 25 }, (_, fret) => {
                  const midi = open[s] + fret;
                  const pc = midi % 12;
                  const isRoot = pc === chordRootPc;
                  const isOct = isRoot && fret > 0;
                  const isFifth = pc === (chordRootPc + 7) % 12;
                  const inScale = scalePcs.has(pc);
                  const isActive = activeNotes.some((a) => a.s === s && a.fret === fret);
                  const isExpected = expectedAssign?.s === s && expectedAssign?.fret === fret;
                  const fxKey = stringFx[s] ?? 0;
                  return (
                    <button key={`${s}-${fret}-${isActive ? fxKey : 0}`}
                      aria-label={`Saite ${NOTE_NAMES[open[s] % 12]} Bund ${fret} Note ${noteName(midi)}`}
                      className={`relative h-11 sm:h-12 rounded-md border touch-none select-none transition ${isActive ? 'bass-string-hit' : ''} ${isExpected ? 'animate-pulse' : ''}`}
                      style={{
                        background: isActive ? 'linear-gradient(180deg,#ffb020,#e8321e)'
                          : isExpected ? 'linear-gradient(180deg,#8a5a00,#ffb020)'
                          : showScale && isRoot ? 'linear-gradient(180deg,#7a1408,#4a0f08)'
                          : showScale && inScale ? 'linear-gradient(180deg,#2c2416,#1c1710)'
                          : 'linear-gradient(180deg,#241a12,#14100c)',
                        borderColor: isExpected ? '#fff' : showScale && isRoot ? 'var(--red)' : typeId === 'fretless' ? '#3a2a18' : '#4a3a26',
                        boxShadow: isExpected ? '0 0 0 2px var(--amber), 0 0 16px rgba(255,176,32,.7)' : undefined,
                      }}
                      onPointerDown={(e) => { e.preventDefault(); hit(s, fret, 0.92); }}
                      onPointerEnter={(e) => { if (e.buttons > 0) hit(s, fret, 0.82); }}
                      onContextMenu={(e) => e.preventDefault()}>
                      <span aria-hidden className={`absolute left-0 right-0 top-1/2 -translate-y-1/2 ${isActive ? 'string-vibrate' : ''}`}
                        style={{ height: 1.4 + (open.length - 1 - s) * 0.8, background: isActive ? '#fff' : '#c9bda0', opacity: 0.85 }} />
                      <span className={`relative mono text-[10px] font-bold ${isActive || isExpected ? 'text-black' : showScale && isRoot ? 'text-[#ffb0a0]' : 'text-[#a3987f]'}`}>
                        {NOTE_NAMES[pc]}
                      </span>
                      {showScale && (isRoot || isFifth) && (
                        <span className="absolute bottom-0.5 right-1 mono text-[8px] font-bold text-[var(--amber)]">
                          {isRoot ? (isOct ? '8' : '1') : '5'}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
        <p className="mt-1.5 text-xs text-[var(--muted)]">
          Bund anklicken = Anschlag, über Saiten/Bünde ziehen = Arpeggio/Rake, Multi-Touch geht.
          Impro-Hilfe: <b className="text-[#ffb0a0]">1</b> Grundton · <b className="text-[var(--amber)]">8</b> Oktave · <b className="text-[var(--amber)]">5</b> Quinte · hell = {scaleType === 'walking' ? 'Walking-Töne' : 'Pentatonik'} zum Akkord {chordLabel}.
          Tastatur A W S E D … chromatisch, Leertaste = leere E-Saite, ↑↓ Oktave, 1 Slap · 2 Pop · 3 Ghost · 4 Fingerstyle.
        </p>
        {/* Stimmgerät */}
        <div className="flex flex-wrap items-center gap-1.5 mt-2">
          <span className="text-xs uppercase tracking-wider text-[var(--muted)] font-semibold flex items-center gap-1">
            <Gauge size={14} /> Stimmgerät
          </span>
          {open.map((o, s) => (
            <button key={s} aria-pressed={tunerString === s}
              className={`px-3 py-2 rounded-lg mono text-sm font-bold transition active:scale-95 ${tunerString === s
                ? 'bg-[var(--amber)] text-black' : 'bg-[var(--panel2)] border border-[var(--line)]'}`}
              onClick={() => { setTunerString(s); hit(s, 0, 0.9, { tech: 'Fingerstyle' }); }}>
              {NOTE_NAMES[o % 12]} {freq(o).toFixed(1)} Hz
            </button>
          ))}
          {tunerString !== null && (
            <span className="flex items-center gap-2 mono text-xs text-[#06d6a0]">
              <span className="relative inline-block w-28 h-2 rounded-full bg-black/70 border border-[var(--line)] overflow-hidden">
                <span className="absolute left-1/2 top-0 bottom-0 w-[3px] bg-[#06d6a0] -translate-x-1/2" />
              </span>
              {NOTE_NAMES[open[tunerString] % 12]} gestimmt · 0 Cent
            </span>
          )}
        </div>
      </section>

      {/* ===== Tab / Notation ===== */}
      <section className={`${panel} p-3 sm:p-4 mt-4`} aria-label="Bass-Tabulatur und Notenblatt">
        <div className="flex items-center gap-2 flex-wrap mb-2">
          <BookOpen size={18} className="text-[var(--orange)]" />
          <h2 className="font-bold">{sheetView === 'tab' ? 'Bass-Tabulatur' : 'Notenblatt (Bassschlüssel)'}</h2>
          <div className="flex rounded-lg overflow-hidden border border-[var(--line)]" role="group" aria-label="Ansicht Tab oder Notation">
            {(['tab', 'notation'] as const).map((v) => (
              <button key={v} onClick={() => setSheetView(v)} aria-pressed={sheetView === v}
                className={`px-3 py-1.5 text-sm font-bold ${sheetView === v ? 'bg-[var(--red)] text-white' : 'bg-[var(--panel2)]'}`}>
                {v === 'tab' ? 'Tabulatur' : 'Notation'}
              </button>
            ))}
          </div>
          <label className="flex items-center gap-2 text-sm ml-auto">
            Quantisierung
            <select value={quantize} aria-label="Quantisierung"
              onChange={(e) => setQuantize(e.target.value as typeof quantize)}
              className="rounded-lg bg-[var(--panel2)] border border-[var(--line)] px-2 py-1.5 font-semibold">
              <option value="aus">aus</option>
              <option value="1/8">1/8</option>
              <option value="1/16">1/16</option>
              <option value="swing">Swing</option>
              <option value="funk">Funk-Groove</option>
            </select>
          </label>
          {mode === 'free' && liveNotes.length > 0 && (
            <button className={`${btn} bg-[var(--panel2)] border border-[var(--line)] !py-1.5 !text-xs`}
              onClick={() => { liveRef.current = []; setLiveNotes([]); anchorRef.current = null; props.onLive([]); }}>
              <Trash2 size={14} /> Blatt leeren
            </button>
          )}
        </div>
        {sheetView === 'tab'
          ? <BassTab notes={sheetNotes} currentKey={currentKey} expectedKey={expectedKey} open={open} />
          : <BassSheet notes={sheetNotes} currentKey={currentKey} expectedKey={expectedKey} />}
      </section>

      {/* ===== Backing, Groove-Trainer, Looper ===== */}
      <div className="grid lg:grid-cols-3 gap-4 mt-4">
        <section className={`${panel} p-3 sm:p-4`} aria-label="Backing-Track">
          <h2 className="font-bold flex items-center gap-2"><Disc3 size={17} className="text-[var(--orange)]" /> Backing</h2>
          <div className="flex flex-wrap gap-1.5 mt-2" role="group" aria-label="Backing-Stil">
            {(['aus', 'rock', 'funk', 'reggae', 'disco'] as const).map((b) => (
              <button key={b} aria-pressed={backing === b}
                className={`px-3 py-2 rounded-lg text-sm font-bold capitalize transition active:scale-95 ${backing === b
                  ? 'bg-[var(--red)] text-white' : 'bg-[var(--panel2)] border border-[var(--line)]'}`}
                onClick={() => { setBacking(b); props.ensureCtx(); }}>
                {b === 'aus' ? 'Aus' : b}
              </button>
            ))}
          </div>
          <p className="text-xs text-[var(--muted)] mt-2">
            Drums + Akkorde in {NOTE_NAMES[keyPc]} ({progression}), Akkord gerade: <b className="text-[var(--amber)]">{chordLabel}</b>.
            Grundton/Oktave/Quinte sind auf dem Griffbrett markiert. Metronom, Count-in, Aufnahme, Overdub &amp; Export oben.
          </p>
          <label className="flex items-center gap-2 text-sm mt-2">
            <span className="mono font-bold whitespace-nowrap">{Math.round(props.bpm)} BPM</span>
            <input type="range" min={40} max={220} value={props.bpm} className="flex-1" aria-label="BPM"
              onChange={(e) => props.setBpm(parseInt(e.target.value, 10))} />
          </label>
        </section>
        <section className={`${panel} p-3 sm:p-4`} aria-label="Groove-Trainer">
          <h2 className="font-bold flex items-center gap-2"><Target size={17} className="text-[var(--orange)]" /> Groove-Trainer</h2>
          <button aria-pressed={trainer}
            className={`${btn} mt-2 ${trainer ? 'bg-[var(--amber)] text-black' : 'bg-[var(--panel2)] border border-[var(--line)]'}`}
            onClick={() => { setTrainer(!trainer); props.ensureCtx(); }}>
            {trainer ? <Square size={15} /> : <Play size={15} />} Kick-Muster {trainer ? 'Stopp' : 'Start'}
          </button>
          <div className="grid grid-cols-16 gap-1 mt-3" style={{ gridTemplateColumns: 'repeat(16, 1fr)' }} aria-label="Kick-Drum-Muster">
            {Array.from({ length: 16 }, (_, step) => (
              <span key={step}
                className="aspect-square rounded flex items-center justify-center mono text-[9px] font-bold border"
                style={{
                  background: trainerStep === step ? (KICK_PATTERN.includes(step) ? 'var(--red)' : '#3a3a44')
                    : KICK_PATTERN.includes(step) ? '#4a1408' : '#17171c',
                  borderColor: KICK_PATTERN.includes(step) ? 'var(--orange)' : 'var(--line)',
                  color: trainerStep === step ? '#fff' : 'var(--muted)',
                }}>
                {KICK_PATTERN.includes(step) ? 'K' : step + 1}
              </span>
            ))}
          </div>
          <p className="text-xs text-[var(--muted)] mt-2">Spiele den Bass genau auf den Kick-Schlägen (K) – Treffer geben Punkte und Feedback.</p>
          {feedback && mode === 'free' && <p className="text-sm font-semibold text-[var(--amber)] mt-1" role="status">{feedback}</p>}
        </section>
        <section className={`${panel} p-3 sm:p-4`} aria-label="Bass-Looper">
          <h2 className="font-bold flex items-center gap-2"><Repeat size={17} className="text-[var(--orange)]" /> Looper / Overdub</h2>
          <div className="flex flex-wrap items-center gap-1.5 mt-2">
            <button className={`${btn} ${looperState === 'rec' ? 'bg-[var(--red)] text-white rec-blink' : looperState === 'play' ? 'bg-[#06d6a0] text-black' : looperState === 'overdub' ? 'bg-[var(--amber)] text-black' : 'bg-[var(--panel2)] border border-[var(--line)]'}`}
              onClick={toggleLooper}>
              <Circle size={15} /> {looperState === 'idle' ? 'Loop aufnehmen' : looperState === 'rec' ? 'Aufnahme läuft…' : looperState === 'play' ? 'Overdub' : 'Overdub läuft'}
            </button>
            <button className={`${btn} bg-[var(--panel2)] border border-[var(--line)]`} onClick={clearLooper}>
              <Trash2 size={15} /> Loop löschen
            </button>
            <label className="flex items-center gap-1.5 text-sm">
              Takte
              <select value={loopBars} aria-label="Loop-Länge in Takten"
                onChange={(e) => setLoopBars(parseInt(e.target.value, 10))}
                className="rounded-lg bg-[var(--panel2)] border border-[var(--line)] px-2 py-1.5 font-semibold">
                {[1, 2, 4].map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </label>
          </div>
          <p className="text-xs text-[var(--muted)] mt-2">
            Pedal drücken, {loopBars} Takt(e) Basslinie spielen – der Loop läuft automatisch weiter.
            Darüber solo spielen oder per Overdub Schichten stapeln. Aufnahme/Playback/Loop/Export oben nimmt alles inklusive Bass auf.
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

