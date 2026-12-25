import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Play, Square, Circle, Repeat, Trash2, Download, HelpCircle, X, Volume2, Music, Drum, Piano, Save, FolderOpen, Star, Check, RotateCcw, Gauge, Disc3, ListMusic, Sparkles, ChevronLeft, ChevronRight, Zap, SlidersHorizontal, Music4, AudioLines, Target, Waves, Wind, BookOpen, Leaf, Timer, Hand, FolderGit2 } from 'lucide-react';

/* ============================== GitHub Repo: mazztah/djs7 ============================== */

export const GH_REPO_URL = 'https://github.com/mazztah/djs7';
export const GH_CLONE = 'git clone https://github.com/mazztah/djs7.git';
export const GH_INSTRUMENTS: { name: string; view: string; file: string }[] = [
  { name: 'Klavier', view: 'piano', file: 'src/instruments/piano.tsx' },
  { name: 'Schlagzeug', view: 'drums', file: 'src/instruments/drums.tsx' },
  { name: 'Heavy Bass', view: 'drums', file: 'src/instruments/heavy-bass.tsx' },
  { name: 'Geige', view: 'violin', file: 'src/instruments/violin.tsx' },
  { name: 'Saxophon', view: 'sax', file: 'src/instruments/saxophone.tsx' },
  { name: 'Blechtrommel', view: 'blech', file: 'src/instruments/blechtrommel.tsx' },
  { name: 'Tongue Drum', view: 'tongue', file: 'src/instruments/tongue-drum.tsx' },
  { name: 'E-Gitarre', view: 'guitar', file: 'src/instruments/guitar.tsx' },
  { name: 'E-Bass', view: 'bass', file: 'src/instruments/bass.tsx' },
  { name: 'Plastikrohre', view: 'tubes', file: 'src/instruments/tubes.tsx' },
  { name: 'Trompete', view: 'trumpet', file: 'src/instruments/trumpet.tsx' },
  { name: 'Querflöte', view: 'flute', file: 'src/instruments/flute.tsx' },
  { name: 'Harfe', view: 'harp', file: 'src/instruments/harp.tsx' },
  { name: 'Xylophon', view: 'xylo', file: 'src/instruments/xylo.tsx' },
];
export const GH_FOLDERS = [
  'src/app',
  'src/instruments/piano.tsx',
  'src/instruments/drums.tsx',
  'src/instruments/heavy-bass.tsx',
  'src/instruments/violin.tsx',
  'src/instruments/saxophone.tsx',
  'src/instruments/blechtrommel.tsx',
  'src/instruments/tongue-drum.tsx',
  'src/instruments/guitar.tsx',
  'src/instruments/bass.tsx',
  'src/instruments/tubes.tsx',
  'src/instruments/trumpet.tsx',
  'src/instruments/flute.tsx',
  'src/instruments/harp.tsx',
  'src/instruments/xylo.tsx',
  'src/audio',
  'src/notation',
  'src/tracks',
  'src/core',
  'src/components',
  'legacy',
];

