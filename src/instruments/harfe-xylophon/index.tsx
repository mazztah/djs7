import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Play, Square, Circle, Repeat, Trash2, Download, HelpCircle, X, Volume2, Music, Drum, Piano, Save, FolderOpen, Star, Check, RotateCcw, Gauge, Disc3, ListMusic, Sparkles, ChevronLeft, ChevronRight, Zap, SlidersHorizontal, Music4, AudioLines, Target, Waves, Wind, BookOpen, Leaf, Timer, Hand, FolderGit2 } from 'lucide-react';
import { noiseBuffer, startTone } from '../../audio/synthesis';
import { BLAUEN_C, BLAUEN_TITLE, Instrument, KEY_MAP, LiveNote, SONGS, Song, SongNote, freq, isBlack, noteName, parseNotes } from '../../core/piano-data';
import { BLECH_SONGS, BlechSong } from '../blechtrommel/index';
import { BASS_SONGS, BassSong } from '../e-bass/index';
import { GUITAR_SONGS, GuitarSong, ksBuffer } from '../e-gitarre/index';
import { V_SONGS } from '../geige/index';
import { TUBE_SONGS, TubeSong } from '../plastikrohre/index';
import { FLUTE_SONGS, FluteSong } from '../querfloete/index';
import { SAX_SONGS, SaxSong } from '../saxophon/index';
import { GROOVES, Groove } from '../schlagzeug/data';
import { TONGUE_SONGS, TongueSong } from '../tongue-drum/index';
import { TRUMPET_SONGS, TrumpetSong } from '../trompete/index';
import { Sheet, SheetNote } from '../../notation/piano-sheet';
import { COPYRIGHT_HOOKS, LYRICS, lyricForTitle } from '../../tracks/lyrics-library';

/* ============================== Harfe & Xylophon ============================== */

export type HXSong = {
  id: string; title: string; sub: string; level: string; stars: number; bpm: number;
  keyLabel: string; notes: SongNote[]; tuning?: string; variant?: string;
};
export const HARP_TUNINGS = [
  { id: 'C-Dur', label: 'Pedale C-Dur', sharps: [] as number[] },
  { id: 'D-Dur', label: 'Pedale D-Dur (Fis, Cis)', sharps: [6, 1] },
  { id: 'G-Dur', label: 'Pedale G-Dur (Fis)', sharps: [6] },
  { id: 'a-Moll', label: 'Pedale a-Moll (Gis)', sharps: [8] },
];
export const HARP_SONGS: HXSong[] = [
  { id: 'h-blaue', title: BLAUEN_TITLE, sub: 'Traditionell · Kinderlied zum Mitsingen', level: 'Leicht', stars: 1, bpm: 120, keyLabel: 'C-Dur', tuning: 'C-Dur', notes: parseNotes(BLAUEN_C) },
  { id: 'h-ode', title: 'Ode an die Freude', sub: 'Ludwig van Beethoven', level: 'Leicht', stars: 1, bpm: 100, keyLabel: 'C-Dur', tuning: 'C-Dur',
    notes: parseNotes('64 64 65 67 67 65 64 62 60 60 62 64 64:1.5 62:0.5 62:2 64 64 65 67 67 65 64 62 60 60 62 64 62:1.5 60:0.5 60:2') },
  { id: 'h-twinkle', title: 'Twinkle, Twinkle / Morgenstern', sub: 'Traditionell', level: 'Leicht', stars: 2, bpm: 92, keyLabel: 'C-Dur', tuning: 'C-Dur',
    notes: parseNotes('60 60 67 67 69 69 67:2 65 65 64 64 62 62 60:2 67 67 65 65 64 64 62:2 60 60 67 67 69 69 67:2 65 65 64 64 62 62 60:2') },
  { id: 'h-green', title: 'Greensleeves', sub: 'Englisch traditionell', level: 'Mittel', stars: 4, bpm: 96, keyLabel: 'a-Moll', tuning: 'a-Moll',
    notes: parseNotes('69:1 72:1.5 74:0.5 76:1 77:0.5 76:0.5 74:1 71:1.5 67:0.5 69:1 71:0.5 72:0.5 69:2 69:1 72:1.5 74:0.5 76:1 77:0.5 76:0.5 74:1 71:1.5 67:0.5 69:1 68:0.5 69:0.5 69:3') },
  { id: 'h-canon', title: 'Canon in D (Melodie)', sub: 'Johann Pachelbel', level: 'Mittel', stars: 5, bpm: 72, keyLabel: 'D-Dur', tuning: 'D-Dur',
    notes: parseNotes('78:2 76:2 74:2 73:2 71:2 69:2 71:2 73:2 74:1 73:1 71:1 69:1 67:1 66:1 67:1 64:1 66:1 64:1 62:1 61:1 62:1 64:1 66:1 67:1 69:2 66:2') },
];
export const XYLO_VARIANTS = [
  { id: 'xylophon', label: 'Xylophon Holz', desc: 'hell & trocken', shift: 0 },
  { id: 'marimba', label: 'Marimba', desc: 'tief & warm', shift: -12 },
  { id: 'vibraphon', label: 'Vibraphon Metall', desc: 'Pedal / Sustain', shift: 0 },
  { id: 'glockenspiel', label: 'Glockenspiel', desc: 'hell & silbrig', shift: 12 },
] as const;
export const XYLO_SONGS: HXSong[] = [
  { id: 'x-blaue', title: BLAUEN_TITLE, sub: 'Traditionell · Kinderlied zum Mitsingen', level: 'Leicht', stars: 1, bpm: 120, keyLabel: 'C-Dur', variant: 'xylophon', notes: parseNotes(BLAUEN_C) },
  { id: 'x-entchen', title: 'Alle meine Entchen', sub: 'Kinderlied', level: 'Leicht', stars: 1, bpm: 104, keyLabel: 'C-Dur', variant: 'xylophon',
    notes: parseNotes('60 62 64 65 67:2 67:2 69 69 69 69 67:4 69 69 69 69 67:4 65 65 65 65 64:2 64:2 62 62 62 62 60:4') },
  { id: 'x-ode', title: 'Ode an die Freude', sub: 'Ludwig van Beethoven', level: 'Leicht', stars: 2, bpm: 100, keyLabel: 'C-Dur', variant: 'marimba',
    notes: parseNotes('64 64 65 67 67 65 64 62 60 60 62 64 64:1.5 62:0.5 62:2 64 64 65 67 67 65 64 62 60 60 62 64 62:1.5 60:0.5 60:2') },
  { id: 'x-twinkle', title: 'Twinkle, Twinkle / Morgenstern', sub: 'Traditionell', level: 'Leicht', stars: 3, bpm: 92, keyLabel: 'C-Dur', variant: 'glockenspiel',
    notes: parseNotes('60 60 67 67 69 69 67:2 65 65 64 64 62 62 60:2 67 67 65 65 64 64 62:2 60 60 67 67 69 69 67:2 65 65 64 64 62 62 60:2') },
  { id: 'x-carmen', title: 'Carmen (Habanera) + virtuoser Lauf', sub: 'Georges Bizet', level: 'Schwer', stars: 8, bpm: 112, keyLabel: 'd-Moll', variant: 'xylophon',
    notes: parseNotes('74:1.5 73:0.5 72:1 71:1 70:1.5 69:0.5 68:1 69:1 62:2 0:1 74:1.5 73:0.5 72:1 71:1 70:1.5 69:0.5 68:1 69:1 74:1 77:1 76:1.5 74:0.5 73:2 74:2 62:0.25 64:0.25 66:0.25 67:0.25 69:0.25 71:0.25 73:0.25 74:0.25 76:0.25 78:0.25 79:0.25 81:0.5 79:0.25 78:0.25 76:0.25 74:0.25 73:0.25 71:0.25 69:0.25 67:0.25 66:0.25 64:0.25 62:1') },
];
export const BLAUEN_LINES = [
  'Von den blauen Bergen kommen wir,',
  'von den blauen Bergen kommen wir,',
  'von den blauen Bergen, von den blauen Bergen,',
  'von den blauen Bergen kommen wir.',
  'Unser Lehrer ist ein lieber Mann,',
  'unser Lehrer ist ein lieber Mann,',
  'unser Lehrer, unser Lehrer,',
  'unser Lehrer ist ein lieber Mann.',
];

