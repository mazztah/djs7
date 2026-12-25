import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Play, Square, Circle, Repeat, Trash2, Download, HelpCircle, X, Volume2, Music, Drum, Piano, Save, FolderOpen, Star, Check, RotateCcw, Gauge, Disc3, ListMusic, Sparkles, ChevronLeft, ChevronRight, Zap, SlidersHorizontal, Music4, AudioLines, Target, Waves, Wind, BookOpen, Leaf, Timer, Hand, FolderGit2 } from 'lucide-react';
import { noiseBuffer } from '../../audio/synthesis';
import { freq } from '../../core/piano-data';
import { driveCurve } from '../e-gitarre/index';

/* ============================== HEAVY BASS: 24 Buttons, Klirrfaktor & Kammerflimmern ============================== */

export type HeavyBassDef = { type: string; color: string; pattern: string; semi: number; decay: number; cutoff: number };
export const HEAVY_BASS: HeavyBassDef[] = [
  { type: 'Sub', color: '#4361ee', pattern: 'x.......x.......', semi: 0, decay: 1.5, cutoff: 220 },
  { type: '808', color: '#7209b7', pattern: 'x.....x...x.....', semi: 0, decay: 1.9, cutoff: 320 },
  { type: 'Reese', color: '#b5179e', pattern: 'x..x..x.x..x..x.', semi: 0, decay: 0.85, cutoff: 620 },
  { type: 'Wobble', color: '#06d6a0', pattern: 'x.x.x.x.x.x.x.x.', semi: 0, decay: 0.5, cutoff: 900 },
  { type: 'Growl', color: '#8ac926', pattern: 'x...x..xx...x...', semi: 3, decay: 0.8, cutoff: 1100 },
  { type: 'Distortion', color: '#e8321e', pattern: 'x.x...x.x.x...x.', semi: 0, decay: 0.7, cutoff: 1600 },
  { type: 'FM', color: '#118ab2', pattern: 'x..x....x..x..x.', semi: 7, decay: 0.65, cutoff: 1400 },
  { type: 'Acid', color: '#ffd60a', pattern: 'xxxxxxxxxxxxxxxx', semi: 12, decay: 0.32, cutoff: 2400 },
  { type: 'Dubstep', color: '#f72585', pattern: 'x.....x.x.......', semi: 0, decay: 1.0, cutoff: 1000 },
  { type: 'Hardstyle Kick-Bass', color: '#ff7a1a', pattern: 'x...x...x...x...', semi: 0, decay: 0.55, cutoff: 1300 },
  { type: 'Gabber', color: '#d90429', pattern: 'x...x...x...x.xx', semi: -2, decay: 0.45, cutoff: 1800 },
  { type: 'Industrial', color: '#9aa3ad', pattern: 'x..x.x..x..x.x..', semi: 6, decay: 0.6, cutoff: 2100 },
  { type: 'Neuro', color: '#2ec4b6', pattern: 'x..xx..x.x..xx..', semi: 1, decay: 0.55, cutoff: 1250 },
  { type: 'Deep', color: '#3a0ca3', pattern: 'x...............', semi: -5, decay: 2.4, cutoff: 180 },
  { type: 'Punch', color: '#fb8500', pattern: 'x..x....x..x....', semi: 0, decay: 0.38, cutoff: 950 },
  { type: 'Rumble', color: '#6a4c93', pattern: 'x.......x...x...', semi: -7, decay: 2.0, cutoff: 160 },
  { type: 'Laser', color: '#4cc9f0', pattern: '....x.......x...', semi: 19, decay: 0.5, cutoff: 2800 },
  { type: 'Siren', color: '#ff4d6d', pattern: 'x.......x.......', semi: 12, decay: 1.3, cutoff: 1900 },
  { type: 'Heartbeat', color: '#ef476f', pattern: 'x..x....x..x....', semi: 0, decay: 0.5, cutoff: 300 },
  { type: 'Kammer', color: '#e63946', pattern: 'x.x..x...xx..x..', semi: 0, decay: 0.7, cutoff: 800 },
  { type: 'Flimmer', color: '#ffb020', pattern: 'x.xxx.x.x.xxx.x.', semi: 5, decay: 0.45, cutoff: 1500 },
  { type: 'Klirr', color: '#ffbe0b', pattern: 'x.x.x...x.x.x...', semi: 0, decay: 0.6, cutoff: 2600 },
  { type: 'Monster', color: '#386641', pattern: 'x.....x...x..x..', semi: -12, decay: 1.4, cutoff: 520 },
  { type: 'Erdbeben', color: '#7f5539', pattern: 'x...............', semi: -12, decay: 3.0, cutoff: 130 },
];
export const HB_ROOTS = [
  { label: 'E1', midi: 28 }, { label: 'F1', midi: 29 }, { label: 'F#1', midi: 30 },
  { label: 'G1', midi: 31 }, { label: 'A1', midi: 33 }, { label: 'C2', midi: 36 },
];
export type HbOpts = { klirr: number; flimmer: number; vol: number; sub: number; root: number; bpm: number };
export type HbTrack = { steps: boolean[]; muted: boolean };

