import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Play, Square, Circle, Repeat, Trash2, Download, HelpCircle, X, Volume2, Music, Drum, Piano, Save, FolderOpen, Star, Check, RotateCcw, Gauge, Disc3, ListMusic, Sparkles, ChevronLeft, ChevronRight, Zap, SlidersHorizontal, Music4, AudioLines, Target, Waves, Wind, BookOpen, Leaf, Timer, Hand, FolderGit2 } from 'lucide-react';
import { Instrument } from '../core/piano-data';


/* ============================== Audio-Fix: ein globaler AudioContext ==============================
   Behebt „kein Ton / Saxophon etc. spielt nicht“: Der Browser sperrt Audio, bis eine
   echte Nutzer-Geste den Context entsperrt (Autoplay-Policy, iOS 'interrupted').
   Diese Schicht garantiert: genau EIN AudioContext für alle 13 Instrumente, Resume
   bei jeder Interaktion + Tab-/Vollbild-Wechsel, Master-Gain + Limiter vor der
   destination (kein Kratzen/Übersteuern), Schutz vor doppelten start()-Aufrufen und
   vor Exceptions durch 0-Werte in Exponential-Rampen (Knacksen/UI-Einfrieren),
   Stimmen-Zählung mit Polyphonie-Deckel und eine sichtbare Diagnose-Zeile. */
export const AudioFixOriginalAC: typeof AudioContext | undefined =
  typeof window !== 'undefined'
    ? (window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext)
    : undefined;
export const audioFix = {
  ctx: null as AudioContext | null,
  master: null as GainNode | null,
  volume: 0.9,
  voices: new Set<AudioScheduledSourceNode>(),
  last: '—',
  error: '',
  listeners: new Set<() => void>(),
};
export const audioFixNotify = () => audioFix.listeners.forEach((f) => { try { f(); } catch { /* noop */ } });
export let audioFixBypass = false;

export function audioFixChain(ctx: AudioContext): GainNode {
  if (audioFix.master && audioFix.ctx === ctx) return audioFix.master;
  const gain = ctx.createGain();
  gain.gain.value = audioFix.volume;
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -12;
  limiter.knee.value = 18;
  limiter.ratio.value = 12;
  limiter.attack.value = 0.003;
  limiter.release.value = 0.18;
  audioFixBypass = true;
  try { gain.connect(limiter); limiter.connect(ctx.destination); } finally { audioFixBypass = false; }
  audioFix.master = gain;
  return gain;
}

export function audioFixResume(create: boolean): AudioContext | null {
  try {
    if (!audioFix.ctx && create && AudioFixOriginalAC) {
      audioFix.ctx = new AudioFixOriginalAC();
      audioFix.ctx.addEventListener?.('statechange', audioFixNotify);
    }
    const ctx = audioFix.ctx;
    if (!ctx) return null;
    audioFixChain(ctx);
    if (ctx.state !== 'running') {
      /* iOS/Android-Entsperrung: stummer Puffer innerhalb der Geste + resume() */
      try {
        const src = ctx.createBufferSource();
        src.buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
        src.connect(audioFixChain(ctx));
        src.start();
      } catch { /* noop */ }
      void ctx.resume()
        .then(() => { audioFix.error = ''; audioFixNotify(); })
        .catch((e: unknown) => {
          audioFix.error = e instanceof Error ? e.message : 'Audio gesperrt';
          audioFixNotify();
        });
    }
    audioFixNotify();
    return ctx;
  } catch (e) {
    audioFix.error = e instanceof Error ? e.message : 'Audio-Fehler';
    audioFixNotify();
    return null;
  }
}

export function audioFixPanic() {
  audioFix.voices.forEach((v) => { try { v.stop(); } catch { /* noop */ } });
  audioFix.voices.clear();
  audioFixNotify();
}

export function audioFixTestTone() {
  const ctx = audioFixResume(true);
  if (!ctx) return;
  try {
    const t = ctx.currentTime;
    const osc = ctx.createOscillator(); osc.type = 'sine'; osc.frequency.value = 440;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.28, t + 0.03);
    g.gain.setValueAtTime(0.28, t + 0.45);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.75);
    osc.connect(g); g.connect(audioFixChain(ctx));
    osc.start(t); osc.stop(t + 0.8);
    audioFix.last = 'A4 · 440 Hz (Testton)';
    audioFixNotify();
  } catch (e) {
    audioFix.error = e instanceof Error ? e.message : 'Testton-Fehler';
    audioFixNotify();
  }
}

