import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Play, Square, Circle, Repeat, Trash2, Download, HelpCircle, X, Volume2, Music, Drum, Piano, Save, FolderOpen, Star, Check, RotateCcw, Gauge, Disc3, ListMusic, Sparkles, ChevronLeft, ChevronRight, Zap, SlidersHorizontal, Music4, AudioLines, Target, Waves, Wind, BookOpen, Leaf, Timer, Hand, FolderGit2 } from 'lucide-react';
import { noiseBuffer, playKitSound, startTone } from '../../audio/synthesis';
import { BLAUEN_C, BLAUEN_TITLE, Instrument, NOTE_NAMES, Song, freq, isBlack, noteName, parseNotes, shiftNotes } from '../../core/piano-data';
import { V_DYNAMICS } from '../geige/index';
import { tongueVerbBuffer } from '../tongue-drum/index';
import { diatonic } from '../../notation/piano-sheet';

/* ============================== Trompete: Daten & Klang ============================== */

export const TRUMPET_TYPES = [
  { id: 'bb', label: 'Bb-Trompete', desc: 'Standard · klingt Ganzton tiefer', transpose: -2, bright: 1, gain: 1, warm: 0 },
  { id: 'c', label: 'C-Trompete', desc: 'Orchester · klingt wie notiert', transpose: 0, bright: 1.12, gain: 1, warm: 0 },
  { id: 'piccolo', label: 'Piccolo-Trompete', desc: 'hoch · Bach · klingt Oktave+ (Bb)', transpose: 10, bright: 1.45, gain: 0.82, warm: 0 },
  { id: 'flugel', label: 'Flügelhorn', desc: 'weich & warm · Bb', transpose: -2, bright: 0.58, gain: 0.92, warm: 1 },
  { id: 'kornett', label: 'Kornett', desc: 'rund & beweglich · Bb', transpose: -2, bright: 0.82, gain: 0.96, warm: 0.5 },
  { id: 'tasche', label: 'Taschentrompete', desc: 'Spaß · klein & frech · Bb', transpose: -2, bright: 1.3, gain: 0.85, warm: 0 },
  { id: 'natur', label: 'Naturtrompete', desc: 'ohne Ventile · nur Naturtöne · in D', transpose: 2, bright: 0.9, gain: 0.95, warm: 0.3 },
] as const;
export type TrumpetTypeId = (typeof TRUMPET_TYPES)[number]['id'];
export const trumpetTypeOf = (id: string) => TRUMPET_TYPES.find((t) => t.id === id) ?? TRUMPET_TYPES[0];

export const TRUMPET_MUTES = [
  { id: 'offen', label: 'Offen', desc: 'voller Klang', bright: 1, gain: 1, filter: 5600, q: 0.7 },
  { id: 'straight', label: 'Straight Mute', desc: 'scharf & näselnd', bright: 1.5, gain: 0.78, filter: 7200, q: 2.4 },
  { id: 'cup', label: 'Cup Mute', desc: 'weich · Jazz', bright: 0.5, gain: 0.72, filter: 1850, q: 0.9 },
  { id: 'harmon', label: 'Harmon Wah-Wah', desc: 'Miles Davis · Hand ziehen', bright: 1.25, gain: 0.66, filter: 2600, q: 5 },
  { id: 'plunger', label: 'Plunger', desc: 'Wah-Effekt · Hand ziehen', bright: 0.85, gain: 0.8, filter: 2400, q: 3.4 },
  { id: 'bucket', label: 'Bucket Mute', desc: 'dunkel & fern', bright: 0.42, gain: 0.62, filter: 1350, q: 0.8 },
  { id: 'uebe', label: 'Übedämpfer', desc: 'leise · Nachbarn freuen sich', bright: 0.6, gain: 0.2, filter: 1100, q: 1.2 },
] as const;
export type TrumpetMuteId = (typeof TRUMPET_MUTES)[number]['id'];
export const trumpetMuteOf = (id: string) => TRUMPET_MUTES.find((m) => m.id === id) ?? TRUMPET_MUTES[0];

export const TRUMPET_ROOMS = [
  { id: 'trocken', label: 'Trocken', wet: 0.04, len: 0.4 },
  { id: 'jazzclub', label: 'Jazz-Club', wet: 0.24, len: 1.15 },
  { id: 'saal', label: 'Konzertsaal', wet: 0.42, len: 2.4 },
  { id: 'kirche', label: 'Kirche', wet: 0.58, len: 3.9 },
  { id: 'strasse', label: 'Straße', wet: 0.12, len: 0.55 },
] as const;

/* Naturtonreihe (gegriffen, Bb-Trompete): Pedal C, dann C G C E G Bb C … */
export const TRUMPET_HARMONICS = [
  { n: 1, midi: 48 }, { n: 2, midi: 60 }, { n: 3, midi: 67 }, { n: 4, midi: 72 },
  { n: 5, midi: 76 }, { n: 6, midi: 79 }, { n: 7, midi: 82 }, { n: 8, midi: 84 },
  { n: 9, midi: 86 }, { n: 10, midi: 88 }, { n: 11, midi: 90 }, { n: 12, midi: 91 }, { n: 16, midi: 96 },
];
export const VALVE_LOWERING: Record<string, number> = {
  '': 0, '2': 1, '1': 2, '12': 3, '23': 4, '13': 5, '123': 6,
};
export const valvesKey = (v: boolean[]) => v.map((on, i) => (on ? String(i + 1) : '')).join('');
export const valveLabel = (v: boolean[]) => valvesKey(v) || '0';
export const valvesFromKey = (k: string) => [k.includes('1'), k.includes('2'), k.includes('3')];
export const trumpetWritten = (v: boolean[], harmonicN: number) => {
  const h = TRUMPET_HARMONICS.find((x) => x.n === harmonicN) ?? TRUMPET_HARMONICS[3];
  return h.midi - (VALVE_LOWERING[valvesKey(v)] ?? 0);
};
export function trumpetFingering(midi: number): { valves: boolean[]; harmonic: number } {
  let best: { valves: boolean[]; harmonic: number } | null = null;
  let bestDiff = 99;
  TRUMPET_HARMONICS.forEach((h) => {
    const diff = h.midi - midi;
    if (diff < 0 || diff > 6) return;
    const key = Object.keys(VALVE_LOWERING).find((k) => VALVE_LOWERING[k] === diff);
    if (key === undefined) return;
    if (diff < bestDiff) { bestDiff = diff; best = { valves: valvesFromKey(key), harmonic: h.n }; }
  });
  return best ?? { valves: [true, true, true], harmonic: 2 };
}

export type TrumpetSong = Song & { style: string; swing?: boolean };
export const TRUMPET_SONGS: TrumpetSong[] = [
  { id: 'tr-blaue-berge', title: BLAUEN_TITLE, composer: 'Traditionell · Kinderlied zum Mitsingen', level: 'Leicht', stars: 1, bpm: 120, keyLabel: 'C-Dur gegriffen', style: 'Kinderlied · Marsch · Text & Karaoke unten',
    notes: parseNotes(shiftNotes(BLAUEN_C, 12)) },
  { id: 'tr-ode', title: 'Ode an die Freude (Fanfare)', composer: 'Ludwig van Beethoven', level: 'Leicht', stars: 1, bpm: 104, keyLabel: 'C-Dur gegriffen', style: 'Fanfare',
    notes: parseNotes('76 76 77 79 79 77 76 74 72 72 74 76 76:1.5 74:0.5 74:2 76 76 77 79 79 77 76 74 72 72 74 76 74:1.5 72:0.5 72:2') },
  { id: 'tr-saints', title: 'When the Saints Go Marching In', composer: 'Traditionell / Louis Armstrong', level: 'Leicht', stars: 2, bpm: 116, keyLabel: 'G-Dur gegriffen', style: 'New Orleans', swing: true,
    notes: parseNotes('67 71 72 74:2 67 71 72 74:2 67 71 72 74:2 71 67 71 69:2 71 71 69 67:2 67 71 74 74:2 72 74 71 67 69:2 67:2 0:2') },
  { id: 'tr-starwars', title: 'Star Wars – Hauptthema (Anfang)', composer: 'John Williams', level: 'Leicht', stars: 3, bpm: 108, keyLabel: 'C-Dur gegriffen', style: 'Film-Fanfare',
    notes: parseNotes('67:0.5 67:0.5 67:0.5 72:2 79:2 77:0.5 76:0.5 74:0.5 84:2 79:1 77:0.5 76:0.5 74:0.5 84:2 79:1 77:0.5 76:0.5 77:0.5 74:2 72:2') },
  { id: 'tr-rocky', title: 'Gonna Fly Now / Olympic Fanfare', composer: 'Bill Conti (Rocky)', level: 'Mittel', stars: 4, bpm: 96, keyLabel: 'C-Dur gegriffen', style: 'Sport-Fanfare',
    notes: parseNotes('72:1 76:1 79:1 84:2 79:1 84:1 83:1 84:2 81:1 79:1 76:1 79:2 72:1 76:1 79:1 84:3 0:1 79:0.5 81:0.5 83:0.5 84:2') },
  { id: 'tr-haydn', title: 'Haydn Trompetenkonzert, 3. Satz', composer: 'Joseph Haydn', level: 'Mittel', stars: 5, bpm: 132, keyLabel: 'Es-Dur gegriffen', style: 'Klassik · Allegro',
    notes: parseNotes('75:0.5 79:0.5 82:0.5 75:0.5 79:0.5 82:0.5 84:1 82:0.5 79:0.5 75:0.5 74:0.5 75:1 0:0.5 77:0.5 82:0.5 84:0.5 82:0.5 79:0.5 77:0.5 75:0.5 74:0.5 75:2') },
  { id: 'tr-clarke', title: 'Trumpet Voluntary (Prince of Denmark)', composer: 'Jeremiah Clarke / Hummel-Stil', level: 'Mittel', stars: 6, bpm: 92, keyLabel: 'D-Dur gegriffen', style: 'Barock · Zeremonie',
    notes: parseNotes('74:1 78:0.5 81:0.5 86:1.5 84:0.5 81:1 78:1 74:1 76:1 78:2 0:1 74:1 78:0.5 81:0.5 86:1.5 84:0.5 83:0.5 81:1 79:1 78:1 76:1 74:2') },
  { id: 'tr-wonderful', title: 'What a Wonderful World', composer: 'Louis Armstrong', level: 'Mittel', stars: 7, bpm: 72, keyLabel: 'F-Dur gegriffen', style: 'Ballade · warm', swing: true,
    notes: parseNotes('65:1.5 69:0.5 72:1 69:1 65:2 0:1 67:1.5 70:0.5 74:1 70:1 67:2 0:1 69:1 72:1 74:1.5 72:0.5 70:1 69:1 67:1.5 65:0.5 65:3') },
  { id: 'tr-sowhat', title: 'So What / Freddie Freeloader (Thema)', composer: 'Miles Davis', level: 'Schwer', stars: 8, bpm: 136, keyLabel: 'd-Dorisch gegriffen', style: 'Modal Jazz · Harmon Mute', swing: true,
    notes: parseNotes('62:1 69:1 71:0.5 72:0.5 74:2 0:1 72:0.5 71:0.5 69:1 67:1 69:2 0:1 65:1 69:1 72:1.5 71:0.5 69:1 67:1 65:1 62:3 0:1') },
  { id: 'tr-tunisia', title: 'A Night in Tunisia', composer: 'Dizzy Gillespie', level: 'Schwer', stars: 9, bpm: 168, keyLabel: 'Es-Dur gegriffen', style: 'Bebop / Afro-Cuban', swing: true,
    notes: parseNotes('75:0.5 74:0.5 72:0.5 70:0.5 75:1.5 74:0.5 72:1 70:0.5 68:0.5 70:1 0:0.5 75:0.5 79:0.5 82:1 79:0.5 77:0.5 75:0.5 74:0.5 75:2 0:1') },
  { id: 'tr-carnival', title: 'Carnival of Venice / High-Note Solo', composer: 'Arban · Maynard Ferguson / Arturo Sandoval-Stil', level: 'Profi', stars: 10, bpm: 144, keyLabel: 'C-Dur gegriffen', style: 'Virtuos · Screech-Alarm!',
    notes: parseNotes('72:0.5 76:0.5 79:0.5 76:0.5 72:0.5 76:0.5 79:0.5 84:1 79:0.5 76:0.5 72:0.5 76:0.5 79:0.5 84:0.5 88:0.5 91:1.5 88:0.5 84:0.5 79:0.5 84:0.5 88:0.5 91:0.5 96:2 91:1 84:2') },
];

export type TrumpetLiveNote = { id: number; midi: number; start: number; dur: number; valves: string; harmonic: number };
export type TrumpetSheetNote = { midi: number; start: number; dur: number; key: string; valves: string };