export function playHarpTone(ctx: BaseAudioContext, dest: AudioNode, midi: number, vel: number, time: number) {
  const out = ctx.createGain();
  out.gain.setValueAtTime(0.0001, time);
  out.gain.exponentialRampToValueAtTime(Math.max(0.03, vel) * 0.85, time + 0.008);
  out.gain.exponentialRampToValueAtTime(0.0001, time + 3.4);
  out.connect(dest);
  const src = ctx.createBufferSource();
  src.buffer = ksBuffer(ctx, midi, 1.15, false);
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 5200;
  const sg = ctx.createGain(); sg.gain.value = 0.8;
  src.connect(lp); lp.connect(sg); sg.connect(out);
  src.start(time); src.stop(time + 3.5);
  [1, 2, 3].forEach((mult, i) => {
    const o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.value = freq(midi) * mult;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.34 / (i + 1), time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 3.2 / (i + 1));
    o.connect(g); g.connect(out); o.start(time); o.stop(time + 3.4);
  });
  const noise = ctx.createBufferSource(); noise.buffer = noiseBuffer(ctx);
  const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 3400;
  const ng = ctx.createGain();
  ng.gain.setValueAtTime(vel * 0.07, time);
  ng.gain.exponentialRampToValueAtTime(0.001, time + 0.03);
  noise.connect(hp); hp.connect(ng); ng.connect(dest);
  noise.start(time); noise.stop(time + 0.05);
}

export function playXyloTone(ctx: BaseAudioContext, dest: AudioNode, midi: number, vel: number, time: number,
  variant: string, pedal: boolean) {
  const shift = variant === 'marimba' ? -12 : variant === 'glockenspiel' ? 12 : 0;
  const f = freq(midi + shift);
  const sustain = variant === 'vibraphon' ? (pedal ? 4.2 : 1.1)
    : variant === 'marimba' ? 1.7 : variant === 'glockenspiel' ? 2.2 : 0.75;
  const out = ctx.createGain();
  out.gain.setValueAtTime(0.0001, time);
  out.gain.exponentialRampToValueAtTime(Math.max(0.03, vel) * 0.8, time + 0.004);
  out.gain.exponentialRampToValueAtTime(0.0001, time + sustain);
  out.connect(dest);
  let trem: GainNode | null = null;
  if (variant === 'vibraphon') {
    trem = ctx.createGain(); trem.gain.value = 0.82;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 5.4;
    const lg = ctx.createGain(); lg.gain.value = 0.18;
    lfo.connect(lg); lg.connect(trem.gain);
    trem.connect(out); lfo.start(time); lfo.stop(time + sustain + 0.1);
  }
  const sink: AudioNode = trem ?? out;
  const partials: [number, number][] = variant === 'marimba'
    ? [[1, 0.95], [3.92, 0.28], [9.8, 0.07]]
    : variant === 'vibraphon'
      ? [[1, 0.9], [4.02, 0.32], [9.9, 0.1]]
      : variant === 'glockenspiel'
        ? [[1, 0.7], [2.76, 0.4], [5.4, 0.28], [8.9, 0.14]]
        : [[1, 0.95], [3.98, 0.42], [9.96, 0.16]];
  partials.forEach(([mult, amp], i) => {
    const o = ctx.createOscillator(); o.type = 'sine';
    o.frequency.value = f * mult;
    const g = ctx.createGain();
    g.gain.setValueAtTime(amp, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + sustain / (1 + i * 0.85));
    o.connect(g); g.connect(sink); o.start(time); o.stop(time + sustain + 0.1);
  });
  const noise = ctx.createBufferSource(); noise.buffer = noiseBuffer(ctx);
  const bp = ctx.createBiquadFilter(); bp.type = 'bandpass';
  bp.frequency.value = variant === 'marimba' ? 1500 : variant === 'glockenspiel' ? 6500 : 3600;
  bp.Q.value = 1.1;
  const ng = ctx.createGain();
  ng.gain.setValueAtTime(vel * (variant === 'marimba' ? 0.12 : 0.2), time);
  ng.gain.exponentialRampToValueAtTime(0.001, time + 0.035);
  noise.connect(bp); bp.connect(ng); ng.connect(dest);
  noise.start(time); noise.stop(time + 0.06);
}