(function installAudioFix() {
  if (typeof window === 'undefined' || !AudioFixOriginalAC) return;
  const w = window as unknown as Record<string, unknown>;
  if (w.__audioFixInstalled) return;
  w.__audioFixInstalled = true;

  /* 1) Singleton: jeder new AudioContext() liefert denselben globalen Context */
  function PatchedAudioContext(this: unknown, ...args: unknown[]) {
    if (audioFix.ctx && audioFix.ctx.state !== 'closed') return audioFix.ctx;
    const ctx = new (AudioFixOriginalAC as new (...a: unknown[]) => AudioContext)(...args);
    audioFix.ctx = ctx;
    ctx.addEventListener?.('statechange', audioFixNotify);
    return ctx;
  }
  PatchedAudioContext.prototype = AudioFixOriginalAC.prototype;
  w.AudioContext = PatchedAudioContext;
  w.webkitAudioContext = PatchedAudioContext;

  /* 2) Alles, was direkt an die destination geht, läuft über Master-Gain + Limiter.
        OfflineAudioContext (WAV-Export) bleibt unverändert. */
  const origConnect = AudioNode.prototype.connect;
  (AudioNode.prototype as unknown as Record<string, unknown>).connect = function (
    this: AudioNode, dest: AudioNode, ...rest: unknown[]
  ) {
    try {
      const ctx = this.context;
      if (!audioFixBypass && dest && ctx instanceof AudioFixOriginalAC && dest === ctx.destination) {
        return (origConnect as (...a: unknown[]) => unknown).call(this, audioFixChain(ctx), ...rest);
      }
    } catch { /* Original-Verbindung versuchen */ }
    return (origConnect as (...a: unknown[]) => unknown).call(this, dest, ...rest);
  };

  /* 3) Stimmen-Tracking, Doppel-start-Schutz, Polyphonie-Deckel, Fehler fangen */
  const started = new WeakSet<object>();
  const noteNames = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const patchSource = (proto: Record<string, unknown> | undefined) => {
    if (!proto || proto.__audioFix) return;
    proto.__audioFix = true;
    const origStart = proto.start as (...a: unknown[]) => unknown;
    const origStop = proto.stop as (...a: unknown[]) => unknown;
    proto.start = function (this: AudioScheduledSourceNode & { frequency?: AudioParam }, when = 0, ...rest: unknown[]) {
      if (started.has(this)) return; /* schnelles Tippen: kein doppelter Oszillator, kein Throw */
      started.add(this);
      try {
        if (this.context instanceof AudioFixOriginalAC) {
          audioFix.voices.add(this);
          const f = this.frequency?.value ?? 0;
          if (f >= 28 && f <= 6000) {
            const midi = Math.round(69 + 12 * Math.log2(f / 440));
            audioFix.last = `${noteNames[((midi % 12) + 12) % 12]}${Math.floor(midi / 12) - 1} · ${Math.round(f)} Hz`;
          }
          this.addEventListener?.('ended', () => { audioFix.voices.delete(this); });
          if (audioFix.voices.size > 150) {
            let n = 0;
            for (const v of [...audioFix.voices]) {
              if (n++ >= 30) break;
              try { v.stop(); } catch { /* noop */ }
              audioFix.voices.delete(v);
            }
          }
        }
      } catch { /* Tracking darf nie den Ton verhindern */ }
      try { return origStart.call(this, when, ...rest); }
      catch { audioFix.voices.delete(this); return undefined; }
    };
    proto.stop = function (this: AudioScheduledSourceNode, when?: number) {
      try { return origStop.call(this, when); } catch { return undefined; }
    };
  };
  patchSource(typeof OscillatorNode !== 'undefined' ? OscillatorNode.prototype as unknown as Record<string, unknown> : undefined);
  patchSource(typeof AudioBufferSourceNode !== 'undefined' ? AudioBufferSourceNode.prototype as unknown as Record<string, unknown> : undefined);
  patchSource(typeof ConstantSourceNode !== 'undefined' ? ConstantSourceNode.prototype as unknown as Record<string, unknown> : undefined);

  /* 4) Rampen absichern: Exponential-Rampen auf 0/NaN werfen sonst Exceptions
        mitten im Note-On (Ton bleibt aus, UI hängt) und erzeugen Knacksen. */
  const clampVal = (v: number, min: number) => (Number.isFinite(v) ? Math.max(min, v) : min);
  const clampTime = (t: number) => (Number.isFinite(t) ? Math.max(0, t) : 0);
  const paramProto = AudioParam.prototype as unknown as Record<string, (...a: number[]) => AudioParam>;
  const origExp = paramProto.exponentialRampToValueAtTime;
  paramProto.exponentialRampToValueAtTime = function (this: AudioParam, v: number, t: number) {
    try { return origExp.call(this, clampVal(v, 0.0001), clampTime(t)); } catch { return this; }
  };
  const origLin = paramProto.linearRampToValueAtTime;
  paramProto.linearRampToValueAtTime = function (this: AudioParam, v: number, t: number) {
    try { return origLin.call(this, Number.isFinite(v) ? v : 0, clampTime(t)); } catch { return this; }
  };
  const origSet = paramProto.setValueAtTime;
  paramProto.setValueAtTime = function (this: AudioParam, v: number, t: number) {
    try { return origSet.call(this, Number.isFinite(v) ? v : 0, clampTime(t)); } catch { return this; }
  };
  const origTarget = paramProto.setTargetAtTime;
  paramProto.setTargetAtTime = function (this: AudioParam, v: number, t: number, tc: number) {
    try { return origTarget.call(this, Number.isFinite(v) ? v : 0, clampTime(t), clampVal(tc, 0.001)); }
    catch { return this; }
  };

  /* 5) Bei jeder ersten/jeden Interaktion erstellen + entsperren (Capture, vor den
        Instrument-Handlern), außerdem nach Tab-/Vollbild-Wechsel und Fokus. */
  const wake = () => { audioFixResume(true); };
  (['pointerdown', 'touchstart', 'mousedown', 'keydown', 'click'] as const).forEach((ev) =>
    window.addEventListener(ev, wake, { capture: true, passive: true }));
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') audioFixResume(false);
  });
  document.addEventListener('fullscreenchange', () => audioFixResume(false));
  window.addEventListener('focus', () => audioFixResume(false));
  window.addEventListener('pageshow', () => audioFixResume(false));
})();