export function TrumpetSheet({ notes, currentKey, expectedKey, dynamic }: {
  notes: TrumpetSheetNote[]; currentKey: string | null; expectedKey: string | null; dynamic: string;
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
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto block" role="img" aria-label="Trompeten-Notenblatt">
      <rect x={0} y={0} width={W} height={H} fill="var(--paper)" rx={10} />
      {[0, 1, 2, 3, 4].map((i) => (
        <line key={i} x1={18} x2={W - 14} y1={bottom - i * gap} y2={bottom - i * gap} stroke="#2b2620" strokeWidth={1.1} />
      ))}
      <line x1={18} x2={18} y1={bottom - 4 * gap} y2={bottom} stroke="#2b2620" strokeWidth={2.4} />
      <text x={26} y={bottom + 10} fontSize={68} fill="#1c1814" fontFamily="serif">𝄞</text>
      <text x={76} y={bottom - 24} fontSize={21} fontWeight={700} fill="#1c1814" fontFamily="serif">4</text>
      <text x={76} y={bottom - 2} fontSize={21} fontWeight={700} fill="#1c1814" fontFamily="serif">4</text>
      <text x={LEFT + 2} y={bottom + 36} fontSize={19} fontWeight={700} fontStyle="italic" fill="#1c1814" fontFamily="serif">{dynamic}</text>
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
          Ventile greifen und anblasen – die Noten erscheinen hier.
        </text>
      )}
      {visible.map((n) => {
        const x = LEFT + (n.start - windowStart) * beatW + beatW * 0.42;
        const isCur = n.key === currentKey, isExp = n.key === expectedKey;
        const col = isCur ? '#b45309' : isExp ? '#c2570a' : '#1c1814';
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
            {(isCur || isExp) && <circle cx={x} cy={y} r={16} fill="#ffb020" opacity={isCur ? 0.55 : 0.45} className={isExp ? 'animate-pulse' : ''} />}
            <text x={x} y={Math.min(y, stemY2) - 10} textAnchor="middle" fontSize={13} fontWeight={800}
              fill={isCur || isExp ? '#c2570a' : '#92600a'} className="mono">{n.valves || '0'}</text>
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
              <text x={x} y={stemUp ? y - 26 : y + 32} textAnchor="middle" fontSize={16} fontWeight={700} fill={col}>&gt;</text>
            )}
            <text x={x} y={bottom + 36} textAnchor="middle" fontSize={11.5}
              fill={isCur || isExp ? '#c2570a' : '#8a7d66'} fontWeight={isCur || isExp ? 700 : 400}>
              {noteName(n.midi)}
            </text>
          </g>
        );
      })}
      <text x={W - 16} y={H - 10} textAnchor="end" fontSize={11} fill="#8a7d66">
        Zahl über der Note = Ventilgriff (0 offen) · · Staccato · &gt; Akzent
      </text>
    </svg>
  );
}

export type TrumpetVoice = {
  stop: (when?: number) => void;
  setMidi: (soundingMidi: number, glideSec?: number) => void;
  setLevel: (vel: number) => void;
  setVibrato: (depthCents: number, rateHz?: number) => void;
  setGrowl: (on: boolean) => void;
  setHalfValve: (on: boolean) => void;
  setHand: (open01: number) => void;
  bend: (cents: number) => void;
  tongue: () => void;
  fallOrDoit: (dir: 1 | -1) => void;
};

export function startTrumpetTone(ctx: BaseAudioContext, dest: AudioNode, soundingMidi: number, vel: number,
  opts: {
    typeId: string; mute: string; brightness: number; breathAmt: number; vibratoDepth: number;
    hand?: number; growl?: boolean; halfValve?: boolean;
  },
  time: number, dur?: number): TrumpetVoice {
  const type = trumpetTypeOf(opts.typeId);
  const mute = trumpetMuteOf(opts.mute);
  const f0 = freq(Math.min(104, Math.max(30, soundingMidi)));
  const bright = type.bright * mute.bright * (0.45 + opts.brightness / 85) * (0.55 + vel * 0.75);
  const out = ctx.createGain(); out.connect(dest);
  const growlGain = ctx.createGain(); growlGain.gain.value = 1; growlGain.connect(out);
  const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.Q.value = mute.q;
  const handFilter = (open01: number) => {
    if (mute.id === 'harmon') return 750 + open01 * 3400;
    if (mute.id === 'plunger') return 650 + open01 * 2900;
    return mute.filter * (0.55 + bright * 0.55);
  };
  filter.frequency.setValueAtTime(Math.min(10500, handFilter(opts.hand ?? 0.65)), time);
  const form1 = ctx.createBiquadFilter(); form1.type = 'peaking';
  form1.frequency.value = 1180 * type.bright; form1.Q.value = 1.0; form1.gain.value = 6 - type.warm * 2.5;
  const form2 = ctx.createBiquadFilter(); form2.type = 'peaking';
  form2.frequency.value = 2550 * type.bright; form2.Q.value = 1.5; form2.gain.value = 4.5 - type.warm * 2;
  const form3 = ctx.createBiquadFilter(); form3.type = 'peaking';
  form3.frequency.value = 3900 * type.bright; form3.Q.value = 2; form3.gain.value = mute.id === 'straight' ? 5 : 2.2;
  filter.connect(form1); form1.connect(form2); form2.connect(form3); form3.connect(growlGain);

  const oscs: OscillatorNode[] = [];
  const vibOsc = ctx.createOscillator(); vibOsc.type = 'sine'; vibOsc.frequency.value = 5.4;
  const vibGain = ctx.createGain();
  vibGain.gain.setValueAtTime(0, time);
  vibGain.gain.linearRampToValueAtTime(opts.vibratoDepth, time + 0.5);
  vibOsc.connect(vibGain); vibOsc.start(time); oscs.push(vibOsc);
  const bendGain = ctx.createGain(); bendGain.gain.value = -32;
  bendGain.gain.setTargetAtTime(0, time, 0.035);
  const bendSrc = ctx.createConstantSource(); bendSrc.offset.value = 1;
  bendSrc.connect(bendGain); bendSrc.start(time);
  let bendC = 0; let half = Boolean(opts.halfValve);
  const applyBend = (glide = 0.05) => {
    try { bendGain.gain.setTargetAtTime(bendC + (half ? -45 : 0), ctx.currentTime, glide); } catch { /* noop */ }
  };

  const mainOscs: { o: OscillatorNode; mult: number }[] = [];
  const addOsc = (oscType: OscillatorType, mult: number, amp: number, detune = 0) => {
    const o = ctx.createOscillator(); o.type = oscType;
    o.frequency.value = f0 * mult; o.detune.value = detune;
    vibGain.connect(o.detune); bendGain.connect(o.detune);
    const g = ctx.createGain(); g.gain.value = amp;
    o.connect(g); g.connect(filter); o.start(time);
    oscs.push(o); mainOscs.push({ o, mult });
  };
  addOsc('sawtooth', 1, 0.95);
  addOsc('sawtooth', 1, 0.32, 4);
  addOsc('square', 0.5, 0.14 + type.warm * 0.12);
  addOsc('sine', 2, 0.2 * bright);
  addOsc('sine', 3, 0.08 * bright);

  const am = ctx.createOscillator(); am.type = 'sine'; am.frequency.value = 26;
  const amGain = ctx.createGain(); amGain.gain.value = opts.growl ? 0.42 : 0;
  am.connect(amGain); amGain.connect(growlGain.gain); am.start(time); oscs.push(am);
  if (opts.growl) growlGain.gain.value = 0.8;

  const noiseSrc = ctx.createBufferSource(); noiseSrc.buffer = noiseBuffer(ctx); noiseSrc.loop = true;
  const bp = ctx.createBiquadFilter(); bp.type = 'bandpass';
  bp.frequency.value = half ? 900 : 1500 * type.bright; bp.Q.value = 0.55;
  const ng = ctx.createGain();
  ng.gain.value = (opts.breathAmt / 100) * (half ? 0.22 : 0.07) * (0.4 + vel);
  noiseSrc.connect(bp); bp.connect(ng); ng.connect(growlGain);
  noiseSrc.start(time);

  const peak = Math.max(0.02, vel) * 0.46 * type.gain * mute.gain;
  const attack = 0.028 + (1 - vel) * 0.05 + type.warm * 0.03;
  out.gain.setValueAtTime(0.0001, time);
  out.gain.exponentialRampToValueAtTime(peak, time + attack);
  out.gain.setTargetAtTime(peak * 0.94, time + attack, 0.35);

  let stopped = false;
  const stop = (when = ctx.currentTime) => {
    if (stopped) return; stopped = true;
    try {
      out.gain.cancelScheduledValues(when);
      out.gain.setValueAtTime(Math.max(0.0001, out.gain.value), when);
      out.gain.exponentialRampToValueAtTime(0.0001, when + 0.13);
    } catch { /* noop */ }
    oscs.forEach((o) => { try { o.stop(when + 0.25); } catch { /* noop */ } });
    try { noiseSrc.stop(when + 0.25); } catch { /* noop */ }
    try { bendSrc.stop(when + 0.25); } catch { /* noop */ }
  };
  if (dur !== undefined) stop(time + Math.max(0.07, dur));
  else {
    oscs.forEach((o) => { try { o.stop(time + 18); } catch { /* noop */ } });
    try { noiseSrc.stop(time + 18); } catch { /* noop */ }
  }
  return {
    stop,
    setMidi: (m, glideSec = 0.045) => {
      const f = freq(Math.min(104, Math.max(30, m)));
      mainOscs.forEach(({ o, mult }) => {
        try { o.frequency.setTargetAtTime(f * mult, ctx.currentTime, glideSec); } catch { /* noop */ }
      });
    },
    setLevel: (v) => {
      try {
        out.gain.setTargetAtTime(Math.max(0.015, v) * 0.46 * type.gain * mute.gain, ctx.currentTime, 0.05);
        if (mute.id !== 'harmon' && mute.id !== 'plunger' && !half) {
          filter.frequency.setTargetAtTime(Math.min(10500, mute.filter * (0.45 + bright * (0.5 + v) * 0.62)), ctx.currentTime, 0.06);
        }
      } catch { /* noop */ }
    },
    setVibrato: (depth, rateHz = 5.4) => {
      try {
        vibGain.gain.setTargetAtTime(depth, ctx.currentTime, 0.08);
        vibOsc.frequency.setTargetAtTime(rateHz, ctx.currentTime, 0.08);
      } catch { /* noop */ }
    },
    setGrowl: (on) => {
      try {
        amGain.gain.setTargetAtTime(on ? 0.42 : 0, ctx.currentTime, 0.04);
        growlGain.gain.setTargetAtTime(on ? 0.8 : 1, ctx.currentTime, 0.04);
      } catch { /* noop */ }
    },
    setHalfValve: (on) => {
      half = on; applyBend(0.09);
      try {
        filter.frequency.setTargetAtTime(on ? 950 : Math.min(10500, handFilter(0.65)), ctx.currentTime, 0.09);
        ng.gain.setTargetAtTime(on ? 0.2 : (opts.breathAmt / 100) * 0.07, ctx.currentTime, 0.09);
      } catch { /* noop */ }
    },
    setHand: (open01) => {
      try {
        filter.frequency.setTargetAtTime(Math.min(10500, handFilter(open01)), ctx.currentTime, 0.045);
        if (mute.id === 'harmon' || mute.id === 'plunger') {
          out.gain.setTargetAtTime(peak * (0.55 + open01 * 0.65), ctx.currentTime, 0.045);
        }
      } catch { /* noop */ }
    },
    bend: (cents) => { bendC = cents; applyBend(0.06); },
    tongue: () => {
      const t = ctx.currentTime;
      try {
        out.gain.cancelScheduledValues(t);
        out.gain.setValueAtTime(Math.max(0.01, out.gain.value), t);
        out.gain.exponentialRampToValueAtTime(peak * 0.14, t + 0.022);
        out.gain.exponentialRampToValueAtTime(peak, t + 0.075);
      } catch { /* noop */ }
    },
    fallOrDoit: (dir) => {
      const t = ctx.currentTime;
      try {
        bendGain.gain.cancelScheduledValues(t);
        bendGain.gain.setValueAtTime(bendGain.gain.value, t);
        bendGain.gain.linearRampToValueAtTime(dir * 560, t + 0.45);
        out.gain.cancelScheduledValues(t);
        out.gain.setValueAtTime(Math.max(0.01, out.gain.value), t);
        out.gain.exponentialRampToValueAtTime(0.0001, t + 0.52);
      } catch { /* noop */ }
      stop(t + 0.55);
    },
  };
}