export function HarpXyloMode(props: {
  kind: 'harp' | 'xylo';
  active: boolean;
  ensureCtx: () => AudioContext;
  getDest: () => AudioNode;
  bpm: number;
  setBpm: (b: number) => void;
  clearNonce: number;
  externalLoad?: { idx: number; nonce: number };
  padsSection: React.ReactNode;
  seqSection: React.ReactNode;
  onHead: (title: string, sub: string) => void;
  onRecord: (ev: { midi: number; vel: number; variant: string }) => void;
}) {
  const btn = 'inline-flex items-center gap-1.5 px-3 py-2 rounded-lg font-semibold text-sm transition active:scale-95 disabled:opacity-40';
  const panel = 'rounded-2xl border border-[var(--line)] bg-[var(--panel)] shadow-[0_10px_30px_rgba(0,0,0,.45)]';
  const isHarp = props.kind === 'harp';
  const songs = isHarp ? HARP_SONGS : XYLO_SONGS;
  const [mode, setMode] = useState<'free' | 'song'>('free');
  const [songIdx, setSongIdx] = useState(0);
  const [playState, setPlayState] = useState<'idle' | 'listen' | 'learn' | 'learnDone'>('idle');
  const [pos, setPos] = useState(-1);
  const [tempo, setTempo] = useState(0.9);
  const [loopSong, setLoopSong] = useState(false);
  const [liveNotes, setLiveNotes] = useState<LiveNote[]>([]);
  const [activeMidi, setActiveMidi] = useState<number | null>(null);
  const [hitFx, setHitFx] = useState(0);
  const [malletSide, setMalletSide] = useState(0);
  const [feedback, setFeedback] = useState('');
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [errors, setErrors] = useState(0);
  const [last, setLast] = useState('—');
  const [tuningId, setTuningId] = useState('C-Dur');
  const [variant, setVariant] = useState<string>('xylophon');
  const [pedal, setPedal] = useState(false);
  const [rollMode, setRollMode] = useState(false);
  const [octShift, setOctShift] = useState(0);
  const [recState, setRecState] = useState<'idle' | 'rec' | 'play'>('idle');
  const [recLoop, setRecLoop] = useState(false);
  const [recCount, setRecCount] = useState(0);

  const song = songs[songIdx];
  const tuning = HARP_TUNINGS.find((t) => t.id === tuningId) ?? HARP_TUNINGS[0];
  const harpStrings = useMemo(() => {
    const steps = [0, 2, 4, 5, 7, 9, 11];
    return Array.from({ length: 22 }, (_, i) => {
      const base = 48 + Math.floor(i / 7) * 12 + steps[i % 7];
      const sharp = tuning.sharps.includes((base + 1) % 12) && [0, 5, 7].includes(base % 12);
      return base + (sharp ? 1 : 0);
    });
  }, [tuning]);
  const xyloBars = useMemo(() => Array.from({ length: 25 }, (_, i) => 60 + i), []);

  const cfgRef = useRef({ mode, playState, pos, songIdx, variant, pedal, bpm: props.bpm, active: props.active, tuningId, octShift });
  cfgRef.current = { mode, playState, pos, songIdx, variant, pedal, bpm: props.bpm, active: props.active, tuningId, octShift };
  const timersRef = useRef<number[]>([]);
  const recTimersRef = useRef<number[]>([]);
  const rollTimerRef = useRef<number | null>(null);
  const dragIdxRef = useRef(-1);
  const anchorRef = useRef<number | null>(null);
  const liveRef = useRef<LiveNote[]>([]);
  const lastHitAtRef = useRef(0);
  const idRef = useRef(1);
  const recRef = useRef<{ t: number; midi: number; vel: number }[]>([]);
  const recStartRef = useRef(0);
  const recStateRef = useRef(recState); recStateRef.current = recState;
  const recLoopRef = useRef(recLoop); recLoopRef.current = recLoop;
  const onHeadRef = useRef(props.onHead); onHeadRef.current = props.onHead;
  const onRecordRef = useRef(props.onRecord); onRecordRef.current = props.onRecord;
  const hitRef = useRef<(midi: number, vel?: number, user?: boolean) => void>(() => {});

  const stopTimers = useCallback(() => {
    timersRef.current.forEach((t) => window.clearTimeout(t));
    timersRef.current = [];
  }, []);
  const stopRecPlay = useCallback(() => {
    recTimersRef.current.forEach((t) => window.clearTimeout(t));
    recTimersRef.current = [];
    setRecState((s) => (s === 'play' ? 'idle' : s));
  }, []);

  useEffect(() => {
    onHeadRef.current(
      mode === 'free' ? (isHarp ? 'Harfen-Freemode' : 'Xylophon-Freemode') : song.title,
      mode === 'free'
        ? (isHarp ? 'Goldene Harfe · C-Saiten rot, F-Saiten blau – zupfen oder Glissando ziehen, Notenblatt füllt sich live.'
          : `${XYLO_VARIANTS.find((v) => v.id === variant)?.label} · XXL-Stäbe – schlagen, Notenblatt füllt sich live.`)
        : `${song.sub} · ${song.level} · ${song.keyLabel} · ${song.bpm} BPM`);
  }, [mode, songIdx, song, isHarp, variant]);

  useEffect(() => {
    if (!props.active) { stopTimers(); stopRecPlay(); setPlayState((s) => (s === 'listen' ? 'idle' : s)); }
  }, [props.active, stopTimers, stopRecPlay]);
  useEffect(() => () => { stopTimers(); stopRecPlay(); }, [stopTimers, stopRecPlay]);
  useEffect(() => { if (props.clearNonce > 0) { liveRef.current = []; setLiveNotes([]); anchorRef.current = null; } }, [props.clearNonce]);

  const selectSong = useCallback((idx: number) => {
    const s = songs[idx];
    if (!s) return;
    stopTimers();
    setSongIdx(idx); setMode('song'); setPlayState('idle'); setPos(-1); setFeedback('');
    setScore(0); setCombo(0); setErrors(0);
    if (s.tuning) setTuningId(s.tuning);
    if (s.variant) setVariant(s.variant);
    props.setBpm(s.bpm);
    props.ensureCtx();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [songs, stopTimers]);

  useEffect(() => {
    const el = props.externalLoad;
    if (!el || el.nonce === 0) return;
    selectSong(el.idx);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.externalLoad?.nonce]);

  const hit = useCallback((midi: number, vel = 0.92, user = true) => {
    const cfg = cfgRef.current;
    const ctx = props.ensureCtx();
    void ctx.resume().catch(() => {});
    const dest = props.getDest();
    if (isHarp) playHarpTone(ctx, dest, midi, vel, ctx.currentTime);
    else playXyloTone(ctx, dest, midi, vel, ctx.currentTime, cfg.variant, cfg.pedal);
    setActiveMidi(midi);
    setHitFx((n) => n + 1);
    setMalletSide((s) => 1 - s);
    setLast(noteName(midi));
    window.setTimeout(() => setActiveMidi((a) => (a === midi ? null : a)), 700);
    if (!user) return;
    onRecordRef.current({ midi, vel, variant: isHarp ? cfg.tuningId : cfg.variant });
    if (recStateRef.current === 'rec') {
      recRef.current.push({ t: performance.now() / 1000 - recStartRef.current, midi, vel });
      setRecCount(recRef.current.length);
    }
    const now = performance.now() / 1000;
    if (cfg.mode === 'free') {
      const secPerBeat = 60 / Math.max(40, cfg.bpm);
      if (anchorRef.current === null || now - lastHitAtRef.current > secPerBeat * 8) {
        const lastStart = liveRef.current.length ? Math.max(...liveRef.current.map((n) => n.start)) : -4;
        const nextBar = Math.max(0, Math.ceil((lastStart + 0.01) / 4) * 4);
        anchorRef.current = now - nextBar * secPerBeat;
      }
      lastHitAtRef.current = now;
      const start = Math.max(0, Math.round(((now - (anchorRef.current ?? now)) / secPerBeat) * 2) / 2);
      liveRef.current = [...liveRef.current.slice(-63), { id: idRef.current++, midi, start, dur: 1 }];
      setLiveNotes(liveRef.current);
    }
    if (cfg.mode === 'song' && cfg.playState === 'learn') {
      const s = songs[cfg.songIdx];
      let p = cfg.pos;
      while (p < s.notes.length && s.notes[p].midi === 0) p++;
      const exp = s.notes[p];
      if (!exp) return;
      if (exp.midi === midi) {
        let next = p + 1;
        while (next < s.notes.length && s.notes[next].midi === 0) next++;
        setCombo((c) => { setScore((sc) => sc + 100 + c * 5); return c + 1; });
        if (next >= s.notes.length) {
          setPos(-1); setPlayState('learnDone');
          setFeedback('Geschafft! Stück komplett gespielt. 🎉');
          if (loopSong) timersRef.current.push(window.setTimeout(() => startLearnRef.current(), 1100));
        } else {
          setPos(next);
          setFeedback('Richtig! Weiter geht’s.');
        }
      } else {
        setErrors((e) => e + 1); setCombo(0);
        setFeedback(`Nicht ganz – gesucht ist ${noteName(exp.midi)} (leuchtet).`);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isHarp, songs, loopSong]);
  hitRef.current = hit;

  const startListen = useCallback(() => {
    stopTimers();
    const ctx = props.ensureCtx();
    void ctx.resume().catch(() => {});
    setMode('song'); setPlayState('listen'); setFeedback('Anhören – ' + (isHarp ? 'Saiten' : 'Stäbe') + ' leuchten mit.');
    const secPerBeat = 60 / Math.max(40, props.bpm) / tempo;
    let beat = 0;
    song.notes.forEach((n, i) => {
      const at = beat * secPerBeat;
      beat += n.dur;
      if (n.midi > 0) {
        timersRef.current.push(window.setTimeout(() => { setPos(i); hitRef.current(n.midi, 0.92, false); }, at * 1000));
      }
    });
    timersRef.current.push(window.setTimeout(() => {
      setPos(-1);
      if (loopSong) startListenRef.current();
      else { setPlayState('idle'); setFeedback('Fertig – jetzt „Nachspielen“ versuchen.'); }
    }, beat * secPerBeat * 1000 + 500));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [song, tempo, loopSong, isHarp, stopTimers, props.bpm]);
  const startListenRef = useRef(startListen); startListenRef.current = startListen;

  const startLearn = useCallback(() => {
    stopTimers();
    props.ensureCtx();
    setMode('song'); setPlayState('learn');
    setScore(0); setCombo(0); setErrors(0);
    let p = 0;
    while (p < song.notes.length && song.notes[p].midi === 0) p++;
    setPos(p);
    setFeedback(`Nachspielen: ${isHarp ? 'Saite' : 'Stab'} ${noteName(song.notes[p]?.midi ?? 60)} leuchtet – spielen!`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [song, isHarp, stopTimers]);
  const startLearnRef = useRef(startLearn); startLearnRef.current = startLearn;

  const stopAll = () => { stopTimers(); setPlayState('idle'); setPos(-1); setFeedback('Gestoppt.'); };

  const glissando = (dir: 1 | -1 = 1) => {
    props.ensureCtx();
    const list = isHarp ? [...harpStrings] : [...xyloBars];
    if (dir < 0) list.reverse();
    list.forEach((m, i) => {
      timersRef.current.push(window.setTimeout(() => hitRef.current(m, 0.55 + (i / list.length) * 0.45), i * 42));
    });
    setFeedback(dir > 0 ? 'Glissando aufwärts ✨' : 'Glissando abwärts ✨');
  };
  const chordArpeggio = (chord: number[], arpeggio: boolean, label: string) => {
    props.ensureCtx();
    chord.forEach((m, i) => {
      timersRef.current.push(window.setTimeout(
        () => hitRef.current(m, 0.9), arpeggio ? i * 150 : 0));
    });
    setFeedback(arpeggio ? `Arpeggio ${label}` : `Akkord ${label}`);
  };
  const startRoll = (midi: number) => {
    hitRef.current(midi, 0.9);
    if (rollTimerRef.current) window.clearInterval(rollTimerRef.current);
    rollTimerRef.current = window.setInterval(() => hitRef.current(midi, 0.72), 72);
  };
  const stopRoll = () => {
    if (rollTimerRef.current) window.clearInterval(rollTimerRef.current);
    rollTimerRef.current = null;
  };
  const rollButton = () => {
    const cfg = cfgRef.current;
    const s = songs[cfg.songIdx];
    const target = cfg.mode === 'song' && cfg.pos >= 0 && s.notes[cfg.pos]?.midi > 0
      ? s.notes[cfg.pos].midi : (activeMidi ?? 72);
    props.ensureCtx();
    for (let i = 0; i < 18; i++) {
      timersRef.current.push(window.setTimeout(
        () => hitRef.current(target, 0.45 + (i / 18) * 0.55), i * 68));
    }
    setFeedback(`Wirbel auf ${noteName(target)} – immer lauter!`);
  };

  const toggleRec = () => {
    props.ensureCtx();
    if (recState === 'rec') { setRecState('idle'); setFeedback(`Aufnahme fertig: ${recRef.current.length} Töne.`); return; }
    stopRecPlay();
    recRef.current = []; setRecCount(0);
    recStartRef.current = performance.now() / 1000;
    setRecState('rec');
    setFeedback('Aufnahme läuft – spielen!');
  };
  const playRec = useCallback(() => {
    if (!recRef.current.length) { setFeedback('Erst etwas aufnehmen.'); return; }
    props.ensureCtx();
    stopRecPlay();
    setRecState('play');
    const evs = [...recRef.current];
    const dur = Math.max(...evs.map((e) => e.t)) + 0.6;
    evs.forEach((e) => {
      recTimersRef.current.push(window.setTimeout(() => hitRef.current(e.midi, e.vel, false), e.t * 1000));
    });
    recTimersRef.current.push(window.setTimeout(() => {
      if (recLoopRef.current) playRecRef.current();
      else { setRecState('idle'); setFeedback('Aufnahme abgespielt.'); }
    }, dur * 1000));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stopRecPlay]);
  const playRecRef = useRef(playRec); playRecRef.current = playRec;

  useEffect(() => {
    if (!props.active) return;
    const down = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      if (e.code === 'Space') {
        e.preventDefault();
        if (isHarp) chordArpeggio([60, 64, 67, 72], true, 'C-Dur');
        else rollButton();
        return;
      }
      const midi0 = KEY_MAP[e.key.toLowerCase()];
      if (midi0 === undefined) return;
      let midi = midi0 + cfgRef.current.octShift * 12;
      if (isHarp) {
        midi = harpStrings.reduce((best, s) => (Math.abs(s - midi) < Math.abs(best - midi) ? s : best), harpStrings[0]);
      } else {
        midi = Math.min(84, Math.max(60, midi));
      }
      hitRef.current(midi, 0.92);
    };
    window.addEventListener('keydown', down);
    return () => window.removeEventListener('keydown', down);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.active, isHarp, harpStrings]);

  const songSheet: SheetNote[] = useMemo(() => {
    let beat = 0;
    return song.notes.map((n, i) => {
      const sn = { midi: n.midi, start: beat, dur: n.dur, key: `hx${i}` };
      beat += n.dur;
      return sn;
    });
  }, [song]);
  const sheetNotes: SheetNote[] = mode === 'song' ? songSheet
    : liveNotes.map((n) => ({ midi: n.midi, start: n.start, dur: n.dur, key: `hl${n.id}` }));
  const expectedMidi = mode === 'song' && playState === 'learn' && pos >= 0 ? song.notes[pos]?.midi : null;
  const playable = song.notes.filter((n) => n.midi > 0).length;
  const doneCount = playState === 'learnDone' ? playable
    : song.notes.slice(0, Math.max(0, pos)).filter((n) => n.midi > 0).length;
  const pct = playable ? Math.round((doneCount / playable) * 100) : 0;
  const isBlaue = song.title.includes('blauen Bergen');
  const karaokeLine = Math.min(BLAUEN_LINES.length - 1,
    Math.floor((Math.max(0, pos) / Math.max(1, song.notes.length)) * BLAUEN_LINES.length));
  const chords: [string, number[]][] = tuningId === 'D-Dur'
    ? [['D', [62, 66, 69, 74]], ['G', [59, 62, 67, 71]], ['A', [57, 61, 64, 69]], ['h-Moll', [59, 62, 66, 71]]]
    : [['C', [60, 64, 67, 72]], ['F', [57, 60, 65, 69]], ['G', [59, 62, 67, 71]], ['a-Moll', [57, 60, 64, 69]]];

  const dragTo = (e: React.PointerEvent, count: number, midiAt: (i: number) => number) => {
    if (e.buttons === 0) return;
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const idx = Math.min(count - 1, Math.max(0, Math.floor(((e.clientX - r.left) / r.width) * count)));
    if (idx !== dragIdxRef.current) {
      dragIdxRef.current = idx;
      hitRef.current(midiAt(idx), 0.85);
    }
  };

  return (
    <>
      <section className="mt-4">
        <div className="flex items-center gap-2 mb-2 flex-wrap">
          <ListMusic size={18} className="text-[var(--amber)]" />
          <h2 className="font-bold text-lg">{isHarp ? '5 Harfen-Stücke' : '5 Xylophon-Stücke'}</h2>
          <button className={`${btn} ml-auto ${mode === 'free' ? 'bg-[var(--red)] text-white' : 'bg-[var(--panel2)] border border-[var(--line)]'}`}
            onClick={() => { stopAll(); setMode('free'); setFeedback('Freemode – Notenblatt füllt sich live.'); }}>
            <Sparkles size={15} /> Freemode
          </button>
        </div>
        <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar">
          {songs.map((s, i) => (
            <button key={s.id} onClick={() => selectSong(i)}
              className={`shrink-0 w-[190px] text-left rounded-xl border p-3 transition active:scale-[0.98] ${mode === 'song' && songIdx === i
                ? 'border-[var(--amber)] bg-[#2a1c05]' : 'border-[var(--line)] bg-[var(--panel)] hover:border-[#4a4a54]'}`}>
              <div className="mono text-[11px] text-[var(--muted)]">#{i + 1} · {s.bpm} BPM · {s.keyLabel}</div>
              <div className="font-bold leading-snug mt-0.5 [overflow-wrap:anywhere]">{s.title}</div>
              <div className="text-xs text-[var(--muted)] [overflow-wrap:anywhere]">{s.sub}</div>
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

      <section className={`${panel} mt-2 p-3 sm:p-4`} aria-label={isHarp ? 'Harfen-Notenblatt' : 'Xylophon-Notenblatt'}>
        <div className="flex flex-wrap items-center gap-2 mb-3">
          <Music size={18} className="text-[var(--amber)]" />
          <h2 className="font-bold">{mode === 'free' ? 'Notenblatt (live)' : song.title}</h2>
          <span className="mono text-sm text-[var(--amber)]" role="status">Ton: {last}</span>
          {mode === 'song' && (
            <>
              <button className={`${btn} bg-[var(--amber)] text-black`} onClick={startListen}>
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
                  onChange={(e) => setTempo(parseInt(e.target.value, 10) / 100)}
                  className="w-24" aria-label="Tempo in Prozent" />
              </label>
              <button aria-pressed={loopSong}
                className={`${btn} border ${loopSong ? 'bg-[var(--amber)] text-black border-[var(--amber)]' : 'bg-[var(--panel2)] border-[var(--line)]'}`}
                onClick={() => setLoopSong(!loopSong)}>
                <Repeat size={15} /> Loop üben
              </button>
            </>
          )}
          {mode === 'free' && (
            <button className={`${btn} ml-auto bg-[var(--panel2)] border border-[var(--line)]`}
              onClick={() => { liveRef.current = []; setLiveNotes([]); anchorRef.current = null; setFeedback('Blatt geleert.'); }}>
              <RotateCcw size={15} /> Blatt leeren
            </button>
          )}
        </div>
        <Sheet notes={sheetNotes}
          currentKey={mode === 'song' && pos >= 0 ? `hx${pos}` : null}
          expectedKey={mode === 'song' && playState === 'learn' && pos >= 0 ? `hx${pos}` : null} />
        {mode === 'song' && isBlaue && (
          <div className="mt-3 rounded-xl bg-[var(--paper)] text-[#1c1814] p-3 sm:p-4" aria-label="Karaoke-Text">
            <div className="mono text-[11px] font-bold tracking-wider text-[#7a6f5c]">🎤 KARAOKE-TEXT · MITSINGEN</div>
            {BLAUEN_LINES.map((line, i) => (
              <p key={i} className={`font-bold leading-snug transition ${i === karaokeLine && playState !== 'idle'
                ? 'text-[#c2180c] text-xl sm:text-2xl' : 'text-[#5c5142] text-base sm:text-lg'}`}>
                {line}
              </p>
            ))}
          </div>
        )}
        {(playState === 'learn' || playState === 'learnDone') && (
          <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2">
            <div className="flex items-center gap-2 flex-1 min-w-[180px]">
              <div className="h-2.5 flex-1 rounded-full bg-black/60 overflow-hidden border border-[var(--line)]">
                <div className="h-full bg-gradient-to-r from-[var(--amber)] to-[var(--red)] transition-all" style={{ width: `${pct}%` }} />
              </div>
              <span className="mono text-sm font-bold">{pct}%</span>
            </div>
            <span className="mono text-sm">Punkte <b className="text-[var(--amber)]">{score}</b></span>
            <span className="mono text-sm">Combo <b className="text-[var(--orange)]">×{combo}</b></span>
            <span className="mono text-sm">Fehler <b>{errors}</b></span>
          </div>
        )}
        {feedback && <p className="mt-2 text-sm font-semibold text-[var(--amber)]" role="status">{feedback}</p>}
      </section>

      {isHarp ? (
        <section className={`${panel} mt-4 p-3 sm:p-4`} aria-label="Goldene Harfe">
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <h2 className="font-bold text-lg">🪉 Goldene Harfe</h2>
            <span className="text-xs text-[var(--muted)]">C-Saiten <b className="text-[#ff6a55]">rot</b> · F-Saiten <b className="text-[#6ab8ff]">blau</b> · ziehen = Glissando</span>
            <div className="flex flex-wrap gap-1.5 ml-auto" role="group" aria-label="Harfen-Pedale">
              {HARP_TUNINGS.map((t) => (
                <button key={t.id} aria-pressed={tuningId === t.id}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition active:scale-95 ${tuningId === t.id
                    ? 'bg-[var(--amber)] text-black' : 'bg-[var(--panel2)] border border-[var(--line)]'}`}
                  onClick={() => { setTuningId(t.id); props.ensureCtx(); setFeedback(`${t.label} eingestellt.`); }}>
                  {t.id}
                </button>
              ))}
            </div>
          </div>
          <div className="overflow-x-auto no-scrollbar rounded-xl">
            <div className="relative h-[340px] sm:h-[400px] min-w-[680px] select-none touch-none overflow-hidden rounded-xl"
              style={{ background: 'radial-gradient(760px 320px at 50% 0%, #3a2a08 0%, #171106 62%, #0a0a0c 100%)' }}
              onPointerMove={(e) => dragTo(e, harpStrings.length, (i) => harpStrings[i])}
              onPointerUp={() => { dragIdxRef.current = -1; }}
              onPointerCancel={() => { dragIdxRef.current = -1; }}>
              <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 w-full h-full" aria-hidden>
                <defs>
                  <linearGradient id="harpGold" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#ffe9a8" /><stop offset="45%" stopColor="#d99a26" />
                    <stop offset="100%" stopColor="#7a4d08" />
                  </linearGradient>
                </defs>
                <path d="M4 4 Q55 -2 97 34 L97 40 Q55 8 10 12 L10 96 L3 96 Z" fill="url(#harpGold)" opacity="0.95" />
                <path d="M3 96 L10 96 L97 52 L97 62 L14 100 L3 100 Z" fill="url(#harpGold)" opacity="0.9" />
                <circle cx="7" cy="8" r="3.4" fill="#ffe9a8" />
              </svg>
              {harpStrings.map((midi, i) => {
                const pc = midi % 12;
                const isC = pc === 0, isF = pc === 5 || pc === 6;
                const frac = i / (harpStrings.length - 1);
                const top = 7 + Math.pow(frac, 1.7) * 33;
                const bottom = 3 + frac * 34;
                const expected = expectedMidi === midi;
                const active = activeMidi === midi;
                return (
                  <button key={i} aria-label={`Saite ${noteName(midi)} zupfen`}
                    className="absolute top-0 bottom-0 touch-none"
                    style={{ left: `${9 + frac * 86}%`, width: `${86 / harpStrings.length}%`, transform: 'translateX(-50%)' }}
                    onPointerDown={(e) => { e.preventDefault(); dragIdxRef.current = i; hit(midi, 0.92); }}
                    onContextMenu={(e) => e.preventDefault()}>
                    {expected && <span className="absolute inset-y-2 left-1/2 -translate-x-1/2 w-[130%] rounded-full bg-[var(--amber)]/30 animate-pulse" aria-hidden />}
                    <span key={active ? hitFx : 0}
                      className={`absolute left-1/2 -translate-x-1/2 rounded-full ${active ? 'string-vibrate' : ''}`}
                      style={{
                        top: `${top}%`, bottom: `${bottom}%`,
                        width: active ? 4 : isC || isF ? 3 : 2,
                        background: isC ? 'linear-gradient(#ff8a75,#d81f12)' : isF ? 'linear-gradient(#8ac8ff,#1450c8)'
                          : 'linear-gradient(#fff3d6,#c9a24d)',
                        boxShadow: expected ? '0 0 14px rgba(255,176,32,.95)' : active ? '0 0 12px rgba(255,233,168,.9)' : '0 0 3px rgba(0,0,0,.6)',
                      }} aria-hidden />
                    <span className={`absolute left-1/2 -translate-x-1/2 bottom-0.5 mono text-[9px] font-bold ${isC ? 'text-[#ff8a75]' : isF ? 'text-[#8ac8ff]' : 'text-[#cbbf9f]'}`}>
                      {noteName(midi)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5 mt-3">
            <button className={`${btn} bg-gradient-to-r from-[#d99a26] to-[var(--amber)] text-black`} onClick={() => glissando(1)}>
              ✨ Glissando ↑
            </button>
            <button className={`${btn} bg-[var(--panel2)] border border-[var(--line)]`} onClick={() => glissando(-1)}>
              Glissando ↓
            </button>
            {chords.map(([label, notes]) => (
              <span key={label} className="inline-flex gap-1">
                <button className={`${btn} bg-[var(--panel2)] border border-[var(--line)]`}
                  onClick={() => chordArpeggio(notes, false, label)}>Akkord {label}</button>
                <button className={`${btn} bg-[var(--panel2)] border border-[var(--line)]`}
                  onClick={() => chordArpeggio(notes, true, label)}>Arpeggio {label}</button>
              </span>
            ))}
          </div>
        </section>
      ) : (
        <section className={`${panel} mt-4 p-3 sm:p-4`} aria-label="Xylophon XXL">
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <h2 className="font-bold text-lg">🎵 Xylophon XXL</h2>
            <span className="text-xs text-[var(--muted)]">2 Oktaven chromatisch · helle/dunkle Stäbe wie Klavier · ziehen = Lauf</span>
            <div className="flex flex-wrap gap-1.5 ml-auto" role="group" aria-label="Xylophon-Variante">
              {XYLO_VARIANTS.map((v) => (
                <button key={v.id} aria-pressed={variant === v.id} title={v.desc}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition active:scale-95 ${variant === v.id
                    ? 'bg-[var(--amber)] text-black' : 'bg-[var(--panel2)] border border-[var(--line)]'}`}
                  onClick={() => {
                    setVariant(v.id); cfgRef.current = { ...cfgRef.current, variant: v.id };
                    props.ensureCtx();
                    window.setTimeout(() => hitRef.current(72, 0.9, false), 30);
                    setFeedback(`${v.label} – ${v.desc}.`);
                  }}>
                  {v.label}
                </button>
              ))}
            </div>
          </div>
          <div className="overflow-x-auto no-scrollbar rounded-xl">
            <div className="relative min-w-[760px] select-none touch-none rounded-xl px-3 pt-14 pb-3"
              style={{ background: 'radial-gradient(820px 300px at 50% 0%, #2a1c05 0%, #14100a 60%, #0a0a0c 100%)' }}
              onPointerMove={(e) => dragTo(e, xyloBars.length, (i) => xyloBars[i])}
              onPointerUp={() => { dragIdxRef.current = -1; stopRoll(); }}
              onPointerCancel={() => { dragIdxRef.current = -1; stopRoll(); }}>
              {activeMidi !== null && (
                <div key={hitFx} aria-hidden className="absolute top-1 z-20 pointer-events-none"
                  style={{ left: `${4 + ((activeMidi - 60) / 24) * 92}%` }}>
                  <div className="mallet-strike relative">
                    <div className="w-[5px] h-[74px] rounded-full mx-auto"
                      style={{ background: 'linear-gradient(#e8c898,#9a6a34)', transform: `rotate(${malletSide ? 24 : -24}deg)`, transformOrigin: '50% 100%' }} />
                    <div className="w-7 h-7 rounded-full -mt-2 mx-auto border border-black/40"
                      style={{ background: variant === 'glockenspiel' ? 'radial-gradient(circle at 35% 30%,#fff,#9a9aa2)'
                        : variant === 'vibraphon' ? 'radial-gradient(circle at 35% 30%,#bfe8ff,#4361ee)'
                          : 'radial-gradient(circle at 35% 30%,#ffb0a0,#d81f12)' }} />
                  </div>
                </div>
              )}
              <div className="flex items-start gap-[3px]">
                {xyloBars.map((midi, i) => {
                  const black = isBlack(midi);
                  const expected = expectedMidi === midi;
                  const active = activeMidi === midi;
                  const h = (212 - (midi - 60) * 3.4) * (black ? 0.64 : 1);
                  const wood = variant === 'marimba'
                    ? (black ? 'linear-gradient(180deg,#5a2418,#2e100a)' : 'linear-gradient(180deg,#a8522e,#6e2f16)')
                    : variant === 'vibraphon'
                      ? (black ? 'linear-gradient(180deg,#8a8a94,#3a3a44)' : 'linear-gradient(180deg,#f4e2a8,#c9a24d)')
                      : variant === 'glockenspiel'
                        ? (black ? 'linear-gradient(180deg,#6a6a74,#26262c)' : 'linear-gradient(180deg,#ffffff,#b8c4d4)')
                        : (black ? 'linear-gradient(180deg,#6e3a14,#3a1e08)' : 'linear-gradient(180deg,#f0b45e,#c47a24)');
                  return (
                    <button key={midi} aria-label={`Stab ${noteName(midi)} schlagen`}
                      className={`relative rounded-b-xl border touch-none flex flex-col justify-end items-center pb-1.5 transition ${black ? 'z-10' : ''}`}
                      style={{
                        flex: black ? '0.62 1 0%' : '1 1 0%', height: h, background: wood,
                        borderColor: expected ? 'var(--orange)' : 'rgba(0,0,0,.55)',
                        boxShadow: expected ? '0 0 0 2px var(--orange), 0 0 18px rgba(255,176,32,.8)'
                          : active ? '0 0 18px rgba(255,233,168,.85), inset 0 -8px 14px rgba(0,0,0,.35)'
                            : 'inset 0 3px 4px rgba(255,255,255,.35), inset 0 -8px 14px rgba(0,0,0,.35), 0 8px 16px rgba(0,0,0,.5)',
                        transform: active ? 'translateY(3px)' : undefined,
                        color: black || variant === 'marimba' ? '#fff3d6' : '#2b1a08',
                      }}
                      onPointerDown={(e) => {
                        e.preventDefault(); dragIdxRef.current = i;
                        if (rollMode) startRoll(midi); else hit(midi, 0.92);
                      }}
                      onPointerUp={stopRoll}
                      onPointerLeave={stopRoll}
                      onContextMenu={(e) => e.preventDefault()}>
                      <span className="w-2 h-2 rounded-full bg-black/45 mb-auto mt-2" aria-hidden />
                      <span className={`mono text-[10px] font-black ${midi % 12 === 0 ? 'text-[#ff3b26]' : ''}`}>{noteName(midi)}</span>
                    </button>
                  );
                })}
              </div>
              <div className="flex gap-[3px] mt-1" aria-hidden>
                {xyloBars.map((midi) => (
                  <div key={midi} className="rounded-b-md bg-gradient-to-b from-[#3a3a44] to-[#101014]"
                    style={{ flex: isBlack(midi) ? '0.62 1 0%' : '1 1 0%', height: 26 - (midi - 60) * 0.5 }} />
                ))}
              </div>
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5 mt-3">
            <button className={`${btn} bg-gradient-to-r from-[#c47a24] to-[var(--amber)] text-black`} onClick={rollButton}>
              🥁 Wirbel
            </button>
            <button aria-pressed={rollMode}
              className={`${btn} border ${rollMode ? 'bg-[var(--amber)] text-black border-[var(--amber)]' : 'bg-[var(--panel2)] border-[var(--line)]'}`}
              onClick={() => { setRollMode(!rollMode); setFeedback(!rollMode ? 'Wirbel-Modus: Stab gedrückt halten = Wirbel.' : 'Wirbel-Modus aus.'); }}>
              Wirbel halten
            </button>
            <button aria-pressed={pedal}
              className={`${btn} border ${pedal ? 'bg-[#4361ee] text-white border-[#4361ee]' : 'bg-[var(--panel2)] border-[var(--line)]'}`}
              onClick={() => {
                if (variant !== 'vibraphon') { setVariant('vibraphon'); cfgRef.current = { ...cfgRef.current, variant: 'vibraphon' }; }
                setPedal(!pedal);
                props.ensureCtx();
                window.setTimeout(() => hitRef.current(72, 0.9, false), 30);
                setFeedback(!pedal ? 'Vibraphon-Pedal unten – langer Sustain.' : 'Pedal oben – Töne klingen kurz.');
              }}>
              Pedal / Sustain {pedal ? 'an' : 'aus'}
            </button>
            <button className={`${btn} bg-[var(--panel2)] border border-[var(--line)]`} onClick={() => glissando(1)}>
              Lauf ↑
            </button>
            <button className={`${btn} bg-[var(--panel2)] border border-[var(--line)]`} onClick={() => glissando(-1)}>
              Lauf ↓
            </button>
          </div>
        </section>
      )}

      <section className={`${panel} mt-4 p-3 sm:p-4`} aria-label="Aufnahme und Tastatur">
        <div className="flex flex-wrap items-center gap-2">
          <button className={`${btn} ${recState === 'rec' ? 'bg-white text-black' : 'bg-[var(--red)] text-white'}`} onClick={toggleRec}>
            <Circle size={15} fill="currentColor" className={recState === 'rec' ? 'rec-blink' : ''} />
            {recState === 'rec' ? 'Aufnahme stoppen' : 'Aufnahme'}
          </button>
          <button className={`${btn} bg-[var(--amber)] text-black`} onClick={playRec} disabled={recCount === 0}>
            <Play size={15} /> Abspielen ({recCount})
          </button>
          <button aria-pressed={recLoop}
            className={`${btn} border ${recLoop ? 'bg-[var(--amber)] text-black border-[var(--amber)]' : 'bg-[var(--panel2)] border-[var(--line)]'}`}
            onClick={() => setRecLoop(!recLoop)}>
            <Repeat size={15} /> Loop
          </button>
          {recState === 'play' && (
            <button className={`${btn} bg-[var(--panel2)] border border-[var(--line)]`} onClick={stopRecPlay}>
              <Square size={15} /> Stopp
            </button>
          )}
          <span className="text-xs text-[var(--muted)]">Die große Aufnahme oben nimmt {isHarp ? 'die Harfe' : 'das Xylophon'} ebenfalls mit auf.</span>
          <span className="inline-flex items-center gap-1 ml-auto">
            <button className={`${btn} bg-[var(--panel2)] border border-[var(--line)]`} aria-label="Tastatur-Oktave tiefer"
              onClick={() => setOctShift((o) => Math.max(-1, o - 1))}><ChevronLeft size={15} /> Oktave</button>
            <span className="mono text-sm font-bold">{octShift > 0 ? `+${octShift}` : octShift}</span>
            <button className={`${btn} bg-[var(--panel2)] border border-[var(--line)]`} aria-label="Tastatur-Oktave höher"
              onClick={() => setOctShift((o) => Math.min(1, o + 1))}>Oktave <ChevronRight size={15} /></button>
          </span>
        </div>
        <p className="mt-2 text-xs text-[var(--muted)]">
          Tastatur <b className="mono text-[var(--amber)]">A W S E D F T G Y H U J K O L P</b> wie Klavier ab C4 ·
          <b className="mono text-[var(--amber)]"> Leertaste</b> {isHarp ? 'Arpeggio C-Dur' : 'Wirbel'} ·
          Touch/Maus: {isHarp ? 'Saite antippen oder darüber ziehen (Glissando), Multi-Touch geht.' : 'Stab antippen oder darüber ziehen, zwei Schlägel wechseln sich ab.'}
        </p>
      </section>

      <div className="grid lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] gap-4 mt-4">
        {props.seqSection}
        {props.padsSection}
      </div>
    </>
  );
}
export const syllablesOf = (word: string) =>
  Math.max(1, (word.toLowerCase().match(/[aeiouäöü]+/g) ?? []).length);

export function KaraokePanel(props: {
  currentTitle: string; ensureCtx: () => AudioContext; getDest: () => AudioNode;
}) {
  const btn = 'inline-flex items-center gap-1.5 px-3 py-2 rounded-lg font-semibold text-sm transition active:scale-95 disabled:opacity-40';
  const [selKey, setSelKey] = useState('blaue-berge');
  const [verseIdx, setVerseIdx] = useState(0);
  const [show, setShow] = useState(true);
  const [fontPx, setFontPx] = useState(30);
  const [autoScroll, setAutoScroll] = useState(true);
  const [singAlong, setSingAlong] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [wordIdx, setWordIdx] = useState(-1);
  const timersRef = useRef<number[]>([]);
  const lineRefs = useRef<(HTMLDivElement | null)[]>([]);
  const entry = LYRICS.find((l) => l.key === selKey) ?? LYRICS[0];
  const verse = entry.verses[Math.min(verseIdx, entry.verses.length - 1)];
  const words = useMemo(() => verse.flatMap((line, li) =>
    line.split(/\s+/).filter(Boolean).map((w) => ({ w, li }))), [verse]);
  const notes = useMemo(() => parseNotes(entry.notes).filter((n) => n.midi > 0), [entry]);
  const currentLine = wordIdx >= 0 && words[wordIdx] ? words[wordIdx].li : 0;

  const stop = useCallback(() => {
    timersRef.current.forEach((t) => window.clearTimeout(t));
    timersRef.current = [];
    setPlaying(false);
  }, []);
  useEffect(() => () => stop(), [stop]);
  useEffect(() => {
    const found = lyricForTitle(props.currentTitle);
    if (found && found.key !== selKey) { stop(); setSelKey(found.key); setVerseIdx(0); setWordIdx(-1); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.currentTitle]);
  useEffect(() => {
    if (playing && autoScroll) {
      lineRefs.current[currentLine]?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [currentLine, playing, autoScroll]);

  const play = () => {
    stop();
    const ctx = props.ensureCtx();
    void ctx.resume();
    const dest = props.getDest();
    const all = parseNotes(entry.notes);
    const totalBeats = all.reduce((a, n) => a + n.dur, 0);
    const secPerBeat = 60 / entry.bpm;
    const weights = words.map(({ w }) => syllablesOf(w));
    const totalW = weights.reduce((a, b) => a + b, 0) || 1;
    let acc = 0;
    words.forEach((_, i) => {
      const at = (acc / totalW) * totalBeats * secPerBeat * 1000;
      acc += weights[i];
      timersRef.current.push(window.setTimeout(() => setWordIdx(i), at));
    });
    let beat = 0;
    all.forEach((n) => {
      if (n.midi > 0) {
        const at = beat;
        timersRef.current.push(window.setTimeout(() => {
          const c = props.ensureCtx();
          startTone(c, dest, n.midi, singAlong ? 0.22 : 0.62, 'Grand Piano', c.currentTime,
            Math.max(0.18, n.dur * secPerBeat * 0.95));
        }, at * secPerBeat * 1000));
      }
      beat += n.dur;
    });
    timersRef.current.push(window.setTimeout(() => { setPlaying(false); setWordIdx(-1); },
      totalBeats * secPerBeat * 1000 + 500));
    setPlaying(true);
    setWordIdx(0);
  };

  const currentIsLyric = lyricForTitle(props.currentTitle);
  const hookKey = Object.keys(COPYRIGHT_HOOKS).find((k) => props.currentTitle.toLowerCase().includes(k));
  let wordCounter = -1;
  return (
    <section id="karaoke" className="mt-4 rounded-2xl border-2 border-[var(--amber)] bg-[var(--panel)] shadow-[0_10px_30px_rgba(0,0,0,.45)] p-3 sm:p-5"
      aria-label="Text und Karaoke">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="font-black text-xl sm:text-2xl">🎤 Text &amp; Karaoke</h2>
        <span className="text-sm text-[var(--muted)] [overflow-wrap:anywhere]">{entry.title} · {entry.bpm} BPM</span>
        <div className="ml-auto flex flex-wrap gap-1.5">
          <button className={`${btn} ${playing ? 'bg-white text-black' : 'bg-[var(--red)] text-white'}`}
            onClick={() => (playing ? stop() : play())}>
            {playing ? <Square size={15} /> : <Play size={15} />} {playing ? 'Stopp' : 'Karaoke abspielen'}
          </button>
          <button aria-pressed={singAlong} onClick={() => setSingAlong(!singAlong)}
            className={`${btn} border ${singAlong ? 'bg-[var(--amber)] text-black border-[var(--amber)]' : 'bg-[var(--panel2)] border-[var(--line)]'}`}>
            Mitsing-Modus {singAlong ? 'an (Melodie leise, Text groß)' : 'aus'}
          </button>
          <button aria-pressed={show} onClick={() => setShow(!show)}
            className={`${btn} bg-[var(--panel2)] border border-[var(--line)]`}>
            Text {show ? 'ausblenden' : 'anzeigen'}
          </button>
        </div>
      </div>
      <div className="flex flex-wrap gap-1.5 mt-3" role="group" aria-label="Lied mit Text wählen">
        {LYRICS.map((l) => (
          <button key={l.key} aria-pressed={selKey === l.key}
            onClick={() => { stop(); setSelKey(l.key); setVerseIdx(0); setWordIdx(-1); props.ensureCtx(); }}
            className={`px-2.5 py-1.5 rounded-full text-xs sm:text-sm font-bold transition active:scale-95 ${selKey === l.key
              ? 'bg-[var(--amber)] text-black' : 'bg-[var(--panel2)] border border-[var(--line)]'}`}>
            {l.key === 'blaue-berge' ? '🏔️ ' : ''}{l.title}
          </button>
        ))}
      </div>
      {!currentIsLyric && props.currentTitle && !/freemode|trompete$/i.test(props.currentTitle) && (
        <p className="mt-3 text-sm rounded-xl border border-[var(--line)] bg-black/40 px-3 py-2 [overflow-wrap:anywhere]" role="status">
          <b>{props.currentTitle}:</b> Text aus Urheberrecht nicht vollständig.
          {hookKey ? ` ${COPYRIGHT_HOOKS[hookKey]}` : ' Nur Titel – sing die Melodie auf „la-la“ mit oder wähle oben ein traditionelles Lied.'}
        </p>
      )}
      {show && (
        <>
          <div className="flex flex-wrap items-center gap-1.5 mt-3">
            <span className="text-xs uppercase tracking-wider text-[var(--muted)] font-bold">Strophe</span>
            {entry.verses.map((_, i) => (
              <button key={i} aria-pressed={verseIdx === i}
                onClick={() => { stop(); setVerseIdx(i); setWordIdx(-1); }}
                className={`w-9 h-9 rounded-full font-black transition active:scale-95 ${verseIdx === i
                  ? 'bg-[var(--red)] text-white' : 'bg-[var(--panel2)] border border-[var(--line)]'}`}>
                {i + 1}
              </button>
            ))}
            <span className="ml-2 text-xs uppercase tracking-wider text-[var(--muted)] font-bold">Schrift</span>
            <button className={`${btn} !px-2.5 bg-[var(--panel2)] border border-[var(--line)]`} aria-label="Schrift kleiner"
              onClick={() => setFontPx((f) => Math.max(18, f - 4))}>A−</button>
            <button className={`${btn} !px-2.5 bg-[var(--panel2)] border border-[var(--line)]`} aria-label="Schrift größer"
              onClick={() => setFontPx((f) => Math.min(52, f + 4))}>A+</button>
            <button aria-pressed={autoScroll} onClick={() => setAutoScroll(!autoScroll)}
              className={`${btn} border ${autoScroll ? 'bg-[var(--amber)] text-black border-[var(--amber)]' : 'bg-[var(--panel2)] border-[var(--line)]'}`}>
              Auto-Scroll {autoScroll ? 'an' : 'aus'}
            </button>
          </div>
          <div className="mt-3 rounded-2xl bg-[var(--paper)] text-[#1c1814] px-4 py-4 sm:px-6 max-h-[52dvh] overflow-y-auto">
            {verse.map((line, li) => {
              const isCurrent = playing && li === currentLine;
              const isNext = playing && li === currentLine + 1;
              const lineWords = line.split(/\s+/).filter(Boolean);
              return (
                <div key={li} ref={(el) => { lineRefs.current[li] = el; }}
                  className={`rounded-xl px-3 py-2 my-1 transition-all ${isCurrent ? 'bg-[#ffb020]/45 shadow-[inset_0_0_0_2px_#c2570a]' : ''}`}
                  style={{ opacity: !playing || isCurrent ? 1 : isNext ? 0.85 : 0.45 }}>
                  <p className="font-black leading-snug [overflow-wrap:anywhere]"
                    style={{ fontSize: isCurrent || singAlong ? `clamp(22px, ${(fontPx + (singAlong ? 10 : 6)) / 10}vw, ${fontPx + (singAlong ? 14 : 8)}px)` : `${Math.max(16, fontPx - 6)}px` }}>
                    {lineWords.map((w) => {
                      wordCounter += 1;
                      const idx = wordCounter;
                      const active = playing && idx === wordIdx;
                      const sung = playing && idx < wordIdx;
                      return (
                        <span key={idx} className={`rounded px-0.5 transition ${active ? 'bg-[var(--red)] text-white' : sung ? 'text-[#c2570a]' : ''}`}>
                          {w}{' '}
                        </span>
                      );
                    })}
                  </p>
                  {isCurrent && (
                    <p className="mono text-[11px] sm:text-xs text-[#7a4a12] mt-1 [overflow-wrap:anywhere]" aria-label="Silben und Noten der aktuellen Zeile">
                      {lineWords.map((w, wi) => {
                        const note = notes[Math.min(notes.length - 1,
                          Math.floor(((words.findIndex((x) => x.li === li) + wi) / Math.max(1, words.length)) * notes.length))];
                        return <span key={wi}>{w.replace(/[.,!]/g, '')}·{note ? noteName(note.midi) : ''}{'  '}</span>;
                      })}
                    </p>
                  )}
                </div>
              );
            })}
            <p className="text-xs text-[#7a6f5c] mt-2">
              Aktuelle Zeile groß, nächste Zeile darunter · Wort für Wort rot = jetzt singen · unter der Zeile stehen Silbe·Note.
            </p>
          </div>
        </>
      )}
    </section>
  );
}

export type LibEntry = {
  view: string; instrument: string; title: string; sub: string;
  level: string; stars: number; bpm: number; idx: number;
};
export function buildLibrary(): LibEntry[] {
  const out: LibEntry[] = [];
  const add = (view: string, instrument: string, arr: { title: string; level: string; stars: number; bpm: number }[],
    sub: (s: never) => string) => {
    arr.forEach((s, idx) => out.push({
      view, instrument, title: s.title, sub: sub(s as never), level: s.level, stars: s.stars, bpm: s.bpm, idx,
    }));
  };
  add('piano', 'Klavier', SONGS, (s: Song) => s.composer);
  add('drums', 'Schlagzeug', GROOVES, (s: Groove) => s.style);
  add('violin', 'Geige', V_SONGS, (s: Song) => s.composer);
  add('sax', 'Saxophon', SAX_SONGS, (s: SaxSong) => s.style);
  add('blech', 'Blechtrommel', BLECH_SONGS, (s: BlechSong) => s.style);
  add('tongue', 'Tongue Drum', TONGUE_SONGS, (s: TongueSong) => s.style);
  add('guitar', 'E-Gitarre', GUITAR_SONGS, (s: GuitarSong) => s.artist);
  add('bass', 'E-Bass', BASS_SONGS, (s: BassSong) => s.artist);
  add('tubes', 'Plastikrohre', TUBE_SONGS, (s: TubeSong) => s.style);
  add('trumpet', 'Trompete', TRUMPET_SONGS, (s: TrumpetSong) => s.style);
  add('flute', 'Querflöte', FLUTE_SONGS, (s: FluteSong) => s.style);
  add('harp', 'Harfe', HARP_SONGS, (s: HXSong) => s.sub);
  add('xylo', 'Xylophon', XYLO_SONGS, (s: HXSong) => s.sub);
  return out;
}
export function TrackLibrary(props: { onLoad: (e: LibEntry) => void }) {
  const [query, setQuery] = useState('');
  const [level, setLevel] = useState('Alle');
  const all = useMemo(buildLibrary, []);
  const q = query.trim().toLowerCase();
  const shown = all.filter((e) =>
    (level === 'Alle' || e.level === level) &&
    (!q || `${e.title} ${e.instrument} ${e.sub}`.toLowerCase().includes(q)));
  return (
    <section id="alle-tracks" className="mt-4 rounded-2xl border border-[var(--line)] bg-[var(--panel)] shadow-[0_10px_30px_rgba(0,0,0,.45)] p-3 sm:p-5"
      aria-label="Alle Tracks Bibliothek">
      <div className="flex flex-wrap items-center gap-2">
        <ListMusic size={20} className="text-[var(--orange)]" />
        <h2 className="font-black text-xl sm:text-2xl">Alle Tracks</h2>
        <span className="mono text-sm text-[var(--amber)] font-bold" role="status">
          {shown.length} von {all.length} Tracks · 13 Instrumente
        </span>
      </div>
      <div className="flex flex-wrap gap-2 mt-3">
        <input value={query} onChange={(e) => setQuery(e.target.value)} type="search"
          placeholder="Suche: Titel oder Instrument, z. B. blauen Bergen, Trompete, Ode …"
          aria-label="Tracks nach Titel oder Instrument suchen"
          className="flex-1 min-w-[220px] rounded-xl border border-[var(--line)] bg-black/50 px-3 py-2.5 text-base outline-none focus:border-[var(--amber)]" />
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Schwierigkeit filtern">
          {['Alle', 'Leicht', 'Mittel', 'Schwer', 'Profi'].map((l) => (
            <button key={l} aria-pressed={level === l} onClick={() => setLevel(l)}
              className={`px-3 py-2 rounded-lg text-sm font-bold transition active:scale-95 ${level === l
                ? 'bg-[var(--amber)] text-black' : 'bg-[var(--panel2)] border border-[var(--line)]'}`}>
              {l}
            </button>
          ))}
        </div>
      </div>
      {shown.length === 0 ? (
        <p className="mt-4 text-[var(--muted)]">Kein Track gefunden – Suche oder Filter ändern.</p>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2 mt-3 max-h-[62dvh] overflow-y-auto pr-1">
          {shown.map((e) => (
            <button key={`${e.view}-${e.idx}`} onClick={() => props.onLoad(e)}
              className={`text-left rounded-xl border p-3 transition active:scale-[0.98] ${e.title.toLowerCase().includes('blauen bergen')
                ? 'border-[var(--amber)] bg-[#2a1c05]' : 'border-[var(--line)] bg-[var(--panel2)] hover:border-[#4a4a54]'}`}>
              <span className="mono text-[11px] text-[var(--muted)]">
                {e.instrument} · {e.bpm} BPM · {e.level} · {e.stars}/10
                {lyricForTitle(e.title) ? ' · 🎤 Text' : ''}
              </span>
              <span className="block font-bold leading-snug mt-0.5 [overflow-wrap:anywhere]">{e.title}</span>
              <span className="block text-xs text-[var(--muted)] [overflow-wrap:anywhere]">{e.sub}</span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

