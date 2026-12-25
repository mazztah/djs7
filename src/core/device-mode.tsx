import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Play, Square, Circle, Repeat, Trash2, Download, HelpCircle, X, Volume2, Music, Drum, Piano, Save, FolderOpen, Star, Check, RotateCcw, Gauge, Disc3, ListMusic, Sparkles, ChevronLeft, ChevronRight, Zap, SlidersHorizontal, Music4, AudioLines, Target, Waves, Wind, BookOpen, Leaf, Timer, Hand, FolderGit2 } from 'lucide-react';
import { AudioFixBar, audioFixPanic, audioFixResume } from '../audio/audio-engine';
import { Instrument } from './piano-data';

/* ============================== Geräte-Modus: Handy / PC / Smart-TV ============================== */

export type DeviceMode = 'handy' | 'pc' | 'tv';
export type DeviceChoice = 'auto' | DeviceMode;

export function detectDevice(): DeviceMode {
  const ua = navigator.userAgent || '';
  if (/smarttv|smart-tv|tizen|webos|web0s|android tv|googletv|google tv|bravia|viera|hbbtv|netcast|aftt|aftm|aftb|crkey|roku|apple ?tv|fire ?tv/i.test(ua)) return 'tv';
  const w = window.innerWidth;
  const touch = window.matchMedia?.('(pointer: coarse)').matches || 'ontouchstart' in window;
  if (w <= 560 || (touch && w <= 900)) return 'handy';
  return 'pc';
}
export const deviceUaHash = () => {
  const s = navigator.userAgent || 'unbekannt';
  let h = 0;
  for (let i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0;
  return `ua${Math.abs(h)}`;
};

export function DeviceLayer(props: {
  view: string; playing: boolean; recording: boolean; loopOn: boolean; metronomeOn: boolean;
  onPlayToggle: () => void; onStop: () => void; onRecord: () => void; onLoop: () => void;
  onMetronome: () => void; onFirstInteract: () => void; onOctave: (dir: number) => void;
}) {
  const [choice, setChoice] = useState<DeviceChoice>('auto');
  const [autoMode, setAutoMode] = useState<DeviceMode>(() => detectDevice());
  const [showKeys, setShowKeys] = useState(false);
  const [hintOff, setHintOff] = useState(false);
  const [portrait, setPortrait] = useState(() => window.innerHeight >= window.innerWidth);
  const [isFs, setIsFs] = useState(false);
  const recordIdRef = useRef<string | null>(null);
  const propsRef = useRef(props);
  propsRef.current = props;
  const mode: DeviceMode = choice === 'auto' ? autoMode : choice;
  const modeRef = useRef(mode);
  modeRef.current = mode;

  /* Gespeicherte Wahl laden (pro Gerät über User-Agent-Hash, damit Handy/TV sich nicht überschreiben) */
  useEffect(() => {
    let dead = false;
    (async () => {
      try {
        const res = await fetch("actions", {
          method: 'POST', headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ action: 'records.list', args: { collection: 'device-mode', limit: 100 } }),
        });
        const json = await res.json().catch(() => null);
        if (!res.ok || !json || json.error || dead) return;
        const rec = (json.data?.records ?? []).find((r: { value?: { ua?: string } }) => r.value?.ua === deviceUaHash());
        if (rec) {
          recordIdRef.current = rec.id;
          const saved = rec.value?.choice;
          if (saved === 'auto' || saved === 'handy' || saved === 'pc' || saved === 'tv') setChoice(saved);
        }
      } catch { /* API in der Vorschau nicht erreichbar – Auto-Erkennung bleibt */ }
    })();
    return () => { dead = true; };
  }, []);

  const choose = (c: DeviceChoice) => {
    setChoice(c);
    propsRef.current.onFirstInteract();
    (async () => {
      try {
        const value = { ua: deviceUaHash(), choice: c };
        const body = recordIdRef.current
          ? { action: 'records.replace', args: { collection: 'device-mode', id: recordIdRef.current, value } }
          : { action: 'records.create', args: { collection: 'device-mode', value, idempotency_key: `device-mode-${deviceUaHash()}` } };
        const res = await fetch("actions", {
          method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
        });
        const json = await res.json().catch(() => null);
        if (res.ok && json && !json.error && json.data?.id) recordIdRef.current = json.data.id;
      } catch { /* Wahl gilt trotzdem für diese Sitzung */ }
    })();
  };

  /* Instrumentwechsel: gehaltene Töne des alten Instruments sauber stoppen
     (kein Dauerbrummen/Überlappen), Audio bleibt entsperrt. */
  const prevViewRef = useRef(props.view);
  useEffect(() => {
    if (prevViewRef.current !== props.view) {
      prevViewRef.current = props.view;
      audioFixPanic();
      audioFixResume(false);
    }
  }, [props.view]);

  /* Modus ans Dokument geben (CSS skaliert Handy/PC/TV), Auto bei Resize/Drehen neu erkennen */
  useEffect(() => {
    document.documentElement.dataset.device = mode;
    if (mode === 'tv') {
      const t = window.setTimeout(() => {
        if (!document.activeElement || document.activeElement === document.body) {
          document.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')?.focus({ preventScroll: true });
        }
      }, 350);
      return () => window.clearTimeout(t);
    }
  }, [mode]);
  useEffect(() => {
    const onResize = () => {
      setAutoMode(detectDevice());
      setPortrait(window.innerHeight >= window.innerWidth);
    };
    const onFs = () => setIsFs(Boolean(document.fullscreenElement));
    const wake = () => propsRef.current.onFirstInteract();
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    document.addEventListener('fullscreenchange', onFs);
    window.addEventListener('pointerdown', wake, { once: true });
    window.addEventListener('keydown', wake, { once: true });
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
      document.removeEventListener('fullscreenchange', onFs);
    };
  }, []);

  /* Handy: Panels mit Überschrift als Akkordeon auf-/zuklappbar machen */
  useEffect(() => {
    const cleanup = () => {
      document.querySelectorAll('.device-acc-btn').forEach((b) => b.remove());
      document.querySelectorAll('section[data-device-acc]').forEach((s) => {
        s.classList.remove('device-collapsed');
        delete (s as HTMLElement).dataset.deviceAcc;
      });
    };
    if (mode !== 'handy') { cleanup(); return; }
    const apply = () => {
      document.querySelectorAll('section').forEach((sec) => {
        const el = sec as HTMLElement;
        if (el.dataset.deviceAcc || el.children.length < 2) return;
        const first = el.firstElementChild as HTMLElement | null;
        if (!first || !(first.tagName === 'H2' || first.querySelector(':scope > h2'))) return;
        el.dataset.deviceAcc = '1';
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'device-acc-btn';
        b.textContent = '▾';
        b.setAttribute('aria-label', 'Bereich auf- oder zuklappen');
        b.setAttribute('aria-expanded', 'true');
        b.onclick = () => {
          const closed = el.classList.toggle('device-collapsed');
          b.textContent = closed ? '▸' : '▾';
          b.setAttribute('aria-expanded', String(!closed));
        };
        first.appendChild(b);
      });
    };
    apply();
    const mo = new MutationObserver(() => {
      mo.disconnect(); apply();
      mo.observe(document.body, { childList: true, subtree: true });
    });
    mo.observe(document.body, { childList: true, subtree: true });
    return () => mo.disconnect();
  }, [mode, props.view]);

  /* Fernbedienung / Tastatur: D-Pad-Spatial-Navigation (TV), Medien-Tasten, ?-Übersicht, Zurück */
  useEffect(() => {
    const candidates = () => Array.from(document.querySelectorAll<HTMLElement>(
      'button:not([disabled]), [role="tab"], [role="slider"], select, input, a[href], [tabindex]:not([tabindex="-1"])',
    )).filter((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 2 && r.height > 2 && getComputedStyle(el).visibility !== 'hidden';
    });
    const moveFocus = (dir: string) => {
      const els = candidates();
      if (!els.length) return;
      const cur = document.activeElement as HTMLElement | null;
      if (!cur || !els.includes(cur)) {
        (els.find((e) => e.getAttribute('role') === 'tab' && e.getAttribute('aria-selected') === 'true') ?? els[0])
          .focus({ preventScroll: false });
        return;
      }
      const c = cur.getBoundingClientRect();
      const cx = c.left + c.width / 2, cy = c.top + c.height / 2;
      let best: HTMLElement | null = null;
      let bestScore = Infinity;
      els.forEach((el) => {
        if (el === cur) return;
        const r = el.getBoundingClientRect();
        const dx = (r.left + r.width / 2) - cx;
        const dy = (r.top + r.height / 2) - cy;
        const along = dir === 'ArrowRight' ? dx : dir === 'ArrowLeft' ? -dx : dir === 'ArrowDown' ? dy : -dy;
        if (along <= 4) return;
        const cross = (dir === 'ArrowLeft' || dir === 'ArrowRight') ? Math.abs(dy) : Math.abs(dx);
        const score = along + cross * 2.2;
        if (score < bestScore) { bestScore = score; best = el; }
      });
      (best as HTMLElement | null)?.focus({ preventScroll: false });
      (best as HTMLElement | null)?.scrollIntoView({ block: 'nearest', behavior: 'auto' });
    };
    const onKey = (e: KeyboardEvent) => {
      if ((e as KeyboardEvent & { __devicePass?: boolean }).__devicePass) return;
      const p = propsRef.current;
      const tv = modeRef.current === 'tv';
      const back = e.key === 'Escape' || e.key === 'GoBack' || e.key === 'BrowserBack'
        || (e as KeyboardEvent).keyCode === 461 || (e as KeyboardEvent).keyCode === 10009;
      if (e.key === '?' && !(e.target instanceof HTMLInputElement) && !(e.target instanceof HTMLTextAreaElement)) {
        e.preventDefault(); setShowKeys((s) => !s); return;
      }
      if (back) {
        if (showKeys) { setShowKeys(false); return; }
        const close = Array.from(document.querySelectorAll<HTMLElement>('button'))
          .find((b) => /schließen/i.test(b.getAttribute('aria-label') ?? '') && b.getBoundingClientRect().width > 0);
        if (close) { e.preventDefault(); close.click(); }
        else if (tv) { e.preventDefault(); window.scrollTo({ top: 0 }); (document.activeElement as HTMLElement | null)?.blur?.(); }
        return;
      }
      if (e.key === 'MediaPlayPause' || e.key === 'MediaPlay') { e.preventDefault(); p.onFirstInteract(); p.onPlayToggle(); return; }
      if (e.key === 'MediaPause' || e.key === 'MediaStop') { e.preventDefault(); p.onStop(); return; }
      if (e.key === 'MediaRecord') { e.preventDefault(); p.onFirstInteract(); p.onRecord(); return; }
      if (!tv) return;
      if (e.key.startsWith('Arrow')) {
        const cur = document.activeElement as HTMLElement | null;
        const isSlider = cur?.getAttribute('role') === 'slider' || (cur instanceof HTMLInputElement && cur.type === 'range');
        if (isSlider && (e.key === 'ArrowLeft' || e.key === 'ArrowRight') && cur) {
          e.preventDefault(); e.stopPropagation();
          const ev = new KeyboardEvent('keydown', { key: e.key === 'ArrowRight' ? 'ArrowUp' : 'ArrowDown', bubbles: true });
          Object.defineProperty(ev, '__devicePass', { value: true });
          cur.dispatchEvent(ev);
          if (cur instanceof HTMLInputElement) {
            cur.value = String(Number(cur.value) + (e.key === 'ArrowRight' ? 5 : -5));
            cur.dispatchEvent(new Event('input', { bubbles: true }));
            cur.dispatchEvent(new Event('change', { bubbles: true }));
          }
          return;
        }
        e.preventDefault(); e.stopPropagation();
        moveFocus(e.key);
        return;
      }
      if (e.key === 'Enter') {
        const cur = document.activeElement as HTMLElement | null;
        if (!cur || cur === document.body || cur instanceof HTMLSelectElement || cur instanceof HTMLInputElement) return;
        e.preventDefault(); e.stopPropagation();
        p.onFirstInteract();
        const r = cur.getBoundingClientRect();
        const opts = { bubbles: true, pointerId: 1, pointerType: 'mouse', isPrimary: true, buttons: 1, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 };
        cur.dispatchEvent(new PointerEvent('pointerdown', opts));
        window.setTimeout(() => {
          cur.dispatchEvent(new PointerEvent('pointerup', { ...opts, buttons: 0 }));
          cur.click();
        }, 160);
      }
    };
    const onWheel = (e: WheelEvent) => {
      if (modeRef.current !== 'pc' || !e.altKey) return;
      e.preventDefault();
      propsRef.current.onOctave(e.deltaY < 0 ? 1 : -1);
    };
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('wheel', onWheel);
    };
  }, [showKeys]);

  const toggleFullscreen = () => {
    propsRef.current.onFirstInteract();
    try {
      if (document.fullscreenElement) void document.exitFullscreen();
      else void document.documentElement.requestFullscreen();
    } catch { /* Vollbild nicht verfügbar (z. B. eingebettete Vorschau) */ }
  };
  const seg = (c: DeviceChoice, label: string) => (
    <button key={c} onClick={() => choose(c)} aria-pressed={choice === c}
      aria-label={`Geräte-Modus ${label}`}
      className={`px-2.5 py-2 rounded-lg font-bold text-xs sm:text-sm transition active:scale-95 ${choice === c
        ? 'bg-[var(--amber)] text-black' : 'text-[var(--muted)] hover:text-white'}`}>
      {label}
    </button>
  );
  const barBtn = 'flex-1 flex flex-col items-center justify-center gap-0.5 min-h-[52px] rounded-xl font-bold text-xs active:scale-95 transition';

  return (
    <>
      <div className="flex flex-wrap items-center gap-1.5 w-full sm:w-auto" role="group" aria-label="Geräte-Modus und Ansicht">
        <div className="flex rounded-xl border border-[var(--line)] bg-black/50 p-1 gap-0.5" role="group" aria-label="Handy, PC oder TV">
          {seg('auto', `Auto·${mode === 'handy' ? '📱' : mode === 'tv' ? '📺' : '🖥'}`)}
          {seg('handy', '📱 Handy')}
          {seg('pc', '🖥 PC')}
          {seg('tv', '📺 TV')}
        </div>
        <button onClick={toggleFullscreen} aria-label={isFs ? 'Vollbild verlassen' : 'Vollbild'}
          className="px-3 py-2 rounded-xl border border-[var(--line)] bg-[var(--panel2)] font-bold text-xs sm:text-sm active:scale-95 transition">
          {isFs ? '⛶ Aus' : '⛶ Vollbild'}
        </button>
        <button onClick={() => setShowKeys(true)} aria-label="Tastatur-Shortcuts anzeigen"
          className="px-3 py-2 rounded-xl border border-[var(--line)] bg-[var(--panel2)] font-bold text-xs sm:text-sm active:scale-95 transition">
          ? Tasten
        </button>
      </div>
      <AudioFixBar />

      {mode === 'handy' && portrait && !hintOff && (props.view === 'piano' || props.view === 'guitar' || props.view === 'bass') && (
        <div className="fixed left-2 right-2 bottom-[calc(76px+env(safe-area-inset-bottom))] z-40 flex items-center gap-2 rounded-xl border border-[var(--amber)] bg-black/90 px-3 py-2 text-sm font-semibold" role="status">
          <span className="flex-1">↔ Tipp: Handy quer drehen – {props.view === 'piano' ? 'Klavier' : props.view === 'guitar' ? 'Gitarre' : 'Bass'} wird viel breiter.</span>
          <button onClick={() => setHintOff(true)} aria-label="Querformat-Hinweis schließen" className="px-2 py-1 font-black">✕</button>
        </div>
      )}

      {mode === 'handy' && (
        <nav aria-label="Transport (Handy-Leiste)"
          className="fixed left-0 right-0 bottom-0 z-40 flex gap-1.5 border-t border-[var(--line)] bg-[var(--panel)]/95 backdrop-blur px-2 pt-1.5"
          style={{ paddingBottom: 'calc(0.375rem + env(safe-area-inset-bottom))' }}>
          <button className={`${barBtn} bg-[var(--orange)] text-black`} onClick={() => { props.onFirstInteract(); props.onPlayToggle(); }}
            aria-label={props.playing ? 'Stopp' : 'Abspielen'}>
            <span className="text-lg leading-none">{props.playing ? '■' : '▶'}</span>{props.playing ? 'Stopp' : 'Play'}
          </button>
          <button className={`${barBtn} ${props.recording ? 'bg-white text-black' : 'bg-[var(--red)] text-white'}`}
            onClick={() => { props.onFirstInteract(); props.onRecord(); }} aria-label="Aufnahme">
            <span className={`text-lg leading-none ${props.recording ? 'rec-blink' : ''}`}>●</span>Aufnahme
          </button>
          <button className={`${barBtn} border ${props.loopOn ? 'bg-[var(--amber)] text-black border-[var(--amber)]' : 'bg-[var(--panel2)] border-[var(--line)]'}`}
            onClick={props.onLoop} aria-pressed={props.loopOn} aria-label="Loop">
            <span className="text-lg leading-none">↻</span>Loop
          </button>
          <button className={`${barBtn} border ${props.metronomeOn ? 'bg-[var(--amber)] text-black border-[var(--amber)]' : 'bg-[var(--panel2)] border-[var(--line)]'}`}
            onClick={() => { props.onFirstInteract(); props.onMetronome(); }} aria-pressed={props.metronomeOn} aria-label="Metronom">
            <span className="text-lg leading-none">♩</span>Metronom
          </button>
        </nav>
      )}

      {mode === 'tv' && (
        <div className="fixed left-1/2 -translate-x-1/2 bottom-3 z-40 pointer-events-none whitespace-nowrap rounded-full border border-[var(--amber)] bg-black/85 px-4 py-1.5 font-bold text-[var(--amber)]" role="status">
          📺 Pfeiltasten = auswählen · OK = spielen/aktivieren · Zurück = schließen
        </div>
      )}

      {showKeys && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/80 pt-[max(1rem,var(--safe-area-inset-top))] pb-6 px-3"
          role="dialog" aria-modal="true" aria-label="Tastatur-Shortcuts">
          <div className="min-h-full flex items-center justify-center">
            <div className="w-full max-w-lg rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-5">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-xl font-bold">⌨ Shortcuts (PC &amp; TV)</h2>
                <button className="px-3 py-2 rounded-lg bg-[var(--panel2)] border border-[var(--line)] font-bold"
                  onClick={() => setShowKeys(false)} aria-label="Shortcuts schließen">✕</button>
              </div>
              <ul className="space-y-2 text-sm leading-relaxed">
                <li><b className="mono text-[var(--amber)]">?</b> diese Übersicht öffnen/schließen</li>
                <li><b className="mono text-[var(--amber)]">A W S E D F T G Y H U J K …</b> Töne spielen (Klavier &amp; viele Instrumente)</li>
                <li><b className="mono text-[var(--amber)]">1–0</b> Drum-Pads · <b className="mono text-[var(--amber)]">Leertaste</b> Sustain / Anblasen / Wirbel (je Instrument)</li>
                <li><b className="mono text-[var(--amber)]">Alt + Mausrad</b> Oktave rauf/runter (Klavier)</li>
                <li><b className="mono text-[var(--amber)]">📺 Pfeiltasten / D-Pad</b> im TV-Modus Auswahl bewegen (gelber Rahmen), auch über Klaviertasten</li>
                <li><b className="mono text-[var(--amber)]">OK / Enter</b> ausgewähltes Element aktivieren bzw. Taste spielen</li>
                <li><b className="mono text-[var(--amber)]">Zurück / Escape</b> Overlay schließen, sonst nach oben</li>
                <li><b className="mono text-[var(--amber)]">▶⏸ ⏹ ⏺ Medien-Tasten</b> Play/Pause, Stopp, Aufnahme (Fernbedienung/Tastatur)</li>
                <li><b className="mono text-[var(--amber)]">⛶ Vollbild</b> Button in der Kopfzeile · Geräte-Modus 📱/🖥/📺 wird gespeichert</li>
              </ul>
              <p className="mt-3 text-xs text-[var(--muted)]">Alle Instrumenten-Tasten stehen ausführlich unter „Hilfe“ in der Transport-Leiste.</p>
              <button className="w-full mt-4 px-3 py-2.5 rounded-lg bg-[var(--red)] text-white font-bold" onClick={() => setShowKeys(false)}>
                Los geht&apos;s
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