export function AudioFixBar() {
  const [, force] = useState(0);
  useEffect(() => {
    const f = () => force((x) => x + 1);
    audioFix.listeners.add(f);
    const iv = window.setInterval(f, 700);
    return () => { audioFix.listeners.delete(f); window.clearInterval(iv); };
  }, []);
  const ctx = audioFix.ctx;
  const running = ctx?.state === 'running';
  return (
    <div className="flex flex-wrap items-center gap-1.5 w-full basis-full" role="group" aria-label="Ton und Audio-Diagnose">
      {!running && (
        <button onClick={() => audioFixResume(true)}
          className="px-4 py-2.5 rounded-xl bg-[var(--amber)] text-black font-black text-sm sm:text-base active:scale-95 transition">
          🔊 Ton aktivieren
        </button>
      )}
      <span className="mono text-[11px] sm:text-xs bg-black/50 border border-[var(--line)] rounded-lg px-2.5 py-2 [overflow-wrap:anywhere]">
        {running ? '🟢 Ton an' : '🔴 Ton aus'} · {ctx ? `${ctx.state} · ${ctx.sampleRate} Hz` : 'AudioContext noch nicht erstellt'}
        {' '}· Stimmen {audioFix.voices.size} · Letzter Ton {audioFix.last}
        {audioFix.error ? ` · Fehler: ${audioFix.error}` : ''}
      </span>
      <label className="flex items-center gap-1.5 text-xs font-bold text-[var(--muted)]">
        Lautstärke
        <input type="range" min={0} max={100} value={Math.round(audioFix.volume * 100)}
          aria-label="Master-Lautstärke"
          onChange={(e) => {
            audioFix.volume = Number(e.target.value) / 100;
            if (audioFix.ctx && audioFix.master) {
              audioFix.master.gain.setTargetAtTime(audioFix.volume, audioFix.ctx.currentTime, 0.03);
            }
            force((x) => x + 1);
          }} className="w-24 sm:w-32" />
      </label>
      <button onClick={audioFixTestTone}
        className="px-3 py-2 rounded-xl border border-[var(--line)] bg-[var(--panel2)] font-bold text-xs sm:text-sm active:scale-95 transition">
        ♪ Testton
      </button>
      <button onClick={audioFixPanic} aria-label="Alle Töne stoppen"
        className="px-3 py-2 rounded-xl border border-[var(--line)] bg-[var(--panel2)] font-bold text-xs sm:text-sm active:scale-95 transition">
        ■ Alle Töne stoppen
      </button>
    </div>
  );
}