export function playHeavyBass(ctx: BaseAudioContext, dest: AudioNode, idx: number, time: number, o: HbOpts, vel = 1) {
  const def = HEAVY_BASS[idx];
  if (!def) return;
  const fl = Math.min(100, Math.max(0, o.flimmer)) / 100;
  const thd = Math.min(100, Math.max(0, o.klirr));
  /* Kammerflimmern: unregelmäßiges Timing / Lautstärke / Filter pro Schlag */
  const jitter = fl > 0 ? (Math.random() * 2 - 1) * fl * 0.05 : 0;
  const t = Math.max(ctx.currentTime, time + jitter);
  const flGain = 1 + (Math.random() * 2 - 1) * fl * 0.45;
  const flCut = 1 + (Math.random() * 2 - 1) * fl * 0.8;
  const f0 = freq(o.root + def.semi);
  const dur = def.decay;
  const out = ctx.createGain();
  out.gain.value = Math.max(0.02, vel) * (o.vol / 100) * 0.95 * flGain;
  out.connect(dest);
  /* Klirrfaktor: Waveshaper-Sättigung, THD 0,1 % = fast sauber, 80 % = kaputt */
  const driveAmt = Math.sqrt(thd / 100) * 62 + (def.type === 'Distortion' ? 26 : def.type === 'Klirr' ? 34 : 0);
  const pre = ctx.createGain(); pre.gain.value = 1 + driveAmt / 26;
  const shaper = ctx.createWaveShaper(); shaper.curve = driveCurve(driveAmt); shaper.oversample = '2x';
  const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.Q.value = def.type === 'Acid' ? 14 : 1.1;
  const cutBase = Math.max(70, def.cutoff * flCut * (1 + thd / 160));
  if (def.type === 'Acid') {
    filter.frequency.setValueAtTime(cutBase * 2.6, t);
    filter.frequency.exponentialRampToValueAtTime(Math.max(90, cutBase * 0.35), t + 0.24);
  } else filter.frequency.setValueAtTime(cutBase, t);
  const body = ctx.createGain(); body.gain.value = 0.9;
  pre.connect(shaper); shaper.connect(filter); filter.connect(body); body.connect(out);
  /* Wobble/Dubstep/Neuro: tempo-synchrone Filter-LFO (1/8) */
  if (def.type === 'Wobble' || def.type === 'Dubstep' || def.type === 'Neuro' || def.type === 'Reese') {
    const lfo = ctx.createOscillator(); lfo.type = 'sine';
    lfo.frequency.value = (o.bpm / 60) * (def.type === 'Dubstep' ? 1 : 2);
    const lg = ctx.createGain(); lg.gain.value = cutBase * 0.75;
    lfo.connect(lg); lg.connect(filter.frequency); lfo.start(t); lfo.stop(t + dur + 0.1);
  }
  /* Kammerflimmern-LFOs: zwei zufällige Raten auf Gain + Filter = Herzflimmern-Pulsieren */
  if (fl > 0.02) {
    [2.5 + Math.random() * 6, 5 + Math.random() * 9].forEach((rate, i) => {
      const lfo = ctx.createOscillator(); lfo.type = i ? 'triangle' : 'sine'; lfo.frequency.value = rate;
      const lg = ctx.createGain(); lg.gain.value = fl * (i ? cutBase * 0.55 : 0.34);
      lfo.connect(lg); lg.connect(i ? filter.frequency : out.gain);
      lfo.start(t); lfo.stop(t + dur + 0.1);
    });
  }
  const env = (peak: number, d: number, at = 0) => {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t + at);
    g.gain.exponentialRampToValueAtTime(Math.max(0.001, peak), t + at + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + at + Math.max(0.09, d));
    return g;
  };
  const osc = (type: OscillatorType, f: number, peak: number, d: number, destNode: AudioNode, at = 0, detune = 0) => {
    const os = ctx.createOscillator(); os.type = type; os.detune.value = detune;
    const kickLike = def.type === '808' || def.type === 'Hardstyle Kick-Bass' || def.type === 'Gabber' || def.type === 'Punch';
    if (def.type === 'Laser') {
      os.frequency.setValueAtTime(f * 3.2, t + at);
      os.frequency.exponentialRampToValueAtTime(Math.max(28, f * 0.5), t + at + d);
    } else if (kickLike) {
      os.frequency.setValueAtTime(f * 2.4, t + at);
      os.frequency.exponentialRampToValueAtTime(Math.max(26, f), t + at + Math.min(0.32, d * 0.55));
    } else if (def.type === 'Siren') {
      os.frequency.setValueAtTime(f, t + at);
      os.frequency.linearRampToValueAtTime(f * 1.5, t + at + d * 0.45);
      os.frequency.linearRampToValueAtTime(f * 0.94, t + at + d);
    } else os.frequency.value = f;
    const g = env(peak, d, at);
    os.connect(g); g.connect(destNode); os.start(t + at); os.stop(t + at + d + 0.12);
    return os;
  };
  /* Sinus-Sub (direkt, mit Sub-Boost) + harmonischer Körper durch den Klirr-Shaper */
  const subGain = 0.85 * (0.35 + (o.sub / 100) * 1.25);
  osc('sine', f0, subGain, dur, out);
  osc('sine', f0 / 2, subGain * (def.type === 'Monster' || def.type === 'Erdbeben' || def.type === 'Rumble' ? 0.8 : 0.22), dur, out);
  const sawAmt = def.type === 'Sub' || def.type === 'Deep' ? 0.14 : 0.5;
  osc('sawtooth', f0, sawAmt, dur * 0.92, pre);
  if (def.type === 'Reese' || def.type === 'Neuro' || def.type === 'Monster') {
    osc('sawtooth', f0, 0.42, dur * 0.92, pre, 0, -14);
    osc('sawtooth', f0, 0.42, dur * 0.92, pre, 0, 14);
  }
  osc('square', f0 * 2, 0.16 + thd / 420, dur * 0.6, pre);
  osc('triangle', f0 * 3, 0.05 + thd / 650, dur * 0.42, pre);
  if (def.type === 'Klirr' || def.type === 'Industrial') osc('square', f0 * 3.01, 0.22, dur * 0.5, pre, 0, 7);
  /* FM / Acid / Laser: Modulator auf die Trägerfrequenz */
  if (def.type === 'FM' || def.type === 'Acid' || def.type === 'Laser' || def.type === 'Growl') {
    const carrier = osc('sine', f0 * 2, 0.34, dur * 0.8, pre);
    const mod = ctx.createOscillator(); mod.type = 'sine';
    mod.frequency.value = f0 * (def.type === 'Growl' ? 0.5 : 2.99);
    const mg = ctx.createGain();
    mg.gain.setValueAtTime(f0 * (def.type === 'Growl' ? 2.2 : 5.5), t);
    mg.gain.exponentialRampToValueAtTime(1, t + dur * 0.7);
    mod.connect(mg); mg.connect(carrier.frequency); mod.start(t); mod.stop(t + dur + 0.1);
  }
  if (def.type === 'Growl' || def.type === 'Kammer' || def.type === 'Flimmer') {
    const am = ctx.createOscillator(); am.type = 'sine';
    am.frequency.value = def.type === 'Growl' ? 29 : 6 + Math.random() * 11;
    const ag = ctx.createGain(); ag.gain.value = def.type === 'Growl' ? 0.36 : 0.3;
    am.connect(ag); ag.connect(body.gain); am.start(t); am.stop(t + dur + 0.1);
  }
  /* Heartbeat / Kammer: zweiter, unregelmäßiger Nachschlag */
  if (def.type === 'Heartbeat') {
    osc('sine', f0, subGain * 0.72, 0.34, out, 0.27);
    osc('sawtooth', f0, 0.2, 0.3, pre, 0.27);
  }
  if (def.type === 'Kammer') {
    [0.16 + Math.random() * 0.14, 0.38 + Math.random() * 0.3].forEach((at) => {
      osc('sine', f0 * (0.94 + Math.random() * 0.14), subGain * (0.35 + Math.random() * 0.4), 0.3, out, at);
    });
  }
  /* Kick-Klick / Rumble / Industrial-Noise */
  const noisy = def.type === 'Hardstyle Kick-Bass' || def.type === 'Gabber' || def.type === 'Punch'
    || def.type === 'Rumble' || def.type === 'Erdbeben' || def.type === 'Industrial';
  if (noisy) {
    const src = ctx.createBufferSource(); src.buffer = noiseBuffer(ctx); src.loop = true;
    const nf = ctx.createBiquadFilter();
    nf.type = def.type === 'Rumble' || def.type === 'Erdbeben' ? 'lowpass' : 'bandpass';
    nf.frequency.value = def.type === 'Industrial' ? 2600 : def.type === 'Rumble' || def.type === 'Erdbeben' ? 110 : 1900;
    nf.Q.value = 0.8;
    const nd = def.type === 'Rumble' || def.type === 'Erdbeben' ? dur : 0.07;
    const ng = env(def.type === 'Industrial' ? 0.4 : 0.34, nd);
    src.connect(nf); nf.connect(ng); ng.connect(out);
    src.start(t); src.stop(t + nd + 0.08);
  }
}