export function TrumpetMode(props: {
  active: boolean;
  ensureCtx: () => AudioContext;
  getDest: () => AudioNode;
  bpm: number;
  setBpm: (b: number) => void;
  onRecord: (ev: { midi: number; sounding: number; valves: string; vel: number; typeId: string; mute: string; tech?: string }) => { dur: number } | undefined;
  onLive: (notes: TrumpetLiveNote[]) => void;
  onHead: (title: string, sub: string, bar: number) => void;
  clearNonce: number;
  externalLoad?: { idx: number; nonce: number };
  padsSection: React.ReactNode;
  seqSection: React.ReactNode;
}) {
  const btn = 'inline-flex items-center gap-1.5 px-3 py-2 rounded-lg font-semibold text-sm transition active:scale-95 disabled:opacity-40';
  const panel = 'rounded-2xl border border-[var(--line)] bg-[var(--panel)] shadow-[0_10px_30px_rgba(0,0,0,.45)]';
  const [typeId, setTypeId] = useState<TrumpetTypeId>('bb');
  const [muteId, setMuteId] = useState<TrumpetMuteId>('offen');
  const [hand, setHand] = useState(65);
  const [valves, setValves] = useState<boolean[]>([false, false, false]);
  const [harmonic, setHarmonic] = useState(4);
  const [breath, setBreath] = useState(74);
  const [blowing, setBlowing] = useState(false);
  const [mode, setMode] = useState<'free' | 'song'>('free');
  const [songIdx, setSongIdx] = useState(0);
  const [playState, setPlayState] = useState<'idle' | 'listen' | 'learn' | 'learnDone'>('idle');
  const [pos, setPos] = useState(-1);
  const [tempo, setTempo] = useState(0.9);
  const [loopSong, setLoopSong] = useState(false);
  const [quantize, setQuantize] = useState<'aus' | '1/4' | '1/8' | '1/16' | 'swing'>('1/8');
  const [sheetMode, setSheetMode] = useState<'gegriffen' | 'klingend'>('gegriffen');
  const [liveNotes, setLiveNotes] = useState<TrumpetLiveNote[]>([]);
  const [volume, setVolume] = useState(85);
  const [roomId, setRoomId] = useState<string>('saal');
  const [bright, setBright] = useState(58);
  const [breathAmt, setBreathAmt] = useState(34);
  const [vibDepth, setVibDepth] = useState(16);
  const [dynIdx, setDynIdx] = useState(3);
  const [legato, setLegato] = useState(true);
  const [staccato, setStaccato] = useState(false);
  const [growl, setGrowl] = useState(false);
  const [halfValve, setHalfValve] = useState(false);
  const [vibratoOn, setVibratoOn] = useState(false);
  const [bend, setBend] = useState(0);
  const [backing, setBacking] = useState<'aus' | 'fanfare' | 'jazz' | 'blues' | 'mariachi' | 'klassik'>('aus');
  const [scaleRoot, setScaleRoot] = useState(0);
  const [scaleType, setScaleType] = useState<'blues' | 'penta'>('blues');
  const [showScale, setShowScale] = useState(true);
  const [showFingering, setShowFingering] = useState(false);
  const [metronome, setMetronome] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [errors, setErrors] = useState(0);
  const [last, setLast] = useState('—');
  const [bellFx, setBellFx] = useState(0);
  const [looperState, setLooperState] = useState<'idle' | 'rec' | 'play' | 'overdub'>('idle');
  const [loopBars, setLoopBars] = useState(2);

  const song = TRUMPET_SONGS[songIdx];
  useEffect(() => {
    const el = props.externalLoad;
    if (!el || el.nonce === 0 || !TRUMPET_SONGS[el.idx]) return;
    setSongIdx(el.idx); setMode('song'); setPlayState('idle'); setPos(-1);
    props.setBpm(TRUMPET_SONGS[el.idx].bpm); props.ensureCtx();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.externalLoad?.nonce]);
  const type = trumpetTypeOf(typeId);
  const mute = trumpetMuteOf(muteId);
  const written = typeId === 'natur'
    ? (TRUMPET_HARMONICS.find((h) => h.n === harmonic)?.midi ?? 72)
    : trumpetWritten(valves, harmonic);
  const sounding = written + type.transpose;

  const cfgRef = useRef({ typeId, muteId, hand, valves, harmonic, breath, mode, songIdx, tempo, quantize,
    bright, breathAmt, vibDepth, growl, halfValve, legato, staccato, loopSong, bpm: props.bpm, volume, roomId, backing });
  cfgRef.current = { typeId, muteId, hand, valves, harmonic, breath, mode, songIdx, tempo, quantize,
    bright, breathAmt, vibDepth, growl, halfValve, legato, staccato, loopSong, bpm: props.bpm, volume, roomId, backing };
  const voiceRef = useRef<TrumpetVoice | null>(null);
  const blowingRef = useRef(false);
  const currentRef = useRef<number | null>(null);
  const noteAtRef = useRef(0);
  const liveRef = useRef<TrumpetLiveNote[]>([]);
  const liveNoteRef = useRef<TrumpetLiveNote | null>(null);
  const cursorRef = useRef(0);
  const idRef = useRef(1);
  const recEvRef = useRef<{ dur: number } | undefined>(undefined);
  const timersRef = useRef<number[]>([]);
  const learnRef = useRef({ active: false, idx: 0, lastAt: 0, lastStart: 0 });
  const busRef = useRef<{ input: GainNode; dry: GainNode; wet: GainNode; conv: ConvolverNode } | null>(null);
  const looperRef = useRef<{ events: { t: number; midi: number; vel: number }[]; state: string;
    startAt: number; dur: number; timer: number | null; timeout: number | null }>(
    { events: [], state: 'idle', startAt: 0, dur: 0, timer: null, timeout: null });

  const ensureBus = useCallback((): GainNode => {
    const ctx = props.ensureCtx();
    if (!busRef.current) {
      const input = ctx.createGain();
      const dry = ctx.createGain(); dry.gain.value = 0.85;
      const conv = ctx.createConvolver();
      const wet = ctx.createGain(); wet.gain.value = 0.3;
      input.connect(dry); dry.connect(props.getDest());
      input.connect(conv); conv.connect(wet); wet.connect(props.getDest());
      busRef.current = { input, dry, wet, conv };
    }
    const room = TRUMPET_ROOMS.find((r) => r.id === cfgRef.current.roomId) ?? TRUMPET_ROOMS[2];
    busRef.current.conv.buffer = tongueVerbBuffer(ctx, `tr-${room.id}`, room.len);
    busRef.current.wet.gain.setTargetAtTime(room.wet, ctx.currentTime, 0.03);
    busRef.current.dry.gain.setTargetAtTime((cfgRef.current.volume / 100) * 0.95, ctx.currentTime, 0.03);
    return busRef.current.input;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.ensureCtx, props.getDest]);

  useEffect(() => { if (busRef.current) ensureBus(); }, [volume, roomId, ensureBus]);

  const stopTimers = useCallback(() => {
    timersRef.current.forEach((t) => window.clearTimeout(t));
    timersRef.current = [];
  }, []);

  const finalizeLive = useCallback(() => {
    const note = liveNoteRef.current;
    if (!note) return;
    liveNoteRef.current = null;
    const cfg = cfgRef.current;
    const heldBeats = (performance.now() / 1000 - noteAtRef.current) / (60 / cfg.bpm);
    const q = cfg.quantize;
    let dur = heldBeats;
    if (q === '1/4') dur = Math.max(1, Math.round(heldBeats));
    else if (q === '1/8' || q === 'swing') dur = Math.max(0.5, Math.round(heldBeats * 2) / 2);
    else if (q === '1/16') dur = Math.max(0.25, Math.round(heldBeats * 4) / 4);
    else dur = Math.min(4, Math.max(0.25, Math.round(heldBeats * 4) / 4));
    note.dur = Math.min(4, dur);
    cursorRef.current = note.start + note.dur;
    liveRef.current = [...liveRef.current];
    setLiveNotes(liveRef.current);
    props.onLive(liveRef.current);
    if (recEvRef.current) {
      recEvRef.current.dur = Math.max(0.1, performance.now() / 1000 - noteAtRef.current);
      recEvRef.current = undefined;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.onLive]);

  const checkLearn = useCallback((writtenMidi: number) => {
    const lr = learnRef.current;
    if (!lr.active) return;
    const cfg = cfgRef.current;
    const sg = TRUMPET_SONGS[cfg.songIdx];
    const expected = sg.notes[lr.idx];
    if (!expected || expected.midi === 0) return;
    const now = performance.now() / 1000;
    if (writtenMidi === expected.midi) {
      const secPerBeat = 60 / (sg.bpm * cfg.tempo);
      let acc = 0; const starts = sg.notes.map((n) => { const s = acc; acc += n.dur; return s; });
      let points = 100; let label = 'Perfect! 🎺';
      if (lr.lastAt > 0) {
        const gap = (starts[lr.idx] - lr.lastStart) * secPerBeat;
        if (gap > 0.06) {
          const dev = Math.abs((now - lr.lastAt) - gap) / gap;
          if (dev > 0.45) { points = 35; label = 'Good – Timing üben'; }
          else if (dev > 0.2) { points = 65; label = 'Good!'; }
        }
      }
      setFeedback(label);
      setCombo((c) => { setScore((sc) => sc + points + c * 5); return c + 1; });
      lr.lastAt = now; lr.lastStart = starts[lr.idx];
      lr.idx += 1;
      while (lr.idx < sg.notes.length && sg.notes[lr.idx].midi === 0) lr.idx += 1;
      setPos(lr.idx);
      if (lr.idx >= sg.notes.length) {
        lr.active = false;
        setPlayState('learnDone');
        setFeedback('Stück geschafft! 🎉');
        if (cfg.loopSong) timersRef.current.push(window.setTimeout(() => startLearnRef.current(), 1100));
      }
    } else {
      setErrors((e) => e + 1);
      setCombo(0);
      const f = trumpetFingering(expected.midi);
      setFeedback(`Miss – erwartet ${noteName(expected.midi)} (Griff ${valveLabel(f.valves)}, Naturton ${f.harmonic})`);
    }
  }, []);

  const startNote = useCallback((writtenMidi: number, vel: number,
    o: { user?: boolean; tech?: string; durSec?: number; glide?: boolean } = {}) => {
    const cfg = cfgRef.current;
    const user = o.user ?? true;
    const ctx = props.ensureCtx();
    const dest = ensureBus();
    const t = trumpetTypeOf(cfg.typeId);
    const soundingMidi = writtenMidi + t.transpose;
    const f = trumpetFingering(writtenMidi);
    if (o.glide && voiceRef.current && blowingRef.current) {
      finalizeLive();
      voiceRef.current.setMidi(soundingMidi, cfg.legato ? 0.09 : 0.03);
    } else {
      finalizeLive();
      voiceRef.current?.stop();
      voiceRef.current = startTrumpetTone(ctx, dest, soundingMidi, vel, {
        typeId: cfg.typeId, mute: cfg.muteId, brightness: cfg.bright, breathAmt: cfg.breathAmt,
        vibratoDepth: cfg.vibDepth, hand: cfg.hand / 100, growl: cfg.growl, halfValve: cfg.halfValve,
      }, ctx.currentTime, o.durSec);
      if (o.durSec !== undefined) {
        timersRef.current.push(window.setTimeout(() => {
          if (currentRef.current === writtenMidi) { blowingRef.current = false; setBlowing(false); currentRef.current = null; }
        }, o.durSec * 1000));
      }
    }
    blowingRef.current = true;
    setBlowing(true);
    currentRef.current = writtenMidi;
    noteAtRef.current = performance.now() / 1000;
    setBellFx((n) => n + 1);
    setLast(`${noteName(writtenMidi)} gegriffen → ${noteName(soundingMidi)} klingend · Griff ${valveLabel(f.valves)} · Naturton ${f.harmonic}`);
    if (user) {
      recEvRef.current = props.onRecord({
        midi: writtenMidi, sounding: soundingMidi, valves: valveLabel(f.valves), vel,
        typeId: cfg.typeId, mute: cfg.muteId, tech: o.tech,
      });
      const lp = looperRef.current;
      if (lp.state === 'rec' || lp.state === 'overdub') {
        lp.events.push({ t: performance.now() / 1000 - lp.startAt, midi: writtenMidi, vel });
      }
      if (cfg.mode === 'free') {
        const note: TrumpetLiveNote = {
          id: idRef.current++, midi: writtenMidi, start: cursorRef.current, dur: 0.5,
          valves: valveLabel(f.valves), harmonic: f.harmonic,
        };
        liveRef.current = [...liveRef.current.slice(-255), note];
        liveNoteRef.current = note;
        setLiveNotes(liveRef.current);
        props.onLive(liveRef.current);
      }
      checkLearn(writtenMidi);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ensureBus, finalizeLive, checkLearn, props.ensureCtx, props.onRecord, props.onLive]);

  const stopNote = useCallback(() => {
    finalizeLive();
    voiceRef.current?.stop();
    voiceRef.current = null;
    blowingRef.current = false;
    setBlowing(false);
    currentRef.current = null;
  }, [finalizeLive]);

  const currentWritten = useCallback(() => {
    const cfg = cfgRef.current;
    return cfg.typeId === 'natur'
      ? (TRUMPET_HARMONICS.find((h) => h.n === cfg.harmonic)?.midi ?? 72)
      : trumpetWritten(cfg.valves, cfg.harmonic);
  }, []);

  const applyValvesHarmonic = useCallback((nextValves: boolean[], nextHarmonic: number) => {
    setValves(nextValves);
    setHarmonic(nextHarmonic);
    cfgRef.current = { ...cfgRef.current, valves: nextValves, harmonic: nextHarmonic };
    props.ensureCtx();
    if (blowingRef.current) {
      const w = cfgRef.current.typeId === 'natur'
        ? (TRUMPET_HARMONICS.find((h) => h.n === nextHarmonic)?.midi ?? 72)
        : trumpetWritten(nextValves, nextHarmonic);
      startNote(w, Math.max(0.25, cfgRef.current.breath / 100), { glide: true, tech: 'Legato' });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startNote, props.ensureCtx]);

  const blowStart = useCallback((vel?: number) => {
    const cfg = cfgRef.current;
    const v = vel ?? Math.max(0.2, cfg.breath / 100) * (0.55 + V_DYNAMICS[dynIdxRef.current].vel * 0.6);
    startNote(currentWritten(), Math.min(1, v), { tech: cfg.staccato ? 'Staccato' : 'Anblasen' });
    if (cfg.staccato) timersRef.current.push(window.setTimeout(() => stopNote(), 190));
  }, [startNote, stopNote, currentWritten]);
  const dynIdxRef = useRef(dynIdx); dynIdxRef.current = dynIdx;

  const easyPress = useCallback((midi: number) => {
    const f = trumpetFingering(midi);
    setValves(f.valves);
    setHarmonic(f.harmonic);
    cfgRef.current = { ...cfgRef.current, valves: f.valves, harmonic: f.harmonic };
    startNote(midi, Math.min(1, Math.max(0.25, cfgRef.current.breath / 100)), { tech: 'Einfach-Modus' });
  }, [startNote]);

  const startListen = useCallback(() => {
    stopTimers();
    learnRef.current.active = false;
    stopNote();
    setMode('song'); cfgRef.current = { ...cfgRef.current, mode: 'song' };
    setPlayState('listen');
    setFeedback('');
    const cfg = cfgRef.current;
    const sg = TRUMPET_SONGS[cfg.songIdx];
    const secPerBeat = 60 / (sg.bpm * cfg.tempo);
    let acc = 0;
    sg.notes.forEach((n, i) => {
      const startBeat = acc; acc += n.dur;
      const swingDelay = sg.swing && Math.round(startBeat * 2) % 2 === 1 ? secPerBeat / 6 : 0;
      timersRef.current.push(window.setTimeout(() => {
        setPos(i);
        if (n.midi === 0) { stopNote(); return; }
        const f = trumpetFingering(n.midi);
        setValves(f.valves); setHarmonic(f.harmonic);
        cfgRef.current = { ...cfgRef.current, valves: f.valves, harmonic: f.harmonic };
        startNote(n.midi, n.midi >= 88 ? 1 : 0.9, { user: false, durSec: Math.max(0.12, n.dur * secPerBeat * 0.92) });
      }, (startBeat * secPerBeat + swingDelay) * 1000));
    });
    timersRef.current.push(window.setTimeout(() => {
      setPos(-1); stopNote();
      if (cfgRef.current.loopSong) startListenRef.current();
      else setPlayState('idle');
    }, acc * secPerBeat * 1000 + 450));
  }, [startNote, stopNote, stopTimers]);
  const startListenRef = useRef(startListen); startListenRef.current = startListen;

  const startLearn = useCallback(() => {
    stopTimers();
    stopNote();
    setMode('song'); cfgRef.current = { ...cfgRef.current, mode: 'song' };
    setPlayState('learn');
    setScore(0); setCombo(0); setErrors(0);
    setFeedback('Greife den markierten Ton (Ventile leuchten) und blase an – oder tippe ihn in der Notenleiste.');
    let idx = 0;
    const sg = TRUMPET_SONGS[cfgRef.current.songIdx];
    while (idx < sg.notes.length && sg.notes[idx].midi === 0) idx += 1;
    learnRef.current = { active: true, idx, lastAt: 0, lastStart: 0 };
    setPos(idx);
    props.ensureCtx();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stopNote, stopTimers, props.ensureCtx]);
  const startLearnRef = useRef(startLearn); startLearnRef.current = startLearn;

  const fanfare = useCallback(() => {
    stopTimers();
    const roots = [60, 65, 67, 62];
    const root = roots[Math.floor(Math.random() * roots.length)];
    const arp = [0, 4, 7, 12, 7, 12, 16, 19, 16, 12, 7, 12, 24];
    const rhythm = [0.5, 0.5, 0.5, 1, 0.5, 0.5, 0.5, 1.5, 0.5, 0.5, 0.5, 0.5, 2];
    const secPerBeat = 60 / cfgRef.current.bpm;
    let acc = 0;
    setMode('free'); cfgRef.current = { ...cfgRef.current, mode: 'free' };
    setFeedback(`Fanfaren-Generator in ${NOTE_NAMES[root % 12]}-Dur – da-da-daaa! 🎺`);
    arp.forEach((iv, i) => {
      const midi = root + iv;
      const startBeat = acc; acc += rhythm[i];
      timersRef.current.push(window.setTimeout(() => {
        const f = trumpetFingering(midi);
        setValves(f.valves); setHarmonic(f.harmonic);
        cfgRef.current = { ...cfgRef.current, valves: f.valves, harmonic: f.harmonic };
        startNote(midi, 0.95, { user: false, durSec: Math.max(0.14, rhythm[i] * secPerBeat * 0.92) });
        const note: TrumpetLiveNote = {
          id: idRef.current++, midi, start: cursorRef.current, dur: rhythm[i],
          valves: valveLabel(f.valves), harmonic: f.harmonic,
        };
        cursorRef.current += rhythm[i];
        liveRef.current = [...liveRef.current.slice(-255), note];
        setLiveNotes(liveRef.current);
        props.onLive(liveRef.current);
      }, startBeat * secPerBeat * 1000));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startNote, stopTimers, props.onLive]);

  /* Backing */
  useEffect(() => {
    if (!props.active || backing === 'aus') return;
    const ctx = props.ensureCtx();
    let beat = 0;
    const mix = { Kick: 88, Snare: 85, HiHat: 78, Toms: 80, Becken: 72, Percussion: 78 };
    const tun = { kick: 0, snare: 0, toms: 0 };
    const playBeat = () => {
      const dest = props.getDest();
      const bar = Math.floor(beat / 4);
      const inBar = beat % 4;
      const secPerBeat = 60 / cfgRef.current.bpm;
      const chordTone = (root: number, ivs: number[], vel = 0.4, dur = 1.8, inst: Instrument = 'Grand Piano') => {
        ivs.forEach((iv) => startTone(ctx, dest, root + iv, vel, inst, ctx.currentTime, secPerBeat * dur));
      };
      if (backing === 'fanfare') {
        const roots = [48, 53, 55, 48];
        if (inBar === 0) chordTone(roots[bar % 4], [0, 4, 7, 12], 0.5, 3.6);
        playKitSound(ctx, dest, inBar % 2 === 0 ? 'kick' : 'snare', 0.85, ctx.currentTime, 'Studio', mix, tun);
        if (inBar === 0 && bar % 4 === 0) playKitSound(ctx, dest, 'crash1', 0.6, ctx.currentTime, 'Studio', mix, tun);
      } else if (backing === 'jazz') {
        const prog = [[50, [0, 3, 7, 10]], [43, [0, 4, 7, 11]], [48, [0, 4, 7, 11]], [45, [0, 3, 7, 10]]] as [number, number[]][];
        const [root, ivs] = prog[bar % 4];
        if (inBar === 0 || inBar === 2) chordTone(root, ivs, 0.38, 1.7, 'E-Piano');
        startTone(ctx, dest, root - 12 + [0, 7, 9, 11][inBar], 0.55, 'Synth', ctx.currentTime, secPerBeat * 0.85);
        playKitSound(ctx, dest, 'ride', 0.55, ctx.currentTime, 'Jazz', mix, tun);
        if (inBar === 1 || inBar === 3) playKitSound(ctx, dest, 'pedal', 0.7, ctx.currentTime, 'Jazz', mix, tun);
      } else if (backing === 'blues') {
        const roots = [45, 45, 45, 45, 50, 50, 45, 45, 52, 50, 45, 52];
        const root = roots[bar % 12];
        if (inBar === 0) chordTone(root, [0, 4, 7, 10], 0.42, 3.4);
        startTone(ctx, dest, root - 12 + [0, 4, 7, 9][inBar], 0.55, 'Synth', ctx.currentTime, secPerBeat * 0.8);
        playKitSound(ctx, dest, 'hihat', 0.6, ctx.currentTime, 'Studio', mix, tun);
        if (inBar === 1 || inBar === 3) playKitSound(ctx, dest, 'snare', 0.8, ctx.currentTime, 'Studio', mix, tun);
      } else if (backing === 'mariachi') {
        const roots = [50, 55, 57, 50];
        chordTone(roots[bar % 4] + 12, [0], 0.4, 0.45, 'Streicher');
        chordTone(roots[bar % 4], [0, 4, 7], 0.36, 0.5, 'Grand Piano');
        playKitSound(ctx, dest, inBar % 2 === 0 ? 'kick' : 'shaker', 0.7, ctx.currentTime, 'Studio', mix, tun);
      } else {
        const prog = [[48, [0, 4, 7]], [53, [0, 4, 7]], [55, [0, 4, 7]], [48, [0, 4, 7]]] as [number, number[]][];
        const [root, ivs] = prog[bar % 4];
        if (inBar === 0) chordTone(root, ivs, 0.46, 3.8, 'Streicher');
        if (inBar === 0) startTone(ctx, dest, root - 12, 0.6, 'Synth', ctx.currentTime, secPerBeat * 3.6);
        if (inBar === 0 && bar % 2 === 0) playKitSound(ctx, dest, 'kick', 0.55, ctx.currentTime, 'Studio', mix, tun);
      }
      beat += 1;
    };
    playBeat();
    const timer = window.setInterval(playBeat, (60 / props.bpm) * 1000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.active, backing, props.bpm]);

  useEffect(() => {
    if (!props.active || !metronome) return;
    const ctx = props.ensureCtx();
    let beat = 0;
    const click = () => {
      const o = ctx.createOscillator(); o.type = 'sine';
      o.frequency.value = beat % 4 === 0 ? 1568 : 1046;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.22, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.07);
      o.connect(g); g.connect(props.getDest());
      o.start(); o.stop(ctx.currentTime + 0.09);
      beat += 1;
    };
    click();
    const timer = window.setInterval(click, (60 / props.bpm) * 1000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.active, metronome, props.bpm]);

  useEffect(() => {
    if (!props.active) {
      stopTimers();
      stopNote();
      learnRef.current.active = false;
      setPlayState((s) => (s === 'listen' || s === 'learn' ? 'idle' : s));
      setBacking('aus');
      setMetronome(false);
    }
  }, [props.active, stopNote, stopTimers]);

  useEffect(() => {
    if (props.clearNonce > 0) {
      liveRef.current = []; setLiveNotes([]); cursorRef.current = 0; props.onLive([]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.clearNonce]);

  const sheetNotes: TrumpetSheetNote[] = useMemo(() => {
    const shift = sheetMode === 'klingend' ? type.transpose : 0;
    if (mode === 'song') {
      let acc = 0;
      return song.notes.map((n, i) => {
        const sn = {
          midi: n.midi === 0 ? 0 : n.midi + shift, start: acc, dur: n.dur, key: `trs${i}`,
          valves: n.midi === 0 ? '' : valveLabel(trumpetFingering(n.midi).valves),
        };
        acc += n.dur;
        return sn;
      });
    }
    return liveNotes.map((n) => ({
      midi: n.midi + shift, start: n.start, dur: n.dur, key: `trl${n.id}`, valves: n.valves,
    }));
  }, [mode, song, liveNotes, sheetMode, type.transpose]);

  const bar = mode === 'song'
    ? Math.floor((sheetNotes[Math.max(0, pos)]?.start ?? 0) / 4) + 1
    : liveNotes.length ? Math.floor(Math.max(...liveNotes.map((n) => n.start)) / 4) + 1 : 1;
  useEffect(() => {
    props.onHead(
      mode === 'free' ? 'TROMPETE' : song.title,
      mode === 'free'
        ? `${type.label} · ${mute.label} – Ventile greifen, anblasen, Notation füllt sich live.`
        : `${song.composer} · ${song.style} · ${song.level} · ${song.bpm} BPM · ${song.keyLabel}`,
      bar,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, song, type.label, mute.label, bar]);

  /* Tastatur */
  const handlersRef = useRef({ applyValvesHarmonic, blowStart, stopNote, startNote, currentWritten });
  handlersRef.current = { applyValvesHarmonic, blowStart, stopNote, startNote, currentWritten };
  useEffect(() => {
    if (!props.active) return;
    const valveOf = (k: string) => (k === 'j' || k === '1' ? 0 : k === 'k' || k === '2' ? 1 : k === 'l' || k === '3' ? 2 : -1);
    const down = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT' || (e.target as HTMLElement)?.tagName === 'SELECT'
        || (e.target as HTMLElement)?.tagName === 'TEXTAREA') return;
      if (e.repeat) return;
      const h = handlersRef.current;
      const cfg = cfgRef.current;
      const k = e.key.toLowerCase();
      const vi = valveOf(k);
      if (vi >= 0 && cfg.typeId !== 'natur') {
        const next = [...cfg.valves]; next[vi] = true;
        h.applyValvesHarmonic(next, cfg.harmonic);
        return;
      }
      if (e.code === 'Space') { e.preventDefault(); h.blowStart(); return; }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        const hs = [1, 2, 3, 4, 5, 6, 7, 8];
        const next = hs[Math.min(hs.length - 1, hs.indexOf(cfg.harmonic) + 1)] ?? 4;
        setBreath((b) => Math.min(100, b + 10));
        h.applyValvesHarmonic(cfg.valves, next);
        return;
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        const hs = [1, 2, 3, 4, 5, 6, 7, 8];
        const next = hs[Math.max(0, hs.indexOf(cfg.harmonic) - 1)] ?? 4;
        setBreath((b) => Math.max(15, b - 10));
        h.applyValvesHarmonic(cfg.valves, next);
        return;
      }
      if (k === 't') {
        if (voiceRef.current && blowingRef.current) voiceRef.current.tongue();
        else h.blowStart();
        return;
      }
      if (k === 'g') { setGrowl(true); cfgRef.current = { ...cfgRef.current, growl: true }; voiceRef.current?.setGrowl(true); return; }
      if (k === 'v') { setVibratoOn(true); voiceRef.current?.setVibrato(Math.max(30, cfgRef.current.vibDepth * 2)); return; }
    };
    const up = (e: KeyboardEvent) => {
      const h = handlersRef.current;
      const cfg = cfgRef.current;
      const k = e.key.toLowerCase();
      const vi = valveOf(k);
      if (vi >= 0 && cfg.typeId !== 'natur') {
        const next = [...cfg.valves]; next[vi] = false;
        h.applyValvesHarmonic(next, cfg.harmonic);
        return;
      }
      if (e.code === 'Space') { e.preventDefault(); h.stopNote(); return; }
      if (k === 'g') { setGrowl(false); cfgRef.current = { ...cfgRef.current, growl: false }; voiceRef.current?.setGrowl(false); }
      if (k === 'v') { setVibratoOn(false); voiceRef.current?.setVibrato(cfgRef.current.vibDepth); }
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); };
  }, [props.active]);

  const previewCurrent = () => {
    window.setTimeout(() => {
      startNote(currentWritten(), 0.9, { user: false, durSec: 0.85 });
    }, 40);
  };
  const selectType = (id: TrumpetTypeId) => {
    setTypeId(id);
    cfgRef.current = { ...cfgRef.current, typeId: id };
    if (id === 'natur') { setValves([false, false, false]); cfgRef.current = { ...cfgRef.current, valves: [false, false, false] }; }
    props.ensureCtx();
    setFeedback(id === 'natur'
      ? 'Naturtrompete: keine Ventile – nur Naturtöne über Anblasstärke/Register wählen.'
      : `${trumpetTypeOf(id).label}: ${trumpetTypeOf(id).desc}.`);
    previewCurrent();
  };
  const selectMute = (id: TrumpetMuteId) => {
    setMuteId(id);
    cfgRef.current = { ...cfgRef.current, muteId: id };
    props.ensureCtx();
    setFeedback(`${trumpetMuteOf(id).label}: ${trumpetMuteOf(id).desc}.`);
    previewCurrent();
  };
  const selectSong = (i: number) => {
    stopTimers(); stopNote(); learnRef.current.active = false;
    setSongIdx(i); setMode('song'); setPlayState('idle'); setPos(-1);
    cfgRef.current = { ...cfgRef.current, songIdx: i, mode: 'song' };
    props.setBpm(TRUMPET_SONGS[i].bpm);
    setFeedback(`${TRUMPET_SONGS[i].title} – Anhören oder Nachspielen.`);
    props.ensureCtx();
  };

  const techniqueButton = (label: string, action: () => void, activeState = false, hint?: string) => (
    <button key={label} aria-pressed={activeState} onClick={action}
      className={`${btn} border ${activeState ? 'bg-[var(--amber)] text-black border-[var(--amber)]' : 'bg-[var(--panel2)] border-[var(--line)]'}`}>
      {label}{hint && <span className="mono text-[10px] opacity-75">{hint}</span>}
    </button>
  );
  const ensureBlowing = () => { if (!blowingRef.current) blowStart(); };

  const looperCycle = useCallback(() => {
    const lp = looperRef.current;
    lp.events.forEach((ev) => {
      timersRef.current.push(window.setTimeout(() => {
        const f = trumpetFingering(ev.midi);
        setValves(f.valves); setHarmonic(f.harmonic);
        cfgRef.current = { ...cfgRef.current, valves: f.valves, harmonic: f.harmonic };
        startNote(ev.midi, ev.vel, { user: false, durSec: 0.45 });
      }, ev.t * 1000));
    });
  }, [startNote]);
  const looperButton = () => {
    props.ensureCtx();
    const lp = looperRef.current;
    const secPerBeat = 60 / cfgRef.current.bpm;
    if (lp.state === 'idle') {
      lp.events = []; lp.dur = loopBars * 4 * secPerBeat; lp.startAt = performance.now() / 1000;
      lp.state = 'rec'; setLooperState('rec');
      setFeedback(`Looper nimmt ${loopBars} Takt(e) auf – Fanfare spielen!`);
      lp.timeout = window.setTimeout(() => {
        lp.state = 'play'; setLooperState('play');
        setFeedback('Loop läuft – darüber spielen oder Overdub.');
        looperCycle();
        lp.timer = window.setInterval(looperCycle, lp.dur * 1000);
      }, lp.dur * 1000);
    } else if (lp.state === 'rec') {
      if (lp.timeout) window.clearTimeout(lp.timeout);
      lp.dur = Math.max(0.6, performance.now() / 1000 - lp.startAt);
      lp.state = 'play'; setLooperState('play');
      looperCycle();
      lp.timer = window.setInterval(looperCycle, lp.dur * 1000);
    } else if (lp.state === 'play') {
      lp.state = 'overdub'; lp.startAt = performance.now() / 1000;
      setLooperState('overdub'); setFeedback('Overdub: neue Schicht wird aufgenommen.');
    } else {
      lp.state = 'play'; setLooperState('play'); setFeedback('Overdub fertig – Loop spielt weiter.');
    }
  };
  const looperStop = () => {
    const lp = looperRef.current;
    if (lp.timer) window.clearInterval(lp.timer);
    if (lp.timeout) window.clearTimeout(lp.timeout);
    lp.timer = null; lp.timeout = null; lp.state = 'idle';
    setLooperState('idle'); stopNote();
  };

  const expectedNote = mode === 'song' && playState === 'learn' ? song.notes[pos] : undefined;
  const expectedValves = expectedNote && expectedNote.midi > 0 ? trumpetFingering(expectedNote.midi).valves : null;
  const donePct = song.notes.length ? Math.round((Math.max(0, pos) / song.notes.length) * 100) : 0;
  const scalePcs = scaleType === 'blues' ? [0, 3, 5, 6, 7, 10] : [0, 3, 5, 7, 10];
  const inScale = (midi: number) => scalePcs.includes(((midi - scaleRoot) % 12 + 12) % 12);
  const dynLabel = V_DYNAMICS[dynIdx].label;

  return (
    <>
      {/* ===== TROMPETE XXL Hero: sofort sichtbar & spielbar ===== */}
      <section className="mt-4 rounded-3xl border-2 border-[var(--amber)] bg-gradient-to-b from-[#2a1c05] to-[var(--panel)] p-3 sm:p-5 shadow-[0_0_36px_rgba(255,176,32,.35)]" aria-label="Trompete spielen">
        <div className="flex flex-wrap items-end gap-x-4 gap-y-1">
          <h2 className="font-black tracking-wide text-3xl sm:text-5xl text-[var(--amber)]">🎺 TROMPETE</h2>
          <p className="mono text-sm sm:text-base font-bold pb-1">
            {noteName(written)} gegriffen → <span className="text-[var(--amber)]">{noteName(sounding)} klingend</span>
            <span className="text-[var(--muted)]"> · Griff {valveLabel(valves)} · {type.label} · {mute.label}</span>
          </p>
        </div>
        <svg viewBox="0 0 900 250" className="w-full h-auto block mt-1" role="img" aria-label="Große goldene Trompete">
          <defs>
            <linearGradient id="trhero-gold" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fff3c4" /><stop offset="45%" stopColor="#f4c95d" />
              <stop offset="75%" stopColor="#d99a26" /><stop offset="100%" stopColor="#7a4a08" />
            </linearGradient>
            <radialGradient id="trhero-bell" cx="0.5" cy="0.5" r="0.55">
              <stop offset="0%" stopColor={blowing ? '#fff3c4' : '#f7d774'} />
              <stop offset="60%" stopColor="#d99a26" /><stop offset="100%" stopColor="#6e4306" />
            </radialGradient>
          </defs>
          <ellipse cx={828} cy={118} rx={blowing ? 120 : 92} ry={blowing ? 120 : 92} fill="#ffb020" opacity={blowing ? 0.36 : 0.14} />
          <path d="M16,104 L78,110 L78,128 L16,134 Q4,119 16,104 Z" fill="#e8e8ec" stroke="#5c5142" strokeWidth={2} />
          <rect x={76} y={111} width={300} height={15} rx={7} fill="url(#trhero-gold)" stroke="#6e4306" strokeWidth={2} />
          <rect x={360} y={108} width={330} height={21} rx={10} fill="url(#trhero-gold)" stroke="#6e4306" strokeWidth={2} />
          <rect x={118} y={184} width={480} height={15} rx={7} fill="url(#trhero-gold)" stroke="#6e4306" strokeWidth={2} />
          <path d="M118,191 Q72,191 72,162 Q72,134 116,132" fill="none" stroke="#d99a26" strokeWidth={15} strokeLinecap="round" />
          <path d="M598,191 Q652,191 652,158" fill="none" stroke="#d99a26" strokeWidth={15} strokeLinecap="round" />
          {[0, 1, 2].map((i) => {
            const x = 392 + i * 86;
            const pressed = valves[i];
            return (
              <g key={i} role="button" aria-label={`Ventil ${i + 1} ${pressed ? 'gedrückt' : 'offen'}`} style={{ cursor: 'pointer' }}
                onPointerDown={(e) => {
                  e.preventDefault();
                  if (typeId === 'natur') { setFeedback('Naturtrompete hat keine Ventile – Naturton wählen!'); return; }
                  const next = [...cfgRef.current.valves]; next[i] = !next[i];
                  applyValvesHarmonic(next, cfgRef.current.harmonic);
                }}>
                <rect x={x} y={82} width={70} height={142} rx={15} fill="#8a5f10" stroke={pressed ? '#fff3c4' : '#5c3d05'} strokeWidth={pressed ? 4 : 2.5} />
                <rect x={x + 7} y={90} width={56} height={126} rx={11} fill="url(#trhero-gold)" />
                <rect x={x + 28} y={pressed ? 58 : 36} width={15} height={pressed ? 30 : 52} fill="#e8e8ec" stroke="#5c5142" />
                <ellipse cx={x + 35} cy={pressed ? 54 : 32} rx={33} ry={16} fill={pressed ? '#ffb020' : '#e8e8ec'} stroke="#5c5142" strokeWidth={2.5} />
                <text x={x + 35} y={(pressed ? 54 : 32) + 6} textAnchor="middle" fontSize={17} fontWeight={900} fill="#5c3d05">{i + 1}</text>
                <text x={x + 35} y={242} textAnchor="middle" fontSize={14} fontWeight={800} fill="#f4c95d">{['J · 1', 'K · 2', 'L · 3'][i]}</text>
              </g>
            );
          })}
          <path d="M682,102 Q792,74 828,8 L828,228 Q792,164 682,136 Z" fill="url(#trhero-bell)" stroke="#6e4306" strokeWidth={3} />
          <ellipse cx={828} cy={118} rx={32} ry={110} fill={blowing ? '#3a2403' : '#241703'} stroke="#ffe9a8" strokeWidth={5} />
          <ellipse cx={828} cy={118} rx={18} ry={82} fill={blowing ? '#ffb020' : '#120b02'} opacity={blowing ? 0.8 : 1} />
        </svg>
        <div className="grid gap-2 sm:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] mt-1">
          <button aria-pressed={blowing}
            className={`rounded-2xl font-black text-xl sm:text-2xl py-4 touch-none select-none transition active:scale-[0.98] ${blowing
              ? 'bg-white text-[#7a4a08] shadow-[0_0_34px_rgba(255,176,32,.85)]'
              : 'bg-gradient-to-b from-[#ffe9a8] via-[var(--amber)] to-[var(--orange)] text-black shadow-[0_10px_28px_rgba(255,150,20,.45)]'}`}
            onPointerDown={(e) => { e.preventDefault(); blowStart(); }}
            onPointerUp={() => stopNote()} onPointerLeave={() => stopNote()} onPointerCancel={() => stopNote()}
            onContextMenu={(e) => e.preventDefault()}>
            🎺 {blowing ? 'BLÄST …' : 'ANBLASEN halten'}
            <span className="block text-xs font-bold opacity-75 mt-0.5">oder Leertaste · Ventile J K L / 1 2 3</span>
          </button>
          <div className="grid grid-cols-4 gap-1.5" role="group" aria-label="Schnell-Noten">
            {[72, 74, 76, 77, 79, 81, 83, 84].map((midi) => (
              <button key={midi} aria-label={`Note ${noteName(midi)} spielen`}
                className="rounded-xl border border-[var(--line)] bg-[var(--panel2)] py-2.5 font-black touch-none select-none transition active:scale-95 active:bg-[var(--amber)] active:text-black"
                onPointerDown={(e) => { e.preventDefault(); easyPress(midi); }}
                onPointerUp={() => stopNote()} onPointerLeave={() => stopNote()} onPointerCancel={() => stopNote()}
                onContextMenu={(e) => e.preventDefault()}>
                {noteName(midi)}
                <span className="block mono text-[10px] font-bold text-[var(--amber)]">Griff {valveLabel(trumpetFingering(midi).valves)}</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* ===== Alle Tracks / Freemode ===== */}
      <section className="mt-4">
        <div className="flex items-center gap-2 mb-2 flex-wrap">
          <ListMusic size={18} className="text-[var(--amber)]" />
          <h2 className="font-bold text-lg">Alle Trompeten-Tracks ({TRUMPET_SONGS.length}) – inkl. „Aus den blauen Bergen kommen wir“</h2>
          <button className={`${btn} ml-auto ${mode === 'free' ? 'bg-[var(--amber)] text-black' : 'bg-[var(--panel2)] border border-[var(--line)]'}`}
            onClick={() => { stopTimers(); learnRef.current.active = false; stopNote(); setMode('free'); cfgRef.current = { ...cfgRef.current, mode: 'free' }; setPlayState('idle'); setPos(-1); }}>
            <Sparkles size={15} /> Freemode
          </button>
          <button className={`${btn} bg-gradient-to-r from-[var(--amber)] to-[var(--orange)] text-black`} onClick={fanfare}>
            🎺 Fanfaren-Generator
          </button>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-2 pb-2">
          {TRUMPET_SONGS.map((s, i) => (
            <button key={s.id} onClick={() => selectSong(i)}
              className={`min-w-0 w-full text-left rounded-xl border p-3 transition active:scale-[0.98] ${mode === 'song' && songIdx === i
                ? 'border-[var(--amber)] bg-[#2a1c05]' : 'border-[var(--line)] bg-[var(--panel)] hover:border-[#4a4a54]'}`}>
              <div className="mono text-[11px] text-[var(--muted)]">#{i + 1} · {s.bpm} BPM · {s.keyLabel}</div>
              <div className="font-bold leading-snug mt-0.5 [overflow-wrap:anywhere]">{s.title}</div>
              <div className="text-xs text-[var(--muted)] [overflow-wrap:anywhere]">{s.composer} · {s.style}</div>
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
      <section className={`${panel} mt-2 p-3 sm:p-4`}>
        <div className="flex flex-wrap items-center gap-2 mb-3">
          <Music size={18} className="text-[var(--amber)]" />
          <h2 className="font-bold">Notenblatt</h2>
          <span className="text-xs text-[var(--muted)]">
            {sheetMode === 'gegriffen' ? `gegriffen (klingt ${type.transpose > 0 ? '+' : ''}${type.transpose} Halbtöne)` : 'klingend'} · Ventilgriffe über den Noten
          </span>
          <div className="flex rounded-lg overflow-hidden border border-[var(--line)]" role="group" aria-label="Notenblatt gegriffen oder klingend">
            {(['gegriffen', 'klingend'] as const).map((m) => (
              <button key={m} aria-pressed={sheetMode === m} onClick={() => setSheetMode(m)}
                className={`px-2.5 py-1.5 text-xs font-bold capitalize ${sheetMode === m ? 'bg-[var(--amber)] text-black' : 'bg-[var(--panel2)]'}`}>
                {m}
              </button>
            ))}
          </div>
          {mode === 'song' ? (
            <>
              <button className={`${btn} bg-[var(--orange)] text-black ml-auto`} onClick={startListen}>
                <Play size={15} /> Anhören
              </button>
              <button className={`${btn} bg-[var(--red)] text-white`} onClick={startLearn}>
                <Music4 size={15} /> Nachspielen
              </button>
              {(playState === 'listen' || playState === 'learn') && (
                <button className={`${btn} bg-[var(--panel2)] border border-[var(--line)]`}
                  onClick={() => { stopTimers(); learnRef.current.active = false; stopNote(); setPlayState('idle'); setPos(-1); }}>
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
                  className="bg-[var(--panel2)] border border-[var(--line)] rounded-lg px-2 py-1.5 font-semibold" aria-label="Quantisierung">
                  <option value="aus">Aus</option>
                  <option value="1/4">1/4</option>
                  <option value="1/8">1/8</option>
                  <option value="1/16">1/16</option>
                  <option value="swing">Swing (Jazz)</option>
                </select>
              </label>
              <button className={`${btn} bg-[var(--panel2)] border border-[var(--line)]`}
                onClick={() => { liveRef.current = []; setLiveNotes([]); cursorRef.current = 0; props.onLive([]); }}>
                <RotateCcw size={15} /> Blatt leeren
              </button>
            </>
          )}
        </div>
        <TrumpetSheet notes={sheetNotes} dynamic={dynLabel}
          currentKey={mode === 'song' && playState === 'listen' && pos >= 0 ? `trs${pos}` : null}
          expectedKey={mode === 'song' && playState === 'learn' && pos >= 0 ? `trs${pos}` : null} />
        {(playState === 'learn' || playState === 'learnDone') && mode === 'song' && (
          <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2">
            <div className="flex items-center gap-2 flex-1 min-w-[160px]">
              <div className="h-2.5 flex-1 rounded-full bg-black/60 overflow-hidden border border-[var(--line)]">
                <div className="h-full bg-gradient-to-r from-[var(--amber)] to-[var(--red)] transition-all" style={{ width: `${donePct}%` }} />
              </div>
              <span className="mono text-sm font-bold">{donePct}%</span>
            </div>
            <span className="mono text-sm">Punkte <b className="text-[var(--amber)]">{score}</b></span>
            <span className="mono text-sm">Combo <b className="text-[var(--orange)]">×{combo}</b></span>
            <span className="mono text-sm">Fehler <b className="text-[var(--red)]">{errors}</b></span>
            {expectedNote && expectedNote.midi > 0 && (
              <span className="text-sm">Nächste Note: <b className="text-[var(--amber)]">
                {noteName(expectedNote.midi)} · Griff {valveLabel(trumpetFingering(expectedNote.midi).valves)} · Naturton {trumpetFingering(expectedNote.midi).harmonic}
              </b></span>
            )}
            {playState === 'learnDone' && (
              <button className={`${btn} bg-[var(--red)] text-white`} onClick={startLearn}>Nochmal</button>
            )}
          </div>
        )}
        {feedback && <p className="mt-2 text-sm font-semibold text-[var(--amber)]" role="status">{feedback}</p>}
      </section>

      {/* ===== Typ / Dämpfer / Dynamik ===== */}
      <section className="mt-4 flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Trompeten-Typ">
          {TRUMPET_TYPES.map((t) => (
            <button key={t.id} aria-pressed={typeId === t.id} onClick={() => selectType(t.id)}
              className={`px-3 py-2 rounded-lg font-semibold text-sm transition active:scale-95 ${typeId === t.id
                ? 'bg-[var(--amber)] text-black' : 'bg-[var(--panel)] border border-[var(--line)] hover:border-[#4a4a54]'}`}>
              {t.label} <span className="text-[11px] opacity-75">{t.desc}</span>
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-1.5 sm:ml-auto" role="group" aria-label="Dynamik">
          <span className="text-xs uppercase tracking-wider text-[var(--muted)] font-semibold">Dynamik</span>
          {V_DYNAMICS.map((d, i) => (
            <button key={d.label} aria-pressed={dynIdx === i}
              onClick={() => { setDynIdx(i); dynIdxRef.current = i; voiceRef.current?.setLevel(d.vel); }}
              className={`px-2.5 py-1.5 rounded-md text-sm font-bold italic ${dynIdx === i ? 'bg-[var(--amber)] text-black' : 'bg-[var(--panel)] border border-[var(--line)]'}`}>
              {d.label}
            </button>
          ))}
        </div>
      </section>
      <section className="mt-2 flex flex-wrap items-center gap-1.5" role="group" aria-label="Dämpfer wählen">
        <span className="text-xs uppercase tracking-wider text-[var(--muted)] font-bold">Dämpfer</span>
        {TRUMPET_MUTES.map((m) => (
          <button key={m.id} aria-pressed={muteId === m.id} onClick={() => selectMute(m.id)}
            className={`px-3 py-2 rounded-lg font-semibold text-sm transition active:scale-95 ${muteId === m.id
              ? 'bg-white text-[#7a4a08]' : 'bg-[var(--panel)] border border-[var(--line)] hover:border-[#4a4a54]'}`}>
            {m.label} <span className="text-[11px] opacity-75">{m.desc}</span>
          </button>
        ))}
        {(muteId === 'harmon' || muteId === 'plunger') && (
          <label className="flex items-center gap-2 text-sm ml-1">
            <span className="font-semibold">✋ Hand {hand < 33 ? 'zu (wah)' : hand > 70 ? 'offen (wah!)' : 'halb'}</span>
            <input type="range" min={0} max={100} value={hand} className="w-32" aria-label="Hand öffnen oder schließen"
              onChange={(e) => {
                const v = parseInt(e.target.value, 10);
                setHand(v); cfgRef.current = { ...cfgRef.current, hand: v };
                voiceRef.current?.setHand(v / 100);
              }} />
          </label>
        )}
      </section>

      {/* ===== Trompete XXL ===== */}
      <section className={`${panel} mt-3 p-3 sm:p-4`} aria-label="Goldene Trompete">
        <div className="flex flex-wrap items-center gap-2 mb-1">
          <Sparkles size={18} className="text-[var(--amber)]" />
          <h2 className="font-bold">{type.label}</h2>
          <span className="mono text-xs sm:text-sm text-[var(--lcd)] bg-black rounded-lg px-3 py-1.5 border border-[#4a3205]">
            {type.label.toUpperCase()} · GRIFF {valveLabel(valves)} · NATURTON {harmonic} · {noteName(written)} → KLINGT {noteName(sounding)} · {mute.label.toUpperCase()} · {Math.round(props.bpm)} BPM
          </span>
          <button className={`${btn} bg-[var(--panel2)] border border-[var(--line)] ml-auto`} onClick={() => setShowFingering(true)}>
            <BookOpen size={15} /> Grifftabelle
          </button>
        </div>
        <p className="text-sm text-[var(--muted)] mb-2">
          Ventile antippen (oder <b className="mono text-[var(--amber)]">J K L</b> / <b className="mono text-[var(--amber)]">1 2 3</b> halten), Naturton/Register wählen, dann ANBLASEN halten
          (<b className="mono text-[var(--amber)]">Leertaste</b>). Auf der Trompete ziehen ↑↓ = Anblasstärke. Griffwechsel beim Blasen = Legato.
        </p>
        <div className="relative select-none touch-none rounded-2xl overflow-hidden"
          style={{ background: 'radial-gradient(ellipse at 62% 42%, rgba(255,176,32,.22), rgba(0,0,0,.55) 62%)' }}
          onPointerMove={(e) => {
            if (e.buttons === 0) return;
            const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
            const v = Math.round(Math.min(100, Math.max(12, (1 - (e.clientY - r.top) / r.height) * 100)));
            setBreath(v); cfgRef.current = { ...cfgRef.current, breath: v };
            voiceRef.current?.setLevel(Math.max(0.15, v / 100));
            if (muteId === 'harmon' || muteId === 'plunger') {
              const hv = Math.round(Math.min(100, Math.max(0, ((e.clientX - r.left) / r.width) * 100)));
              setHand(hv); cfgRef.current = { ...cfgRef.current, hand: hv };
              voiceRef.current?.setHand(hv / 100);
            }
          }}>
          <svg viewBox="0 0 980 380" className="w-full h-auto block" role="img" aria-label="Große goldene Trompete mit drei Ventilen">
            <defs>
              <linearGradient id="trgold" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#ffe9a8" />
                <stop offset="35%" stopColor="#f4c95d" />
                <stop offset="62%" stopColor="#c98a1e" />
                <stop offset="100%" stopColor="#7a4d08" />
              </linearGradient>
              <radialGradient id="trbell" cx="42%" cy="42%" r="72%">
                <stop offset="0%" stopColor={blowing ? '#fff3c4' : '#f7d774'} />
                <stop offset="55%" stopColor="#d99a26" />
                <stop offset="100%" stopColor="#6e4306" />
              </radialGradient>
              <linearGradient id="trsilver" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="55%" stopColor="#c8ccd2" />
                <stop offset="100%" stopColor="#7d838d" />
              </linearGradient>
            </defs>
            {/* Schallbecher-Glow */}
            <ellipse cx={842} cy={168} rx={blowing ? 150 : 118} ry={blowing ? 150 : 118}
              fill="#ffb020" opacity={blowing ? 0.34 : 0.13} key={bellFx} className={blowing ? 'zen-glow' : ''} />
            {/* Mundstück + Mundrohr */}
            <path d="M28,150 L86,158 L86,178 L28,186 Q14,168 28,150 Z" fill="url(#trsilver)" stroke="#5c5142" strokeWidth={2} />
            <rect x={84} y={160} width={300} height={15} rx={7} fill="url(#trgold)" stroke="#6e4306" strokeWidth={2} />
            {/* Hauptrohr zum Becher */}
            <rect x={372} y={158} width={330} height={19} rx={9} fill="url(#trgold)" stroke="#6e4306" strokeWidth={2} />
            {/* Unteres Rohr + Stimmzug */}
            <rect x={120} y={238} width={470} height={15} rx={7} fill="url(#trgold)" stroke="#6e4306" strokeWidth={2} />
            <path d="M120,245 Q76,245 76,214 Q76,186 118,184" fill="none" stroke="url(#trgold)" strokeWidth={15} strokeLinecap="round" />
            <path d="M590,245 Q646,245 646,214" fill="none" stroke="url(#trgold)" strokeWidth={15} strokeLinecap="round" />
            {/* Wasserklappe */}
            <line x1={150} y1={253} x2={196} y2={282} stroke="#c8ccd2" strokeWidth={5} strokeLinecap="round" />
            <circle cx={200} cy={285} r={8} fill="url(#trsilver)" stroke="#5c5142" strokeWidth={2} />
            <text x={150} y={308} fontSize={13} fill="#a49f96">Wasserklappe</text>
            {/* Fingerring */}
            <circle cx={520} cy={132} r={17} fill="none" stroke="url(#trgold)" strokeWidth={7} />
            {/* Ventilzüge unten */}
            {[0, 1, 2].map((i) => {
              const x = 402 + i * 86;
              return (
                <path key={i} d={`M${x + 14},292 L${x + 14},${322 + (i === 1 ? 14 : 0)} Q${x + 14},${344 + (i === 1 ? 14 : 0)} ${x + 36},${344 + (i === 1 ? 14 : 0)} Q${x + 58},${344 + (i === 1 ? 14 : 0)} ${x + 58},${322 + (i === 1 ? 14 : 0)} L${x + 58},292`}
                  fill="none" stroke="url(#trgold)" strokeWidth={13} strokeLinecap="round" />
              );
            })}
            {/* Ventile */}
            {[0, 1, 2].map((i) => {
              const x = 402 + i * 86;
              const pressed = valves[i];
              const expected = expectedValves?.[i];
              const btnY = pressed ? 86 : 62;
              return (
                <g key={i} onPointerDown={(e) => {
                  e.preventDefault();
                  if (typeId === 'natur') { setFeedback('Naturtrompete hat keine Ventile – Register/Naturton wählen!'); return; }
                  const next = [...cfgRef.current.valves]; next[i] = !next[i];
                  applyValvesHarmonic(next, cfgRef.current.harmonic);
                }} style={{ cursor: 'pointer' }} role="button" aria-label={`Ventil ${i + 1} ${pressed ? 'gedrückt' : 'offen'}`}>
                  <rect x={x} y={118} width={72} height={176} rx={16}
                    fill={expected && !pressed ? '#5a3a08' : '#8a5f10'} stroke={expected ? '#ffb020' : '#5c3d05'}
                    strokeWidth={expected ? 4 : 2.5} className={expected && !pressed ? 'animate-pulse' : ''} />
                  <rect x={x + 7} y={126} width={58} height={160} rx={12} fill="url(#trgold)" opacity={0.92} />
                  <rect x={x + 28} y={btnY + 16} width={16} height={118 - (pressed ? 24 : 0)} fill="url(#trsilver)" stroke="#5c5142" />
                  <ellipse cx={x + 36} cy={btnY} rx={34} ry={17}
                    fill={pressed ? '#ffb020' : 'url(#trsilver)'} stroke={expected ? '#ff7a1a' : '#5c5142'} strokeWidth={expected ? 4 : 2.5} />
                  <ellipse cx={x + 36} cy={btnY - 3} rx={22} ry={10} fill="#fff8ec" opacity={0.95} />
                  <text x={x + 36} y={btnY + 5} textAnchor="middle" fontSize={17} fontWeight={800} fill="#5c3d05">{i + 1}</text>
                  <text x={x + 36} y={316} textAnchor="middle" fontSize={13} fontWeight={700} fill="#f4c95d">
                    {['J · 1', 'K · 2', 'L · 3'][i]}
                  </text>
                </g>
              );
            })}
            {/* Schallbecher */}
            <g className={blowing ? 'cymbal-hit' : ''} style={{ transformOrigin: '842px 168px' }}>
              <path d="M688,150 Q800,118 842,52 L842,284 Q800,218 688,186 Z" fill="url(#trbell)" stroke="#6e4306" strokeWidth={3} />
              <ellipse cx={842} cy={168} rx={34} ry={116} fill={blowing ? '#3a2403' : '#241703'} stroke="#ffe9a8" strokeWidth={5} />
              <ellipse cx={842} cy={168} rx={20} ry={88} fill={blowing ? '#ffb020' : '#120b02'} opacity={blowing ? 0.75 : 1} />
              {muteId === 'straight' && <path d="M842,92 L896,168 L842,244 Q862,168 842,92 Z" fill="#c8ccd2" stroke="#5c5142" strokeWidth={3} />}
              {muteId === 'cup' && <path d="M830,84 Q906,110 906,168 Q906,226 830,252 Q856,168 830,84 Z" fill="#2b2620" stroke="#c8ccd2" strokeWidth={4} />}
              {muteId === 'harmon' && (
                <g>
                  <ellipse cx={866} cy={168} rx={42} ry={72} fill="url(#trsilver)" stroke="#5c5142" strokeWidth={3} />
                  <rect x={900} y={158} width={52} height={20} rx={9} fill="url(#trsilver)" stroke="#5c5142" strokeWidth={2.5} />
                  <text x={866} y={262} textAnchor="middle" fontSize={14} fontWeight={700} fill="#f4c95d">✋ {hand}% offen</text>
                </g>
              )}
              {muteId === 'plunger' && <path d="M836,96 Q922,120 922,168 Q922,216 836,240 Q864,168 836,96 Z" fill="#e8321e" stroke="#7a1408" strokeWidth={3} />}
              {muteId === 'bucket' && <rect x={824} y={78} width={76} height={180} rx={26} fill="#3a3a44" stroke="#c8ccd2" strokeWidth={4} />}
              {muteId === 'uebe' && <ellipse cx={850} cy={168} rx={26} ry={58} fill="#17171c" stroke="#8a7d66" strokeWidth={4} />}
            </g>
            <text x={842} y={330} textAnchor="middle" fontSize={14} fontWeight={700} fill="#f4c95d">
              {muteId === 'offen' ? 'Schallbecher offen' : mute.label}
            </text>
            <text x={52} y={130} fontSize={13} fill="#a49f96">Mundstück</text>
            <text x={488} y={44} textAnchor="middle" fontSize={15} fontWeight={700} fill="#f4c95d">
              Griff {valveLabel(valves)} · Naturton {harmonic} ({noteName(TRUMPET_HARMONICS.find((h) => h.n === harmonic)?.midi ?? 72)})
            </text>
          </svg>
        </div>

        {/* Ventile groß + Register + Anblasen */}
        <div className="mt-3 grid gap-3 lg:grid-cols-[minmax(0,5fr)_minmax(0,4fr)_minmax(0,3fr)]">
          <div>
            <div className="text-xs uppercase tracking-wider text-[var(--muted)] font-bold mb-1.5">
              Ventile {typeId === 'natur' ? '(Naturtrompete: keine)' : 'antippen = umschalten'}
            </div>
            <div className="grid grid-cols-3 gap-2">
              {[0, 1, 2].map((i) => (
                <button key={i} aria-pressed={valves[i]} aria-label={`Ventil ${i + 1}`}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    if (typeId === 'natur') { setFeedback('Naturtrompete hat keine Ventile – nur Naturtöne!'); return; }
                    const next = [...cfgRef.current.valves]; next[i] = !next[i];
                    applyValvesHarmonic(next, cfgRef.current.harmonic);
                  }}
                  className={`rounded-2xl border-2 py-3 font-black text-xl transition touch-none select-none ${valves[i]
                    ? 'bg-gradient-to-b from-[#ffe9a8] to-[var(--amber)] text-black border-white translate-y-1 shadow-[0_0_22px_rgba(255,176,32,.65)]'
                    : expectedValves?.[i]
                      ? 'bg-[#2a1c05] text-[var(--amber)] border-[var(--orange)] animate-pulse'
                      : 'bg-[var(--panel2)] text-[var(--ink)] border-[var(--line)]'}`}>
                  {i + 1}
                  <span className="block text-[11px] font-bold opacity-75">{['J', 'K', 'L'][i]} · {valves[i] ? 'gedrückt' : 'offen'}</span>
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-1.5 mt-2" role="group" aria-label="Ventilkombinationen">
              {['', '2', '1', '12', '23', '13', '123'].map((k) => (
                <button key={k || '0'} aria-pressed={valvesKey(valves) === k}
                  onClick={() => {
                    if (typeId === 'natur') { setFeedback('Naturtrompete: keine Ventile.'); return; }
                    applyValvesHarmonic(valvesFromKey(k), cfgRef.current.harmonic);
                  }}
                  className={`px-2.5 py-1.5 rounded-md mono text-xs font-bold ${valvesKey(valves) === k
                    ? 'bg-[var(--amber)] text-black' : 'bg-[var(--panel2)] border border-[var(--line)]'}`}>
                  {k || '0'} <span className="opacity-70">-{VALVE_LOWERING[k]} HT</span>
                </button>
              ))}
            </div>
          </div>
          <div>
            <div className="text-xs uppercase tracking-wider text-[var(--muted)] font-bold mb-1.5">
              Register / Naturton (Anblasstärke ↑↓)
            </div>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Naturton wählen">
              {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => {
                const h = TRUMPET_HARMONICS.find((x) => x.n === n)!;
                return (
                  <button key={n} aria-pressed={harmonic === n}
                    onClick={() => applyValvesHarmonic(cfgRef.current.valves, n)}
                    className={`px-2.5 py-2 rounded-lg font-bold text-sm transition active:scale-95 ${harmonic === n
                      ? 'bg-[var(--amber)] text-black' : 'bg-[var(--panel2)] border border-[var(--line)]'}`}>
                    {n === 1 ? 'Pedal' : n} <span className="mono text-[11px] opacity-75">{noteName(h.midi)}</span>
                  </button>
                );
              })}
            </div>
            <label className="block text-sm mt-2.5">
              <span className="flex justify-between font-semibold">
                <span>Anblasstärke</span><span className="mono text-[var(--amber)]">{breath}% · {dynLabel}</span>
              </span>
              <input type="range" min={12} max={100} value={breath} className="w-full" aria-label="Anblasstärke"
                onChange={(e) => {
                  const v = parseInt(e.target.value, 10);
                  setBreath(v); cfgRef.current = { ...cfgRef.current, breath: v };
                  voiceRef.current?.setLevel(Math.max(0.15, v / 100));
                }} />
            </label>
            <div className="mono text-sm mt-1">
              {noteName(written)} gegriffen → <b className="text-[var(--amber)]">{noteName(sounding)} klingend</b>
              <span className="text-[var(--muted)]"> · {last}</span>
            </div>
          </div>
          <button aria-pressed={blowing}
            className={`rounded-2xl font-black text-xl sm:text-2xl py-5 touch-none select-none transition active:scale-[0.98] ${blowing
              ? 'bg-white text-[#7a4a08] shadow-[0_0_34px_rgba(255,176,32,.8)]'
              : 'bg-gradient-to-b from-[#ffe9a8] via-[var(--amber)] to-[var(--orange)] text-black shadow-[0_10px_28px_rgba(255,150,20,.4)]'}`}
            onPointerDown={(e) => { e.preventDefault(); (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); blowStart(); }}
            onPointerMove={(e) => {
              if (e.buttons === 0) return;
              const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
              const v = Math.round(Math.min(100, Math.max(12, (1 - (e.clientY - r.top) / Math.max(60, r.height * 2.2)) * 100)));
              setBreath(v); cfgRef.current = { ...cfgRef.current, breath: v };
              voiceRef.current?.setLevel(Math.max(0.15, v / 100));
            }}
            onPointerUp={() => stopNote()}
            onPointerCancel={() => stopNote()}>
            🎺 {blowing ? 'BLÄST …' : 'ANBLASEN'}
            <span className="block text-xs font-bold opacity-75 mt-1">halten · ziehen ↑ = stärker · Leertaste</span>
          </button>
        </div>
      </section>

      {/* ===== Einfach-Modus Notenleiste ===== */}
      <section className={`${panel} mt-4 p-3 sm:p-4`} aria-label="Einfach-Modus Notenleiste">
        <div className="flex flex-wrap items-center gap-2 mb-2">
          <Music4 size={18} className="text-[var(--amber)]" />
          <h2 className="font-bold">Einfach-Modus</h2>
          <span className="text-xs text-[var(--muted)]">Ton halten – Ventile zeigen automatisch den Griff · Zahl = Griff</span>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <button aria-pressed={showScale}
              className={`${btn} border ${showScale ? 'bg-[var(--amber)] text-black border-[var(--amber)]' : 'bg-[var(--panel2)] border-[var(--line)]'}`}
              onClick={() => setShowScale(!showScale)}>
              Impro-Skala
            </button>
            <select value={scaleType} onChange={(e) => setScaleType(e.target.value as typeof scaleType)}
              className="bg-[var(--panel2)] border border-[var(--line)] rounded-lg px-2 py-1.5 font-semibold text-sm" aria-label="Skala">
              <option value="blues">Blues</option>
              <option value="penta">Moll-Pentatonik</option>
            </select>
            <select value={scaleRoot} onChange={(e) => setScaleRoot(parseInt(e.target.value, 10))}
              className="bg-[var(--panel2)] border border-[var(--line)] rounded-lg px-2 py-1.5 font-semibold text-sm" aria-label="Grundton der Skala">
              {[0, 2, 3, 5, 7, 9, 10].map((pc) => <option key={pc} value={pc}>{NOTE_NAMES[pc]}</option>)}
            </select>
          </div>
        </div>
        <div className="overflow-x-auto pb-1">
          <div className="flex gap-1 min-w-[880px]">
            {Array.from({ length: 33 }, (_, i) => 54 + i).map((midi) => {
              const f = trumpetFingering(midi);
              const isCur = blowing && currentRef.current === midi;
              const isExp = expectedNote?.midi === midi;
              const black = isBlack(midi);
              return (
                <button key={midi} aria-label={`Ton ${noteName(midi)} Griff ${valveLabel(f.valves)}`}
                  onPointerDown={(e) => { e.preventDefault(); easyPress(midi); }}
                  onPointerUp={() => stopNote()}
                  onPointerLeave={() => { if (currentRef.current === midi) stopNote(); }}
                  className={`flex-1 min-w-[24px] rounded-lg border py-2.5 px-0.5 touch-none select-none transition ${isCur
                    ? 'bg-[var(--amber)] text-black border-white shadow-[0_0_18px_rgba(255,176,32,.7)]'
                    : isExp
                      ? 'bg-[#2a1c05] text-[var(--amber)] border-[var(--orange)] animate-pulse'
                      : black
                        ? 'bg-[#17171c] text-[var(--muted)] border-[var(--line)]'
                        : 'bg-[var(--panel2)] text-[var(--ink)] border-[var(--line)]'}`}>
                  <span className="block font-bold text-[11px] leading-tight">{noteName(midi)}</span>
                  <span className="mono block text-[10px] opacity-80">{valveLabel(f.valves)}</span>
                  {showScale && inScale(midi) && <span className="block text-[10px] text-[#06d6a0] leading-none">●</span>}
                </button>
              );
            })}
          </div>
        </div>
        <p className="text-xs text-[var(--muted)] mt-1.5">
          ● = {scaleType === 'blues' ? 'Blues-Skala' : 'Pentatonik'} in {NOTE_NAMES[scaleRoot]} – darüber improvisieren, alles passt.
          {typeId === 'natur' && ' Naturtrompete: in der Leiste klingen nur die Naturtöne echt – Register oben wählen.'}
        </p>
      </section>

      {/* ===== Techniken ===== */}
      <section className={`${panel} mt-4 p-3 sm:p-4`} aria-label="Trompeten-Techniken">
        <div className="flex items-center gap-2 mb-2.5 flex-wrap">
          <Zap size={18} className="text-[var(--amber)]" />
          <h2 className="font-bold">Techniken</h2>
          <span className="text-xs text-[var(--muted)]">Zungenstoß, Shake, Growl, Halbventil, Pedal &amp; Screech</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {techniqueButton('Zungenstoß', () => { ensureBlowing(); voiceRef.current?.tongue(); }, false, 'T')}
          {techniqueButton('Doppelzunge (tu-ku)', () => {
            ensureBlowing();
            [0, 110, 220, 330, 440, 550].forEach((ms) => timersRef.current.push(window.setTimeout(() => voiceRef.current?.tongue(), ms)));
            setFeedback('Doppelzunge: tu-ku-tu-ku-tu-ku!');
          })}
          {techniqueButton('Legato', () => { setLegato(!legato); cfgRef.current = { ...cfgRef.current, legato: !legato }; }, legato)}
          {techniqueButton('Staccato', () => { setStaccato(!staccato); cfgRef.current = { ...cfgRef.current, staccato: !staccato }; }, staccato)}
          {techniqueButton('Crescendo <', () => {
            ensureBlowing();
            let v = 26;
            const iv = window.setInterval(() => {
              v += 6;
              setBreath(Math.min(100, v));
              cfgRef.current = { ...cfgRef.current, breath: Math.min(100, v) };
              voiceRef.current?.setLevel(Math.max(0.15, v / 100));
              if (v >= 100) window.clearInterval(iv);
            }, 130);
            setFeedback('Crescendo: immer mehr Luft!');
          })}
          {techniqueButton('Vibrato', () => {
            const next = !vibratoOn; setVibratoOn(next);
            ensureBlowing();
            voiceRef.current?.setVibrato(next ? Math.max(30, vibDepth * 2) : vibDepth);
          }, vibratoOn, 'V')}
          {techniqueButton('Shake / Lip Triller', () => {
            ensureBlowing();
            voiceRef.current?.setVibrato(85, 11);
            setFeedback('Shake! Lippen-Triller wie bei Maynard Ferguson.');
            timersRef.current.push(window.setTimeout(() => voiceRef.current?.setVibrato(vibDepth, 5.4), 1800));
          })}
          {techniqueButton('Growl / Flutterzunge', () => {
            const next = !growl; setGrowl(next);
            cfgRef.current = { ...cfgRef.current, growl: next };
            ensureBlowing();
            voiceRef.current?.setGrowl(next);
          }, growl, 'G')}
          {techniqueButton('Halbventil-Glissando', () => {
            const next = !halfValve; setHalfValve(next);
            cfgRef.current = { ...cfgRef.current, halfValve: next };
            ensureBlowing();
            voiceRef.current?.setHalfValve(next);
            setFeedback(next ? 'Halbventil: Ventile halb gedrückt – es schmiert!' : 'Halbventil aus – wieder sauber.');
          }, halfValve)}
          {techniqueButton('Doit ↗', () => { ensureBlowing(); voiceRef.current?.fallOrDoit(1); timersRef.current.push(window.setTimeout(() => stopNote(), 600)); })}
          {techniqueButton('Fall ↘', () => { ensureBlowing(); voiceRef.current?.fallOrDoit(-1); timersRef.current.push(window.setTimeout(() => stopNote(), 600)); })}
          {techniqueButton('Pedalton tief', () => {
            setHarmonic(1); setValves([false, false, false]);
            cfgRef.current = { ...cfgRef.current, harmonic: 1, valves: [false, false, false] };
            startNote(48, 0.85, { tech: 'Pedalton', durSec: 1.6 });
            setFeedback('Pedalton: tiefstes C, Lippen ganz locker.');
          })}
          {techniqueButton('🔥 High Note / Screech', () => {
            const f = trumpetFingering(91);
            setValves(f.valves); setHarmonic(f.harmonic);
            cfgRef.current = { ...cfgRef.current, valves: f.valves, harmonic: f.harmonic };
            startNote(91, 1, { tech: 'Screech', durSec: 1.4 });
            setFeedback('⚠️ Screech-Alarm (Spaß): In echt bitte Ohren, Nachbarn und Lippen schonen!');
          })}
        </div>
        <label className="block text-sm mt-3 max-w-md">
          <span className="flex justify-between font-semibold">
            <span>Bend / Ansatz ziehen</span><span className="mono text-[var(--amber)]">{bend > 0 ? `+${bend}` : bend} Cent</span>
          </span>
          <input type="range" min={-200} max={200} value={bend} className="w-full" aria-label="Bend in Cent"
            onChange={(e) => {
              const v = parseInt(e.target.value, 10);
              setBend(v);
              if (!blowingRef.current) blowStart();
              voiceRef.current?.bend(v);
            }}
            onPointerUp={() => { setBend(0); voiceRef.current?.bend(0); }} />
        </label>
      </section>

      {/* ===== Klang / Raum / Backing / Looper ===== */}
      <section className={`${panel} mt-4 p-3 sm:p-4`} aria-label="Trompeten-Klang und Begleitung">
        <div className="flex items-center gap-2 mb-3 flex-wrap">
          <AudioLines size={18} className="text-[var(--amber)]" />
          <h2 className="font-bold">Klang, Raum &amp; Begleitung</h2>
          <div className="ml-auto flex flex-wrap gap-1.5" role="group" aria-label="Raum wählen">
            {TRUMPET_ROOMS.map((r) => (
              <button key={r.id} aria-pressed={roomId === r.id}
                onClick={() => { setRoomId(r.id); cfgRef.current = { ...cfgRef.current, roomId: r.id }; props.ensureCtx(); ensureBus(); previewCurrent(); }}
                className={`px-2.5 py-1.5 rounded-md text-xs font-bold ${roomId === r.id ? 'bg-[var(--amber)] text-black' : 'bg-[var(--panel2)] border border-[var(--line)]'}`}>
                {r.label}
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-5 gap-y-3">
          {([
            ['Volume', volume, setVolume, (v: number) => { cfgRef.current = { ...cfgRef.current, volume: v }; ensureBus(); }],
            ['Helligkeit', bright, setBright, (v: number) => { cfgRef.current = { ...cfgRef.current, bright: v }; }],
            ['Atem / Ansatz', breathAmt, setBreathAmt, (v: number) => { cfgRef.current = { ...cfgRef.current, breathAmt: v }; }],
            ['Vibrato', vibDepth, setVibDepth, (v: number) => { cfgRef.current = { ...cfgRef.current, vibDepth: v }; voiceRef.current?.setVibrato(vibratoOn ? Math.max(30, v * 2) : v); }],
          ] as [string, number, (v: number) => void, (v: number) => void][]).map(([label, value, setter, apply]) => (
            <label key={label} className="text-sm">
              <span className="flex justify-between font-semibold">
                <span>{label}</span><span className="mono text-[var(--amber)]">{value}</span>
              </span>
              <input type="range" min={0} max={100} value={value} className="w-full" aria-label={label}
                onChange={(e) => { const v = parseInt(e.target.value, 10); setter(v); apply(v); }} />
            </label>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-1.5 mt-4" role="group" aria-label="Backing wählen">
          <span className="text-xs uppercase tracking-wider text-[var(--muted)] font-bold">Backing</span>
          {([
            ['aus', 'Aus'], ['fanfare', 'Fanfare / Marsch'], ['jazz', 'Jazz Swing II–V–I'],
            ['blues', 'Blues (12 Takte)'], ['mariachi', 'Mariachi'], ['klassik', 'Klassik Orchester'],
          ] as const).map(([id, label]) => (
            <button key={id} aria-pressed={backing === id}
              onClick={() => { setBacking(id); cfgRef.current = { ...cfgRef.current, backing: id }; props.ensureCtx(); }}
              className={`px-3 py-2 rounded-lg font-semibold text-sm transition active:scale-95 ${backing === id
                ? 'bg-[var(--amber)] text-black' : 'bg-[var(--panel2)] border border-[var(--line)]'}`}>
              {label}
            </button>
          ))}
          <button aria-pressed={metronome}
            className={`${btn} border ${metronome ? 'bg-[var(--amber)] text-black border-[var(--amber)]' : 'bg-[var(--panel2)] border-[var(--line)]'}`}
            onClick={() => { props.ensureCtx(); setMetronome(!metronome); }}>
            <Timer size={15} /> Metronom {Math.round(props.bpm)}
          </button>
          <button className={`${btn} bg-[var(--panel2)] border border-[var(--line)]`}
            onClick={() => {
              const data = {
                modus: 'Trompete', typ: type.label, daempfer: mute.label, bpm: props.bpm,
                stueck: mode === 'song' ? song.title : null,
                noten: liveRef.current.map((n) => ({
                  note: noteName(n.midi), midi: n.midi, klingend: noteName(n.midi + type.transpose),
                  griff: n.valves, naturton: n.harmonic, startBeat: n.start, dauerBeats: n.dur,
                })),
              };
              const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
              const a = document.createElement('a');
              a.href = url; a.download = 'trompete.json'; a.click();
              window.setTimeout(() => URL.revokeObjectURL(url), 2000);
              setFeedback('JSON exportiert (Noten, Griffe, Naturtöne, Dämpfer, BPM).');
            }}>
            <Download size={15} /> Export JSON
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-2 mt-3">
          <span className="text-xs uppercase tracking-wider text-[var(--muted)] font-bold">Looper</span>
          <div className="flex rounded-lg overflow-hidden border border-[var(--line)]" role="group" aria-label="Loop-Länge">
            {[1, 2, 4].map((bars) => (
              <button key={bars} aria-pressed={loopBars === bars} onClick={() => setLoopBars(bars)}
                className={`px-3 py-1.5 font-bold text-sm ${loopBars === bars ? 'bg-[var(--amber)] text-black' : 'bg-[var(--panel2)]'}`}>
                {bars} Takt{bars > 1 ? 'e' : ''}
              </button>
            ))}
          </div>
          <button className={`${btn} ${looperState === 'rec' ? 'bg-white text-black' : 'bg-[var(--red)] text-white'} px-5 py-3`}
            onClick={looperButton}>
            <Circle size={16} fill="currentColor" />
            {looperState === 'idle' ? 'Loop aufnehmen' : looperState === 'rec' ? 'Loop starten' : looperState === 'play' ? 'Overdub' : 'Overdub fertig'}
          </button>
          <button className={`${btn} bg-[var(--panel2)] border border-[var(--line)]`} onClick={looperStop}>
            <Square size={15} /> Stopp
          </button>
          <button className={`${btn} bg-[var(--panel2)] border border-[var(--line)]`}
            onClick={() => { looperStop(); looperRef.current.events = []; setFeedback('Loop gelöscht.'); }}>
            <Trash2 size={15} /> Loop löschen
          </button>
          <span className="text-xs text-[var(--muted)]">
            Aufnahme, Playback, Overdub, Loop, Count-in und WAV-Export oben nehmen die Trompete mit auf.
          </span>
        </div>
      </section>

      {props.active && (
        <div className="grid lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] gap-4 mt-4">
          {props.seqSection}
          {props.padsSection}
        </div>
      )}

      {showFingering && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/80 pt-[max(1rem,var(--safe-area-inset-top))] pb-6 px-3"
          role="dialog" aria-modal="true" aria-label="Trompeten-Grifftabelle">
          <div className="min-h-full flex items-center justify-center">
            <div className="w-full max-w-2xl rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-5">
              <div className="flex items-center justify-between mb-2 gap-2">
                <h2 className="text-xl font-bold">Grifftabelle <span className="text-sm text-[var(--muted)] font-semibold">
                  gegriffen Fis3–C6 · {type.label} klingt {type.transpose > 0 ? `+${type.transpose}` : type.transpose} Halbtöne
                </span></h2>
                <button className={`${btn} bg-[var(--panel2)] border border-[var(--line)] shrink-0`}
                  onClick={() => setShowFingering(false)} aria-label="Grifftabelle schließen">
                  <X size={16} />
                </button>
              </div>
              <p className="text-sm text-[var(--muted)] mb-3">
                Ton antippen: Griff + Naturton werden gezeigt und kurz angeblasen.
                Ventil 2 = -1 Halbton, Ventil 1 = -2, 1+2 = -3, 2+3 = -4, 1+3 = -5, 1+2+3 = -6.
              </p>
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5 max-h-[58dvh] overflow-y-auto pr-1">
                {Array.from({ length: 33 }, (_, i) => 54 + i).map((midi) => {
                  const f = trumpetFingering(midi);
                  const active = written === midi;
                  return (
                    <button key={midi}
                      onClick={() => {
                        setValves(f.valves); setHarmonic(f.harmonic);
                        cfgRef.current = { ...cfgRef.current, valves: f.valves, harmonic: f.harmonic };
                        startNote(midi, 0.9, { user: false, durSec: 0.8 });
                      }}
                      className={`text-left rounded-xl border p-2.5 transition active:scale-95 ${active
                        ? 'border-[var(--amber)] bg-[#2a1c05]' : 'border-[var(--line)] bg-[var(--panel2)]'}`}>
                      <span className="font-bold">{noteName(midi)}</span>
                      <span className="text-[11px] text-[var(--muted)]"> → {noteName(midi + type.transpose)}</span>
                      <span className="flex gap-1 mt-1.5" aria-hidden>
                        {[0, 1, 2].map((vi) => (
                          <span key={vi} className={`w-6 h-6 rounded-full border-2 flex items-center justify-center text-[11px] font-black ${f.valves[vi]
                            ? 'bg-[var(--amber)] text-black border-white' : 'border-[#4a4a54] text-[var(--muted)]'}`}>
                            {vi + 1}
                          </span>
                        ))}
                        <span className="mono text-[11px] text-[var(--muted)] self-center ml-1">NT {f.harmonic}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
              <button className={`${btn} bg-[var(--amber)] text-black w-full justify-center mt-4`} onClick={() => setShowFingering(false)}>
                Losblasen
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

