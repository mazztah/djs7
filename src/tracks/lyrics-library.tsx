import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Play, Square, Circle, Repeat, Trash2, Download, HelpCircle, X, Volume2, Music, Drum, Piano, Save, FolderOpen, Star, Check, RotateCcw, Gauge, Disc3, ListMusic, Sparkles, ChevronLeft, ChevronRight, Zap, SlidersHorizontal, Music4, AudioLines, Target, Waves, Wind, BookOpen, Leaf, Timer, Hand, FolderGit2 } from 'lucide-react';
import { BLAUEN_C, BLAUEN_TITLE } from '../core/piano-data';

/* ============================== Texte / Karaoke & Track-Bibliothek ============================== */

export type LyricEntry = {
  key: string; match: string[]; title: string; bpm: number; notes: string; verses: string[][];
};
export const REFRAIN = 'Singen ja-ja, jippi, jippi, jeh!';
export const LYRICS: LyricEntry[] = [
  { key: 'blaue-berge', match: ['blauen bergen'], title: BLAUEN_TITLE, bpm: 120, notes: BLAUEN_C, verses: [
    [BLAUEN_TITLE + ',', 'unser Lehrer ist genauso doof wie wir.',
      'Mit der Brille auf der Nase sieht er aus wie ein Osterhase.', REFRAIN, REFRAIN],
    [BLAUEN_TITLE + ',', 'unser Lehrer ist genauso doof wie wir.',
      'Mit dem Glatzkopf, blank und kahl, sieht er aus wie Omas Nachttopf, ist doch klar.', REFRAIN, REFRAIN],
    [BLAUEN_TITLE + ',', 'unser Lehrer ist genauso doof wie wir.',
      'Mit der Kreide in der Hand hängt der Rüssel wie beim Elefant.', REFRAIN, REFRAIN],
    [BLAUEN_TITLE + ',', 'unser Lehrer ist genauso doof wie wir.',
      'Schlechte Noten sind verboten, gute Noten gibt es für uns alle.', REFRAIN, REFRAIN],
  ] },
  { key: 'ode', match: ['ode an die freude'], title: 'Ode an die Freude', bpm: 100,
    notes: '64 64 65 67 67 65 64 62 60 60 62 64 64:1.5 62:0.5 62:2 64 64 65 67 67 65 64 62 60 60 62 64 62:1.5 60:0.5 60:2',
    verses: [['Freude, schöner Götterfunken,', 'Tochter aus Elysium,', 'wir betreten feuertrunken,', 'Himmlische, dein Heiligtum.',
      'Deine Zauber binden wieder,', 'was die Mode streng geteilt,', 'alle Menschen werden Brüder,', 'wo dein sanfter Flügel weilt.']] },
  { key: 'entchen', match: ['alle meine entchen'], title: 'Alle meine Entchen', bpm: 104,
    notes: '60 62 64 65 67:2 67:2 69 69 69 69 67:4 69 69 69 69 67:2 65 65 65 65 64:2 64:2 62 62 62 62 60:4',
    verses: [['Alle meine Entchen', 'schwimmen auf dem See,', 'Köpfchen in das Wasser,', 'Schwänzchen in die Höh.'],
      ['Alle meine Täubchen', 'gurren auf dem Dach,', 'fliegt eins in die Lüfte,', 'fliegen alle nach.']] },
  { key: 'haenschen', match: ['hänschen klein', 'haenschen klein'], title: 'Hänschen klein', bpm: 112,
    notes: '67 64 64:2 65 62 62:2 60 62 64 65 67 67 67:2 67 64 64:2 65 62 62:2 60 64 67 67 60:4',
    verses: [['Hänschen klein', 'ging allein', 'in die weite Welt hinein.', 'Stock und Hut', 'stehn ihm gut,', 'ist gar wohlgemut.'],
      ['Aber Mutter', 'weinet sehr,', 'hat ja nun kein Hänschen mehr.', 'Da besinnt', 'sich das Kind,', 'läuft nach Haus geschwind.']] },
  { key: 'jakob', match: ['bruder jakob'], title: 'Bruder Jakob', bpm: 108,
    notes: '60 62 64 60 60 62 64 60 64 65 67:2 64 65 67:2 67:0.5 69:0.5 67:0.5 65:0.5 64 60 67:0.5 69:0.5 67:0.5 65:0.5 64 60 60 55 60:2 60 55 60:2',
    verses: [['Bruder Jakob, Bruder Jakob,', 'schläfst du noch? Schläfst du noch?', 'Hörst du nicht die Glocken?', 'Ding, ding, dong! Ding, ding, dong!']] },
  { key: 'twinkle', match: ['twinkle', 'morgenstern'], title: 'Twinkle, Twinkle / Morgenstern', bpm: 92,
    notes: '60 60 67 67 69 69 67:2 65 65 64 64 62 62 60:2 67 67 65 65 64 64 62:2 67 67 65 65 64 64 62:2 60 60 67 67 69 69 67:2 65 65 64 64 62 62 60:2',
    verses: [['Twinkle, twinkle, little star,', 'how I wonder what you are.', 'Up above the world so high,', 'like a diamond in the sky.',
      'Twinkle, twinkle, little star,', 'how I wonder what you are.'],
      ['Morgenstern, du leuchtest hell,', 'über Berg und über Tal.', 'Wenn die Nacht zu Ende geht,', 'dein Licht am Himmel steht.',
      'Morgenstern, du leuchtest hell,', 'über Berg und über Tal.']] },
  { key: 'saints', match: ['when the saints'], title: 'When the Saints Go Marching In', bpm: 112,
    notes: '67 71 72 74:2 67 71 72 74:2 67 71 72 74:2 71 67 71 69:2 71 71 69 67:2 67 71 74 74:2 72 74 71 67 69:2 67:2 0:2',
    verses: [['Oh, when the saints', 'go marching in,', 'oh, when the saints go marching in,',
      'oh Lord, I want to be in that number,', 'when the saints go marching in.']] },
  { key: 'greensleeves', match: ['greensleeves'], title: 'Greensleeves', bpm: 84,
    notes: '69:1.5 72:0.5 74:1 76:1 77:2 76:1 74:1 71:2 67:1 69:1 71:1 72:2 69:2 0:1 69:1.5 72:0.5 74:1 76:1 77:2 76:1 74:1 71:1 69:1 67:1 69:2 71:2',
    verses: [['Alas, my love, you do me wrong', 'to cast me off discourteously,', 'for I have loved you well and long,',
      'delighting in your company.', 'Greensleeves was all my joy,', 'Greensleeves was my delight.']] },
  { key: 'sakura', match: ['sakura'], title: 'Sakura Sakura', bpm: 72,
    notes: '69 69 71:2 69 67 69:2 64 67 69:2 71 69 67 64:2 62:2 69 69 71:2 72 71 69:2 67 64 62:3',
    verses: [['Sakura, sakura,', 'yayoi no sora wa,', 'miwatasu kagiri,', 'kasumi ka, kumo ka,', 'nioi zo izuru,', 'izaya, izaya, mi ni yukan.']] },
];
export const COPYRIGHT_HOOKS: Record<string, string> = {
  'careless whisper': 'Hook: „I’m never gonna dance again …“',
  'river flows': 'Instrumental – kein Gesangstext.',
  'seven nation': 'Hook: der Riff singt sich wie „Oh, oh-oh-oh-oh-oh …“',
  'smoke on the water': 'Hook: „Smoke on the water …“',
  'billie jean': 'Hook: „Billie Jean is not my lover …“',
  'hallelujah': 'Hook: „Hallelujah, hallelujah …“',
};
export const lyricForTitle = (title: string): LyricEntry | null => {
  const t = title.toLowerCase();
  return LYRICS.find((l) => l.match.some((m) => t.includes(m))) ?? null;
};

