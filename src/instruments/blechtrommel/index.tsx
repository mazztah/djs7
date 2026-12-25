import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Play, Square, Circle, Repeat, Trash2, Download, HelpCircle, X, Volume2, Music, Drum, Piano, Save, FolderOpen, Star, Check, RotateCcw, Gauge, Disc3, ListMusic, Sparkles, ChevronLeft, ChevronRight, Zap, SlidersHorizontal, Music4, AudioLines, Target, Waves, Wind, BookOpen, Leaf, Timer, Hand, FolderGit2 } from 'lucide-react';
import { noiseBuffer } from '../../audio/synthesis';
import { freq, noteName } from '../../core/piano-data';
import { Groove } from '../schlagzeug/data';

/* ============================== Blechtrommel-Daten & Klang ============================== */

export type BlechZone = 'fell' | 'rand' | 'daempft' | 'rim' | 'klick' | 'koerper' | 'kratzen' | 'boden'
  | 'schrauben' | 'schuetteln' | 'deckel' | 'loeffel' | 'buerste' | 'klatsch' | 'steel'
  | 'wirbel' | 'flam' | 'drag';
export const BLECH_ZONES: Record<BlechZone, { label: string; short: string; keys: string; staffY: number; symbol: string; color: string }> = {
  fell: { label: 'Fell Mitte', short: 'Fell', keys: 'F / J', staffY: 86, symbol: 'note', color: '#e8321e' },
  rand: { label: 'Fell Rand', short: 'Rand', keys: 'D / K', staffY: 74, symbol: 'note', color: '#ff7a1a' },
  daempft: { label: 'Fell gedämpft (Handfläche)', short: 'Gedämpft', keys: 'G / H', staffY: 98, symbol: 'note', color: '#c2570a' },
  rim: { label: 'Rimshot Spannreifen', short: 'Rimshot', keys: 'S / L', staffY: 62, symbol: 'x', color: '#ffb020' },
  klick: { label: 'Reifen-Klick (Stick auf Metall)', short: 'Klick', keys: 'R / U', staffY: 56, symbol: 'x', color: '#ffd60a' },
  koerper: { label: 'Blechkörper Seite', short: 'Körper', keys: 'A / Ö', staffY: 110, symbol: 'diamond', color: '#118ab2' },
  kratzen: { label: 'Körper kratzen (Fingernägel)', short: 'Kratzen', keys: 'E / I', staffY: 116, symbol: 'zigzag', color: '#2ec4b6' },
  boden: { label: 'Boden der Trommel', short: 'Boden', keys: 'W', staffY: 122, symbol: 'note', color: '#7209b7' },
  schrauben: { label: 'Schrauben / Spanner klappern', short: 'Schrauben', keys: 'Q', staffY: 50, symbol: 'diamond', color: '#8ac926' },
  schuetteln: { label: 'Schütteln / Kippen', short: 'Schütteln', keys: 'C', staffY: 68, symbol: 'tremolo', color: '#06d6a0' },
  deckel: { label: 'Deckel scheppern', short: 'Deckel', keys: 'O', staffY: 44, symbol: 'diamond', color: '#f4c95d' },
  loeffel: { label: 'Löffel auf Blech', short: 'Löffel', keys: 'P', staffY: 80, symbol: 'diamond', color: '#e8dcc0' },
  buerste: { label: 'Bürste wischen', short: 'Bürste', keys: 'Y', staffY: 92, symbol: 'zigzag', color: '#b5179e' },
  klatsch: { label: 'Handklatschen auf Fell', short: 'Klatsch', keys: 'X', staffY: 80, symbol: 'note', color: '#f72585' },
  steel: { label: 'Steel-Drum Tonfeld', short: 'Steel', keys: 'Felder', staffY: 74, symbol: 'note', color: '#06d6a0' },
  wirbel: { label: 'Wirbel / Roll', short: 'Wirbel', keys: 'LEER', staffY: 86, symbol: 'tremolo', color: '#e8321e' },
  flam: { label: 'Flam', short: 'Flam', keys: 'V', staffY: 86, symbol: 'grace', color: '#ff7a1a' },
  drag: { label: 'Drag / Ruff', short: 'Drag', keys: 'B', staffY: 86, symbol: 'grace2', color: '#ffb020' },
};
export const BLECH_ZONE_LIST = Object.keys(BLECH_ZONES) as BlechZone[];

