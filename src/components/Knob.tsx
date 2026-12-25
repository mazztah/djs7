import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Play, Square, Circle, Repeat, Trash2, Download, HelpCircle, X, Volume2, Music, Drum, Piano, Save, FolderOpen, Star, Check, RotateCcw, Gauge, Disc3, ListMusic, Sparkles, ChevronLeft, ChevronRight, Zap, SlidersHorizontal, Music4, AudioLines, Target, Waves, Wind, BookOpen, Leaf, Timer, Hand, FolderGit2 } from 'lucide-react';

/* ============================== Drehregler ============================== */

export function Knob({ label, value, min, max, unit, onChange, color = '#ff7a1a' }: {
  label: string; value: number; min: number; max: number; unit?: string;
  onChange: (v: number) => void; color?: string;
}) {
  const frac = (value - min) / (max - min);
  const angle = -135 + frac * 270;
  const onPointerDown = (e: React.PointerEvent) => {
    e.preventDefault();
    const startY = e.clientY, startVal = value;
    const move = (ev: PointerEvent) => {
      const dv = ((startY - ev.clientY) / 130) * (max - min);
      onChange(Math.min(max, Math.max(min, startVal + dv)));
    };
    const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };
  return (
    <div className="flex flex-col items-center gap-1 select-none">
      <div onPointerDown={onPointerDown} role="slider" aria-label={label}
        aria-valuenow={Math.round(value)} tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'ArrowUp') onChange(Math.min(max, value + (max - min) / 20));
          if (e.key === 'ArrowDown') onChange(Math.max(min, value - (max - min) / 20));
        }}
        className="relative w-14 h-14 sm:w-16 sm:h-16 rounded-full cursor-ns-resize touch-none shadow-[0_6px_16px_rgba(0,0,0,.7),inset_0_2px_3px_rgba(255,255,255,.25)]"
        style={{ background: 'radial-gradient(circle at 35% 30%, #4a4a54, #17171c 70%)', border: '2px solid #33333c' }}>
        <svg viewBox="0 0 64 64" className="absolute inset-0 w-full h-full">
          <circle cx={32} cy={32} r={28} fill="none" stroke="#2c2c34" strokeWidth={3.5}
            strokeDasharray={`${frac * 132} 200`} transform="rotate(135 32 32)" strokeLinecap="round" />
          <circle cx={32} cy={32} r={28} fill="none" stroke={color} strokeWidth={3.5}
            strokeDasharray={`${frac * 132} 200`} transform="rotate(135 32 32)" strokeLinecap="round" opacity={0.9} />
        </svg>
        <div className="absolute left-1/2 top-1/2 w-[3px] h-[38%] rounded-full"
          style={{ background: color, transform: `translate(-50%,-100%) rotate(${angle}deg)`, transformOrigin: '50% 100%' }} />
      </div>
      <div className="text-[10px] tracking-[0.14em] uppercase text-[var(--muted)] font-semibold">{label}</div>
      <div className="mono text-xs text-[var(--amber)] -mt-0.5">{Math.round(value)}{unit ?? ''}</div>
    </div>
  );
}

