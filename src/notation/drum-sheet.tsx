import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Play, Square, Circle, Repeat, Trash2, Download, HelpCircle, X, Volume2, Music, Drum, Piano, Save, FolderOpen, Star, Check, RotateCcw, Gauge, Disc3, ListMusic, Sparkles, ChevronLeft, ChevronRight, Zap, SlidersHorizontal, Music4, AudioLines, Target, Waves, Wind, BookOpen, Leaf, Timer, Hand, FolderGit2 } from 'lucide-react';
import { DrumSheetNote, PIECES } from '../instruments/schlagzeug/data';

/* ============================== Drum-Notation ============================== */

export function DrumSheet({ notes, activeKeys, expectedKeys }: {
  notes: DrumSheetNote[]; activeKeys: Set<string>; expectedKeys: Set<string>;
}) {
  const W = 980, H = 196, LEFT = 96, BEATS = 16;
  const beatW = (W - LEFT - 24) / BEATS;
  const maxStart = notes.length ? Math.max(...notes.map((n) => n.start)) : 0;
  const focusNote = notes.find((n) => activeKeys.has(`${n.start}-${n.piece}`) || expectedKeys.has(`${n.start}-${n.piece}`));
  const focusBeat = focusNote ? focusNote.start : maxStart;
  const windowStart = Math.max(0, Math.floor(focusBeat / BEATS) * BEATS);
  const visible = notes.filter((n) => n.start >= windowStart && n.start < windowStart + BEATS);
  const topLine = 62, gap = 12;
  const xFor = (start: number) => LEFT + (start - windowStart) * beatW + beatW * 0.4;
  /* Beams: Stems-up-Noten innerhalb eines Beats verbinden */
  const beams: { x1: number; y1: number; x2: number; y2: number }[] = [];
  const upByBeat = new Map<number, DrumSheetNote[]>();
  visible.forEach((n) => {
    if (!PIECES[n.piece].stemUp) return;
    const b = Math.floor(n.start);
    upByBeat.set(b, [...(upByBeat.get(b) ?? []), n]);
  });
  upByBeat.forEach((group) => {
    const uniq = [...new Map(group.map((n) => [n.start, n])).values()].sort((a, b) => a.start - b.start);
    if (uniq.length >= 2) {
      const first = uniq[0], last = uniq[uniq.length - 1];
      beams.push({
        x1: xFor(first.start) + 6, y1: PIECES[first.piece].staffY - 36,
        x2: xFor(last.start) + 6, y2: PIECES[last.piece].staffY - 36,
      });
    }
  });
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto block" role="img" aria-label="Drum-Notation">
      <rect x={0} y={0} width={W} height={H} fill="var(--paper)" rx={10} />
      {[0, 1, 2, 3, 4].map((i) => (
        <line key={i} x1={18} x2={W - 14} y1={topLine + i * gap} y2={topLine + i * gap} stroke="#2b2620" strokeWidth={1.1} />
      ))}
      {/* Percussion-Schlüssel: zwei dicke Balken */}
      <rect x={30} y={topLine + 6} width={7} height={36} fill="#1c1814" />
      <rect x={43} y={topLine + 6} width={7} height={36} fill="#1c1814" />
      <text x={62} y={topLine + 22} fontSize={21} fontWeight={700} fill="#1c1814" fontFamily="serif">4</text>
      <text x={62} y={topLine + 46} fontSize={21} fontWeight={700} fill="#1c1814" fontFamily="serif">4</text>
      {[0, 1, 2, 3, 4].map((m) => {
        const x = LEFT + m * 4 * beatW;
        return (
          <g key={m}>
            <line x1={x} x2={x} y1={topLine} y2={topLine + 4 * gap} stroke="#2b2620" strokeWidth={m === 4 ? 3 : 1.2} />
            {m < 4 && <text x={x + 4} y={topLine - 30} fontSize={12} fill="#7a6f5c" className="mono">{windowStart / 4 + m + 1}</text>}
          </g>
        );
      })}
      {visible.length === 0 && (
        <text x={W / 2} y={H / 2 + 6} textAnchor="middle" fontSize={17} fill="#8a7d66">
          Trommle los – die Drum-Notation füllt sich live.
        </text>
      )}
      {beams.map((b, i) => (
        <g key={i} stroke="#1c1814" strokeWidth={4}>
          <line x1={b.x1} y1={b.y1} x2={b.x2} y2={b.y2} />
          <line x1={b.x1} y1={b.y1 + 7} x2={b.x2} y2={b.y2 + 7} />
        </g>
      ))}
      {visible.map((n) => {
        const meta = PIECES[n.piece];
        const x = xFor(n.start);
        const y = meta.staffY;
        const key = `${n.start}-${n.piece}`;
        const isCur = activeKeys.has(key), isExp = expectedKeys.has(key);
        const col = isCur ? '#e8321e' : isExp ? '#c2570a' : '#1c1814';
        const stemX = meta.stemUp ? x + 6 : x - 6;
        const stemY2 = meta.stemUp ? y - 36 : y + 36;
        return (
          <g key={`${n.id}-${key}`}>
            {(isCur || isExp) && <circle cx={x} cy={y} r={15} fill="#ffb020" opacity={isCur ? 0.55 : 0.45} className={isExp ? 'animate-pulse' : ''} />}
            <line x1={stemX} x2={stemX} y1={y} y2={stemY2} stroke={col} strokeWidth={1.7} />
            {meta.symbol === 'x' && (
              <g stroke={col} strokeWidth={2.4} strokeLinecap="round">
                <line x1={x - 5.5} y1={y - 5.5} x2={x + 5.5} y2={y + 5.5} />
                <line x1={x - 5.5} y1={y + 5.5} x2={x + 5.5} y2={y - 5.5} />
              </g>
            )}
            {meta.symbol === 'note' && (
              <ellipse cx={x} cy={y} rx={7} ry={4.9} fill={col} transform={`rotate(-18 ${x} ${y})`} />
            )}
            {meta.symbol === 'diamond' && (
              <path d={`M ${x} ${y - 7} L ${x + 6.5} ${y} L ${x} ${y + 7} L ${x - 6.5} ${y} Z`} fill={col} />
            )}
            {meta.symbol === 'triangle' && (
              <path d={`M ${x} ${y - 7} L ${x + 6.5} ${y + 5.5} L ${x - 6.5} ${y + 5.5} Z`} fill="none" stroke={col} strokeWidth={2} />
            )}
            {n.piece === 'openhat' && <circle cx={x} cy={y - 13} r={3.6} fill="none" stroke={col} strokeWidth={1.8} />}
            {n.piece === 'rim' && <circle cx={x} cy={y} r={9.5} fill="none" stroke={col} strokeWidth={1.6} />}
            {(isCur || isExp) && (
              <text x={x} y={H - 12} textAnchor="middle" fontSize={12} fontWeight={700} fill="#c2570a">{meta.short}</text>
            )}
          </g>
        );
      })}
      <text x={W - 16} y={H - 12} textAnchor="end" fontSize={11} fill="#8a7d66">
        × Becken/Hi-Hat · ● Trommeln · ◆ Bell/Cowbell
      </text>
    </svg>
  );
}

