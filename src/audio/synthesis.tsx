import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Play, Square, Circle, Repeat, Trash2, Download, HelpCircle, X, Volume2, Music, Drum, Piano, Save, FolderOpen, Star, Check, RotateCcw, Gauge, Disc3, ListMusic, Sparkles, ChevronLeft, ChevronRight, Zap, SlidersHorizontal, Music4, AudioLines, Target, Waves, Wind, BookOpen, Leaf, Timer, Hand, FolderGit2 } from 'lucide-react';
import { Instrument, freq } from '../core/piano-data';
import { KIT_PARAMS, KitName, PIECES, PieceId } from '../instruments/schlagzeug/data';

/* ============================== Audio-Synthese ============================== */

export function noiseBuffer(ctx: BaseAudioContext): AudioBuffer {
  const len = ctx.sampleRate;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}

export function playDrumSound(ctx: BaseAudioContext, dest: AudioNode, name: string, vel: number, time: number, bank: 'A' | 'B') {
  const pitch = bank === 'B' ? 0.78 : 1;
  const out = ctx.createGain(); out.gain.value = vel; out.connect(dest);
  const noise = (dur: number, filterType: BiquadFilterType, freqHz: number, q = 0.8, gain = 1) => {
    const src = ctx.createBufferSource(); src.buffer = noiseBuffer(ctx);
    const f = ctx.createBiquadFilter(); f.type = filterType; f.frequency.value = freqHz; f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + dur);
    src.connect(f); f.connect(g); g.connect(out);
    src.start(time); src.stop(time + dur + 0.05);
  };
  const tone = (type: OscillatorType, f0: number, f1: number, dur: number, gain = 1) => {
    const o = ctx.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f0 * pitch, time);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1 * pitch), time + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + dur);
    o.connect(g); g.connect(out); o.start(time); o.stop(time + dur + 0.05);
  };
  if (name.includes('Kick')) { tone('sine', 160, 45, 0.28, 1.2); noise(0.03, 'highpass', 2000, 0.7, 0.25); }
  else if (name.includes('808')) { tone('sine', 110, 38, 0.9, 1.1); }
  else if (name.includes('Snare')) { noise(0.16, 'bandpass', 1800, 0.6, 0.9); tone('triangle', 195, 140, 0.09, 0.5); }
  else if (name.includes('HiHat offen') || name.includes('Hat Wash')) noise(0.45, 'highpass', 7500, 0.7, 0.5);
  else if (name.includes('HiHat') || name.includes('Hat')) noise(0.05, 'highpass', 8000, 0.7, 0.45);
  else if (name.includes('Clap')) { [0, 0.02, 0.04].forEach(() => noise(0.12, 'bandpass', 1300, 1.6, 0.7)); noise(0.25, 'bandpass', 1300, 1.2, 0.4); }
  else if (name.includes('Tom tief') || name.includes('Floor')) tone('sine', 130, 70, 0.4, 0.9);
  else if (name.includes('Tom hoch') || name.includes('Hi Tom')) tone('sine', 220, 130, 0.3, 0.9);
  else if (name.includes('Tom')) tone('sine', 170, 95, 0.35, 0.9);
  else if (name.includes('Crash') || name.includes('China')) { noise(1.4, 'highpass', 5200, 0.5, 0.7); noise(0.8, 'bandpass', 9000, 0.4, 0.4); }
  else if (name.includes('Ride') || name.includes('Bell')) { noise(0.7, 'highpass', 9000, 0.5, 0.3); tone('square', 6200, 6100, 0.25, 0.05); }
  else if (name.includes('Shaker') || name.includes('Tamburin')) noise(0.09, 'bandpass', 6500, 1.2, 0.55);
  else if (name.includes('Rim') || name.includes('Woodblock')) { tone('square', 1700, 1500, 0.045, 0.35); noise(0.03, 'bandpass', 3000, 2, 0.4); }
  else if (name.includes('Cowbell') || name.includes('Agogo')) { tone('square', 587, 587, 0.35, 0.22); tone('square', 845, 845, 0.3, 0.18); }
  else if (name.includes('Snap')) noise(0.07, 'bandpass', 2200, 2.5, 0.8);
  else if (name.includes('Bongo')) tone('sine', 330, 240, 0.18, 0.7);
  else { tone('triangle', 420, 300, 0.15, 0.6); noise(0.05, 'bandpass', 4000, 1, 0.3); }
}