export const BLECH_TYPES = [
  { id: 'kind', label: 'Kleine Kindertrommel', desc: 'hell & hoch', pitch: 1.38, bright: 1.3, rattle: 0.8, gain: 0.85, body: '#2ec4b6', stripe: '#fff3d6' },
  { id: 'klassisch', label: 'Klassische Blechtrommel rot-weiß', desc: 'Standard', pitch: 1, bright: 1, rattle: 1, gain: 1, body: '#e8321e', stripe: '#fff8ec' },
  { id: 'marsch', label: 'Große Marschtrommel aus Blech', desc: 'tief & laut', pitch: 0.66, bright: 0.85, rattle: 0.9, gain: 1.18, body: '#8a1410', stripe: '#f4c95d' },
  { id: 'steel', label: 'Ölfass / Steel-Drum', desc: 'melodisch gestimmt', pitch: 0.92, bright: 1.15, rattle: 0.35, gain: 1, body: '#118ab2', stripe: '#ffd60a' },
  { id: 'dose', label: 'Konservendose', desc: 'klein, scheppernd, DIY', pitch: 1.62, bright: 1.55, rattle: 1.5, gain: 0.8, body: '#9aa3ad', stripe: '#e8321e' },
  { id: 'keksdose', label: 'Keksdose', desc: 'hohl & rund', pitch: 1.14, bright: 0.95, rattle: 1.2, gain: 0.92, body: '#b5179e', stripe: '#ffd60a' },
  { id: 'eimer', label: 'Eimer (Blech)', desc: 'tief & hohl', pitch: 0.78, bright: 0.72, rattle: 1.1, gain: 1.05, body: '#4361ee', stripe: '#fff8ec' },
] as const;
export type BlechTypeId = (typeof BLECH_TYPES)[number]['id'];
export const blechTypeOf = (id: string) => BLECH_TYPES.find((t) => t.id === id) ?? BLECH_TYPES[1];

export const BLECH_STICKS = [
  { id: 'holz', label: 'Holzstöcke', bright: 1, decay: 1, metal: 1 },
  { id: 'filz', label: 'Filzschlägel weich', bright: 0.45, decay: 1.15, metal: 0.35 },
  { id: 'loeffel', label: 'Löffel metallisch', bright: 1.6, decay: 0.85, metal: 1.7 },
  { id: 'haende', label: 'Hände', bright: 0.6, decay: 0.8, metal: 0.4 },
  { id: 'buersten', label: 'Bürsten', bright: 0.8, decay: 1.3, metal: 0.5 },
] as const;
export type BlechStickId = (typeof BLECH_STICKS)[number]['id'];

export const BLECH_FILLINGS = [
  { id: 'leer', label: 'Leer' }, { id: 'erbsen', label: 'Erbsen / Reis' },
  { id: 'muenzen', label: 'Münzen' }, { id: 'schrauben', label: 'Schrauben' },
  { id: 'murmeln', label: 'Murmeln' },
] as const;
export type BlechFillingId = (typeof BLECH_FILLINGS)[number]['id'];