/* Live-Messbalken: Klirrfaktor (THD) + unregelmäßiger Puls – eigener kleiner Takt, kein App-Rerender */
export function HbLiveMeter({ klirr, flimmer, bpm }: { klirr: number; flimmer: number; bpm: number }) {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const iv = window.setInterval(() => setTick((x) => x + 1), 170);
    return () => window.clearInterval(iv);
  }, []);
  const wob = Math.sin(tick * 2.7) * 0.5 + Math.sin(tick * 7.3) * 0.5;
  const meter = Math.min(100, Math.max(0, klirr * (0.82 + wob * 0.28) + flimmer * 0.06 * Math.abs(wob)));
  const spread = Math.round(flimmer * 0.3);
  const pulse = Math.round(bpm + wob * spread);
  const ecg = Array.from({ length: 25 }, (_, i) => {
    const ph = (i + tick * 2) % 8;
    const y = ph === 3 ? 3 : ph === 4 ? 21 : ph === 5 ? 9 : 13 + Math.sin(i * 1.7 + tick) * (flimmer / 28);
    return `${i * 8},${Math.max(1, Math.min(23, y))}`;
  }).join(' ');
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
      <span className="flex items-center gap-2 flex-1 min-w-[190px]">
        <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--muted)] whitespace-nowrap">Klirr-Messung</span>
        <span className="h-3 flex-1 rounded-full bg-black/70 border border-[var(--line)] overflow-hidden" role="meter"
          aria-label="Klirrfaktor live" aria-valuenow={Math.round(meter)} aria-valuemin={0} aria-valuemax={100}>
          <span className="block h-full rounded-full transition-[width] duration-150"
            style={{ width: `${meter}%`, background: 'linear-gradient(90deg,#06d6a0,#ffd60a 45%,#ff7a1a 70%,#e8321e)' }} />
        </span>
        <b className="mono text-sm text-[var(--amber)] whitespace-nowrap">{meter.toFixed(meter < 10 ? 1 : 0)} % THD</b>
      </span>
      <span className="flex items-center gap-2">
        <svg viewBox="0 0 192 24" className="w-28 h-6 shrink-0" aria-hidden>
          <polyline points={ecg} fill="none" stroke={flimmer > 55 ? '#e8321e' : flimmer > 8 ? '#ffb020' : '#06d6a0'} strokeWidth="2" />
        </svg>
        <span className="mono text-sm whitespace-nowrap">
          Puls <b className={flimmer > 55 ? 'text-[var(--red)]' : 'text-[var(--amber)]'}>{pulse} BPM</b>
          {spread > 0 ? <span className="text-[var(--muted)]"> ({bpm}±{spread})</span> : <span className="text-[var(--muted)]"> stabil</span>}
        </span>
      </span>
    </div>
  );
}

