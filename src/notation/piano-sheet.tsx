import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Play, Square, Circle, Repeat, Trash2, Download, HelpCircle, X, Volume2, Music, Drum, Piano, Save, FolderOpen, Star, Check, RotateCcw, Gauge, Disc3, ListMusic, Sparkles, ChevronLeft, ChevronRight, Zap, SlidersHorizontal, Music4, AudioLines, Target, Waves, Wind, BookOpen, Leaf, Timer, Hand, FolderGit2 } from 'lucide-react';
import { isBlack, noteName } from '../core/piano-data';

/* ============================== Klavier-Notenblatt ============================== */

export const LETTER_STEP = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6];
export const diatonic = (midi: number) => Math.floor(midi / 12) * 7 + LETTER_STEP[midi % 12];

export type SheetNote = { midi: number; start: number; dur: number; key: string };

export function Sheet({ notes, currentKey, expectedKey }: {
  notes: SheetNote[]; currentKey: string | null; expectedKey: string | null;
}) {
  const W = 980, H = 252, LEFT = 104, BEATS = 16;
  const beatW = (W - LEFT - 24) / BEATS;
  const maxStart = notes.length ? Math.max(...notes.map((n) => n.start)) : 0;
  const focus = notes.find((n) => n.key === (currentKey ?? expectedKey));
  const focusBeat = focus ? focus.start : maxStart;
  const windowStart = Math.max(0, Math.floor(focusBeat / BEATS) * BEATS);
  const visible = notes.filter((n) => n.start >= windowStart && n.start < windowStart + BEATS);
  const trebleBottom = 88, bassBottom = 198, gap = 10;
  const yFor = (midi: number) => {
    const d = diatonic(midi);
    if (midi >= 60) return trebleBottom - (d - diatonic(64)) * (gap / 2);
    return bassBottom - (d - diatonic(43)) * (gap / 2);
  };
  const ledgerYs = (midi: number): number[] => {
    const d = diatonic(midi); const ys: number[] = [];
    const lines = midi >= 60 ? [64, 67, 71, 74, 77] : [43, 47, 50, 53, 57];
    const lineDs = lines.map(diatonic);
    const top = Math.max(...lineDs), bottom = Math.min(...lineDs);
    for (let ld = top + 2; ld <= d; ld += 2) ys.push(yFor(midi) + (d - ld) * (gap / 2));
    for (let ld = bottom - 2; ld >= d; ld -= 2) ys.push(yFor(midi) + (d - ld) * (gap / 2));
    if (midi === 60) ys.push(yFor(60));
    return [...new Set(ys)];
  };
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto block" role="img" aria-label="Notenblatt">
      <rect x={0} y={0} width={W} height={H} fill="var(--paper)" rx={10} />
      {[0, 1, 2, 3, 4].map((i) => (
        <g key={i} stroke="#2b2620" strokeWidth={1.1}>
          <line x1={18} x2={W - 14} y1={trebleBottom - i * gap} y2={trebleBottom - i * gap} />
          <line x1={18} x2={W - 14} y1={bassBottom - i * gap} y2={bassBottom - i * gap} />
        </g>
      ))}
      <line x1={18} x2={18} y1={trebleBottom - 4 * gap} y2={bassBottom} stroke="#2b2620" strokeWidth={2.4} />
      <text x={26} y={trebleBottom + 8} fontSize={64} fill="#1c1814" fontFamily="serif">𝄞</text>
      <text x={30} y={bassBottom - 12} fontSize={44} fill="#1c1814" fontFamily="serif">𝄢</text>
      <text x={76} y={trebleBottom - 22} fontSize={21} fontWeight={700} fill="#1c1814" fontFamily="serif">4</text>
      <text x={76} y={trebleBottom - 2} fontSize={21} fontWeight={700} fill="#1c1814" fontFamily="serif">4</text>
      <text x={76} y={bassBottom - 22} fontSize={21} fontWeight={700} fill="#1c1814" fontFamily="serif">4</text>
      <text x={76} y={bassBottom - 2} fontSize={21} fontWeight={700} fill="#1c1814" fontFamily="serif">4</text>
      {[0, 1, 2, 3, 4].map((m) => {
        const x = LEFT + m * 4 * beatW;
        return (
          <g key={m}>
            <line x1={x} x2={x} y1={trebleBottom - 4 * gap} y2={trebleBottom} stroke="#2b2620" strokeWidth={m === 4 ? 3 : 1.2} />
            <line x1={x} x2={x} y1={bassBottom - 4 * gap} y2={bassBottom} stroke="#2b2620" strokeWidth={m === 4 ? 3 : 1.2} />
            {m < 4 && <text x={x + 4} y={trebleBottom - 4 * gap - 8} fontSize={12} fill="#7a6f5c" className="mono">{windowStart / 4 + m + 1}</text>}
          </g>
        );
      })}
      {visible.length === 0 && (
        <text x={W / 2} y={H / 2 + 4} textAnchor="middle" fontSize={17} fill="#8a7d66">
          Spiele eine Taste – die Noten erscheinen hier.
        </text>
      )}
      {visible.map((n) => {
        const x = LEFT + (n.start - windowStart) * beatW + beatW * 0.42;
        const isCur = n.key === currentKey, isExp = n.key === expectedKey;
        const col = isCur ? '#e8321e' : isExp ? '#c2570a' : '#1c1814';
        if (n.midi === 0) {
          return (
            <g key={n.key}>
              {(isCur || isExp) && <circle cx={x} cy={trebleBottom - 20} r={17} fill="#ffb020" opacity={0.45} />}
              <path d={`M ${x - 5} ${trebleBottom - 32} q 12 4 4 12 q -8 7 3 12`} fill="none" stroke={col} strokeWidth={2.6} strokeLinecap="round" />
              <circle cx={x - 4} cy={trebleBottom - 14} r={3.4} fill={col} />
            </g>
          );
        }
        const y = yFor(n.midi);
        const stemUp = n.midi < 71;
        const stemX = stemUp ? x + 6.4 : x - 6.4;
        const stemY2 = stemUp ? y - 34 : y + 34;
        const hollow = n.dur >= 2;
        return (
          <g key={n.key}>
            {(isCur || isExp) && <circle cx={x} cy={y} r={16} fill="#ffb020" opacity={isCur ? 0.55 : 0.4} className={isExp ? 'animate-pulse' : ''} />}
            {ledgerYs(n.midi).map((ly, i) => (
              <line key={i} x1={x - 12} x2={x + 12} y1={ly} y2={ly} stroke="#2b2620" strokeWidth={1.2} />
            ))}
            {isBlack(n.midi) && <text x={x - 21} y={y + 6} fontSize={19} fill={col} fontFamily="serif">♯</text>}
            <line x1={stemX} x2={stemX} y1={y} y2={stemY2} stroke={col} strokeWidth={1.7} />
            {n.dur < 1 && (
              <path d={stemUp
                ? `M ${stemX} ${stemY2} q 11 3 9 15 q -3 -8 -9 -9`
                : `M ${stemX} ${stemY2} q 11 -3 9 -15 q -3 8 -9 9`}
                fill={col} stroke={col} strokeWidth={1} />
            )}
            {n.dur < 0.5 && (
              <path d={stemUp
                ? `M ${stemX} ${stemY2 + 9} q 11 3 9 15 q -3 -8 -9 -9`
                : `M ${stemX} ${stemY2 - 9} q 11 -3 9 -15 q -3 8 -9 9`}
                fill={col} stroke={col} strokeWidth={1} />
            )}
            <ellipse cx={x} cy={y} rx={7.2} ry={5} fill={hollow ? 'var(--paper)' : col}
              stroke={col} strokeWidth={hollow ? 2 : 1} transform={`rotate(-18 ${x} ${y})`} />
            {(n.dur === 1.5 || n.dur === 0.75 || n.dur === 3) && <circle cx={x + 14} cy={y - 2} r={2.4} fill={col} />}
            <text x={x} y={(n.midi >= 60 ? trebleBottom : bassBottom) + 26} textAnchor="middle" fontSize={11.5}
              fill={isCur || isExp ? '#c2570a' : '#8a7d66'} fontWeight={isCur || isExp ? 700 : 400}>
              {noteName(n.midi)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