export type BlechHit = { zone: BlechZone; hand: 'L' | 'R'; start: number; dur: number; vel: number; midi?: number; accent?: boolean };
export const BLECH_CODES: Record<string, BlechZone> = {
  F: 'fell', R: 'rand', D: 'daempft', X: 'rim', K: 'klick', B: 'koerper', Z: 'kratzen',
  O: 'boden', S: 'schrauben', H: 'schuetteln', C: 'deckel', L: 'loeffel', W: 'buerste',
  P: 'klatsch', V: 'wirbel', A: 'flam', G: 'drag',
};
export function parseBlech(s: string): BlechHit[] {
  const out: BlechHit[] = [];
  let t = 0; let alt: 'L' | 'R' = 'R';
  s.trim().split(/\s+/).forEach((tok) => {
    const steel = tok.match(/^T(\d+)([lr])?(\d*\.?\d+)?(>)?$/);
    const m = steel ? null : tok.match(/^([A-Z])([lr])?(\d*\.?\d+)?(>)?$/);
    if (!steel && !m) return;
    const hand = ((steel ? steel[2] : m![2])?.toUpperCase() as 'L' | 'R' | undefined) ?? alt;
    alt = hand === 'L' ? 'R' : 'L';
    const dur = parseFloat((steel ? steel[3] : m![3]) || '0.5');
    const accent = Boolean(steel ? steel[4] : m![4]);
    out.push({
      zone: steel ? 'steel' : BLECH_CODES[m![1]], hand, start: t, dur,
      vel: accent ? 1 : 0.82, midi: steel ? parseInt(steel[1], 10) : undefined, accent,
    });
    t += dur;
  });
  return out;
}
export type BlechSong = {
  id: string; title: string; style: string; bpm: number; level: string; stars: number;
  timeSig: string; beatsPerBar: number; hits: BlechHit[]; steel?: boolean;
};
export const BLECH_SONGS: BlechSong[] = [
  { id: 'blaue-berge-marsch', title: 'Von den blauen Bergen kommen wir (Marsch)', style: 'Kinderlied-Marsch · zum Mitsingen', bpm: 120, level: 'Leicht', stars: 1, timeSig: '4/4', beatsPerBar: 4,
    hits: parseBlech('Fl.5 Fr.5 X.5 Fl.5 Fr.5 Fl.5 P.5 P.5 Fl.5 Fr.5 X.5 Fl.5 Fr.5 Fl.5 P1 Fl.5 Fr.5 X.5 Fl.5 R.5 R.5 X.5 Fl.5 P.5 P.5 Fl.5 Fr.5 V1 Fl1> Fl.5 Fr.5 X.5 Fl.5 P.5 P.5 Fl1>') },
  { id: 'bumm', title: 'Bumm Bumm Klatsch', style: 'Kinderlied-Rhythmus', bpm: 100, level: 'Leicht', stars: 1, timeSig: '4/4', beatsPerBar: 4,
    hits: parseBlech('Fl1 Fr1 P1 P1 Fl.5 Fr.5 P1 Fl2 Fl1 Fr1 P1 P1 X1 R1 Fl2') },
  { id: 'marsch24', title: 'Marsch 2/4 Links-Rechts', style: 'Marsch', bpm: 116, level: 'Leicht', stars: 2, timeSig: '2/4', beatsPerBar: 2,
    hits: parseBlech('Fl.5 Fr.5 Rl.5 Rr.5 Fl.5 X.5 Fl1 Fr.5 Fl.5 Rl.5 Rr.5 X.5 Fl1') },
  { id: 'entchen', title: 'Hänschen klein / Alle meine Entchen (Rhythmus)', style: 'Kinderlied', bpm: 104, level: 'Leicht', stars: 3, timeSig: '4/4', beatsPerBar: 4,
    hits: parseBlech('F1 F1 F1 F1 F2 F2 F1 F1 F1 F1 F4') },
  { id: 'karneval', title: 'Karneval / Alaaf-Marsch', style: 'Karneval', bpm: 132, level: 'Mittel', stars: 4, timeSig: '2/4', beatsPerBar: 2,
    hits: parseBlech('Fl.5 Fr.5 X.5 Fl.5 Fl.25 Fr.25 X.5 Fl.5 P.5 P.5 Fl1 Fr.5 Fl.5 X.5 Fl.5 Fl1') },
  { id: 'radetzky', title: 'Radetzky-Marsch (Rhythmus)', style: 'Strauss · Marsch', bpm: 112, level: 'Mittel', stars: 5, timeSig: '2/4', beatsPerBar: 2,
    hits: parseBlech('Fl.5 Fr.25 Fl.25 Fr.5 X.5 Fl.5 Fr.25 Fl.25 Fr1 Fl.5 Rr.5 Fl1 X.5 Fr.5 Fl1') },
  { id: 'bolero', title: 'Bolero (Trommel-Ostinato)', style: 'Ravel · langsam steigernd', bpm: 72, level: 'Mittel', stars: 6, timeSig: '3/4', beatsPerBar: 3,
    hits: parseBlech('Fl.34 Fr.33 Fl.33 Fr.5 Fl.5 Fr1 Fl.34 Fr.33 Fl.33 Fr.5 Fl.5 Fr1> Fl.34 Fr.33 Fl.33 Fr.5 Fl.5 Fr1> X1 R1 Fl1>') },
  { id: 'samba', title: 'Samba / Straßenkarneval Groove', style: 'Samba', bpm: 128, level: 'Schwer', stars: 7, timeSig: '4/4', beatsPerBar: 4,
    hits: parseBlech('Fl.25 Fr.25 X.25 Fl.25 Fr.5 X.25 Fl.25 Fr.25 Rl.25 X.5 Fl.5 Fr.25 X.25 Fl.25 Fr.25 X.25 Fl.25 Fr.5 P.5 Fl.25 Fr.25 X.5 Fl1>') },
  { id: 'drumline', title: 'Drumline / Marching Band Cadence', style: 'Cadence · Paradiddles', bpm: 120, level: 'Schwer', stars: 8, timeSig: '4/4', beatsPerBar: 4,
    hits: parseBlech('Xr.25 Xl.25 Xr.25 Xr.25 Xl.25 Xr.25 Xl.25 Xl.25 Fl.25 Fr.25 Fl.25 Fl.25 Fr.25 Fl.25 Fr.25 Fr.25 Xr.5 Xl.5 Fl.5 Fr.5 X1> Fl1> Xr.25 Xl.25 Xr.25 Xl.25 Fl.5 Fr.5 X1>') },
  { id: 'wirbel', title: 'Wirbel-Etüde pp–ff', style: 'Rudiments · Flam, Drag, Ruff', bpm: 96, level: 'Schwer', stars: 9, timeSig: '4/4', beatsPerBar: 4,
    hits: parseBlech('Fl.5 Fr.5 A1 G1 V2 Fl.25 Fr.25 Fl.25 Fr.25 X1 A.5 G.5 V2> X1> Fl1>') },
  { id: 'oskar', title: 'Oskar-Solo (Show)', style: 'Freies Solo · alle Zonen', bpm: 126, level: 'Profi', stars: 10, timeSig: '4/4', beatsPerBar: 4,
    hits: parseBlech('Fl.5 Fr.5 X.5 R.5 B.5 Z.5 H1 C.5 L.5 W.5 P.5 S.5 K.5 O.5 D.5 V1.5 X.5 Fl1>') },
  { id: 'steelode', title: 'Bonus: Steel-Drum Melodie (Ode)', style: 'Steel-Drum · Melodie', bpm: 100, level: 'Mittel', stars: 5, timeSig: '4/4', beatsPerBar: 4, steel: true,
    hits: parseBlech('T76l1 T76r1 T77l1 T79r1 T79l1 T77r1 T76l1 T74r1 T72l1 T72r1 T74l1 T76r1 T76l1.5 T74r.5 T74l2') },
];