/* Hochwertiges synthetisiertes Drum-Kit */
export function playKitSound(ctx: BaseAudioContext, dest: AudioNode, piece: PieceId, vel: number, time: number,
  kit: KitName, mixer: Record<string, number>, tuning: { kick: number; snare: number; toms: number }) {
  const kp = KIT_PARAMS[kit];
  const groupGain = (mixer[PIECES[piece].group] ?? 85) / 100;
  const out = ctx.createGain();
  out.gain.value = Math.max(0.02, vel) * kp.gain * groupGain;
  if (kit === 'Lo-Fi') {
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600;
    out.connect(lp); lp.connect(dest);
  } else out.connect(dest);
  const P = kp.pitch, D = kp.decay, B = kp.bright;
  const tune = (semi: number) => Math.pow(2, semi / 12);
  const noise = (dur: number, type: BiquadFilterType, f: number, q = 0.8, gain = 1, at = 0) => {
    const src = ctx.createBufferSource(); src.buffer = noiseBuffer(ctx);
    const flt = ctx.createBiquadFilter(); flt.type = type; flt.frequency.value = f * B; flt.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, time + at);
    g.gain.exponentialRampToValueAtTime(0.001, time + at + dur * D);
    src.connect(flt); flt.connect(g); g.connect(out);
    src.start(time + at); src.stop(time + at + dur * D + 0.05);
  };
  const tone = (type: OscillatorType, f0: number, f1: number, dur: number, gain = 1, at = 0) => {
    const o = ctx.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(Math.max(25, f0), time + at);
    o.frequency.exponentialRampToValueAtTime(Math.max(25, f1), time + at + dur * D);
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, time + at);
    g.gain.exponentialRampToValueAtTime(0.001, time + at + dur * D);
    o.connect(g); g.connect(out); o.start(time + at); o.stop(time + at + dur * D + 0.05);
  };
  const metal = (dur: number, gain: number, base = 8200) => {
    [1, 1.34, 1.67, 2.11].forEach((m, i) => {
      const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = base * m * P;
      const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 6500 * B;
      const g = ctx.createGain();
      g.gain.setValueAtTime(gain / (i + 1.4), time);
      g.gain.exponentialRampToValueAtTime(0.001, time + dur * D);
      o.connect(hp); hp.connect(g); g.connect(out);
      o.start(time); o.stop(time + dur * D + 0.05);
    });
  };
  const velBright = 0.6 + vel * 0.7;
  switch (piece) {
    case 'kick': {
      const tk = tune(tuning.kick);
      if (kit === 'Electronic/808') { tone('sine', 130 * tk, 40 * tk, 1.1, 1.25); noise(0.02, 'highpass', 3000, 0.7, 0.12); }
      else {
        tone('sine', 165 * P * tk, 44 * P * tk, 0.24, 1.3);
        tone('sine', 320 * P * tk, 90 * P * tk, 0.06, 0.35);
        noise(0.025, 'highpass', 1800 * velBright, 0.7, kit === 'Metal' ? 0.5 : 0.28);
      }
      break;
    }
    case 'snare': case 'rim': {
      const ts = tune(tuning.snare);
      if (kit === 'Jazz') { noise(0.32, 'bandpass', 3200, 0.5, 0.55); noise(0.18, 'highpass', 6000, 0.6, 0.3); }
      else {
        noise(0.17, 'bandpass', 1900 * velBright, 0.55, 0.95);
        noise(0.09, 'highpass', 5200, 0.6, 0.5);
      }
      tone('triangle', 196 * P * ts, 138 * P * ts, 0.1, 0.55);
      tone('sine', 330 * P * ts, 240 * P * ts, 0.05, 0.22);
      if (piece === 'rim') { tone('square', 1450 * P, 1200 * P, 0.05, 0.32); noise(0.04, 'bandpass', 3400, 2, 0.55); }
      break;
    }
    case 'hihat': metal(0.055, 0.34); noise(0.045, 'highpass', 8200, 0.7, 0.4); break;
    case 'openhat': metal(0.5, 0.3); noise(0.48, 'highpass', 7800, 0.7, 0.42); break;
    case 'pedal': metal(0.07, 0.22, 7000); noise(0.06, 'bandpass', 5200, 1.4, 0.5); break;
    case 'crash1': case 'crash2': {
      const f = piece === 'crash1' ? 4800 : 5600;
      noise(1.6, 'highpass', f, 0.45, 0.75); noise(0.9, 'bandpass', 9200, 0.4, 0.45); metal(1.1, 0.1, 7600);
      break;
    }
    case 'splash': noise(0.55, 'highpass', 6800, 0.5, 0.55); metal(0.4, 0.12, 9200); break;
    case 'china': noise(1.15, 'bandpass', 4200, 0.7, 0.8); noise(0.8, 'highpass', 6000, 0.5, 0.55); metal(0.7, 0.1, 6400); break;
    case 'ride': metal(0.85, 0.13, 6800); noise(0.65, 'highpass', 8800, 0.5, 0.3); tone('sine', 5120 * P, 5050 * P, 0.3, 0.05); break;
    case 'bell': tone('square', 5870 * P, 5800 * P, 0.4, 0.1); tone('sine', 3920 * P, 3900 * P, 0.5, 0.14); metal(0.5, 0.08, 7200); break;
    case 'tom1': case 'tom2': case 'floor': {
      const base = piece === 'tom1' ? 196 : piece === 'tom2' ? 156 : 110;
      const tt = tune(tuning.toms);
      tone('sine', base * 1.35 * P * tt, base * 0.82 * P * tt, 0.5, 1.0);
      tone('triangle', base * 2.02 * P * tt, base * 1.5 * P * tt, 0.18, 0.25);
      noise(0.03, 'bandpass', 2400 * velBright, 1, 0.22);
      break;
    }
    case 'cowbell': tone('square', 562 * P, 562 * P, 0.38, 0.24); tone('square', 845 * P, 845 * P, 0.32, 0.19); noise(0.03, 'highpass', 4000, 0.7, 0.15); break;
    case 'tamb': [0, 0.03, 0.06].forEach((at) => noise(0.14, 'highpass', 7200, 0.8, 0.4, at)); metal(0.22, 0.1, 9800); break;
    case 'shaker': noise(0.1, 'bandpass', 6400, 1.1, 0.6); noise(0.07, 'bandpass', 8400, 1.2, 0.35, 0.035); break;
  }
}

