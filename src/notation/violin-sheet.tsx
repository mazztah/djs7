import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Play, Square, Circle, Repeat, Trash2, Download, HelpCircle, X, Volume2, Music, Drum, Piano, Save, FolderOpen, Star, Check, RotateCcw, Gauge, Disc3, ListMusic, Sparkles, ChevronLeft, ChevronRight, Zap, SlidersHorizontal, Music4, AudioLines, Target, Waves, Wind, BookOpen, Leaf, Timer, Hand, FolderGit2 } from 'lucide-react';
import { LiveNote, isBlack, noteName } from '../core/piano-data';
import { diatonic } from './piano-sheet';

/* ============================== Geigen-Notenblatt ============================== */

export type VLiveNote = LiveNote & { stringIdx: number; pos: number };
export type VSheetNote = {
  midi: number; start: number; dur: number; key: string;
  finger: number; roman: string; bowDown: boolean;
};

export function ViolinSheet({ notes, currentKey, expectedKey, beatsPerBar }: {
  notes: VSheetNote[]; currentKey: string | null; expectedKey: string | null; beatsPerBar: number;
}) {
  const W = 980, H = 218, LEFT = 104;
  const BEATS = beatsPerBar * 4;
  const beatW = (W - LEFT - 24) / BEATS;
  const maxStart = notes.length ? Math.max(...notes.map((n) => n.start)) : 0;
  const focus = notes.find((n) => n.key === (currentKey ?? expectedKey));
  const focusBeat = focus ? focus.start : maxStart;
  const windowStart = Math.max(0, Math.floor(focusBeat / BEATS) * BEATS);
  const visible = notes.filter((n) => n.start >= windowStart && n.start < windowStart + BEATS);
  const bottom = 132, gap = 11;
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
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto block" role="img" aria-label="Geigen-Notenblatt">
      <rect x={0} y={0} width={W} height={H} fill="var(--paper)" rx={10} />
      {[0, 1, 2, 3, 4].map((i) => (
        <line key={i} x1={18} x2={W - 14} y1={bottom - i * gap} y2={bottom - i * gap} stroke="#2b2620" strokeWidth={1.1} />
      ))}
      <line x1={18} x2={18} y1={bottom - 4 * gap} y2={bottom} stroke="#2b2620" strokeWidth={2.4} />
      <text x={26} y={bottom + 10} fontSize={68} fill="#1c1814" fontFamily="serif">𝄞</text>
      <text x={76} y={bottom - 24} fontSize={21} fontWeight={700} fill="#1c1814" fontFamily="serif">{beatsPerBar}</text>
      <text x={76} y={bottom - 2} fontSize={21} fontWeight={700} fill="#1c1814" fontFamily="serif">4</text>
      {[0, 1, 2, 3, 4].map((m) => {
        const x = LEFT + m * beatsPerBar * beatW;
        return (
          <g key={m}>
            <line x1={x} x2={x} y1={bottom - 4 * gap} y2={bottom} stroke="#2b2620" strokeWidth={m === 4 ? 3 : 1.2} />
            {m < 4 && <text x={x + 4} y={bottom - 4 * gap - 26} fontSize={12} fill="#7a6f5c" className="mono">{windowStart / beatsPerBar + m + 1}</text>}
          </g>
        );
      })}
      {visible.length === 0 && (
        <text x={W / 2} y={H / 2 + 4} textAnchor="middle" fontSize={17} fill="#8a7d66">
          Streiche oder zupfe eine Saite – die Noten erscheinen hier.
        </text>
      )}
      {visible.map((n) => {
        const x = LEFT + (n.start - windowStart) * beatW + beatW * 0.42;
        const isCur = n.key === currentKey, isExp = n.key === expectedKey;
        const col = isCur ? '#e8321e' : isExp ? '#c2570a' : '#1c1814';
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
            {(isCur || isExp) && <circle cx={x} cy={y} r={16} fill="#ffb020" opacity={isCur ? 0.55 : 0.4} className={isExp ? 'animate-pulse' : ''} />}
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
            {/* Bogenzeichen + Fingersatz über der Note */}
            <text x={x} y={Math.min(y, stemY2) - 22} textAnchor="middle" fontSize={15} fontWeight={700} fill={col}>
              {n.bowDown ? '⊓' : '∨'}
            </text>
            <text x={x} y={Math.min(y, stemY2) - 6} textAnchor="middle" fontSize={12.5} fontWeight={700}
              fill={isCur || isExp ? '#c2570a' : '#5c5142'}>
              {n.finger}
            </text>
            <text x={x} y={bottom + 30} textAnchor="middle" fontSize={11.5}
              fill={isCur || isExp ? '#c2570a' : '#8a7d66'} fontWeight={isCur || isExp ? 700 : 400}>
              {noteName(n.midi)} · {n.roman}
            </text>
          </g>
        );
      })}
      <text x={W - 16} y={H - 10} textAnchor="end" fontSize={11} fill="#8a7d66">
        ⊓ Abstrich · ∨ Aufstrich · Zahl = Finger · I–IV = Saite
      </text>
    </svg>
  );
}