/* Synthetisierter Blechklang: Fell-Moden + inharmonische Metall-Resonanzen + Scheppern */
export function playBlechSound(ctx: BaseAudioContext, dest: AudioNode, zone: BlechZone, vel: number, time: number,
  opts: { typeId: string; stick: string; rattle: number; tension: number; damping: number; filling: string; midi?: number; technique?: string }) {
  const type = blechTypeOf(opts.typeId);
  const stick = BLECH_STICKS.find((s) => s.id === opts.stick) ?? BLECH_STICKS[0];
  const damp = Math.min(1, opts.damping / 100) * (zone === 'daempft' ? 1.6 : 1);
  const decayMul = stick.decay * (1 - Math.min(0.75, damp * 0.65));
  const tensionF = Math.pow(2, ((opts.tension - 50) / 50) * 0.42);
  const fund = 178 * type.pitch * tensionF;
  const bright = type.bright * stick.bright * (0.65 + vel * 0.6) * (1 - damp * 0.45);
  const rattleAmt = (opts.rattle / 100) * type.rattle;
  const out = ctx.createGain();
  out.gain.value = Math.max(0.03, vel) * type.gain;
  out.connect(dest);
  const noise = (dur: number, fType: BiquadFilterType, f0: number, q: number, gain: number, at = 0, f1?: number) => {
    const src = ctx.createBufferSource(); src.buffer = noiseBuffer(ctx); src.loop = true;
    const flt = ctx.createBiquadFilter(); flt.type = fType; flt.Q.value = q;
    flt.frequency.setValueAtTime(Math.max(60, f0 * bright), time + at);
    if (f1) flt.frequency.exponentialRampToValueAtTime(Math.max(60, f1 * bright), time + at + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, time + at);
    g.gain.exponentialRampToValueAtTime(0.001, time + at + dur * decayMul);
    src.connect(flt); flt.connect(g); g.connect(out);
    src.start(time + at); src.stop(time + at + dur * decayMul + 0.05);
  };
  const tone = (osc: OscillatorType, f0: number, f1: number, dur: number, gain: number, at = 0) => {
    const o = ctx.createOscillator(); o.type = osc;
    o.frequency.setValueAtTime(Math.max(30, f0), time + at);
    o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), time + at + dur * decayMul);
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, time + at);
    g.gain.exponentialRampToValueAtTime(0.001, time + at + dur * decayMul);
    o.connect(g); g.connect(out); o.start(time + at); o.stop(time + at + dur * decayMul + 0.05);
  };
  const metal = (base: number, gain: number, dur: number, at = 0) => {
    [1, 1.48, 2.09, 2.76, 3.91, 5.43].forEach((m, i) => {
      tone(i % 2 ? 'triangle' : 'sine', base * m * type.pitch, base * m * type.pitch * 0.995,
        dur / (1 + i * 0.45), gain * stick.metal / (1 + i * 1.15), at);
    });
  };
  const rattle = (count: number, spread: number, gain: number, at = 0, freqBase = 5200) => {
    const n = Math.round(count * rattleAmt);
    for (let i = 0; i < n; i++) {
      noise(0.035 + Math.random() * 0.04, 'bandpass', freqBase * (0.75 + Math.random() * 0.7), 2.2,
        gain * (0.5 + Math.random() * 0.7), at + Math.random() * spread);
    }
  };
  const membrane = (fMul: number, gain: number, dur: number, at = 0) => {
    [1, 1.59, 2.14, 2.65, 3.36].forEach((m, i) => {
      tone(i === 0 ? 'sine' : 'triangle', fund * fMul * m, fund * fMul * m * (i === 0 ? 0.82 : 0.94),
        dur / (1 + i * 0.7), gain / (1 + i * 1.3), at);
    });
    noise(0.045, 'bandpass', 2400, 0.8, gain * 0.5, at);
  };
  switch (zone) {
    case 'fell': membrane(1, 1.05, 0.55); metal(310, 0.16, 0.5); rattle(7, 0.16, 0.16); break;
    case 'rand': membrane(1.52, 0.72, 0.34); noise(0.03, 'highpass', 4200, 0.7, 0.4); metal(520, 0.2, 0.35); rattle(5, 0.1, 0.13); break;
    case 'daempft': membrane(0.84, 0.95, 0.2); noise(0.07, 'lowpass', 900, 0.7, 0.5); rattle(2, 0.05, 0.06, 0, 3000); break;
    case 'rim': noise(0.035, 'highpass', 3000, 0.6, 0.85); membrane(1.25, 0.65, 0.3); metal(840, 0.5, 0.65); rattle(9, 0.18, 0.2); break;
    case 'klick': metal(1450, 0.42, 0.22); noise(0.02, 'highpass', 6000, 0.8, 0.4); rattle(3, 0.06, 0.1); break;
    case 'koerper': metal(335, 0.62, 0.85); membrane(0.7, 0.35, 0.6); noise(0.12, 'bandpass', 1500, 0.7, 0.3); rattle(12, 0.3, 0.18, 0, 4200); break;
    case 'kratzen': noise(0.42, 'bandpass', 850, 2.4, 0.75, 0, 3900); metal(620, 0.12, 0.4); rattle(8, 0.36, 0.12, 0, 6000); break;
    case 'boden': membrane(0.6, 1.0, 0.7); metal(240, 0.3, 0.8); rattle(6, 0.2, 0.14, 0, 3600); break;
    case 'schrauben':
      for (let i = 0; i < 6; i++) metal(1100 + Math.random() * 900, 0.3, 0.16, i * 0.045 + Math.random() * 0.03);
      rattle(10, 0.3, 0.2, 0, 7000); break;
    case 'schuetteln': {
      const kippen = opts.technique === 'kippen';
      const spread = kippen ? 0.85 : 0.5;
      if (opts.filling === 'leer') { metal(380, 0.35, 0.7); noise(0.15, 'bandpass', 1200, 0.8, 0.3); }
      else if (opts.filling === 'erbsen') { for (let i = 0; i < 26; i++) noise(0.05, 'bandpass', 6800 * (0.8 + Math.random() * 0.5), 1.4, 0.3, Math.random() * spread); }
      else if (opts.filling === 'muenzen') { for (let i = 0; i < 12; i++) metal(1900 + Math.random() * 1600, 0.26, 0.3, Math.random() * spread); }
      else if (opts.filling === 'schrauben') { for (let i = 0; i < 14; i++) { metal(900 + Math.random() * 1100, 0.3, 0.18, Math.random() * spread); noise(0.04, 'highpass', 5000, 0.8, 0.3, Math.random() * spread); } }
      else { for (let i = 0; i < 9; i++) tone('sine', 320 + Math.random() * 160, 190, 0.16, 0.55, Math.random() * spread); metal(420, 0.2, 0.5); }
      metal(330, 0.22, 0.8);
      break;
    }
    case 'deckel': metal(545, 0.55, 0.55); noise(0.32, 'highpass', 5200, 0.5, 0.4); rattle(8, 0.22, 0.16, 0, 6500); break;
    case 'loeffel': metal(980, 0.5, 0.55); membrane(1.1, 0.3, 0.25); noise(0.025, 'highpass', 6500, 0.8, 0.35); break;
    case 'buerste': noise(0.5, 'bandpass', 2600, 0.65, 0.65, 0, 5200); noise(0.4, 'highpass', 7000, 0.6, 0.25, 0.04); membrane(0.95, 0.12, 0.3); break;
    case 'klatsch':
      [0, 0.018, 0.04].forEach((at) => noise(0.11, 'bandpass', 1250, 1.5, 0.8, at));
      membrane(0.92, 0.55, 0.3); rattle(4, 0.1, 0.1); break;
    case 'steel': {
      const f = freq(opts.midi ?? 72);
      tone('sine', f, f, 1.0, 0.85); tone('sine', f * 2, f * 2, 0.7, 0.34);
      tone('sine', f * 3.01, f * 3.01, 0.55, 0.16); tone('triangle', f * 4.16, f * 4.16, 0.35, 0.09);
      noise(0.03, 'bandpass', 4200, 1.4, 0.3); metal(660, 0.08, 0.6);
      break;
    }
    case 'wirbel': {
      const tech = opts.technique ?? 'offen';
      const count = tech === 'press' ? 38 : tech === 'crescendo' ? 26 : 18;
      const span = tech === 'press' ? 0.7 : 0.95;
      for (let i = 0; i < count; i++) {
        const p = i / (count - 1);
        const v = tech === 'crescendo' ? 0.14 + p * 0.9 : tech === 'press' ? 0.5 + p * 0.45 : (i % 2 ? 0.62 : 0.9);
        membrane(1.08, v * 0.62, 0.22, p * span);
        if (i % 3 === 0) metal(700, 0.1 * v, 0.2, p * span);
      }
      rattle(16, span, 0.12);
      break;
    }
    case 'flam': membrane(1.3, 0.32, 0.25, 0); membrane(1, 1.0, 0.5, 0.075); metal(760, 0.22, 0.4, 0.075); rattle(6, 0.14, 0.14, 0.075); break;
    case 'drag':
      membrane(1.3, 0.3, 0.22, 0); membrane(1.3, 0.36, 0.22, 0.06);
      membrane(1, 1.0, 0.5, 0.14); metal(760, 0.22, 0.4, 0.14); rattle(6, 0.14, 0.14, 0.14); break;
  }
}