export function GithubRepoPanel({ onJump }: { onJump: (view: string) => void }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const copyText = (text: string, label: string) => {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    } catch { /* noop */ }
    setCopied(label);
    window.setTimeout(() => setCopied((c) => (c === label ? null : c)), 2000);
  };
  const cmdRow = (label: string, cmd: string) => (
    <div className="flex items-center gap-2 flex-wrap">
      <code className="mono flex-1 min-w-[190px] text-xs sm:text-sm bg-black/60 border border-[var(--line)] rounded-lg px-3 py-2 [overflow-wrap:anywhere]">{cmd}</code>
      <button onClick={() => copyText(cmd, label)} aria-label={`${label} kopieren`}
        className="px-3 py-2 rounded-lg bg-[var(--amber)] text-black font-bold text-xs sm:text-sm active:scale-95 transition">
        {copied === label ? '✓ kopiert' : 'Kopieren'}
      </button>
    </div>
  );
  return (
    <>
      <button onClick={() => setOpen(true)} aria-label="GitHub Repo mazztah/djs7 öffnen"
        className="px-3 py-2 rounded-xl border border-[var(--line)] bg-[var(--panel2)] font-bold text-xs sm:text-sm active:scale-95 transition inline-flex items-center gap-1.5">
        <FolderGit2 size={16} /> GitHub Repo
      </button>
      {copied && (
        <div role="status" className="fixed left-1/2 -translate-x-1/2 bottom-6 z-[70] rounded-full bg-[var(--amber)] text-black font-bold px-4 py-2 shadow-xl text-sm whitespace-nowrap">
          ✓ kopiert: {copied}
        </div>
      )}
      {open && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/80 pt-[max(1rem,var(--safe-area-inset-top))] pb-6 px-3"
          role="dialog" aria-modal="true" aria-label="GitHub Repo mazztah/djs7">
          <div className="min-h-full flex items-center justify-center">
            <div className="w-full max-w-2xl rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2 mb-3">
                <h2 className="text-lg sm:text-xl font-bold [overflow-wrap:anywhere]">GitHub Repo · mazztah/djs7</h2>
                <button className="px-3 py-2 rounded-lg bg-[var(--panel2)] border border-[var(--line)] font-bold shrink-0"
                  onClick={() => setOpen(false)} aria-label="GitHub-Panel schließen">✕</button>
              </div>
              <p className="mono text-[11px] sm:text-xs text-[var(--muted)] leading-relaxed mb-4">
                13 Instrumente + Heavy Bass · Handy/PC/TV · Audio-Fix aktiv · Letzte Änderung: Heavy Bass / Klirrfaktor / Kammerflimmern
              </p>
              <a href={GH_REPO_URL} target="_blank" rel="noopener"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--amber)] text-black font-black text-sm sm:text-base active:scale-95 transition mb-5">
                Repo öffnen ↗
              </a>

              <h3 className="font-bold text-[var(--orange)] mb-2">Clone</h3>
              <div className="space-y-2 mb-5">{cmdRow('Clone-Befehl', GH_CLONE)}</div>

              <h3 className="font-bold text-[var(--orange)] mb-2">Update</h3>
              <div className="space-y-2 mb-5">
                {cmdRow('git add', 'git add .')}
                {cmdRow('git commit', 'git commit -m "Update"')}
                {cmdRow('git push', 'git push')}
              </div>

              <h3 className="font-bold text-[var(--orange)] mb-2">Render</h3>
              <div className="space-y-2 mb-5">
                {cmdRow('Build', 'npm install && npm run build')}
                {cmdRow('Publish-Ordner', 'dist')}
              </div>

              <h3 className="font-bold text-[var(--orange)] mb-2">Ordnerstruktur</h3>
              <pre className="mono text-[11px] sm:text-xs leading-relaxed bg-black/60 border border-[var(--line)] rounded-xl p-3 mb-5 overflow-x-auto">{GH_FOLDERS.join('\n')}</pre>

              <h3 className="font-bold text-[var(--orange)] mb-2">Instrumente – antippen springt in die App</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {GH_INSTRUMENTS.map((inst) => (
                  <button key={inst.file}
                    onClick={() => { setOpen(false); onJump(inst.view); }}
                    className="text-left rounded-xl border border-[var(--line)] bg-[var(--panel2)] px-3 py-2.5 active:scale-[0.98] transition hover:border-[var(--amber)]">
                    <span className="block font-bold text-sm">{inst.name}</span>
                    <span className="mono block text-[11px] text-[var(--muted)] [overflow-wrap:anywhere]">{inst.file}</span>
                  </button>
                ))}
              </div>
              <p className="mono text-center text-[11px] text-[var(--muted)] mt-5">mazztah/djs7</p>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