export type Voice = { stop: (when?: number) => void };
export function startTone(ctx: BaseAudioContext, dest: AudioNode, midi: number, vel: number,
  instrument: Instrument, time: number, dur?: number): Voice {
  const f = freq(midi);
  const g = ctx.createGain(); g.connect(dest);
  const oscs: OscillatorNode[] = [];
  const add = (type: OscillatorType, mult: number, amp: number, detune = 0) => {
    const o = ctx.createOscillator(); o.type = type; o.frequency.value = f * mult; o.detune.value = detune;
    const og = ctx.createGain(); og.gain.value = amp;
    o.connect(og); og.connect(g); o.start(time); oscs.push(o);
  };
  let attack = 0.004, peak = 0.55 * vel, decayTo = 0.12 * vel, decayTime = 1.6;
  if (instrument === 'Grand Piano') { add('sine', 1, 1); add('triangle', 2, 0.45); add('sine', 3, 0.18); add('sine', 4, 0.07); }
  else if (instrument === 'E-Piano') { add('sine', 1, 1); add('sine', 2, 0.35); add('sine', 3.98, 0.22); decayTime = 2.4; decayTo = 0.05 * vel; }
  else if (instrument === 'Orgel') { add('sine', 1, 0.9); add('sine', 2, 0.5); add('sine', 3, 0.3); add('sine', 4, 0.2); attack = 0.02; decayTo = peak * 0.9; decayTime = 0.1; }
  else if (instrument === 'Synth') {
    const flt = ctx.createBiquadFilter(); flt.type = 'lowpass'; flt.frequency.value = 900 + vel * 2600; flt.Q.value = 4;
    flt.connect(g);
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f;
    const o2 = ctx.createOscillator(); o2.type = 'square'; o2.frequency.value = f / 2;
    const og2 = ctx.createGain(); og2.gain.value = 0.4;
    o.connect(flt); o2.connect(og2); og2.connect(flt);
    o.start(time); o2.start(time); oscs.push(o, o2);
    attack = 0.01; decayTo = peak * 0.65; decayTime = 0.25;
  } else {
    add('sawtooth', 1, 0.4, -6); add('sawtooth', 1, 0.4, 6); add('sawtooth', 2, 0.12);
    attack = 0.28; decayTo = peak * 0.85; decayTime = 0.4; peak = 0.34 * vel;
  }
  g.gain.setValueAtTime(0.0001, time);
  g.gain.exponentialRampToValueAtTime(Math.max(0.001, peak), time + attack);
  g.gain.exponentialRampToValueAtTime(Math.max(0.001, decayTo), time + attack + decayTime);
  let stopped = false;
  const stop = (when = ctx.currentTime) => {
    if (stopped) return; stopped = true;
    const rel = instrument === 'Streicher' ? 0.35 : instrument === 'Orgel' ? 0.08 : 0.12;
    try {
      g.gain.cancelScheduledValues(when);
      g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), when);
      g.gain.exponentialRampToValueAtTime(0.0001, when + rel);
    } catch { /* noop */ }
    oscs.forEach((o) => { try { o.stop(when + rel + 0.1); } catch { /* noop */ } });
  };
  if (dur !== undefined) stop(time + Math.max(0.08, dur));
  else {
    /* Sicherheits-Ausklang: keine Stimme klingt endlos weiter */
    const maxRing = instrument === 'Grand Piano' || instrument === 'E-Piano' ? 5 : 12;
    oscs.forEach((o) => { try { o.stop(time + maxRing); } catch { /* noop */ } });
  }
  return { stop };
}