export type BlechSheetNote = { id: number; zone: BlechZone; start: number; dur: number; hand: 'L' | 'R'; vel: number; midi?: number };
export function BlechSheet({ notes, activeIdx, expectedIdx, beatsPerBar, timeSig, dynamic }: {
  notes: BlechSheetNote[]; activeIdx: number; expectedIdx: number;
  beatsPerBar: number; timeSig: string; dynamic: string;
}) {
  const W = 980, H = 206, LEFT = 96;
  const BEATS = beatsPerBar * 4;
  const beatW = (W - LEFT - 24) / BEATS;
  const focus = notes[activeIdx >= 0 ? activeIdx : expectedIdx] ?? notes[notes.length - 1];
  const windowStart = Math.max(0, Math.floor((focus?.start ?? 0) / BEATS) * BEATS);
  const visible = notes.map((n, i) => ({ n, i })).filter(({ n }) => n.start >= windowStart && n.start < windowStart + BEATS);
  const topLine = 62, gap = 12;
  const xFor = (start: number) => LEFT + (start - windowStart) * beatW + beatW * 0.4;
  const [num, den] = timeSig.split('/');
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto block" role="img" aria-label="Blechtrommel-Rhythmusblatt">
      <rect x={0} y={0} width={W} height={H} fill="var(--paper)" rx={10} />
      {[0, 1, 2, 3, 4].map((i) => (
        <line key={i} x1={18} x2={W - 14} y1={topLine + i * gap} y2={topLine + i * gap} stroke="#2b2620" strokeWidth={1.1} />
      ))}
      <rect x={30} y={topLine + 6} width={7} height={36} fill="#1c1814" />
      <rect x={43} y={topLine + 6} width={7} height={36} fill="#1c1814" />
      <text x={60} y={topLine + 22} fontSize={21} fontWeight={700} fill="#1c1814" fontFamily="serif">{num}</text>
      <text x={60} y={topLine + 46} fontSize={21} fontWeight={700} fill="#1c1814" fontFamily="serif">{den}</text>
      <text x={LEFT + 2} y={H - 34} fontSize={19} fontWeight={700} fontStyle="italic" fill="#1c1814" fontFamily="serif">{dynamic}</text>
      {[0, 1, 2, 3, 4].map((m) => {
        const x = LEFT + m * beatsPerBar * beatW;
        return (
          <g key={m}>
            <line x1={x} x2={x} y1={topLine} y2={topLine + 4 * gap} stroke="#2b2620" strokeWidth={m === 4 ? 3 : 1.2} />
            {m < 4 && <text x={x + 4} y={topLine - 30} fontSize={12} fill="#7a6f5c" className="mono">{windowStart / beatsPerBar + m + 1}</text>}
          </g>
        );
      })}
      {visible.length === 0 && (
        <text x={W / 2} y={H / 2 + 6} textAnchor="middle" fontSize={17} fill="#8a7d66">
          Trommle los – Fell, Rim, Körper und Scheppern erscheinen hier.
        </text>
      )}
      {visible.map(({ n, i }) => {
        const meta = BLECH_ZONES[n.zone];
        const x = xFor(n.start);
        const y = meta.staffY;
        const isCur = i === activeIdx, isExp = i === expectedIdx;
        const col = isCur ? '#e8321e' : isExp ? '#c2570a' : '#1c1814';
        const stemUp = y >= 86;
        const stemX = stemUp ? x + 6 : x - 6;
        const stemY2 = stemUp ? y - 38 : y + 38;
        return (
          <g key={`${n.id}-${i}`}>
            {(isCur || isExp) && <circle cx={x} cy={y} r={16} fill="#ffb020" opacity={isCur ? 0.55 : 0.45} className={isExp ? 'animate-pulse' : ''} />}
            <text x={x} y={Math.min(y, stemY2) - 8} textAnchor="middle" fontSize={12.5} fontWeight={700}
              fill={isCur || isExp ? '#c2570a' : '#5c5142'}>{n.hand}</text>
            {n.vel >= 0.97 && <text x={x + 13} y={y - 12} fontSize={16} fontWeight={700} fill={col}>&gt;</text>}
            <line x1={stemX} x2={stemX} y1={y} y2={stemY2} stroke={col} strokeWidth={1.7} />
            {n.dur < 1 && (
              <path d={stemUp ? `M ${stemX} ${stemY2} q 11 3 9 15 q -3 -8 -9 -9` : `M ${stemX} ${stemY2} q 11 -3 9 -15 q -3 8 -9 9`}
                fill={col} stroke={col} strokeWidth={1} />
            )}
            {n.dur < 0.5 && (
              <path d={stemUp ? `M ${stemX} ${stemY2 + 9} q 11 3 9 15 q -3 -8 -9 -9` : `M ${stemX} ${stemY2 - 9} q 11 -3 9 -15 q -3 8 -9 9`}
                fill={col} stroke={col} strokeWidth={1} />
            )}
            {meta.symbol === 'note' && (
              <ellipse cx={x} cy={y} rx={7} ry={4.9} fill={n.dur >= 2 ? 'var(--paper)' : col}
                stroke={col} strokeWidth={n.dur >= 2 ? 2 : 1} transform={`rotate(-18 ${x} ${y})`} />
            )}
            {meta.symbol === 'x' && (
              <g stroke={col} strokeWidth={2.5} strokeLinecap="round">
                <line x1={x - 5.5} y1={y - 5.5} x2={x + 5.5} y2={y + 5.5} />
                <line x1={x - 5.5} y1={y + 5.5} x2={x + 5.5} y2={y - 5.5} />
              </g>
            )}
            {meta.symbol === 'diamond' && (
              <path d={`M ${x} ${y - 7.5} L ${x + 7} ${y} L ${x} ${y + 7.5} L ${x - 7} ${y} Z`} fill={col} />
            )}
            {meta.symbol === 'zigzag' && (
              <path d={`M ${x - 9} ${y} l 4.5 -6 l 4.5 12 l 4.5 -12 l 4.5 6`} fill="none" stroke={col} strokeWidth={2.3} strokeLinejoin="round" />
            )}
            {(meta.symbol === 'tremolo' || meta.symbol === 'grace' || meta.symbol === 'grace2') && (
              <>
                <ellipse cx={x} cy={y} rx={7} ry={4.9} fill={col} transform={`rotate(-18 ${x} ${y})`} />
                {[0, 1, 2].map((k) => {
                  const yy = stemUp ? stemY2 + 8 + k * 7 : stemY2 - 8 - k * 7;
                  return <line key={k} x1={stemX - 7} y1={yy + 4} x2={stemX + 7} y2={yy - 4} stroke={col} strokeWidth={2.4} />;
                })}
                {meta.symbol !== 'tremolo' && (
                  <ellipse cx={x - 15} cy={y + 5} rx={4.4} ry={3.2} fill={col} transform={`rotate(-18 ${x - 15} ${y + 5})`} />
                )}
                {meta.symbol === 'grace2' && (
                  <ellipse cx={x - 24} cy={y + 8} rx={4.4} ry={3.2} fill={col} transform={`rotate(-18 ${x - 24} ${y + 8})`} />
                )}
              </>
            )}
            {(isCur || isExp || n.zone === 'steel') && (
              <text x={x} y={H - 12} textAnchor="middle" fontSize={11.5} fontWeight={700} fill="#c2570a">
                {n.zone === 'steel' && n.midi ? noteName(n.midi) : meta.short}
              </text>
            )}
          </g>
        );
      })}
      <text x={W - 16} y={H - 12} textAnchor="end" fontSize={11} fill="#8a7d66">
        ● Fell · × Rim · ◆ Körper · Zickzack Kratzen · /// Wirbel/Schütteln · R/L Handsatz
      </text>
    </svg>
  );
}

