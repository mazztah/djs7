import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Play, Square, Circle, Repeat, Trash2, Download, HelpCircle, X, Volume2, Music, Drum, Piano, Save, FolderOpen, Star, Check, RotateCcw, Gauge, Disc3, ListMusic, Sparkles, ChevronLeft, ChevronRight, Zap, SlidersHorizontal, Music4, AudioLines, Target, Waves, Wind, BookOpen, Leaf, Timer, Hand, FolderGit2 } from 'lucide-react';
import { audioFixResume } from '../audio/audio-engine';
import { Voice, noiseBuffer, playDrumSound, playKitSound, startTone } from '../audio/synthesis';
import { GithubRepoPanel } from '../components/GithubRepo';
import { Knob } from '../components/Knob';
import { DeviceLayer } from '../core/device-mode';
import { BLAUEN_TITLE, INSTRUMENTS, Instrument, KEY_MAP, LiveNote, MIDI_TO_KEY, NOTE_NAMES, PAD_COLORS, PAD_KEYS, PAD_SOUNDS_A, PAD_SOUNDS_B, RecEvent, SEQ_PRESETS, SEQ_TRACKS, SONGS, Song, freq, isBlack, noteName } from '../core/piano-data';
import { BLECH_FILLINGS, BLECH_SONGS, BLECH_STICKS, BLECH_TYPES, BLECH_ZONES, BLECH_ZONE_LIST, BlechFillingId, BlechSheet, BlechSheetNote, BlechStickId, BlechTypeId, BlechZone, blechTypeOf, playBlechSound } from '../instruments/blechtrommel/index';
import { BassLiveNote, BassMode, playBassNote } from '../instruments/e-bass/index';
import { GUITAR_AMPS, GUITAR_CHORDS, GUITAR_COLORS, GUITAR_PRESETS, GUITAR_SONGS, GUITAR_TUNINGS, GUITAR_TYPES, GuitarAmpId, GuitarColorId, GuitarFxState, GuitarLiveNote, GuitarSheet, GuitarSheetNote, GuitarTab, GuitarTuningId, GuitarTypeId, GuitarVoice, driveCurve, gStringName, guitarTuningOf, guitarTypeOf, playGuitarNote } from '../instruments/e-gitarre/index';
import { VTechnique, VVariant, VVoice, V_DYNAMICS, V_SONGS, V_STRINGS, V_TECHNIQUES, V_VARIANTS, bestStringPos, encodeWAV, fingerFor, startViolinTone } from '../instruments/geige/index';
import { HarpXyloMode, KaraokePanel, LibEntry, TrackLibrary, playHarpTone, playXyloTone } from '../instruments/harfe-xylophon/index';
import { HB_ROOTS, HEAVY_BASS, HbLiveMeter, HbOpts, HbTrack, playHeavyBass } from '../instruments/heavy-bass/index';
import { TubeLiveNote, TubesMode } from '../instruments/plastikrohre/index';
import { FluteLiveNote, FluteMode, startFluteTone } from '../instruments/querfloete/index';
import { SAX_KEY_LABELS, SAX_MOUTHPIECES, SAX_SONGS, SAX_TECHNIQUES, SAX_TYPES, SaxKeyId, SaxMouthpiece, SaxSheet, SaxSheetNote, SaxTechnique, SaxTypeId, SaxVoice, saxFingering, saxMidiFromKeys, saxTypeOf, startSaxTone } from '../instruments/saxophon/index';
import { DRUM_KEYS, DrumSheetNote, GROOVES, Groove, KITS, KitName, MIXER_GROUPS, PAD_TO_PIECE, PIECES, PieceId, SEQ_TO_PIECE, grooveNotes } from '../instruments/schlagzeug/data';
import { TONGUE_COLORS, TONGUE_KEYS, TONGUE_ROOMS, TONGUE_ROOTS, TONGUE_SCALES, TONGUE_SONGS, TONGUE_TECHNIQUES, TONGUE_VARIANTS, TongueColorId, TongueHitKind, TongueLiveNote, TongueRoomId, TongueScaleId, TongueSheet, TongueSheetNote, TongueTab, TongueTechnique, TongueVariantId, playTongueSound, tongueMidiOf, tongueScaleOf, tongueVariantOf, tongueVerbBuffer } from '../instruments/tongue-drum/index';
import { TrumpetLiveNote, TrumpetMode, startTrumpetTone, trumpetTypeOf } from '../instruments/trompete/index';
import { DrumSheet } from '../notation/drum-sheet';
import { Sheet, SheetNote } from '../notation/piano-sheet';
import { VLiveNote, VSheetNote, ViolinSheet } from '../notation/violin-sheet';

/* ============================== App ============================== */

type SavedRec = { id: string; value: { name: string; events: RecEvent[]; notes: LiveNote[]; vnotes?: VLiveNote[]; snotes?: LiveNote[]; bnotes?: BlechSheetNote[]; tnotes?: TongueLiveNote[]; gnotes?: GuitarLiveNote[]; bpm: number; instrument: string; label: string } };

/* Kit-Bühnen-Layout: left/top/width/height in % */
const KIT_LAYOUT: { piece: PieceId; left: number; top: number; w: number; h: number; z: number }[] = [
  { piece: 'crash1', left: 1, top: 3, w: 25, h: 17, z: 20 },
  { piece: 'splash', left: 27, top: 1, w: 14, h: 12, z: 20 },
  { piece: 'crash2', left: 58, top: 1, w: 21, h: 15, z: 20 },
  { piece: 'china', left: 79, top: 3, w: 20, h: 16, z: 20 },
  { piece: 'tamb', left: 23, top: 17, w: 11, h: 13, z: 22 },
  { piece: 'hihat', left: 2, top: 27, w: 23, h: 16, z: 24 },
  { piece: 'ride', left: 71, top: 22, w: 27, h: 20, z: 20 },
  { piece: 'tom1', left: 37, top: 27, w: 18, h: 19, z: 30 },
  { piece: 'tom2', left: 54, top: 27, w: 19, h: 20, z: 30 },
  { piece: 'openhat', left: 19, top: 42, w: 12, h: 10, z: 26 },
  { piece: 'snare', left: 12, top: 50, w: 25, h: 24, z: 32 },
  { piece: 'cowbell', left: 63, top: 47, w: 10, h: 12, z: 32 },
  { piece: 'floor', left: 75, top: 52, w: 23, h: 27, z: 30 },
  { piece: 'kick', left: 35, top: 47, w: 31, h: 46, z: 12 },
  { piece: 'pedal', left: 2, top: 66, w: 10, h: 13, z: 26 },
  { piece: 'shaker', left: 24, top: 78, w: 11, h: 13, z: 26 },
];

export default function App() {
  const [view, setView] = useState<'piano' | 'drums' | 'violin' | 'sax' | 'blech' | 'tongue' | 'guitar' | 'bass' | 'tubes' | 'trumpet' | 'flute' | 'harp' | 'xylo'>('piano');
  const [harpHead, setHarpHead] = useState({ title: 'Harfen-Freemode', sub: 'Goldene Harfe · C-Saiten rot, F-Saiten blau – zupfen oder Glissando ziehen, Notenblatt füllt sich live.' });
  const [harpClearNonce, setHarpClearNonce] = useState(0);
  const [xyloHead, setXyloHead] = useState({ title: 'Xylophon-Freemode', sub: 'Xylophon Holz · XXL-Stäbe – schlagen, Notenblatt füllt sich live.' });
  const [xyloClearNonce, setXyloClearNonce] = useState(0);
  const [trumpetHead, setTrumpetHead] = useState({ title: 'TROMPETE', sub: 'Bb-Trompete · Ventile J K L greifen, ANBLASEN halten – Notenblatt füllt sich live.' });
  const [trumpetClearNonce, setTrumpetClearNonce] = useState(0);
  const [bassHead, setBassHead] = useState({ title: 'E-Bass-Freemode', sub: 'Jazz Bass-artig · Standard E-A-D-G – Grooves, Slap & Pop, Tab & Bassschlüssel füllen sich live.' });
  const [bassClearNonce, setBassClearNonce] = useState(0);
  const [tubesHead, setTubesHead] = useState({ title: 'Plastikrohre-Freemode', sub: 'Boomwhackers & PVC-Rohre – auf die Rohre hauen, Notation füllt sich live.' });
  const [tubesClearNonce, setTubesClearNonce] = useState(0);
  const [tubesLoaded] = useState<{ notes: TubeLiveNote[]; nonce: number }>({ notes: [], nonce: 0 });
  const [fluteHead, setFluteHead] = useState({ title: 'Querflöten-Freemode', sub: 'Silber Querflöte · C – greifen, anblasen, Notation füllt sich live.' });
  const [fluteClearNonce, setFluteClearNonce] = useState(0);
  const [externalLoads, setExternalLoads] = useState<Record<string, { idx: number; nonce: number }>>({});
  const [instrument, setInstrument] = useState<Instrument>('Grand Piano');
  const [volume, setVolume] = useState(80);
  const [reverb, setReverb] = useState(35);
  const [filterHz, setFilterHz] = useState(72);
  const [bpm, setBpm] = useState(100);
  const [octaveShift, setOctaveShift] = useState(0);
  const [sustain, setSustain] = useState(false);
  const [bank, setBank] = useState<'A' | 'B'>('A');
  const [activeNotes, setActiveNotes] = useState<number[]>([]);
  const [hitPad, setHitPad] = useState<string | null>(null);
  const [mode, setMode] = useState<'free' | 'song'>('free');
  const [songIdx, setSongIdx] = useState(1);
  const [playState, setPlayState] = useState<'idle' | 'listen' | 'learn' | 'learnDone'>('idle');
  const [songPos, setSongPos] = useState(0);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [errors, setErrors] = useState(0);
  const [wrongMidi, setWrongMidi] = useState<number | null>(null);
  const [tempoFactor, setTempoFactor] = useState(0.75);
  const [quantize, setQuantize] = useState<'aus' | '1/4' | '1/8' | '1/16'>('1/8');
  const [liveNotes, setLiveNotes] = useState<LiveNote[]>([]);
  const [pattern, setPattern] = useState<boolean[][]>(() => SEQ_PRESETS.House.map((r) => [...r]));
  const [presetName, setPresetName] = useState('House');
  const [seqPlaying, setSeqPlaying] = useState(false);
  const [metronome, setMetronome] = useState(false);
  const [swing, setSwing] = useState(0);
  const [currentStep, setCurrentStep] = useState(-1);
  /* HEAVY BASS */
  const [hbTracks, setHbTracks] = useState<Record<number, HbTrack>>({});
  const [hbKlirr, setHbKlirr] = useState(10);
  const [hbFlimmer, setHbFlimmer] = useState(18);
  const [hbVol, setHbVol] = useState(85);
  const [hbSub, setHbSub] = useState(70);
  const [hbRoot, setHbRoot] = useState(29);
  const [hbHold, setHbHold] = useState<{ idx: number; p: number } | null>(null);
  const [hbFx, setHbFx] = useState<Record<number, number>>({});
  const [hbMsg, setHbMsg] = useState('Kurz tippen = Bass hören · 2 Sekunden halten = in die Drum Machine übernehmen.');
  const hbHoldRef = useRef<{ idx: number; timer: number | null; done: boolean }>({ idx: -1, timer: null, done: false });
  const [recording, setRecording] = useState(false);
  const [counting, setCounting] = useState(0);
  const [countIn, setCountIn] = useState(false);
  const [playingBack, setPlayingBack] = useState(false);
  const [loop, setLoop] = useState(false);
  const [eventCount, setEventCount] = useState(0);
  const [progress, setProgress] = useState(0);
  const [recName, setRecName] = useState('');
  const [saved, setSaved] = useState<SavedRec[]>([]);
  const [apiMsg, setApiMsg] = useState('');
  const [showHelp, setShowHelp] = useState(false);
  const [lastNote, setLastNote] = useState<string>('—');
  /* Schlagzeug */
  const [kit, setKit] = useState<KitName>('Studio');
  const [mixer, setMixer] = useState<Record<string, number>>({ Kick: 90, Snare: 88, HiHat: 80, Toms: 85, Becken: 76, Percussion: 80 });
  const [tuning, setTuning] = useState({ kick: 0, snare: 0, toms: 0 });
  const [doubleKick, setDoubleKick] = useState(false);
  const [drumMode, setDrumMode] = useState<'free' | 'groove'>('free');
  const [grooveIdx, setGrooveIdx] = useState(0);
  const [grooveState, setGrooveState] = useState<'idle' | 'listen' | 'learn' | 'done'>('idle');
  const [grooveStep, setGrooveStep] = useState(-1);
  const [expectedPieces, setExpectedPieces] = useState<PieceId[]>([]);
  const [grooveTempo, setGrooveTempo] = useState(0.85);
  const [loopGroove, setLoopGroove] = useState(false);
  const [judgement, setJudgement] = useState('');
  const [drumQuantize, setDrumQuantize] = useState<'aus' | '1/8' | '1/16'>('1/16');
  const [drumNotes, setDrumNotes] = useState<DrumSheetNote[]>([]);
  const [hitFx, setHitFx] = useState<Partial<Record<PieceId, number>>>({});
  const [lastPiece, setLastPiece] = useState<string>('—');
  /* Geige */
  const [vTechnique, setVTechnique] = useState<VTechnique>('Arco');
  const [vVariant, setVVariant] = useState<VVariant>('Solo-Geige');
  const [vMode, setVMode] = useState<'free' | 'song'>('free');
  const [vSongIdx, setVSongIdx] = useState(0);
  const [vPlayState, setVPlayState] = useState<'idle' | 'listen' | 'learn' | 'learnDone'>('idle');
  const [vSongPos, setVSongPos] = useState(0);
  const [vTempo, setVTempo] = useState(0.85);
  const [vLoop, setVLoop] = useState(false);
  const [vQuantize, setVQuantize] = useState<'aus' | '1/4' | '1/8'>('1/8');
  const [vLiveNotes, setVLiveNotes] = useState<VLiveNote[]>([]);
  const [vActive, setVActive] = useState<{ stringIdx: number; pos: number; midi: number }[]>([]);
  const [vCents, setVCents] = useState(0);
  const [vFeedback, setVFeedback] = useState('');
  const [dynIdx, setDynIdx] = useState(3);
  const [crescendo, setCrescendo] = useState(false);
  const [vibDepth, setVibDepth] = useState(22);
  const [vibRate, setVibRate] = useState(5.4);
  const [bowPressure, setBowPressure] = useState(62);
  const [vTimeSig, setVTimeSig] = useState(4);
  const [vKeyMode, setVKeyMode] = useState<'chromatisch' | 'saiten'>('chromatisch');
  const [vSelString, setVSelString] = useState(2);
  const [droneOn, setDroneOn] = useState(false);
  const [chordsOn, setChordsOn] = useState(false);
  const [bowAnim, setBowAnim] = useState<{ x: number; down: boolean; active: boolean }>({ x: 50, down: true, active: false });
  const [tunerString, setTunerString] = useState<number | null>(null);
  /* Saxophon */
  const [saxType, setSaxType] = useState<SaxTypeId>('Alt');
  const [saxMode, setSaxMode] = useState<'free' | 'song'>('free');
  const [saxSongIdx, setSaxSongIdx] = useState(2);
  const [saxPlayState, setSaxPlayState] = useState<'idle' | 'listen' | 'learn' | 'learnDone'>('idle');
  const [saxSongPos, setSaxSongPos] = useState(0);
  const [saxTempo, setSaxTempo] = useState(0.85);
  const [saxLoop, setSaxLoop] = useState(false);
  const [saxQuantize, setSaxQuantize] = useState<'aus' | '1/4' | '1/8' | '1/16' | 'swing'>('1/8');
  const [saxLiveNotes, setSaxLiveNotes] = useState<LiveNote[]>([]);
  const [saxKeys, setSaxKeys] = useState<string[]>(() => saxFingering(69));
  const [saxBlowing, setSaxBlowing] = useState(false);
  const [saxBreath, setSaxBreath] = useState(72);
  const [saxTechnique, setSaxTechnique] = useState<SaxTechnique>('Normal');
  const [saxMouthpiece, setSaxMouthpiece] = useState<SaxMouthpiece>('Jazz');
  const [saxBreathiness, setSaxBreathiness] = useState(38);
  const [saxBright, setSaxBright] = useState(58);
  const [saxVib, setSaxVib] = useState(20);
  const [saxDynIdx, setSaxDynIdx] = useState(3);
  const [saxSheetMode, setSaxSheetMode] = useState<'gegriffen' | 'klingend'>('gegriffen');
  const [saxFeedback, setSaxFeedback] = useState('');
  const [saxBend, setSaxBend] = useState(0);
  const [saxBacking, setSaxBacking] = useState<'aus' | 'jazz' | 'blues' | 'drone'>('aus');
  const [saxScaleRoot, setSaxScaleRoot] = useState(70);
  const [saxScaleType, setSaxScaleType] = useState<'blues' | 'dur' | 'mollpenta'>('blues');
  const [showFingering, setShowFingering] = useState(false);
  const [saxRoom, setSaxRoom] = useState<'trocken' | 'jazzclub' | 'saal'>('jazzclub');
  /* Blechtrommel */
  const [blechType, setBlechType] = useState<BlechTypeId>('klassisch');
  const [blechMode, setBlechMode] = useState<'free' | 'song'>('free');
  const [blechSongIdx, setBlechSongIdx] = useState(0);
  const [blechPlayState, setBlechPlayState] = useState<'idle' | 'listen' | 'learn' | 'learnDone'>('idle');
  const [blechPos, setBlechPos] = useState(-1);
  const [blechTempo, setBlechTempo] = useState(0.9);
  const [blechLoop, setBlechLoop] = useState(false);
  const [blechQuantize, setBlechQuantize] = useState<'aus' | '1/8' | '1/16'>('1/16');
  const [blechTimeSig, setBlechTimeSig] = useState<'4/4' | '2/4' | '6/8'>('4/4');
  const [blechLiveNotes, setBlechLiveNotes] = useState<BlechSheetNote[]>([]);
  const [blechStick, setBlechStick] = useState<BlechStickId>('holz');
  const [blechFilling, setBlechFilling] = useState<BlechFillingId>('erbsen');
  const [blechRattle, setBlechRattle] = useState(55);
  const [blechTension, setBlechTension] = useState(50);
  const [blechDamping, setBlechDamping] = useState(12);
  const [blechDynIdx, setBlechDynIdx] = useState(3);
  const [blechRoom, setBlechRoom] = useState<'zimmer' | 'hof' | 'halle' | 'strasse'>('hof');
  const [blechBacking, setBlechBacking] = useState<'aus' | 'marsch' | 'strasse'>('aus');
  const [blechScale, setBlechScale] = useState<'dur' | 'chromatisch'>('dur');
  const [blechFx, setBlechFx] = useState<Partial<Record<BlechZone, number>>>({});
  const [blechLastZone, setBlechLastZone] = useState<string>('—');
  const [blechFeedback, setBlechFeedback] = useState('');
  const [stickFx, setStickFx] = useState({ L: 0, R: 0 });
  const [shakeFx, setShakeFx] = useState(0);
  const [glassFx, setGlassFx] = useState(0);
  /* Steel Tongue Drum */
  const [tongueScale, setTongueScale] = useState<TongueScaleId>('penta');
  const [tongueRoot, setTongueRoot] = useState('C');
  const [tongueVariant, setTongueVariant] = useState<TongueVariantId>('standard');
  const [tongueColor, setTongueColor] = useState<TongueColorId>('kupfer');
  const [tongueTechnique, setTongueTechnique] = useState<TongueTechnique>('Schlägel');
  const [tongueMode, setTongueMode] = useState<'free' | 'song'>('free');
  const [tongueSongIdx, setTongueSongIdx] = useState(0);
  const [tonguePlayState, setTonguePlayState] = useState<'idle' | 'listen' | 'learn' | 'learnDone'>('idle');
  const [tonguePos, setTonguePos] = useState(-1);
  const [tongueTempo, setTongueTempo] = useState(0.9);
  const [tongueLoop, setTongueLoop] = useState(false);
  const [tongueQuantize, setTongueQuantize] = useState<'aus' | '1/4' | '1/8'>('1/8');
  const [tongueTimeSig, setTongueTimeSig] = useState<'4/4' | '3/4' | '6/8'>('4/4');
  const [tongueSheetView, setTongueSheetView] = useState<'notation' | 'tab'>('notation');
  const [tongueLiveNotes, setTongueLiveNotes] = useState<TongueLiveNote[]>([]);
  const [tongueFx, setTongueFx] = useState<Record<string, number>>({});
  const [tongueLast, setTongueLast] = useState<string>('—');
  const [tongueLastDeg, setTongueLastDeg] = useState<number | null>(null);
  const [tongueFeedback, setTongueFeedback] = useState('');
  const [tongueSustain, setTongueSustain] = useState(45);
  const [tongueBright, setTongueBright] = useState(55);
  const [tongueHardness, setTongueHardness] = useState(45);
  const [tongueRoom, setTongueRoom] = useState<TongueRoomId>('natur');
  const [tongueDynIdx, setTongueDynIdx] = useState(3);
  const [tongueHands, setTongueHands] = useState(false);
  const [meditation, setMeditation] = useState(false);
  const [breathPhase, setBreathPhase] = useState<'einatmen' | 'ausatmen'>('einatmen');
  const [medTimerMin, setMedTimerMin] = useState(5);
  const [medRemaining, setMedRemaining] = useState<number | null>(null);
  const [tongueDrone, setTongueDrone] = useState(false);
  const [tongueShaker, setTongueShaker] = useState(false);
  const [tongueMetro, setTongueMetro] = useState(false);
  const [nature, setNature] = useState({ regen: 0, wald: 0, bach: 0, wind: 0 });
  const [malletFx, setMalletFx] = useState<{ x: number; y: number; n: number; side: 'L' | 'R' }>({ x: 50, y: 30, n: 0, side: 'R' });
  const [tongueAudioReady, setTongueAudioReady] = useState(false);
  /* E-Gitarre */
  const [gType, setGType] = useState<GuitarTypeId>('strat');
  const [gColor, setGColor] = useState<GuitarColorId>('sunburst');
  const [gTuning, setGTuning] = useState<GuitarTuningId>('standard');
  const [gPickup, setGPickup] = useState(4);
  const [gVolKnob, setGVolKnob] = useState(90);
  const [gToneKnob, setGToneKnob] = useState(80);
  const [gMode, setGMode] = useState<'free' | 'song'>('free');
  const [gSongIdx, setGSongIdx] = useState(0);
  const [gPlayState, setGPlayState] = useState<'idle' | 'listen' | 'learn' | 'learnDone'>('idle');
  const [gPos, setGPos] = useState(-1);
  const [gTempo, setGTempo] = useState(0.85);
  const [gLoop, setGLoop] = useState(false);
  const [gQuantize, setGQuantize] = useState<'aus' | '1/8' | '1/16'>('1/16');
  const [gSheetView, setGSheetView] = useState<'tab' | 'notation'>('tab');
  const [gChord, setGChord] = useState('Em');
  const [gFrets, setGFrets] = useState<number[]>([0, 2, 2, 0, 0, 0]);
  const [gAmp, setGAmp] = useState<GuitarAmpId>('crunch');
  const [gGain, setGGain] = useState(52);
  const [gEq, setGEq] = useState({ bass: 58, mid: 60, treble: 58, presence: 52, master: 80 });
  const [gFx, setGFx] = useState<GuitarFxState>({
    distOn: true, dist: 40, chorusOn: false, chorus: 35, delayOn: false, delayMs: 340,
    delayFb: 35, delayMix: 24, verbOn: true, verb: 30, wahOn: false, wahPos: 50,
    phaserOn: false, phaser: 40, compOn: false, comp: 50,
  });
  const [gPreset, setGPreset] = useState('');
  const [gBacking, setGBacking] = useState<'aus' | 'rock' | 'blues' | 'metal' | 'funk' | 'ballade'>('aus');
  const [gKeyPc, setGKeyPc] = useState(4);
  const [gScaleType, setGScaleType] = useState<'mollpenta' | 'durpenta'>('mollpenta');
  const [gShowScale, setGShowScale] = useState(true);
  const [gPalmMute, setGPalmMute] = useState(false);
  const [gPinchMode, setGPinchMode] = useState(false);
  const [gTapMode, setGTapMode] = useState(false);
  const [gBendCents, setGBendCents] = useState(0);
  const [gWhammy, setGWhammy] = useState(0);
  const [gFeedback, setGFeedback] = useState('');
  const [gLast, setGLast] = useState('—');
  const [gLiveNotes, setGLiveNotes] = useState<GuitarLiveNote[]>([]);
  const [gStringFx, setGStringFx] = useState<Record<number, number>>({});
  const [gActive, setGActive] = useState<{ s: number; fret: number }[]>([]);
  const [gLoopBars, setGLoopBars] = useState(2);
  const [gLooperState, setGLooperState] = useState<'idle' | 'rec' | 'play' | 'overdub'>('idle');
  const [gTunerString, setGTunerString] = useState<number | null>(null);
  const [gStrumDir, setGStrumDir] = useState<'down' | 'up' | null>(null);

  const ctxRef = useRef<AudioContext | null>(null);
  const masterRef = useRef<{ input: GainNode; dry: GainNode; wet: GainNode; filter: BiquadFilterNode } | null>(null);
  const masterCfgRef = useRef({ volume: 80, reverb: 35, filterHz: 72 });
  masterCfgRef.current = { volume, reverb, filterHz };
  const voicesRef = useRef<Map<number, Voice>>(new Map());
  const heldRef = useRef<Set<number>>(new Set());
  const sustainRef = useRef(false);
  const pointerDownRef = useRef(false);
  const eventsRef = useRef<RecEvent[]>([]);
  const liveRef = useRef<LiveNote[]>([]);
  const cursorBeatRef = useRef(0);
  const lastStartAtRef = useRef(0);
  const noteIdRef = useRef(1);
  const recStartRef = useRef(0);
  const recordingRef = useRef(false);
  const recNoteStartRef = useRef<Map<number, RecEvent>>(new Map());
  const liveNoteStartRef = useRef<Map<number, { note: LiveNote; at: number }>>(new Map());
  const playbackTimersRef = useRef<number[]>([]);
  const playbackStartRef = useRef(0);
  const playbackDurRef = useRef(0);
  const progressTimerRef = useRef<number | null>(null);
  const listenTimersRef = useRef<number[]>([]);
  const grooveTimersRef = useRef<number[]>([]);
  const countTimersRef = useRef<number[]>([]);
  const learnRef = useRef({ active: false, pos: 0 });
  const stateRef = useRef({ bpm, instrument, bank, quantize, loop, songIdx, mode, tempoFactor });
  stateRef.current = { bpm, instrument, bank, quantize, loop, songIdx, mode, tempoFactor };
  const seqRef = useRef({ step: 0, nextTime: 0, timer: null as number | null });
  const patternRef = useRef(pattern); patternRef.current = pattern;
  const swingRef = useRef(swing); swingRef.current = swing;
  const metronomeRef = useRef(metronome); metronomeRef.current = metronome;
  const seqPlayingRef = useRef(false); seqPlayingRef.current = seqPlaying;
  const hbRef = useRef<{ tracks: Record<number, HbTrack>; opts: HbOpts }>({ tracks: {}, opts: { klirr: 10, flimmer: 18, vol: 85, sub: 70, root: 29, bpm: 120 } });
  hbRef.current = { tracks: hbTracks, opts: { klirr: hbKlirr, flimmer: hbFlimmer, vol: hbVol, sub: hbSub, root: hbRoot, bpm } };
  const viewRef = useRef(view); viewRef.current = view;
  const kitRef = useRef(kit); kitRef.current = kit;
  const mixerRef = useRef(mixer); mixerRef.current = mixer;
  const tuningRef = useRef(tuning); tuningRef.current = tuning;
  const doubleKickRef = useRef(doubleKick); doubleKickRef.current = doubleKick;
  const drumModeRef = useRef(drumMode); drumModeRef.current = drumMode;
  const drumQuantizeRef = useRef(drumQuantize); drumQuantizeRef.current = drumQuantize;
  const grooveTempoRef = useRef(grooveTempo); grooveTempoRef.current = grooveTempo;
  const loopGrooveRef = useRef(loopGroove); loopGrooveRef.current = loopGroove;
  const grooveIdxRef = useRef(grooveIdx); grooveIdxRef.current = grooveIdx;
  const drumNotesRef = useRef<DrumSheetNote[]>([]);
  const drumAnchorRef = useRef<number | null>(null);
  const drumLastHitRef = useRef(0);
  const drumIdRef = useRef(1);
  const grooveLearnRef = useRef<{
    active: boolean; groups: { step: number; pieces: PieceId[] }[]; idx: number;
    remaining: Set<PieceId>; lastAt: number; lastStep: number;
  }>({ active: false, groups: [], idx: 0, remaining: new Set(), lastAt: 0, lastStep: 0 });
  /* Geigen-Refs */
  const vVoicesRef = useRef<Map<string, VVoice>>(new Map());
  const vHeldRef = useRef<Map<string, { midi: number; stringIdx: number; pos: number; at: number; ev?: RecEvent; note?: VLiveNote }>>(new Map());
  const vLiveRef = useRef<VLiveNote[]>([]);
  const vCursorRef = useRef(0);
  const vLastStartRef = useRef(0);
  const vLearnRef = useRef({ active: false, pos: 0 });
  const vListenTimersRef = useRef<number[]>([]);
  const vCfgRef = useRef({ technique: vTechnique, variant: vVariant, mode: vMode, songIdx: vSongIdx,
    tempo: vTempo, quantize: vQuantize, dyn: dynIdx, crescendo, vibDepth, vibRate, bowPressure,
    keyMode: vKeyMode, selString: vSelString, loop: vLoop });
  vCfgRef.current = { technique: vTechnique, variant: vVariant, mode: vMode, songIdx: vSongIdx,
    tempo: vTempo, quantize: vQuantize, dyn: dynIdx, crescendo, vibDepth, vibRate, bowPressure,
    keyMode: vKeyMode, selString: vSelString, loop: vLoop };
  const vNoteOnRef = useRef<(key: string, midi: number, o?: { stringIdx?: number; pos?: number; cents?: number; vel?: number; user?: boolean }) => void>(() => {});
  const vNoteOffRef = useRef<(key: string) => void>(() => {});
  const vGlissRef = useRef<(key: string, midi: number, stringIdx: number, pos: number, cents: number) => void>(() => {});
  const bowDragRef = useRef<{ active: boolean; stringIdx: number; lastX: number; lastT: number; dir: number; key: string; lastStroke: number }>(
    { active: false, stringIdx: -1, lastX: 0, lastT: 0, dir: 0, key: '', lastStroke: 0 });
  const vPointerRef = useRef<Map<number, string>>(new Map());
  const startVLearnRef = useRef<() => void>(() => {});
  const droneRef = useRef<VVoice | null>(null);
  const chordTimerRef = useRef<number | null>(null);
  /* Saxophon-Refs */
  const saxVoiceRef = useRef<SaxVoice | null>(null);
  const saxCurrentRef = useRef<number | null>(69);
  const saxBlowRef = useRef<{ active: boolean; midi: number; at: number; ev?: RecEvent; note?: LiveNote }>(
    { active: false, midi: 69, at: 0 });
  const saxLiveRef = useRef<LiveNote[]>([]);
  const saxCursorRef = useRef(0);
  const saxLearnRef = useRef({ active: false, pos: 0 });
  const saxTimersRef = useRef<number[]>([]);
  const saxCfgRef = useRef({ type: saxType, mode: saxMode, songIdx: saxSongIdx, tempo: saxTempo,
    quantize: saxQuantize, technique: saxTechnique, mouthpiece: saxMouthpiece, breath: saxBreath,
    breathiness: saxBreathiness, bright: saxBright, vib: saxVib, dyn: saxDynIdx, loop: saxLoop, bend: saxBend });
  saxCfgRef.current = { type: saxType, mode: saxMode, songIdx: saxSongIdx, tempo: saxTempo,
    quantize: saxQuantize, technique: saxTechnique, mouthpiece: saxMouthpiece, breath: saxBreath,
    breathiness: saxBreathiness, bright: saxBright, vib: saxVib, dyn: saxDynIdx, loop: saxLoop, bend: saxBend };
  const saxHandlersRef = useRef<{
    noteOn: (midi: number, o?: { tongue?: boolean }) => void;
    noteOff: () => void;
    stopAll: () => void;
    tongue: () => void;
    setGrowl: (on: boolean) => void;
    setVibratoBoost: (on: boolean) => void;
  }>({ noteOn: () => {}, noteOff: () => {}, stopAll: () => {}, tongue: () => {}, setGrowl: () => {}, setVibratoBoost: () => {} });
  const startSaxLearnRef = useRef<() => void>(() => {});
  /* Blechtrommel-Refs */
  const blechCfgRef = useRef({ type: blechType, mode: blechMode, songIdx: blechSongIdx, tempo: blechTempo,
    quantize: blechQuantize, stick: blechStick, filling: blechFilling, rattle: blechRattle,
    tension: blechTension, damping: blechDamping, dyn: blechDynIdx, loop: blechLoop, timeSig: blechTimeSig });
  blechCfgRef.current = { type: blechType, mode: blechMode, songIdx: blechSongIdx, tempo: blechTempo,
    quantize: blechQuantize, stick: blechStick, filling: blechFilling, rattle: blechRattle,
    tension: blechTension, damping: blechDamping, dyn: blechDynIdx, loop: blechLoop, timeSig: blechTimeSig };
  const blechLiveRef = useRef<BlechSheetNote[]>([]);
  const blechAnchorRef = useRef<number | null>(null);
  const blechLastHitRef = useRef(0);
  const blechHandRef = useRef<'L' | 'R'>('R');
  const blechTimersRef = useRef<number[]>([]);
  const blechLearnRef = useRef({ active: false, idx: 0, lastAt: 0, lastStart: 0 });
  const blechHitRef = useRef<(zone: BlechZone, vel?: number, o?: { hand?: 'L' | 'R'; midi?: number; technique?: string; user?: boolean }) => void>(() => {});
  const startBlechLearnRef = useRef<() => void>(() => {});
  const blechDragRef = useRef<{ x: number; y: number; t: number; last: number }>({ x: 0, y: 0, t: 0, last: 0 });
  /* Tongue-Drum-Refs */
  const tongueCfgRef = useRef({ scale: tongueScale, root: tongueRoot, variant: tongueVariant, technique: tongueTechnique,
    mode: tongueMode, songIdx: tongueSongIdx, tempo: tongueTempo, quantize: tongueQuantize, sustain: tongueSustain,
    bright: tongueBright, hardness: tongueHardness, room: tongueRoom, dyn: tongueDynIdx, loop: tongueLoop, timeSig: tongueTimeSig });
  tongueCfgRef.current = { scale: tongueScale, root: tongueRoot, variant: tongueVariant, technique: tongueTechnique,
    mode: tongueMode, songIdx: tongueSongIdx, tempo: tongueTempo, quantize: tongueQuantize, sustain: tongueSustain,
    bright: tongueBright, hardness: tongueHardness, room: tongueRoom, dyn: tongueDynIdx, loop: tongueLoop, timeSig: tongueTimeSig };
  const tongueLiveRef = useRef<TongueLiveNote[]>([]);
  const tongueAnchorRef = useRef<number | null>(null);
  const tongueLastHitRef = useRef(0);
  const tongueTimersRef = useRef<number[]>([]);
  const tongueLearnRef = useRef<{ active: boolean; idx: number; remaining: Set<number>; lastAt: number; lastStart: number }>(
    { active: false, idx: 0, remaining: new Set(), lastAt: 0, lastStart: 0 });
  const tongueVoicesRef = useRef<Map<string, (() => void)[]>>(new Map());
  const tonguePointerAtRef = useRef(0);
  const tongueHitRef = useRef<(deg: number | null, vel?: number, o?: { kind?: TongueHitKind; tech?: string; user?: boolean }) => void>(() => {});
  const startTongueLearnRef = useRef<() => void>(() => {});
  const tongueSideRef = useRef<'L' | 'R'>('R');
  /* E-Gitarren-Refs */
  const gOpen = guitarTuningOf(gTuning).open as unknown as number[];
  const gCfgRef = useRef({ type: gType, tuning: gTuning, open: gOpen, pickup: gPickup, vol: gVolKnob,
    tone: gToneKnob, mode: gMode, songIdx: gSongIdx, tempo: gTempo, quantize: gQuantize, loop: gLoop,
    amp: gAmp, gain: gGain, palm: gPalmMute, pinch: gPinchMode, tap: gTapMode, frets: gFrets });
  gCfgRef.current = { type: gType, tuning: gTuning, open: gOpen, pickup: gPickup, vol: gVolKnob,
    tone: gToneKnob, mode: gMode, songIdx: gSongIdx, tempo: gTempo, quantize: gQuantize, loop: gLoop,
    amp: gAmp, gain: gGain, palm: gPalmMute, pinch: gPinchMode, tap: gTapMode, frets: gFrets };
  const gVoicesRef = useRef<Map<number, GuitarVoice>>(new Map());
  const gLiveRef = useRef<GuitarLiveNote[]>([]);
  const gAnchorRef = useRef<number | null>(null);
  const gLastHitRef = useRef<{ at: number; s: number; fret: number }>({ at: 0, s: -1, fret: -1 });
  const gTimersRef = useRef<number[]>([]);
  const gLearnRef = useRef<{ active: boolean; idx: number; remaining: { s: number; fret: number }[]; lastAt: number; lastStart: number }>(
    { active: false, idx: 0, remaining: [], lastAt: 0, lastStart: 0 });
  const gHitRef = useRef<(s: number, fret: number, vel?: number, o?: { tech?: string; user?: boolean; loopPlayback?: boolean }) => void>(() => {});
  const gStrumRef = useRef<(dir: 'down' | 'up', vel?: number) => void>(() => {});
  const gChordRef = useRef<(idx: number) => void>(() => {});
  const startGLearnRef = useRef<() => void>(() => {});
  const gBusRef = useRef<{
    input: GainNode; dryPre: GainNode; wah: BiquadFilterNode; wahGain: GainNode;
    comp: DynamicsCompressorNode; pre: GainNode; shaper: WaveShaperNode;
    bass: BiquadFilterNode; mid: BiquadFilterNode; treble: BiquadFilterNode; presence: BiquadFilterNode;
    chorusDelay: DelayNode; chorusGain: GainNode; chorusLfoGain: GainNode;
    phaserGain: GainNode; phaserFilters: BiquadFilterNode[]; phaserLfoGain: GainNode;
    delay: DelayNode; delayFb: GainNode; delayWet: GainNode; verbWet: GainNode; master: GainNode;
  } | null>(null);
  const gFeedbackOscRef = useRef<{ stop: () => void } | null>(null);
  const gLooperRef = useRef<{ events: { t: number; s: number; fret: number; vel: number; tech?: string }[];
    state: string; startAt: number; cycleStart: number; dur: number; timer: number | null; timeout: number | null }>(
    { events: [], state: 'idle', startAt: 0, cycleStart: 0, dur: 0, timer: null, timeout: null });
  const gDragRef = useRef<{ s: number; fret: number; x: number; y: number; t: number; bending: boolean }>(
    { s: -1, fret: -1, x: 0, y: 0, t: 0, bending: false });
  const gStrumZoneRef = useRef<{ y: number; t: number; lastString: number }>({ y: -1, t: 0, lastString: -1 });
  const gTapTimesRef = useRef<number[]>([]);
  const bassLiveRef = useRef<BassLiveNote[]>([]);
  const fluteLiveRef = useRef<FluteLiveNote[]>([]);
  const trumpetLiveRef = useRef<TrumpetLiveNote[]>([]);

  const song = SONGS[songIdx];
  const groove = GROOVES[grooveIdx];
  const baseMidi = 48 + octaveShift * 12;
  const range = useMemo(() => Array.from({ length: 37 }, (_, i) => baseMidi + i), [baseMidi]);
  const whites = range.filter((m) => !isBlack(m));

  /* ---------- Audio-Engine ---------- */
  const ensureCtx = useCallback((): AudioContext => {
    if (!ctxRef.current) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AC();
      const input = ctx.createGain();
      const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 16000;
      const dry = ctx.createGain(); const wet = ctx.createGain();
      const conv = ctx.createConvolver();
      const len = ctx.sampleRate * 1.1;
      const imp = ctx.createBuffer(2, len, ctx.sampleRate);
      for (let c = 0; c < 2; c++) {
        const d = imp.getChannelData(c);
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
      }
      conv.buffer = imp;
      input.connect(filter); filter.connect(dry); dry.connect(ctx.destination);
      filter.connect(conv); conv.connect(wet); wet.connect(ctx.destination);
      ctxRef.current = ctx;
      masterRef.current = { input, dry, wet, filter };
      /* Master-Pegel/Filter sofort aus den Reglern übernehmen (nicht erst bei der nächsten Reglerbewegung) */
      const cfg = masterCfgRef.current;
      dry.gain.value = (cfg.volume / 100) * 0.9;
      wet.gain.value = (cfg.reverb / 100) * (cfg.volume / 100) * 0.55;
      filter.frequency.value = 300 * Math.pow(60, cfg.filterHz / 100);
    }
    /* Autoplay-Policy: bei jedem Aufruf entsperren, auch bei 'interrupted' (iOS).
       audioFixResume nutzt denselben globalen Context + Master-Limiter-Kette. */
    audioFixResume(false);
    if (ctxRef.current.state !== 'running') void ctxRef.current.resume().catch(() => {});
    return ctxRef.current;
  }, []);

  useEffect(() => {
    if (!masterRef.current || !ctxRef.current) return;
    const t = ctxRef.current.currentTime;
    masterRef.current.dry.gain.setTargetAtTime((volume / 100) * 0.9, t, 0.03);
    masterRef.current.wet.gain.setTargetAtTime((reverb / 100) * (volume / 100) * 0.55, t, 0.03);
    masterRef.current.filter.frequency.setTargetAtTime(300 * Math.pow(60, filterHz / 100), t, 0.03);
  }, [volume, reverb, filterHz]);

  const flashNote = useCallback((midi: number, ms = 350) => {
    setActiveNotes((a) => (a.includes(midi) ? a : [...a, midi]));
    window.setTimeout(() => setActiveNotes((a) => a.filter((x) => x !== midi)), ms);
  }, []);

  const flashPiece = useCallback((piece: PieceId) => {
    setHitFx((h) => ({ ...h, [piece]: (h[piece] ?? 0) + 1 }));
    setLastPiece(PIECES[piece].label);
  }, []);

  /* ---------- Klavier-Noten ---------- */
  const expectedMidi = useCallback((): number | null => {
    const s = SONGS[stateRef.current.songIdx];
    let p = learnRef.current.pos;
    while (p < s.notes.length && s.notes[p].midi === 0) p++;
    return p < s.notes.length ? s.notes[p].midi : null;
  }, []);

  const noteOn = useCallback((midi: number, vel = 0.85, fromUser = true) => {
    const ctx = ensureCtx();
    const dest = masterRef.current!.input;
    voicesRef.current.get(midi)?.stop();
    const voice = startTone(ctx, dest, midi, vel, stateRef.current.instrument, ctx.currentTime);
    voicesRef.current.set(midi, voice);
    heldRef.current.add(midi);
    setActiveNotes((a) => (a.includes(midi) ? a : [...a, midi]));
    setLastNote(noteName(midi));
    const now = performance.now() / 1000;

    if (fromUser && stateRef.current.mode === 'free') {
      const q = stateRef.current.quantize;
      const defDur = q === '1/4' ? 1 : q === '1/16' ? 0.25 : 0.5;
      const isChord = now - lastStartAtRef.current < 0.12 && liveRef.current.length > 0;
      const start = isChord ? liveRef.current[liveRef.current.length - 1].start : cursorBeatRef.current;
      if (!isChord) { cursorBeatRef.current = start + defDur; lastStartAtRef.current = now; }
      const note: LiveNote = { id: noteIdRef.current++, midi, start, dur: defDur };
      liveRef.current = [...liveRef.current, note];
      setLiveNotes(liveRef.current);
      liveNoteStartRef.current.set(midi, { note, at: now });
    }

    if (recordingRef.current) {
      const ev: RecEvent = {
        t: Math.max(0, ctx.currentTime - recStartRef.current), type: 'note', midi,
        dur: 0.4, vel, instrument: stateRef.current.instrument,
      };
      eventsRef.current.push(ev);
      recNoteStartRef.current.set(midi, ev);
      setEventCount(eventsRef.current.length);
    }

    if (fromUser && learnRef.current.active) {
      const exp = expectedMidi();
      if (exp !== null) {
        if (midi === exp) {
          const s = SONGS[stateRef.current.songIdx];
          let p = learnRef.current.pos;
          while (p < s.notes.length && s.notes[p].midi === 0) p++;
          p++;
          while (p < s.notes.length && s.notes[p].midi === 0) p++;
          learnRef.current.pos = p;
          setSongPos(p);
          setCombo((c) => { setScore((sc) => sc + 100 + c * 10); return c + 1; });
          setWrongMidi(null);
          if (p >= s.notes.length) {
            learnRef.current.active = false;
            setPlayState('learnDone');
          }
        } else {
          setErrors((e) => e + 1);
          setCombo(0);
          setWrongMidi(midi);
          window.setTimeout(() => setWrongMidi(null), 600);
        }
      }
    }
  }, [ensureCtx, expectedMidi]);

  const noteOff = useCallback((midi: number) => {
    heldRef.current.delete(midi);
    setActiveNotes((a) => a.filter((x) => x !== midi));
    if (!sustainRef.current) {
      const voice = voicesRef.current.get(midi);
      voice?.stop();
      if (voice && voicesRef.current.get(midi) === voice) voicesRef.current.delete(midi);
    }
    const now = performance.now() / 1000;
    const live = liveNoteStartRef.current.get(midi);
    if (live) {
      liveNoteStartRef.current.delete(midi);
      const heldBeats = (now - live.at) / (60 / stateRef.current.bpm);
      const q = stateRef.current.quantize;
      let dur = heldBeats;
      if (q === '1/4') dur = Math.max(1, Math.round(heldBeats));
      else if (q === '1/8') dur = Math.max(0.5, Math.round(heldBeats * 2) / 2);
      else if (q === '1/16') dur = Math.max(0.25, Math.round(heldBeats * 4) / 4);
      else dur = Math.min(4, Math.max(0.25, Math.round(heldBeats * 4) / 4));
      live.note.dur = dur;
      if (live.note.start + dur > cursorBeatRef.current && stateRef.current.mode === 'free') {
        const maxStart = Math.max(...liveRef.current.map((n) => n.start));
        if (live.note.start >= maxStart - 0.001) cursorBeatRef.current = live.note.start + dur;
      }
      setLiveNotes([...liveRef.current]);
    }
    const ev = recNoteStartRef.current.get(midi);
    if (ev && ctxRef.current) {
      ev.dur = Math.max(0.08, ctxRef.current.currentTime - recStartRef.current - ev.t);
      recNoteStartRef.current.delete(midi);
    }
  }, []);

  const setSustainPedal = useCallback((on: boolean) => {
    sustainRef.current = on;
    setSustain(on);
    if (!on) {
      voicesRef.current.forEach((v, m) => {
        if (!heldRef.current.has(m)) { v.stop(); voicesRef.current.delete(m); }
      });
    }
  }, []);

  /* ---------- Schlagzeug spielen ---------- */
  const startGrooveLearnRef = useRef<() => void>(() => {});

  const hitPiece = useCallback((piece: PieceId, vel = 0.92, opts: { user?: boolean; extra?: boolean } = {}) => {
    const user = opts.user ?? true;
    const ctx = ensureCtx();
    playKitSound(ctx, masterRef.current!.input, piece, vel, ctx.currentTime, kitRef.current, mixerRef.current, tuningRef.current);
    flashPiece(piece);
    const now = performance.now() / 1000;

    if (user && piece === 'kick' && doubleKickRef.current && !opts.extra) {
      window.setTimeout(() => hitPiece('kick', vel * 0.92, { user: true, extra: true }), 105);
    }

    if (recordingRef.current) {
      eventsRef.current.push({
        t: Math.max(0, ctx.currentTime - recStartRef.current), type: 'drum',
        pad: PIECES[piece].label, piece, kit: kitRef.current, dur: 0.2, vel,
      });
      setEventCount(eventsRef.current.length);
    }

    /* Live-Notation im Drum-Freemode */
    if (user && viewRef.current === 'drums' && drumModeRef.current === 'free') {
      const secPerBeat = 60 / stateRef.current.bpm;
      if (drumAnchorRef.current === null || now - drumLastHitRef.current > secPerBeat * 8) {
        const lastStart = drumNotesRef.current.length
          ? Math.max(...drumNotesRef.current.map((n) => n.start)) : -4;
        const nextBar = Math.max(0, Math.ceil((lastStart + 0.01) / 4) * 4);
        drumAnchorRef.current = now - nextBar * secPerBeat;
      }
      drumLastHitRef.current = now;
      const rawBeat = (now - drumAnchorRef.current) / secPerBeat;
      const q = drumQuantizeRef.current;
      const start = q === '1/8' ? Math.round(rawBeat * 2) / 2
        : q === '1/16' ? Math.round(rawBeat * 4) / 4
        : Math.round(rawBeat * 16) / 16;
      const note: DrumSheetNote = { id: drumIdRef.current++, piece, start: Math.max(0, start), vel };
      drumNotesRef.current = [...drumNotesRef.current.slice(-255), note];
      setDrumNotes(drumNotesRef.current);
    }

    /* Groove-Lernmodus */
    const gl = grooveLearnRef.current;
    if (user && gl.active) {
      if (gl.remaining.has(piece)) {
        gl.remaining.delete(piece);
        const g = GROOVES[grooveIdxRef.current];
        const secPer16 = 60 / (g.bpm * grooveTempoRef.current) / 4;
        let points = 100; let label = 'Perfect!';
        if (gl.lastAt > 0 && gl.groups[gl.idx]) {
          const expectedGap = (gl.groups[gl.idx].step - gl.lastStep) * secPer16;
          if (expectedGap > 0.05) {
            const dev = Math.abs((now - gl.lastAt) - expectedGap) / expectedGap;
            if (dev > 0.45) { points = 30; label = 'Good – Timing üben'; }
            else if (dev > 0.2) { points = 60; label = 'Good!'; }
          }
        }
        setJudgement(label);
        setCombo((c) => { setScore((sc) => sc + points + c * 5); return c + 1; });
        setExpectedPieces([...gl.remaining]);
        if (gl.remaining.size === 0) {
          gl.lastAt = now;
          gl.lastStep = gl.groups[gl.idx].step;
          gl.idx += 1;
          if (gl.idx >= gl.groups.length) {
            gl.active = false;
            setGrooveState('done');
            setGrooveStep(-1);
            setExpectedPieces([]);
            if (loopGrooveRef.current) {
              grooveTimersRef.current.push(window.setTimeout(() => startGrooveLearnRef.current(), 900));
            }
          } else {
            gl.remaining = new Set(gl.groups[gl.idx].pieces);
            setGrooveStep(gl.groups[gl.idx].step);
            setExpectedPieces([...gl.remaining]);
          }
        }
      } else {
        setErrors((e) => e + 1);
        setCombo(0);
        setJudgement(`Miss – erwartet: ${[...gl.remaining].map((p) => PIECES[p].short).join(' + ')}`);
      }
    }
  }, [ensureCtx, flashPiece]);

  const triggerPad = useCallback((name: string, vel = 0.95) => {
    const ctx = ensureCtx();
    const names = stateRef.current.bank === 'A' ? PAD_SOUNDS_A : PAD_SOUNDS_B;
    const idx = names.indexOf(name);
    const piece = idx >= 0 ? PAD_TO_PIECE[idx] : null;
    if (piece && viewRef.current === 'drums') {
      hitPiece(piece, vel);
    } else if (piece) {
      playKitSound(ctx, masterRef.current!.input, piece, vel, ctx.currentTime, kitRef.current, mixerRef.current, tuningRef.current);
      flashPiece(piece);
      if (recordingRef.current) {
        eventsRef.current.push({
          t: Math.max(0, ctx.currentTime - recStartRef.current), type: 'drum',
          pad: name, bank: stateRef.current.bank, piece, kit: kitRef.current, dur: 0.2, vel,
        });
        setEventCount(eventsRef.current.length);
      }
    } else {
      playDrumSound(ctx, masterRef.current!.input, name, vel, ctx.currentTime, stateRef.current.bank);
      if (recordingRef.current) {
        eventsRef.current.push({
          t: Math.max(0, ctx.currentTime - recStartRef.current), type: 'drum',
          pad: name, bank: stateRef.current.bank, dur: 0.2, vel,
        });
        setEventCount(eventsRef.current.length);
      }
    }
    setHitPad(name + stateRef.current.bank);
    window.setTimeout(() => setHitPad(null), 180);
  }, [ensureCtx, hitPiece, flashPiece]);

  /* ---------- Tastatur ---------- */
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT' || (e.target as HTMLElement)?.tagName === 'TEXTAREA'
        || (e.target as HTMLElement)?.tagName === 'SELECT') return;
      if (e.repeat) return;
      if (viewRef.current === 'bass') return; /* E-Bass hat eigene Tastatur-Belegung */
      if (viewRef.current === 'guitar') {
        const k = e.key.toLowerCase();
        if (e.key === 'ArrowDown') { e.preventDefault(); gStrumRef.current('down', 0.92); return; }
        if (e.key === 'ArrowUp') { e.preventDefault(); gStrumRef.current('up', 0.85); return; }
        if (e.code === 'Space') { e.preventDefault(); gStrumRef.current('down', 0.95); return; }
        if (k === 'm') { setGPalmMute(true); gCfgRef.current = { ...gCfgRef.current, palm: true }; return; }
        if (k === 'v') { gVoicesRef.current.forEach((v) => v.setVibrato(38)); return; }
        if (k === 'h') {
          const open = gCfgRef.current.open;
          const s = open.length - 1;
          gHitRef.current(s, Math.max(0, gCfgRef.current.frets[s] ?? 0), 0.95, { tech: 'Pinch Harmonic' });
          return;
        }
        if (/^[0-9]$/.test(k)) {
          const idx = k === '0' ? 9 : parseInt(k, 10) - 1;
          gChordRef.current(idx);
          return;
        }
        const midi = KEY_MAP[k];
        if (midi !== undefined) {
          const open = gCfgRef.current.open;
          let best = { s: open.length - 1, fret: Math.max(0, midi - open[open.length - 1]) };
          let bestScore = 1e9;
          open.forEach((o, s) => {
            const fret = midi - o;
            if (fret < 0 || fret > 22) return;
            const score = Math.abs(fret - 7) + (s === 0 ? 3 : 0);
            if (score < bestScore) { bestScore = score; best = { s, fret }; }
          });
          gHitRef.current(best.s, best.fret, 0.9);
        }
        return;
      }
      if (viewRef.current === 'tongue') {
        const k = e.key.toUpperCase();
        if (e.code === 'Space') { e.preventDefault(); tongueHitRef.current(null, 0.95, { kind: 'bass' }); return; }
        if (k === 'B') { tongueHitRef.current(null, 0.9, { kind: 'perc' }); return; }
        if (k === 'N') { tongueHitRef.current(null, 0.85, { kind: 'body' }); return; }
        if (k === 'X') { tongueVoicesRef.current.forEach((fns) => fns.forEach((f) => f())); tongueVoicesRef.current.clear(); return; }
        const idx = TONGUE_KEYS.indexOf(k);
        if (idx >= 0) tongueHitRef.current(idx, 0.92);
        return;
      }
      if (viewRef.current === 'blech') {
        const k = e.key.toLowerCase();
        if (e.code === 'Space') { e.preventDefault(); blechHitRef.current('wirbel', 0.95); return; }
        const map: Record<string, [BlechZone, 'L' | 'R']> = {
          f: ['fell', 'L'], j: ['fell', 'R'], d: ['rand', 'L'], k: ['rand', 'R'],
          s: ['rim', 'L'], l: ['rim', 'R'], a: ['koerper', 'L'], 'ö': ['koerper', 'R'],
          g: ['daempft', 'L'], h: ['daempft', 'R'], r: ['klick', 'L'], u: ['klick', 'R'],
          e: ['kratzen', 'L'], i: ['kratzen', 'R'], w: ['boden', 'L'], o: ['deckel', 'R'],
          q: ['schrauben', 'L'], p: ['loeffel', 'R'], y: ['buerste', 'L'], x: ['klatsch', 'R'],
          c: ['schuetteln', 'R'], v: ['flam', 'R'], b: ['drag', 'R'], n: ['fell', 'R'], m: ['schuetteln', 'L'],
        };
        const hit = map[k];
        if (hit) { blechHitRef.current(hit[0], 0.92, { hand: hit[1] }); return; }
        const padIdxB = PAD_KEYS.indexOf(e.key);
        if (padIdxB >= 0 && /^[0-9]/.test(e.key)) {
          const names = stateRef.current.bank === 'A' ? PAD_SOUNDS_A : PAD_SOUNDS_B;
          triggerPad(names[padIdxB]);
        }
        return;
      }
      if (viewRef.current === 'sax') {
        const k = e.key.toLowerCase();
        if (e.code === 'Space') {
          e.preventDefault();
          const m = saxCurrentRef.current;
          if (m !== null) saxHandlersRef.current.noteOn(m);
          return;
        }
        if (k === 't') { saxHandlersRef.current.tongue(); return; }
        if (k === 'g') { saxHandlersRef.current.setGrowl(true); return; }
        if (k === 'v') { saxHandlersRef.current.setVibratoBoost(true); return; }
        const midi = KEY_MAP[k];
        if (midi !== undefined) { saxHandlersRef.current.noteOn(midi); return; }
        const padIdxS = PAD_KEYS.indexOf(e.key);
        if (padIdxS >= 0 && /^[0-9]/.test(e.key)) {
          const names = stateRef.current.bank === 'A' ? PAD_SOUNDS_A : PAD_SOUNDS_B;
          triggerPad(names[padIdxS]);
        }
        return;
      }
      if (viewRef.current === 'violin') {
        const cfg = vCfgRef.current;
        if (e.key.toLowerCase() === 'v') {
          vVoicesRef.current.forEach((voice) => voice.setVibrato(cfg.vibDepth + 26));
          return;
        }
        if (cfg.keyMode === 'saiten') {
          const strKeys: Record<string, number> = { q: 0, w: 1, e: 2, r: 3 };
          const si = strKeys[e.key.toLowerCase()];
          if (si !== undefined) {
            setVSelString(si);
            vNoteOnRef.current(`str${si}`, V_STRINGS[si].midi, { stringIdx: si, pos: 0 });
            return;
          }
          if (/^[0-9]$/.test(e.key)) {
            const pos = e.key === '0' ? 10 : parseInt(e.key, 10);
            const si2 = cfg.selString;
            vNoteOnRef.current(`str${si2}`, V_STRINGS[si2].midi + pos, { stringIdx: si2, pos });
            return;
          }
          if (e.key === '-' || e.key === 'ß') {
            const pos = e.key === '-' ? 11 : 12;
            const si2 = cfg.selString;
            vNoteOnRef.current(`str${si2}`, V_STRINGS[si2].midi + pos, { stringIdx: si2, pos });
            return;
          }
        } else {
          const midi = KEY_MAP[e.key.toLowerCase()];
          if (midi !== undefined) {
            const vm = midi - 5;
            const bp = bestStringPos(vm);
            vNoteOnRef.current(`kb${vm}`, vm, { stringIdx: bp.stringIdx, pos: bp.pos });
            return;
          }
        }
        const padIdxV = PAD_KEYS.indexOf(e.key);
        if (padIdxV >= 0 && /^[0-9]/.test(e.key) && cfg.keyMode === 'chromatisch') {
          const names = stateRef.current.bank === 'A' ? PAD_SOUNDS_A : PAD_SOUNDS_B;
          triggerPad(names[padIdxV]);
        }
        return;
      }
      const padIdx = PAD_KEYS.indexOf(e.key);
      if (padIdx >= 0 && /^[0-9]/.test(e.key)) {
        const names = stateRef.current.bank === 'A' ? PAD_SOUNDS_A : PAD_SOUNDS_B;
        triggerPad(names[padIdx]);
        return;
      }
      if (viewRef.current === 'drums') {
        if (e.code === 'Space') { e.preventDefault(); hitPiece('kick', 1); return; }
        const piece = DRUM_KEYS[e.key.toLowerCase()];
        if (piece) hitPiece(piece, 0.92);
        return;
      }
      if (e.code === 'Space') { e.preventDefault(); setSustainPedal(true); return; }
      const midi = KEY_MAP[e.key.toLowerCase()];
      if (midi !== undefined) noteOn(midi + octaveShift * 12, 0.85);
    };
    const up = (e: KeyboardEvent) => {
      if (viewRef.current === 'guitar') {
        const k = e.key.toLowerCase();
        if (k === 'm') { setGPalmMute(false); gCfgRef.current = { ...gCfgRef.current, palm: false }; }
        if (k === 'v') gVoicesRef.current.forEach((v) => v.setVibrato(0));
        return;
      }
      if (viewRef.current === 'sax') {
        const k = e.key.toLowerCase();
        if (e.code === 'Space' || (KEY_MAP[k] !== undefined && !['t', 'g', 'v'].includes(k))) saxHandlersRef.current.noteOff();
        if (k === 'g') saxHandlersRef.current.setGrowl(false);
        if (k === 'v') saxHandlersRef.current.setVibratoBoost(false);
        return;
      }
      if (viewRef.current === 'violin') {
        if (e.key.toLowerCase() === 'v') {
          vVoicesRef.current.forEach((voice) => voice.setVibrato(vCfgRef.current.vibDepth));
          return;
        }
        const strKeys: Record<string, number> = { q: 0, w: 1, e: 2, r: 3 };
        const si = strKeys[e.key.toLowerCase()];
        if (si !== undefined && vCfgRef.current.keyMode === 'saiten') { vNoteOffRef.current(`str${si}`); return; }
        if (/^[0-9\-ß]$/.test(e.key) && vCfgRef.current.keyMode === 'saiten') {
          vNoteOffRef.current(`str${vCfgRef.current.selString}`); return;
        }
        const midi = KEY_MAP[e.key.toLowerCase()];
        if (midi !== undefined) vNoteOffRef.current(`kb${midi - 5}`);
        return;
      }
      if (viewRef.current !== 'drums' && e.code === 'Space') { setSustainPedal(false); return; }
      const midi = KEY_MAP[e.key.toLowerCase()];
      if (midi !== undefined) noteOff(midi + octaveShift * 12);
    };
    const pUp = () => {
      const wasPianoPointer = pointerDownRef.current;
      pointerDownRef.current = false;
      /* Loslassen irgendwo beendet alle per Zeiger gehaltenen Töne sicher */
      if (wasPianoPointer) [...heldRef.current].forEach((m) => noteOff(m));
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('pointerup', pUp);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('pointerup', pUp);
    };
  }, [noteOn, noteOff, triggerPad, setSustainPedal, octaveShift, hitPiece]);

  /* ---------- Sequencer + Metronom ---------- */
  const stopSeqEngine = useCallback(() => {
    if (seqRef.current.timer !== null) window.clearInterval(seqRef.current.timer);
    seqRef.current.timer = null;
    setCurrentStep(-1);
  }, []);

  useEffect(() => {
    if (!seqPlaying && !metronome) { stopSeqEngine(); return; }
    const ctx = ensureCtx();
    seqRef.current.step = 0;
    seqRef.current.nextTime = ctx.currentTime + 0.06;
    const tick = () => {
      const c = ctxRef.current; if (!c || !masterRef.current) return;
      while (seqRef.current.nextTime < c.currentTime + 0.12) {
        const step = seqRef.current.step;
        const spb = 60 / stateRef.current.bpm / 4;
        const swingDelay = step % 2 === 1 ? (swingRef.current / 100) * spb : 0;
        const t = seqRef.current.nextTime + swingDelay;
        if (seqPlayingRef.current) {
          SEQ_TRACKS.forEach((track, ti) => {
            if (patternRef.current[ti][step]) {
              const piece = SEQ_TO_PIECE[ti];
              if (piece) {
                playKitSound(c, masterRef.current!.input, piece, step % 4 === 0 ? 1 : 0.8, t,
                  kitRef.current, mixerRef.current, tuningRef.current);
                const delay = Math.max(0, (t - c.currentTime) * 1000);
                window.setTimeout(() => flashPiece(piece), delay);
              } else {
                playDrumSound(c, masterRef.current!.input, track.sound, step % 4 === 0 ? 1 : 0.8, t, 'A');
              }
            }
          });
          /* HEAVY-BASS-Spuren laufen im selben Drum-Machine-Loop (Tempo-Sync, Klirr + Flimmer live) */
          Object.entries(hbRef.current.tracks).forEach(([k, tr]) => {
            if (!tr.muted && tr.steps[step]) {
              playHeavyBass(c, masterRef.current!.input, Number(k), t,
                { ...hbRef.current.opts, bpm: stateRef.current.bpm }, step % 4 === 0 ? 1 : 0.85);
            }
          });
        }
        if (metronomeRef.current && step % 4 === 0) {
          const o = c.createOscillator(); o.type = 'sine';
          o.frequency.value = step === 0 ? 1568 : 1046;
          const g = c.createGain();
          g.gain.setValueAtTime(0.22, t);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
          o.connect(g); g.connect(masterRef.current.input);
          o.start(t); o.stop(t + 0.09);
        }
        const delayMs = Math.max(0, (t - c.currentTime) * 1000);
        window.setTimeout(() => setCurrentStep(step), delayMs);
        seqRef.current.nextTime += spb;
        seqRef.current.step = (step + 1) % 16;
      }
    };
    seqRef.current.timer = window.setInterval(tick, 25);
    return () => stopSeqEngine();
  }, [seqPlaying, metronome, ensureCtx, stopSeqEngine, flashPiece]);

  /* ---------- Klavier-Song anhören / lernen ---------- */
  const stopListen = useCallback(() => {
    listenTimersRef.current.forEach((t) => window.clearTimeout(t));
    listenTimersRef.current = [];
  }, []);

  const listenSong = useCallback(() => {
    stopListen();
    learnRef.current.active = false;
    const ctx = ensureCtx();
    const s = SONGS[stateRef.current.songIdx];
    const secPerBeat = 60 / (s.bpm * stateRef.current.tempoFactor);
    setPlayState('listen');
    setMode('song');
    let t = 0;
    s.notes.forEach((n, i) => {
      const at = t;
      listenTimersRef.current.push(window.setTimeout(() => {
        setSongPos(i);
        if (n.midi > 0) {
          startTone(ctx, masterRef.current!.input, n.midi, 0.9, stateRef.current.instrument,
            ctx.currentTime, n.dur * secPerBeat * 0.95);
          flashNote(n.midi, n.dur * secPerBeat * 900);
          setLastNote(noteName(n.midi));
        }
      }, at * 1000));
      t += n.dur * secPerBeat;
    });
    listenTimersRef.current.push(window.setTimeout(() => { setPlayState('idle'); setSongPos(0); }, t * 1000 + 300));
  }, [ensureCtx, flashNote, stopListen]);

  const startLearn = useCallback(() => {
    stopListen();
    ensureCtx();
    setMode('song');
    setScore(0); setCombo(0); setErrors(0); setWrongMidi(null);
    let p = 0;
    const s = SONGS[stateRef.current.songIdx];
    while (p < s.notes.length && s.notes[p].midi === 0) p++;
    learnRef.current = { active: true, pos: p };
    setSongPos(p);
    setPlayState('learn');
  }, [ensureCtx, stopListen]);

  const selectSong = (i: number) => {
    stopListen();
    learnRef.current.active = false;
    setSongIdx(i);
    setMode('song');
    setPlayState('idle');
    setSongPos(0);
    setBpm(SONGS[i].bpm);
  };

  /* ---------- Grooves anhören / lernen ---------- */
  const stopGroove = useCallback(() => {
    grooveTimersRef.current.forEach((t) => window.clearTimeout(t));
    grooveTimersRef.current = [];
    grooveLearnRef.current.active = false;
  }, []);

  const listenGroove = useCallback(() => {
    stopGroove();
    ensureCtx();
    const g = GROOVES[grooveIdxRef.current];
    const notes = grooveNotes(g);
    const secPer16 = 60 / (g.bpm * grooveTempoRef.current) / 4;
    setDrumMode('groove');
    setGrooveState('listen');
    setJudgement('');
    notes.forEach((n) => {
      grooveTimersRef.current.push(window.setTimeout(() => {
        setGrooveStep(Math.round(n.start * 4));
        hitPiece(n.piece, n.vel, { user: false });
      }, n.start * 4 * secPer16 * 1000));
    });
    const totalMs = 32 * secPer16 * 1000;
    grooveTimersRef.current.push(window.setTimeout(() => {
      if (loopGrooveRef.current) listenGroove();
      else { setGrooveState('idle'); setGrooveStep(-1); }
    }, totalMs + 250));
  }, [ensureCtx, hitPiece, stopGroove]);

  const startGrooveLearn = useCallback(() => {
    stopGroove();
    ensureCtx();
    const g = GROOVES[grooveIdxRef.current];
    const notes = grooveNotes(g);
    const byStep = new Map<number, PieceId[]>();
    notes.forEach((n) => {
      const s = Math.round(n.start * 4);
      byStep.set(s, [...(byStep.get(s) ?? []), n.piece]);
    });
    const groups = [...byStep.entries()].sort((a, b) => a[0] - b[0])
      .map(([step, pieces]) => ({ step, pieces }));
    grooveLearnRef.current = {
      active: true, groups, idx: 0,
      remaining: new Set(groups[0]?.pieces ?? []), lastAt: 0, lastStep: groups[0]?.step ?? 0,
    };
    setDrumMode('groove');
    setScore(0); setCombo(0); setErrors(0); setJudgement('');
    setGrooveStep(groups[0]?.step ?? -1);
    setExpectedPieces(groups[0]?.pieces ?? []);
    setGrooveState('learn');
  }, [ensureCtx, stopGroove]);
  startGrooveLearnRef.current = startGrooveLearn;

  const selectGroove = (i: number) => {
    stopGroove();
    setGrooveIdx(i);
    grooveIdxRef.current = i;
    setDrumMode('groove');
    setGrooveState('idle');
    setGrooveStep(-1);
    setExpectedPieces([]);
    setJudgement('');
    setBpm(GROOVES[i].bpm);
  };

  /* ---------- Geige spielen ---------- */
  const vExpectedMidi = useCallback((): number | null => {
    const s = V_SONGS[vCfgRef.current.songIdx];
    let p = vLearnRef.current.pos;
    while (p < s.notes.length && s.notes[p].midi === 0) p++;
    return p < s.notes.length ? s.notes[p].midi : null;
  }, []);

  const vSyncActive = useCallback(() => {
    setVActive([...vHeldRef.current.values()].map((h) => ({ stringIdx: h.stringIdx, pos: h.pos, midi: h.midi })));
  }, []);

  const vNoteOn = useCallback((key: string, midi: number,
    o: { stringIdx?: number; pos?: number; cents?: number; vel?: number; user?: boolean } = {}) => {
    const cfg = vCfgRef.current;
    const user = o.user ?? true;
    const ctx = ensureCtx();
    const bp = o.stringIdx !== undefined && o.pos !== undefined
      ? { stringIdx: o.stringIdx, pos: o.pos } : bestStringPos(midi);
    const cents = o.cents ?? 0;
    const vel = Math.min(1, Math.max(0.08, (o.vel ?? V_DYNAMICS[cfg.dyn].vel) * (0.55 + cfg.bowPressure / 130)));
    vVoicesRef.current.get(key)?.stop();
    const voice = startViolinTone(ctx, masterRef.current!.input, midi, vel, {
      technique: cfg.technique, variant: cfg.variant, vibratoDepth: cfg.vibDepth,
      vibratoRate: cfg.vibRate, brightness: cfg.bowPressure, cents, crescendo: cfg.crescendo,
    }, ctx.currentTime);
    vVoicesRef.current.set(key, voice);
    const now = performance.now() / 1000;
    const held: { midi: number; stringIdx: number; pos: number; at: number; ev?: RecEvent; note?: VLiveNote } =
      { midi, stringIdx: bp.stringIdx, pos: bp.pos, at: now };
    vHeldRef.current.set(key, held);
    vSyncActive();
    setLastNote(noteName(midi));
    setVCents(Math.round(cents));
    setBowAnim((b) => ({ x: b.down ? 18 : 82, down: !b.down, active: true }));

    if (user && cfg.mode === 'free' && viewRef.current === 'violin') {
      const defDur = cfg.quantize === '1/4' ? 1 : 0.5;
      const isDouble = now - vLastStartRef.current < 0.14 && vLiveRef.current.length > 0;
      const start = isDouble ? vLiveRef.current[vLiveRef.current.length - 1].start : vCursorRef.current;
      if (!isDouble) { vCursorRef.current = start + defDur; vLastStartRef.current = now; }
      const note: VLiveNote = { id: noteIdRef.current++, midi, start, dur: defDur, stringIdx: bp.stringIdx, pos: bp.pos };
      held.note = note;
      vLiveRef.current = [...vLiveRef.current.slice(-383), note];
      setVLiveNotes(vLiveRef.current);
    }
    if (recordingRef.current) {
      const ev: RecEvent = {
        t: Math.max(0, ctx.currentTime - recStartRef.current), type: 'violin', midi,
        dur: cfg.technique === 'Pizzicato' ? 0.6 : 0.5, vel,
        technique: cfg.technique, variant: cfg.variant, stringIdx: bp.stringIdx, cents,
      };
      held.ev = ev;
      eventsRef.current.push(ev);
      setEventCount(eventsRef.current.length);
    }
    if (user && vLearnRef.current.active) {
      const exp = vExpectedMidi();
      if (exp !== null) {
        if (midi === exp && Math.abs(cents) <= 45) {
          const s = V_SONGS[cfg.songIdx];
          let p = vLearnRef.current.pos;
          while (p < s.notes.length && s.notes[p].midi === 0) p++;
          p++;
          while (p < s.notes.length && s.notes[p].midi === 0) p++;
          vLearnRef.current.pos = p;
          setVSongPos(p);
          setCombo((c) => { setScore((sc) => sc + 100 + c * 10); return c + 1; });
          setVFeedback(Math.abs(cents) <= 12 ? 'Perfekt intoniert!' : cents > 0 ? 'Richtig – minimal zu hoch' : 'Richtig – minimal zu tief');
          if (p >= s.notes.length) {
            vLearnRef.current.active = false;
            setVPlayState('learnDone');
            if (cfg.loop) vListenTimersRef.current.push(window.setTimeout(() => startVLearnRef.current(), 1100));
          }
        } else {
          setErrors((e) => e + 1);
          setCombo(0);
          setVFeedback(midi > exp ? `Zu hoch – erwartet ${noteName(exp)}, gespielt ${noteName(midi)}`
            : midi < exp ? `Zu tief – erwartet ${noteName(exp)}, gespielt ${noteName(midi)}`
            : cents > 0 ? 'Ton stimmt, aber Intonation zu hoch – Finger etwas zurück'
            : 'Ton stimmt, aber Intonation zu tief – Finger etwas vor');
        }
      }
    }
    if (cfg.technique === 'Pizzicato' || cfg.technique === 'Staccato') {
      window.setTimeout(() => {
        if (vVoicesRef.current.get(key) === voice) vNoteOffRef.current(key);
      }, cfg.technique === 'Pizzicato' ? 700 : 300);
    }
  }, [ensureCtx, vExpectedMidi, vSyncActive]);

  const vNoteOff = useCallback((key: string) => {
    const held = vHeldRef.current.get(key);
    const voice = vVoicesRef.current.get(key);
    voice?.stop();
    if (voice && vVoicesRef.current.get(key) === voice) vVoicesRef.current.delete(key);
    if (!held) return;
    vHeldRef.current.delete(key);
    vSyncActive();
    if (vHeldRef.current.size === 0) setBowAnim((b) => ({ ...b, active: false }));
    const now = performance.now() / 1000;
    const heldBeats = (now - held.at) / (60 / stateRef.current.bpm);
    if (held.note) {
      const q = vCfgRef.current.quantize;
      let dur = heldBeats;
      if (q === '1/4') dur = Math.max(1, Math.round(heldBeats));
      else if (q === '1/8') dur = Math.max(0.5, Math.round(heldBeats * 2) / 2);
      else dur = Math.min(4, Math.max(0.25, Math.round(heldBeats * 4) / 4));
      held.note.dur = Math.min(4, dur);
      const maxStart = Math.max(...vLiveRef.current.map((n) => n.start));
      if (held.note.start >= maxStart - 0.001 && vCfgRef.current.mode === 'free') {
        vCursorRef.current = held.note.start + held.note.dur;
      }
      setVLiveNotes([...vLiveRef.current]);
    }
    if (held.ev && ctxRef.current) {
      held.ev.dur = Math.max(0.08, ctxRef.current.currentTime - recStartRef.current - held.ev.t);
    }
  }, [vSyncActive]);

  const vGliss = useCallback((key: string, midi: number, stringIdx: number, pos: number, cents: number) => {
    const held = vHeldRef.current.get(key);
    const voice = vVoicesRef.current.get(key);
    if (!held || !voice) { vNoteOn(key, midi, { stringIdx, pos, cents }); return; }
    if (held.midi === midi && Math.abs(cents) < 8) return;
    voice.setMidi(midi, cents);
    held.midi = midi; held.stringIdx = stringIdx; held.pos = pos;
    vSyncActive();
    setLastNote(noteName(midi));
    setVCents(Math.round(cents));
    /* Glissando-Ziel als neue Note ins Blatt / Lern-Feedback */
    if (vCfgRef.current.mode === 'free' && viewRef.current === 'violin') {
      const defDur = vCfgRef.current.quantize === '1/4' ? 1 : 0.5;
      const note: VLiveNote = { id: noteIdRef.current++, midi, start: vCursorRef.current, dur: defDur, stringIdx, pos };
      vCursorRef.current += defDur;
      held.note = note; held.at = performance.now() / 1000;
      vLiveRef.current = [...vLiveRef.current.slice(-383), note];
      setVLiveNotes(vLiveRef.current);
    }
    if (vLearnRef.current.active && vExpectedMidi() === midi) {
      vNoteOn(key, midi, { stringIdx, pos, cents });
    }
  }, [vNoteOn, vSyncActive, vExpectedMidi]);

  vNoteOnRef.current = vNoteOn;
  vNoteOffRef.current = vNoteOff;
  vGlissRef.current = vGliss;

  const stopAllViolin = useCallback(() => {
    [...vVoicesRef.current.keys()].forEach((k) => vNoteOff(k));
    vListenTimersRef.current.forEach((t) => window.clearTimeout(t));
    vListenTimersRef.current = [];
    vLearnRef.current.active = false;
  }, [vNoteOff]);

  const listenVSong = useCallback(() => {
    stopAllViolin();
    const ctx = ensureCtx();
    const cfg = vCfgRef.current;
    const s = V_SONGS[cfg.songIdx];
    const secPerBeat = 60 / (s.bpm * cfg.tempo);
    setVMode('song');
    setVPlayState('listen');
    setVFeedback('');
    let t = 0;
    s.notes.forEach((n, i) => {
      const at = t;
      vListenTimersRef.current.push(window.setTimeout(() => {
        setVSongPos(i);
        if (n.midi > 0) {
          const bp = bestStringPos(n.midi);
          const vel = V_DYNAMICS[cfg.dyn].vel;
          startViolinTone(ctx, masterRef.current!.input, n.midi, vel, {
            technique: cfg.technique === 'Pizzicato' ? 'Pizzicato' : 'Arco',
            variant: cfg.variant, vibratoDepth: cfg.vibDepth, vibratoRate: cfg.vibRate,
            brightness: cfg.bowPressure, crescendo: cfg.crescendo,
          }, ctx.currentTime, n.dur * secPerBeat * 0.96);
          setVActive([{ stringIdx: bp.stringIdx, pos: bp.pos, midi: n.midi }]);
          setLastNote(noteName(n.midi));
          setVCents(0);
          setBowAnim({ x: i % 2 === 0 ? 84 : 16, down: i % 2 === 0, active: true });
          window.setTimeout(() => {
            setVActive((a) => a.filter((x) => x.midi !== n.midi));
          }, n.dur * secPerBeat * 920);
        }
      }, at * 1000));
      t += n.dur * secPerBeat;
    });
    vListenTimersRef.current.push(window.setTimeout(() => {
      setBowAnim((b) => ({ ...b, active: false }));
      setVActive([]);
      if (vCfgRef.current.loop) listenVSong();
      else { setVPlayState('idle'); setVSongPos(0); }
    }, t * 1000 + 350));
  }, [ensureCtx, stopAllViolin]);

  const startVLearn = useCallback(() => {
    stopAllViolin();
    ensureCtx();
    setVMode('song');
    setScore(0); setCombo(0); setErrors(0); setVFeedback('');
    let p = 0;
    const s = V_SONGS[vCfgRef.current.songIdx];
    while (p < s.notes.length && s.notes[p].midi === 0) p++;
    vLearnRef.current = { active: true, pos: p };
    setVSongPos(p);
    setVPlayState('learn');
  }, [ensureCtx, stopAllViolin]);
  startVLearnRef.current = startVLearn;

  const selectVSong = (i: number) => {
    stopAllViolin();
    setVSongIdx(i);
    vCfgRef.current = { ...vCfgRef.current, songIdx: i };
    setVMode('song');
    setVPlayState('idle');
    setVSongPos(0);
    setVFeedback('');
    setBpm(V_SONGS[i].bpm);
  };

  const playTuner = (stringIdx: number) => {
    ensureCtx();
    setTunerString(stringIdx);
    setVCents(0);
    vNoteOn(`tuner${stringIdx}`, V_STRINGS[stringIdx].midi,
      { stringIdx, pos: 0, vel: 0.75, user: false });
    window.setTimeout(() => vNoteOff(`tuner${stringIdx}`), 2600);
  };

  /* Begleitung: Drone + Klavier-Akkorde */
  useEffect(() => {
    if (!droneOn) { droneRef.current?.stop(); droneRef.current = null; return; }
    const ctx = ensureCtx();
    const root = vMode === 'song' ? V_SONGS[vSongIdx].root : 62;
    droneRef.current?.stop();
    droneRef.current = startViolinTone(ctx, masterRef.current!.input, root - 12, 0.34, {
      technique: 'Legato', variant: 'Cello', vibratoDepth: 6, vibratoRate: 4.6, brightness: 34,
    }, ctx.currentTime);
    return () => { droneRef.current?.stop(); droneRef.current = null; };
  }, [droneOn, vMode, vSongIdx, ensureCtx]);

  useEffect(() => {
    if (!chordsOn) {
      if (chordTimerRef.current) window.clearInterval(chordTimerRef.current);
      chordTimerRef.current = null;
      return;
    }
    const ctx = ensureCtx();
    const root = (vMode === 'song' ? V_SONGS[vSongIdx].root : 62) - 12;
    const prog = [[0, 4, 7], [7, 11, 14], [9, 12, 16], [5, 9, 12]];
    let step = 0;
    const playChord = () => {
      prog[step % 4].forEach((iv) => {
        startTone(ctx, masterRef.current!.input, root + iv, 0.42, 'Grand Piano',
          ctx.currentTime, (60 / stateRef.current.bpm) * 1.9);
      });
      step++;
    };
    playChord();
    chordTimerRef.current = window.setInterval(playChord, (60 / stateRef.current.bpm) * 2000);
    return () => {
      if (chordTimerRef.current) window.clearInterval(chordTimerRef.current);
      chordTimerRef.current = null;
    };
  }, [chordsOn, vMode, vSongIdx, ensureCtx]);

  /* ---------- Saxophon spielen ---------- */
  const saxExpectedMidi = useCallback((): number | null => {
    const s = SAX_SONGS[saxCfgRef.current.songIdx];
    let p = saxLearnRef.current.pos;
    while (p < s.notes.length && s.notes[p].midi === 0) p++;
    return p < s.notes.length ? s.notes[p].midi : null;
  }, []);

  const saxFinalizeNote = useCallback(() => {
    const held = saxBlowRef.current;
    if (!held.active) return;
    const now = performance.now() / 1000;
    const heldBeats = (now - held.at) / (60 / stateRef.current.bpm);
    if (held.note) {
      const q = saxCfgRef.current.quantize;
      let dur = heldBeats;
      if (q === '1/4') dur = Math.max(1, Math.round(heldBeats));
      else if (q === '1/8' || q === 'swing') dur = Math.max(0.5, Math.round(heldBeats * 2) / 2);
      else if (q === '1/16') dur = Math.max(0.25, Math.round(heldBeats * 4) / 4);
      else dur = Math.min(4, Math.max(0.25, Math.round(heldBeats * 4) / 4));
      held.note.dur = Math.min(4, dur);
      const maxStart = saxLiveRef.current.length ? Math.max(...saxLiveRef.current.map((n) => n.start)) : 0;
      if (held.note.start >= maxStart - 0.001 && saxCfgRef.current.mode === 'free') {
        saxCursorRef.current = held.note.start + held.note.dur;
      }
      setSaxLiveNotes([...saxLiveRef.current]);
    }
    if (held.ev && ctxRef.current) {
      held.ev.dur = Math.max(0.08, ctxRef.current.currentTime - recStartRef.current - held.ev.t);
    }
  }, []);

  const saxRegister = useCallback((midi: number, vel: number) => {
    const cfg = saxCfgRef.current;
    const ctx = ctxRef.current;
    const now = performance.now() / 1000;
    saxBlowRef.current = { active: true, midi, at: now };
    if (cfg.mode === 'free' && viewRef.current === 'sax') {
      const defDur = cfg.quantize === '1/4' ? 1 : cfg.quantize === '1/16' ? 0.25 : 0.5;
      let start = saxCursorRef.current;
      if (cfg.quantize === 'swing') {
        /* Swing: Achtel auf dem Offbeat wird zum Triolen-Feeling verschoben */
        const beat = Math.floor(start);
        const frac = start - beat;
        if (Math.abs(frac - 0.5) < 0.01) start = beat + 2 / 3;
      }
      const note: LiveNote = { id: noteIdRef.current++, midi, start, dur: defDur };
      saxBlowRef.current.note = note;
      saxCursorRef.current = Math.ceil((start + defDur) * 2) / 2;
      saxLiveRef.current = [...saxLiveRef.current.slice(-383), note];
      setSaxLiveNotes(saxLiveRef.current);
    }
    if (recordingRef.current && ctx) {
      const ev: RecEvent = {
        t: Math.max(0, ctx.currentTime - recStartRef.current), type: 'sax', midi,
        dur: 0.5, vel, technique: cfg.technique, saxType: cfg.type, mouthpiece: cfg.mouthpiece,
      };
      saxBlowRef.current.ev = ev;
      eventsRef.current.push(ev);
      setEventCount(eventsRef.current.length);
    }
    if (saxLearnRef.current.active) {
      const exp = saxExpectedMidi();
      if (exp !== null) {
        if (midi === exp) {
          const s = SAX_SONGS[cfg.songIdx];
          let p = saxLearnRef.current.pos;
          while (p < s.notes.length && s.notes[p].midi === 0) p++;
          p++;
          while (p < s.notes.length && s.notes[p].midi === 0) p++;
          saxLearnRef.current.pos = p;
          setSaxSongPos(p);
          setCombo((c) => { setScore((sc) => sc + 100 + c * 10); return c + 1; });
          setSaxFeedback('Richtig!');
          if (p >= s.notes.length) {
            saxLearnRef.current.active = false;
            setSaxPlayState('learnDone');
            if (cfg.loop) saxTimersRef.current.push(window.setTimeout(() => startSaxLearnRef.current(), 1100));
          }
        } else {
          setErrors((e) => e + 1);
          setCombo(0);
          setSaxFeedback(midi > exp
            ? `Zu hoch – erwartet ${noteName(exp)}, gegriffen ${noteName(midi)}`
            : `Zu tief – erwartet ${noteName(exp)}, gegriffen ${noteName(midi)}`);
        }
      }
    }
  }, [saxExpectedMidi]);

  const saxStartVoice = useCallback((midi: number, techniqueOverride?: SaxTechnique) => {
    const cfg = saxCfgRef.current;
    const ctx = ensureCtx();
    saxVoiceRef.current?.stop();
    const vel = Math.min(1, Math.max(0.08,
      (cfg.breath / 100) * 0.75 + V_DYNAMICS[cfg.dyn].vel * 0.45));
    saxVoiceRef.current = startSaxTone(ctx, masterRef.current!.input,
      midi + saxTypeOf(cfg.type).transpose, vel, {
        saxType: cfg.type, mouthpiece: cfg.mouthpiece,
        technique: techniqueOverride ?? cfg.technique,
        breathiness: cfg.breathiness, brightness: cfg.bright,
        vibratoDepth: cfg.vib, cents: cfg.bend,
      }, ctx.currentTime);
    return vel;
  }, [ensureCtx]);

  const saxNoteOn = useCallback((midi: number, o: { tongue?: boolean } = {}) => {
    ensureCtx();
    saxCurrentRef.current = midi;
    setSaxKeys(saxFingering(midi));
    setLastNote(noteName(midi));
    const cfg = saxCfgRef.current;
    if (saxBlowRef.current.active && saxVoiceRef.current) {
      if (saxBlowRef.current.midi === midi && !o.tongue) return;
      /* Legato-Griffwechsel bzw. Zungenstoß ohne Neuansatz */
      saxFinalizeNote();
      if (o.tongue || cfg.technique === 'Staccato') saxVoiceRef.current.tongue();
      saxVoiceRef.current.setMidi(midi + saxTypeOf(cfg.type).transpose, cfg.bend);
      const vel = Math.min(1, (cfg.breath / 100) * 0.75 + V_DYNAMICS[cfg.dyn].vel * 0.45);
      saxRegister(midi, vel);
    } else {
      const vel = saxStartVoice(midi);
      setSaxBlowing(true);
      saxRegister(midi, vel);
    }
    if (cfg.technique === 'Staccato') {
      window.setTimeout(() => saxHandlersRef.current.noteOff(), 280);
    }
  }, [ensureCtx, saxFinalizeNote, saxRegister, saxStartVoice]);

  const saxNoteOff = useCallback(() => {
    saxFinalizeNote();
    saxBlowRef.current = { active: false, midi: saxBlowRef.current.midi, at: 0 };
    saxVoiceRef.current?.stop();
    saxVoiceRef.current = null;
    setSaxBlowing(false);
  }, [saxFinalizeNote]);

  const stopAllSax = useCallback(() => {
    saxTimersRef.current.forEach((t) => window.clearTimeout(t));
    saxTimersRef.current = [];
    saxLearnRef.current.active = false;
    saxNoteOff();
  }, [saxNoteOff]);

  const saxTongue = useCallback(() => {
    ensureCtx();
    if (saxBlowRef.current.active && saxVoiceRef.current) {
      saxVoiceRef.current.tongue();
      saxFinalizeNote();
      const cfg = saxCfgRef.current;
      saxRegister(saxBlowRef.current.midi,
        Math.min(1, (cfg.breath / 100) * 0.75 + V_DYNAMICS[cfg.dyn].vel * 0.45));
    } else {
      const m = saxCurrentRef.current ?? 69;
      saxNoteOn(m, { tongue: true });
      window.setTimeout(() => saxNoteOff(), 340);
    }
  }, [ensureCtx, saxFinalizeNote, saxNoteOff, saxNoteOn, saxRegister]);

  const saxSetTechniqueLive = useCallback((tech: SaxTechnique) => {
    setSaxTechnique(tech);
    saxCfgRef.current = { ...saxCfgRef.current, technique: tech };
    if (saxBlowRef.current.active) {
      saxStartVoice(saxBlowRef.current.midi, tech);
    }
  }, [saxStartVoice]);

  saxHandlersRef.current = {
    noteOn: saxNoteOn,
    noteOff: saxNoteOff,
    stopAll: stopAllSax,
    tongue: saxTongue,
    setGrowl: (on) => saxSetTechniqueLive(on ? 'Growl' : 'Normal'),
    setVibratoBoost: (on) => saxVoiceRef.current?.setVibrato(on ? saxCfgRef.current.vib + 30 : saxCfgRef.current.vib),
  };

  const toggleSaxKey = (key: SaxKeyId) => {
    ensureCtx();
    setSaxKeys((prev) => {
      const next = prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key];
      const midi = saxMidiFromKeys(next);
      saxCurrentRef.current = midi;
      if (midi !== null) {
        setLastNote(noteName(midi));
        if (saxBlowRef.current.active && midi !== saxBlowRef.current.midi) {
          window.setTimeout(() => saxNoteOn(midi), 0);
        }
      }
      return next;
    });
  };

  const listenSaxSong = useCallback(() => {
    stopAllSax();
    const ctx = ensureCtx();
    const cfg = saxCfgRef.current;
    const s = SAX_SONGS[cfg.songIdx];
    const secPerBeat = 60 / (s.bpm * cfg.tempo);
    setSaxMode('song');
    setSaxPlayState('listen');
    setSaxFeedback('');
    let t = 0;
    s.notes.forEach((n, i) => {
      const swingDelay = s.swing && n.dur === 0.5 && Math.abs((t % 1) - 0.5) < 0.01 ? secPerBeat / 6 : 0;
      const at = t + swingDelay;
      saxTimersRef.current.push(window.setTimeout(() => {
        setSaxSongPos(i);
        if (n.midi > 0) {
          saxCurrentRef.current = n.midi;
          setSaxKeys(saxFingering(n.midi));
          setLastNote(noteName(n.midi));
          setSaxBlowing(true);
          const vel = Math.min(1, (cfg.breath / 100) * 0.7 + V_DYNAMICS[cfg.dyn].vel * 0.5);
          startSaxTone(ctx, masterRef.current!.input, n.midi + saxTypeOf(cfg.type).transpose, vel, {
            saxType: cfg.type, mouthpiece: cfg.mouthpiece,
            technique: cfg.technique === 'Staccato' || cfg.technique === 'Subtone' ? cfg.technique : 'Normal',
            breathiness: cfg.breathiness, brightness: cfg.bright, vibratoDepth: cfg.vib,
          }, ctx.currentTime, n.dur * secPerBeat * 0.94);
          window.setTimeout(() => setSaxBlowing(false), n.dur * secPerBeat * 900);
        }
      }, at * 1000));
      t += n.dur * secPerBeat;
    });
    saxTimersRef.current.push(window.setTimeout(() => {
      setSaxBlowing(false);
      if (saxCfgRef.current.loop) listenSaxSong();
      else { setSaxPlayState('idle'); setSaxSongPos(0); }
    }, t * 1000 + 350));
  }, [ensureCtx, stopAllSax]);

  const startSaxLearn = useCallback(() => {
    stopAllSax();
    ensureCtx();
    setSaxMode('song');
    setScore(0); setCombo(0); setErrors(0); setSaxFeedback('');
    let p = 0;
    const s = SAX_SONGS[saxCfgRef.current.songIdx];
    while (p < s.notes.length && s.notes[p].midi === 0) p++;
    saxLearnRef.current = { active: true, pos: p };
    setSaxSongPos(p);
    setSaxPlayState('learn');
  }, [ensureCtx, stopAllSax]);
  startSaxLearnRef.current = startSaxLearn;

  const selectSaxSong = (i: number) => {
    stopAllSax();
    setSaxSongIdx(i);
    saxCfgRef.current = { ...saxCfgRef.current, songIdx: i };
    setSaxMode('song');
    setSaxPlayState('idle');
    setSaxSongPos(0);
    setSaxFeedback('');
    setBpm(SAX_SONGS[i].bpm);
  };

  const saxFallDoit = (dir: 1 | -1) => {
    ensureCtx();
    if (saxBlowRef.current.active && saxVoiceRef.current) {
      saxFinalizeNote();
      saxVoiceRef.current.fallOrDoit(dir);
      saxVoiceRef.current = null;
      saxBlowRef.current = { active: false, midi: saxBlowRef.current.midi, at: 0 };
      window.setTimeout(() => setSaxBlowing(false), 520);
    } else {
      const m = saxCurrentRef.current ?? 69;
      saxNoteOn(m);
      window.setTimeout(() => saxFallDoit(dir), 260);
    }
  };

  /* Jazz-/Blues-Backing + Drone */
  useEffect(() => {
    if (saxBacking === 'aus' || view !== 'sax') return;
    const ctx = ensureCtx();
    if (saxBacking === 'drone') {
      const root = saxTypeOf(saxType).tuning === 'Eb' ? 51 : 46;
      const voice = startSaxTone(ctx, masterRef.current!.input, root, 0.4, {
        saxType: 'Tenor', mouthpiece: 'Klassik', technique: 'Subtone',
        breathiness: 30, brightness: 30, vibratoDepth: 5,
      }, ctx.currentTime);
      return () => voice.stop();
    }
    /* Jazz: II-V-I in Bb (klingend) · Blues: 12 Takte in F (klingend) */
    const jazzBars = [
      { root: 48, chord: [60, 63, 67, 70] }, { root: 41, chord: [57, 60, 63, 65] },
      { root: 46, chord: [58, 62, 65, 69] }, { root: 39, chord: [55, 58, 62, 63] },
    ];
    const bluesRoots = [41, 46, 41, 41, 46, 46, 41, 41, 48, 46, 41, 48];
    let beat = 0;
    const playBeat = () => {
      const bar = Math.floor(beat / 4);
      const inBar = beat % 4;
      const secPerBeat = 60 / stateRef.current.bpm;
      let root: number; let chord: number[];
      if (saxBacking === 'jazz') {
        const b = jazzBars[bar % 4]; root = b.root; chord = b.chord;
      } else {
        root = bluesRoots[bar % 12];
        chord = [root + 16, root + 19, root + 22];
      }
      const walk = [0, 7, 9, 11][inBar];
      startTone(ctx, masterRef.current!.input, root + walk, 0.75, 'E-Piano', ctx.currentTime, secPerBeat * 0.92);
      playKitSound(ctx, masterRef.current!.input, 'ride', inBar % 2 === 0 ? 0.85 : 0.6,
        ctx.currentTime, kitRef.current, mixerRef.current, tuningRef.current);
      window.setTimeout(() => {
        playKitSound(ctx, masterRef.current!.input, 'ride', 0.45,
          ctx.currentTime, kitRef.current, mixerRef.current, tuningRef.current);
      }, secPerBeat * 667);
      if (inBar === 0 || inBar === 2) {
        chord.forEach((m) => startTone(ctx, masterRef.current!.input, m, 0.34,
          'Grand Piano', ctx.currentTime, secPerBeat * 1.8));
      }
      if (inBar === 1 || inBar === 3) {
        playKitSound(ctx, masterRef.current!.input, 'pedal', 0.7,
          ctx.currentTime, kitRef.current, mixerRef.current, tuningRef.current);
      }
      beat++;
    };
    playBeat();
    const timer = window.setInterval(playBeat, (60 / bpm) * 1000);
    return () => window.clearInterval(timer);
  }, [saxBacking, view, bpm, saxType, ensureCtx]);

  /* ---------- Blechtrommel spielen ---------- */
  const stopBlech = useCallback(() => {
    blechTimersRef.current.forEach((t) => window.clearTimeout(t));
    blechTimersRef.current = [];
    blechLearnRef.current.active = false;
  }, []);

  const hitBlech = useCallback((zone: BlechZone, vel = 0.92,
    o: { hand?: 'L' | 'R'; midi?: number; technique?: string; user?: boolean } = {}) => {
    const cfg = blechCfgRef.current;
    const user = o.user ?? true;
    const ctx = ensureCtx();
    const hand = o.hand ?? blechHandRef.current;
    blechHandRef.current = hand === 'L' ? 'R' : 'L';
    const dynVel = Math.min(1, Math.max(0.08, vel * (0.45 + V_DYNAMICS[cfg.dyn].vel * 0.75)));
    playBlechSound(ctx, masterRef.current!.input, zone, dynVel, ctx.currentTime, {
      typeId: zone === 'steel' ? 'steel' : cfg.type, stick: cfg.stick, rattle: cfg.rattle,
      tension: cfg.tension, damping: cfg.damping, filling: cfg.filling,
      midi: o.midi, technique: o.technique,
    });
    setBlechFx((h) => ({ ...h, [zone]: (h[zone] ?? 0) + 1 }));
    setStickFx((s) => ({ ...s, [hand]: s[hand] + 1 }));
    setBlechLastZone(zone === 'steel' && o.midi ? `${noteName(o.midi)} (Steel)` : BLECH_ZONES[zone].label);
    if (zone === 'schuetteln') setShakeFx((n) => n + 1);
    const now = performance.now() / 1000;

    if (recordingRef.current) {
      eventsRef.current.push({
        t: Math.max(0, ctx.currentTime - recStartRef.current), type: 'blech', zone,
        midi: o.midi, dur: zone === 'wirbel' ? 1.2 : 0.35, vel: dynVel,
        technique: o.technique, blechType: cfg.type, stick: cfg.stick, filling: cfg.filling, hand,
      });
      setEventCount(eventsRef.current.length);
    }

    if (user && viewRef.current === 'blech' && cfg.mode === 'free') {
      const secPerBeat = 60 / stateRef.current.bpm;
      const beatsPerBar = cfg.timeSig === '2/4' ? 2 : cfg.timeSig === '6/8' ? 3 : 4;
      if (blechAnchorRef.current === null || now - blechLastHitRef.current > secPerBeat * 8) {
        const lastStart = blechLiveRef.current.length
          ? Math.max(...blechLiveRef.current.map((n) => n.start)) : -beatsPerBar;
        const nextBar = Math.max(0, Math.ceil((lastStart + 0.01) / beatsPerBar) * beatsPerBar);
        blechAnchorRef.current = now - nextBar * secPerBeat;
      }
      blechLastHitRef.current = now;
      const rawBeat = (now - blechAnchorRef.current) / secPerBeat;
      const q = cfg.quantize;
      const start = q === '1/8' ? Math.round(rawBeat * 2) / 2
        : q === '1/16' ? Math.round(rawBeat * 4) / 4
        : Math.round(rawBeat * 16) / 16;
      const note: BlechSheetNote = {
        id: noteIdRef.current++, zone, start: Math.max(0, start),
        dur: zone === 'wirbel' ? 2 : zone === 'schuetteln' ? 1 : 0.5,
        hand, vel: dynVel, midi: o.midi,
      };
      blechLiveRef.current = [...blechLiveRef.current.slice(-383), note];
      setBlechLiveNotes(blechLiveRef.current);
    }

    const bl = blechLearnRef.current;
    if (user && bl.active) {
      const song = BLECH_SONGS[cfg.songIdx];
      const exp = song.hits[bl.idx];
      if (exp) {
        const zoneOk = zone === exp.zone || (exp.zone === 'fell' && (zone === 'flam' || zone === 'drag'));
        const midiOk = exp.zone !== 'steel' || o.midi === exp.midi;
        if (zoneOk && midiOk) {
          const secPerBeat = 60 / (song.bpm * cfg.tempo);
          let points = 100; let label = 'Perfect!';
          if (bl.lastAt > 0) {
            const expectedGap = (exp.start - bl.lastStart) * secPerBeat;
            if (expectedGap > 0.06) {
              const dev = Math.abs((now - bl.lastAt) - expectedGap) / expectedGap;
              if (dev > 0.45) { points = 30; label = 'Good – Timing üben'; }
              else if (dev > 0.2) { points = 60; label = 'Good!'; }
            }
          }
          setBlechFeedback(label);
          setCombo((c) => { setScore((sc) => sc + points + c * 5); return c + 1; });
          bl.lastAt = now; bl.lastStart = exp.start; bl.idx += 1;
          setBlechPos(bl.idx);
          if (bl.idx >= song.hits.length) {
            bl.active = false;
            setBlechPlayState('learnDone');
            if (cfg.loop) blechTimersRef.current.push(window.setTimeout(() => startBlechLearnRef.current(), 1000));
          }
        } else {
          setErrors((e) => e + 1);
          setCombo(0);
          setBlechFeedback(`Miss – erwartet: ${exp.zone === 'steel' && exp.midi ? noteName(exp.midi) : BLECH_ZONES[exp.zone].short} (${exp.hand})`);
        }
      }
    }
  }, [ensureCtx]);
  blechHitRef.current = hitBlech;

  const blechRudiment = (kind: 'paradiddle' | 'double' | 'flam-tap') => {
    ensureCtx();
    const secPer16 = 60 / stateRef.current.bpm / 4;
    const seq: { zone: BlechZone; hand: 'L' | 'R' }[] = kind === 'paradiddle'
      ? (['R', 'L', 'R', 'R', 'L', 'R', 'L', 'L'] as const).map((hand) => ({ zone: 'fell' as BlechZone, hand }))
      : kind === 'double'
        ? (['R', 'R', 'L', 'L', 'R', 'R', 'L', 'L'] as const).map((hand) => ({ zone: 'rand' as BlechZone, hand }))
        : [{ zone: 'flam', hand: 'R' }, { zone: 'fell', hand: 'L' }, { zone: 'flam', hand: 'L' }, { zone: 'fell', hand: 'R' }];
    seq.forEach((s, i) => {
      blechTimersRef.current.push(window.setTimeout(
        () => hitBlech(s.zone, i % 4 === 0 ? 1 : 0.78, { hand: s.hand }),
        i * secPer16 * (kind === 'flam-tap' ? 2 : 1) * 1000));
    });
  };

  const blechGlassGag = () => {
    ensureCtx();
    setBlechDynIdx(5);
    blechCfgRef.current = { ...blechCfgRef.current, dyn: 5 };
    hitBlech('wirbel', 1, { technique: 'crescendo' });
    window.setTimeout(() => hitBlech('rim', 1), 1180);
    setGlassFx((n) => n + 1);
    setBlechFeedback('ff-Wirbel! Die Gläser im Schrank scheppern mit – Konfetti statt Scherben. 😉');
    window.setTimeout(() => setGlassFx(0), 2600);
  };

  const listenBlechSong = useCallback(() => {
    stopBlech();
    ensureCtx();
    const cfg = blechCfgRef.current;
    const song = BLECH_SONGS[cfg.songIdx];
    if (song.steel) { setBlechType('steel'); blechCfgRef.current = { ...blechCfgRef.current, type: 'steel' }; }
    const secPerBeat = 60 / (song.bpm * cfg.tempo);
    setBlechMode('song');
    setBlechPlayState('listen');
    setBlechFeedback('');
    song.hits.forEach((h, i) => {
      blechTimersRef.current.push(window.setTimeout(() => {
        setBlechPos(i);
        const cresc = song.id === 'bolero' ? 0.35 + (i / Math.max(1, song.hits.length - 1)) * 0.65 : 1;
        hitBlech(h.zone, h.vel * cresc, { hand: h.hand, midi: h.midi, user: false });
      }, h.start * secPerBeat * 1000));
    });
    const total = (song.hits[song.hits.length - 1].start + song.hits[song.hits.length - 1].dur) * secPerBeat;
    blechTimersRef.current.push(window.setTimeout(() => {
      if (blechCfgRef.current.loop) listenBlechSong();
      else { setBlechPlayState('idle'); setBlechPos(-1); }
    }, total * 1000 + 400));
  }, [ensureCtx, hitBlech, stopBlech]);

  const startBlechLearn = useCallback(() => {
    stopBlech();
    ensureCtx();
    const song = BLECH_SONGS[blechCfgRef.current.songIdx];
    if (song.steel) { setBlechType('steel'); blechCfgRef.current = { ...blechCfgRef.current, type: 'steel' }; }
    blechLearnRef.current = { active: true, idx: 0, lastAt: 0, lastStart: song.hits[0]?.start ?? 0 };
    setBlechMode('song');
    setScore(0); setCombo(0); setErrors(0); setBlechFeedback('');
    setBlechPos(0);
    setBlechPlayState('learn');
  }, [ensureCtx, stopBlech]);
  startBlechLearnRef.current = startBlechLearn;

  const selectBlechSong = (i: number) => {
    stopBlech();
    setBlechSongIdx(i);
    blechCfgRef.current = { ...blechCfgRef.current, songIdx: i };
    setBlechMode('song');
    setBlechPlayState('idle');
    setBlechPos(-1);
    setBlechFeedback('');
    setBpm(BLECH_SONGS[i].bpm);
    if (BLECH_SONGS[i].steel) {
      setBlechType('steel');
      blechCfgRef.current = { ...blechCfgRef.current, type: 'steel' };
    }
  };

  /* Marsch- / Straßenmusik-Backing */
  useEffect(() => {
    if (blechBacking === 'aus' || view !== 'blech') return;
    const ctx = ensureCtx();
    let beat = 0;
    const fanfare = [72, 76, 79, 84, 79, 76, 72, 67];
    const playBeat = () => {
      const inBar = beat % 4;
      const secPerBeat = 60 / stateRef.current.bpm;
      if (blechBacking === 'marsch') {
        playKitSound(ctx, masterRef.current!.input, 'kick', inBar % 2 === 0 ? 1 : 0.75,
          ctx.currentTime, kitRef.current, mixerRef.current, tuningRef.current);
        if (inBar === 1 || inBar === 3) {
          playKitSound(ctx, masterRef.current!.input, 'snare', 0.55,
            ctx.currentTime, kitRef.current, mixerRef.current, tuningRef.current);
        }
        startTone(ctx, masterRef.current!.input, fanfare[beat % fanfare.length], 0.5,
          'Synth', ctx.currentTime, secPerBeat * 0.92);
        startTone(ctx, masterRef.current!.input, fanfare[beat % fanfare.length] - 12, 0.4,
          'Synth', ctx.currentTime, secPerBeat * 0.92);
      } else {
        playKitSound(ctx, masterRef.current!.input, 'shaker', inBar % 2 === 0 ? 0.8 : 0.55,
          ctx.currentTime, kitRef.current, mixerRef.current, tuningRef.current);
        window.setTimeout(() => playKitSound(ctx, masterRef.current!.input, 'shaker', 0.45,
          ctx.currentTime, kitRef.current, mixerRef.current, tuningRef.current), secPerBeat * 500);
        if (inBar === 0 || inBar === 2) {
          playKitSound(ctx, masterRef.current!.input, 'kick', 0.9,
            ctx.currentTime, kitRef.current, mixerRef.current, tuningRef.current);
          [48, 55, 60].forEach((m) => startTone(ctx, masterRef.current!.input, m + (Math.floor(beat / 4) % 2) * 5,
            0.4, 'Grand Piano', ctx.currentTime, secPerBeat * 1.8));
        }
        if (inBar === 1 || inBar === 3) {
          playKitSound(ctx, masterRef.current!.input, 'tamb', 0.6,
            ctx.currentTime, kitRef.current, mixerRef.current, tuningRef.current);
        }
      }
      beat++;
    };
    playBeat();
    const timer = window.setInterval(playBeat, (60 / bpm) * 1000);
    return () => window.clearInterval(timer);
  }, [blechBacking, view, bpm, ensureCtx]);

  /* ---------- Steel Tongue Drum spielen ---------- */
  const tongueXY = useCallback((deg: number, count: number) => {
    const slot = deg % 2 === 0 ? deg / 2 : count - (deg + 1) / 2;
    const angle = -90 + (slot * 360) / count;
    const rad = (angle * Math.PI) / 180;
    const r = count > 12 ? 35.5 : 33.5;
    return { x: 50 + Math.cos(rad) * r, y: 50 + Math.sin(rad) * r, angle };
  }, []);

  const dampTongue = useCallback((key?: string) => {
    if (key) {
      tongueVoicesRef.current.get(key)?.forEach((f) => f());
      tongueVoicesRef.current.delete(key);
    } else {
      tongueVoicesRef.current.forEach((fns) => fns.forEach((f) => f()));
      tongueVoicesRef.current.clear();
    }
  }, []);

  const stopTongue = useCallback(() => {
    tongueTimersRef.current.forEach((t) => window.clearTimeout(t));
    tongueTimersRef.current = [];
    tongueLearnRef.current.active = false;
  }, []);

  const hitTongue = useCallback((deg: number | null, vel = 0.9,
    o: { kind?: TongueHitKind; tech?: string; user?: boolean } = {}) => {
    const cfg = tongueCfgRef.current;
    const user = o.user ?? true;
    const kind: TongueHitKind = o.kind ?? 'note';
    const scale = tongueScaleOf(cfg.scale);
    const rootMidi = TONGUE_ROOTS.find((r) => r.label === cfg.root)?.midi ?? 60;
    if (kind === 'note' && (deg === null || deg < 0 || deg >= scale.intervals.length)) return;
    const ctx = ensureCtx();
    /* Bei jedem Anschlag (Klick/Touch/Tastatur/Auto-Play) Context entsperren */
    if (ctx.state !== 'running') {
      void ctx.resume().then(() => setTongueAudioReady(true)).catch(() => {});
    } else setTongueAudioReady(true);
    let tech = o.tech ?? cfg.technique;
    if (tech === 'Akzent') { vel = Math.min(1, vel * 1.15); tech = 'Schlägel'; }
    const dynVel = Math.min(1, Math.max(0.08, vel * (0.45 + V_DYNAMICS[cfg.dyn].vel * 0.75)));
    const midi = kind === 'note' && deg !== null ? tongueMidiOf(rootMidi, cfg.scale, deg) : rootMidi - 12;
    const voiceKey = kind === 'note' ? `t${deg}` : kind;

    if (tech === 'Dämpfen' && kind === 'note' && user) {
      dampTongue(voiceKey);
      playTongueSound(ctx, masterRef.current!.input, midi, dynVel * 0.35, ctx.currentTime, {
        variant: cfg.variant, technique: 'Finger', sustainSec: 0.3, brightness: 20,
        hardness: 10, room: cfg.room, kind: 'body',
      });
      setTongueFeedback(`Zunge ${(deg ?? 0) + 1} (${noteName(midi)}) gedämpft – Ton gestoppt.`);
      setTongueFx((h) => ({ ...h, [voiceKey]: (h[voiceKey] ?? 0) + 1 }));
      return;
    }

    const stopFn = playTongueSound(ctx, masterRef.current!.input, midi, dynVel, ctx.currentTime, {
      variant: cfg.variant, technique: tech === 'Tremolo' ? 'Schlägel' : tech,
      sustainSec: 0.6 + (cfg.sustain / 100) * 7, brightness: cfg.bright,
      hardness: cfg.hardness, room: cfg.room, kind,
    });
    tongueVoicesRef.current.set(voiceKey, [...(tongueVoicesRef.current.get(voiceKey) ?? []).slice(-3), stopFn]);
    if (tech === 'Tremolo' && kind === 'note' && deg !== null) {
      for (let i = 1; i <= 11; i++) {
        tongueTimersRef.current.push(window.setTimeout(() => {
          hitTongue(deg, Math.min(1, vel * (0.55 + i * 0.045)), { tech: 'TremoloRepeat', user: false });
        }, i * 95));
      }
    }
    const isRepeat = tech === 'TremoloRepeat';
    setTongueFx((h) => ({ ...h, [voiceKey]: (h[voiceKey] ?? 0) + 1 }));
    const pos = kind === 'note' && deg !== null ? tongueXY(deg, scale.intervals.length) : { x: 50, y: 50 };
    tongueSideRef.current = tongueSideRef.current === 'L' ? 'R' : 'L';
    setMalletFx((m) => ({ x: pos.x, y: pos.y, n: m.n + 1, side: tongueSideRef.current }));
    setTongueLast(kind === 'bass' ? `Bass ${noteName(midi)}` : kind === 'perc' ? 'Gu-Percussion'
      : kind === 'body' ? 'Körper-Klopfen' : `Zunge ${(deg ?? 0) + 1} · ${noteName(midi)}`);
    if (kind === 'note' && deg !== null) { setTongueLastDeg(deg); setLastNote(noteName(midi)); }
    const now = performance.now() / 1000;
    if (isRepeat) return;

    if (recordingRef.current) {
      eventsRef.current.push({
        t: Math.max(0, ctx.currentTime - recStartRef.current), type: 'tongue', midi,
        tongue: deg ?? undefined, zone: kind, dur: 1.5, vel: dynVel,
        technique: tech, variant: cfg.variant, scale: cfg.scale, rootMidi,
      });
      setEventCount(eventsRef.current.length);
    }

    if (user && viewRef.current === 'tongue' && cfg.mode === 'free') {
      const secPerBeat = 60 / Math.min(160, Math.max(40, stateRef.current.bpm));
      const beatsPerBar = cfg.timeSig === '3/4' || cfg.timeSig === '6/8' ? 3 : 4;
      const last = tongueLiveRef.current[tongueLiveRef.current.length - 1];
      const isChord = kind === 'note' && last && last.kind === 'note'
        && now - tongueLastHitRef.current < 0.13 && deg !== null && !(last.degs ?? []).includes(deg);
      if (isChord && deg !== null) {
        last.degs = [...(last.degs ?? [last.tongue ?? 0]), deg];
        setTongueLiveNotes([...tongueLiveRef.current]);
      } else {
        if (tongueAnchorRef.current === null || now - tongueLastHitRef.current > secPerBeat * 10) {
          const lastStart = tongueLiveRef.current.length
            ? Math.max(...tongueLiveRef.current.map((n) => n.start)) : -beatsPerBar;
          const nextBar = Math.max(0, Math.ceil((lastStart + 0.01) / beatsPerBar) * beatsPerBar);
          tongueAnchorRef.current = now - nextBar * secPerBeat;
        }
        const rawBeat = (now - tongueAnchorRef.current) / secPerBeat;
        const start = cfg.quantize === '1/4' ? Math.round(rawBeat)
          : cfg.quantize === '1/8' ? Math.round(rawBeat * 2) / 2
            : Math.round(rawBeat * 8) / 8;
        const dur = kind === 'bass' ? 2 : cfg.sustain > 72 ? 2 : cfg.quantize === '1/8' ? 0.5 : 1;
        const note: TongueLiveNote = {
          id: noteIdRef.current++, midi, start: Math.max(0, start), dur,
          tongue: deg, kind, degs: deg !== null ? [deg] : [],
        };
        tongueLiveRef.current = [...tongueLiveRef.current.slice(-383), note];
        setTongueLiveNotes(tongueLiveRef.current);
      }
      tongueLastHitRef.current = now;
    }

    const tl = tongueLearnRef.current;
    if (user && tl.active) {
      const song = TONGUE_SONGS[cfg.songIdx];
      const exp = song.hits[tl.idx];
      if (exp) {
        let complete = false;
        let partialOk = false;
        if (exp.kind === 'bass' || exp.kind === 'perc' || exp.kind === 'body') {
          complete = kind === exp.kind;
        } else if (exp.kind === 'gliss' && deg !== null && kind === 'note') {
          const from = exp.glissFrom ?? 0; const to = exp.degs[0];
          const inRange = from <= to ? deg >= from && deg <= to : deg <= from && deg >= to;
          if (deg === to) complete = true;
          else if (inRange) partialOk = true;
        } else if (kind === 'note' && deg !== null && tl.remaining.has(deg)) {
          tl.remaining.delete(deg);
          if (tl.remaining.size === 0) complete = true;
          else partialOk = true;
        }
        if (partialOk && !complete) {
          setTongueFeedback(exp.kind === 'gliss' ? 'Glissando läuft … bis zur Zielzunge ziehen!'
            : `Akkord: noch Zunge ${[...tl.remaining].map((d) => d + 1).join(' + ')} dazu.`);
        } else if (complete) {
          const secPerBeat = 60 / (song.bpm * cfg.tempo);
          let points = 100; let label = 'Wunderschön!';
          if (tl.lastAt > 0) {
            const expectedGap = (exp.start - tl.lastStart) * secPerBeat;
            if (expectedGap > 0.08) {
              const dev = Math.abs((now - tl.lastAt) - expectedGap) / expectedGap;
              if (dev > 0.5) { points = 40; label = 'Gut – Timing darf fließen'; }
              else if (dev > 0.22) { points = 70; label = 'Sehr gut!'; }
            }
          }
          setTongueFeedback(label);
          setCombo((c) => { setScore((sc) => sc + points + c * 5); return c + 1; });
          tl.lastAt = now; tl.lastStart = exp.start; tl.idx += 1;
          setTonguePos(tl.idx);
          if (tl.idx >= song.hits.length) {
            tl.active = false;
            setTonguePlayState('learnDone');
            if (cfg.loop) tongueTimersRef.current.push(window.setTimeout(() => startTongueLearnRef.current(), 1200));
          } else {
            tl.remaining = new Set(song.hits[tl.idx].degs);
          }
        } else {
          setErrors((e) => e + 1);
          setCombo(0);
          const want = exp.kind === 'bass' ? 'die Bass-Mitte' : exp.kind === 'perc' ? 'Gu (Mitte antippen)'
            : exp.kind === 'body' ? 'den Körper (Rand)' : exp.kind === 'gliss'
              ? `ein Glissando bis Zunge ${exp.degs[0] + 1}`
              : `Zunge ${[...tl.remaining].map((d) => d + 1).join(' + ')} (${[...tl.remaining].map((d) => noteName(tongueMidiOf(rootMidi, cfg.scale, d))).join('·')})`;
          setTongueFeedback(`Fast – ${want} wäre dran. Kein Stress, einfach nochmal.`);
        }
      }
    }
  }, [ensureCtx, tongueXY, dampTongue]);
  tongueHitRef.current = hitTongue;

  const listenTongueSong = useCallback(() => {
    stopTongue();
    ensureCtx();
    const cfg = tongueCfgRef.current;
    const song = TONGUE_SONGS[cfg.songIdx];
    const secPerBeat = 60 / (song.bpm * cfg.tempo);
    setTongueMode('song');
    setTonguePlayState('listen');
    setTongueFeedback('');
    song.hits.forEach((h, i) => {
      tongueTimersRef.current.push(window.setTimeout(() => {
        setTonguePos(i);
        if (h.kind === 'gliss') {
          const from = h.glissFrom ?? 0; const to = h.degs[0];
          const steps = Math.abs(to - from);
          for (let s = 0; s <= steps; s++) {
            const d = from + Math.sign(to - from) * s;
            tongueTimersRef.current.push(window.setTimeout(
              () => hitTongue(d, 0.62 + (s / Math.max(1, steps)) * 0.35, { user: false }),
              (s / Math.max(1, steps)) * h.dur * secPerBeat * 820));
          }
        } else if (h.kind === 'note') {
          h.degs.forEach((d) => hitTongue(d, h.tech === 'Akzent' ? 1 : 0.9,
            { user: false, tech: h.tech === 'Dämpfen' ? 'Schlägel' : h.tech }));
          if (h.tech === 'Dämpfen') {
            tongueTimersRef.current.push(window.setTimeout(
              () => h.degs.forEach((d) => dampTongue(`t${d}`)), h.dur * secPerBeat * 780));
          }
        } else {
          hitTongue(null, 0.95, { kind: h.kind, user: false });
        }
      }, h.start * secPerBeat * 1000));
    });
    const total = (song.hits[song.hits.length - 1].start + song.hits[song.hits.length - 1].dur) * secPerBeat;
    tongueTimersRef.current.push(window.setTimeout(() => {
      if (tongueCfgRef.current.loop) listenTongueSong();
      else { setTonguePlayState('idle'); setTonguePos(-1); }
    }, total * 1000 + 500));
  }, [ensureCtx, hitTongue, stopTongue, dampTongue]);

  const startTongueLearn = useCallback(() => {
    stopTongue();
    ensureCtx();
    const song = TONGUE_SONGS[tongueCfgRef.current.songIdx];
    tongueLearnRef.current = {
      active: true, idx: 0, remaining: new Set(song.hits[0]?.degs ?? []),
      lastAt: 0, lastStart: song.hits[0]?.start ?? 0,
    };
    setTongueMode('song');
    setScore(0); setCombo(0); setErrors(0); setTongueFeedback('');
    setTonguePos(0);
    setTonguePlayState('learn');
  }, [ensureCtx, stopTongue]);
  startTongueLearnRef.current = startTongueLearn;

  const selectTongueSong = (i: number) => {
    stopTongue();
    const song = TONGUE_SONGS[i];
    setTongueSongIdx(i);
    setTongueScale(song.scale);
    setTongueRoot(song.root);
    if (song.variant) setTongueVariant(song.variant);
    tongueCfgRef.current = {
      ...tongueCfgRef.current, songIdx: i, scale: song.scale, root: song.root,
      variant: song.variant ?? tongueCfgRef.current.variant,
    };
    setTongueMode('song');
    setTonguePlayState('idle');
    setTonguePos(-1);
    setTongueFeedback('');
    setBpm(song.bpm);
  };

  const playTongueChord = (degs: number[]) => {
    ensureCtx();
    degs.forEach((d, i) => {
      window.setTimeout(() => hitTongue(d, 0.85), i * 45);
    });
  };

  /* Begleitung: Naturgeräusche, Drone, Shaker, Holzblock-Metronom, Meditation */
  useEffect(() => {
    if (view !== 'tongue') {
      stopTongue();
      setTonguePlayState((s) => (s === 'listen' || s === 'learn' ? 'idle' : s));
      setMeditation(false);
      setMedRemaining(null);
    }
  }, [view, stopTongue]);

  useEffect(() => {
    if (view !== 'tongue') return;
    const anyOn = nature.regen + nature.wald + nature.bach + nature.wind > 0;
    if (!anyOn) return;
    const ctx = ensureCtx();
    const nodes: { stop: () => void }[] = [];
    const make = (level: number, type: BiquadFilterType, freqHz: number, q: number, gainMul: number, lfoHz = 0, lfoAmt = 0) => {
      if (level <= 0) return;
      const src = ctx.createBufferSource(); src.buffer = noiseBuffer(ctx); src.loop = true;
      const flt = ctx.createBiquadFilter(); flt.type = type; flt.frequency.value = freqHz; flt.Q.value = q;
      const g = ctx.createGain(); g.gain.value = (level / 100) * gainMul;
      src.connect(flt); flt.connect(g); g.connect(masterRef.current!.input);
      src.start();
      nodes.push({ stop: () => { try { src.stop(); } catch { /* noop */ } } });
      if (lfoHz > 0) {
        const lfo = ctx.createOscillator(); lfo.frequency.value = lfoHz;
        const lg = ctx.createGain(); lg.gain.value = lfoAmt;
        lfo.connect(lg); lg.connect(flt.frequency); lfo.start();
        nodes.push({ stop: () => { try { lfo.stop(); } catch { /* noop */ } } });
      }
    };
    make(nature.regen, 'highpass', 1600, 0.4, 0.14);
    make(nature.wald, 'bandpass', 520, 0.6, 0.16, 0.07, 220);
    make(nature.bach, 'bandpass', 950, 0.9, 0.15, 0.35, 380);
    make(nature.wind, 'lowpass', 420, 0.5, 0.3, 0.05, 190);
    return () => nodes.forEach((n) => n.stop());
  }, [nature, view, ensureCtx]);

  useEffect(() => {
    if (!tongueDrone || view !== 'tongue') return;
    const ctx = ensureCtx();
    const rootMidi = TONGUE_ROOTS.find((r) => r.label === tongueRoot)?.midi ?? 60;
    const shift = tongueVariantOf(tongueVariant).shift;
    const g = ctx.createGain(); g.gain.value = 0.055; g.connect(masterRef.current!.input);
    const oscs = [rootMidi - 12 + shift, rootMidi - 5 + shift].map((m, i) => {
      const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = freq(m);
      const og = ctx.createGain(); og.gain.value = i === 0 ? 1 : 0.45;
      o.connect(og); og.connect(g); o.start();
      return o;
    });
    return () => oscs.forEach((o) => { try { o.stop(); } catch { /* noop */ } });
  }, [tongueDrone, view, tongueRoot, tongueVariant, ensureCtx]);

  useEffect(() => {
    if (!tongueShaker || view !== 'tongue') return;
    const ctx = ensureCtx();
    let step = 0;
    const timer = window.setInterval(() => {
      playDrumSound(ctx, masterRef.current!.input, 'Shaker', step % 2 === 0 ? 0.32 : 0.2, ctx.currentTime, 'A');
      step++;
    }, (60 / Math.min(160, Math.max(40, bpm)) / 2) * 1000);
    return () => window.clearInterval(timer);
  }, [tongueShaker, view, bpm, ensureCtx]);

  useEffect(() => {
    if (!tongueMetro || view !== 'tongue') return;
    const ctx = ensureCtx();
    let beat = 0;
    const click = () => {
      const t = ctx.currentTime;
      const o = ctx.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(beat % 4 === 0 ? 980 : 740, t);
      o.frequency.exponentialRampToValueAtTime(420, t + 0.07);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.28, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      o.connect(g); g.connect(masterRef.current!.input);
      o.start(t); o.stop(t + 0.11);
      beat++;
    };
    click();
    const timer = window.setInterval(click, (60 / Math.min(160, Math.max(40, bpm))) * 1000);
    return () => window.clearInterval(timer);
  }, [tongueMetro, view, bpm, ensureCtx]);

  useEffect(() => {
    if (!meditation || view !== 'tongue') return;
    ensureCtx();
    const pattern = [0, 2, 4, 5, 7, 5, 4, 2, 3, 5, 7, 9, 7, 5, 4, 2];
    let step = 0;
    const play = () => {
      const n = tongueScaleOf(tongueCfgRef.current.scale).intervals.length;
      if (step % 8 === 0) tongueHitRef.current(null, 0.6, { kind: 'bass', user: false });
      tongueHitRef.current(pattern[step % pattern.length] % n, 0.52, { user: false });
      step++;
    };
    play();
    const arp = window.setInterval(play, 1450);
    const breath = window.setInterval(
      () => setBreathPhase((p) => (p === 'einatmen' ? 'ausatmen' : 'einatmen')), 4000);
    return () => { window.clearInterval(arp); window.clearInterval(breath); };
  }, [meditation, view, ensureCtx]);

  useEffect(() => {
    if (medRemaining === null) return;
    if (medRemaining <= 0) {
      setMedRemaining(null);
      setMeditation(false);
      setTongueFeedback('Meditations-Timer beendet. Namasté. 🪷');
      return;
    }
    const timer = window.setTimeout(() => setMedRemaining((r) => (r === null ? null : r - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [medRemaining]);

  /* ---------- E-Gitarre spielen ---------- */
  const applyGuitarFx = useCallback(() => {
    const bus = gBusRef.current;
    const ctx = ctxRef.current;
    if (!bus || !ctx) return;
    const t = ctx.currentTime;
    const drive = Math.min(100, gGain * 0.72 + (gFx.distOn ? gFx.dist * 0.55 : 0));
    bus.pre.gain.setTargetAtTime(1 + drive / 34, t, 0.03);
    bus.shaper.curve = driveCurve(drive);
    bus.bass.gain.setTargetAtTime((gEq.bass - 50) / 3.6, t, 0.03);
    bus.mid.gain.setTargetAtTime((gEq.mid - 50) / 3.6, t, 0.03);
    bus.treble.gain.setTargetAtTime((gEq.treble - 50) / 3.6, t, 0.03);
    bus.presence.frequency.setTargetAtTime(3600 + gEq.presence * 52, t, 0.03);
    bus.master.gain.setTargetAtTime((gEq.master / 100) * 0.95, t, 0.03);
    bus.comp.threshold.setTargetAtTime(gFx.compOn ? -34 + gFx.comp * 0.18 : 0, t, 0.03);
    bus.comp.ratio.setTargetAtTime(gFx.compOn ? 2 + gFx.comp / 14 : 1, t, 0.03);
    bus.wah.frequency.setTargetAtTime(320 * Math.pow(9, gFx.wahPos / 100), t, 0.02);
    bus.wahGain.gain.setTargetAtTime(gFx.wahOn ? 1.15 : 0, t, 0.02);
    bus.dryPre.gain.setTargetAtTime(gFx.wahOn ? 0.22 : 1, t, 0.02);
    bus.chorusGain.gain.setTargetAtTime(gFx.chorusOn ? (gFx.chorus / 100) * 0.55 : 0, t, 0.03);
    bus.chorusLfoGain.gain.setTargetAtTime(0.0012 + (gFx.chorus / 100) * 0.004, t, 0.03);
    bus.phaserGain.gain.setTargetAtTime(gFx.phaserOn ? (gFx.phaser / 100) * 0.6 : 0, t, 0.03);
    bus.phaserLfoGain.gain.setTargetAtTime(220 + gFx.phaser * 9, t, 0.03);
    bus.delay.delayTime.setTargetAtTime(gFx.delayMs / 1000, t, 0.03);
    bus.delayFb.gain.setTargetAtTime(gFx.delayOn ? Math.min(0.82, gFx.delayFb / 115) : 0, t, 0.03);
    bus.delayWet.gain.setTargetAtTime(gFx.delayOn ? (gFx.delayMix / 100) * 0.75 : 0, t, 0.03);
    bus.verbWet.gain.setTargetAtTime(gFx.verbOn ? (gFx.verb / 100) * 0.85 : 0, t, 0.03);
  }, [gGain, gEq, gFx]);

  const ensureGuitarBus = useCallback((): GainNode => {
    const ctx = ensureCtx();
    if (!gBusRef.current) {
      const input = ctx.createGain();
      const dryPre = ctx.createGain();
      const wah = ctx.createBiquadFilter(); wah.type = 'bandpass'; wah.Q.value = 5.5; wah.frequency.value = 900;
      const wahGain = ctx.createGain(); wahGain.gain.value = 0;
      const comp = ctx.createDynamicsCompressor();
      const pre = ctx.createGain();
      const shaper = ctx.createWaveShaper(); shaper.oversample = '2x';
      const bass = ctx.createBiquadFilter(); bass.type = 'lowshelf'; bass.frequency.value = 180;
      const mid = ctx.createBiquadFilter(); mid.type = 'peaking'; mid.frequency.value = 750; mid.Q.value = 0.9;
      const treble = ctx.createBiquadFilter(); treble.type = 'highshelf'; treble.frequency.value = 3200;
      const presence = ctx.createBiquadFilter(); presence.type = 'lowpass'; presence.frequency.value = 6200;
      const master = ctx.createGain();
      input.connect(dryPre); dryPre.connect(comp);
      input.connect(wah); wah.connect(wahGain); wahGain.connect(comp);
      comp.connect(pre); pre.connect(shaper); shaper.connect(bass);
      bass.connect(mid); mid.connect(treble); treble.connect(presence); presence.connect(master);
      master.connect(masterRef.current!.input);
      /* Chorus */
      const chorusDelay = ctx.createDelay(0.08); chorusDelay.delayTime.value = 0.021;
      const chorusGain = ctx.createGain(); chorusGain.gain.value = 0;
      const chorusLfo = ctx.createOscillator(); chorusLfo.frequency.value = 0.7;
      const chorusLfoGain = ctx.createGain(); chorusLfoGain.gain.value = 0.003;
      chorusLfo.connect(chorusLfoGain); chorusLfoGain.connect(chorusDelay.delayTime); chorusLfo.start();
      presence.connect(chorusDelay); chorusDelay.connect(chorusGain); chorusGain.connect(master);
      /* Phaser */
      const phaserFilters = [0, 1, 2].map((i) => {
        const f = ctx.createBiquadFilter(); f.type = 'allpass'; f.frequency.value = 500 + i * 450; f.Q.value = 2.2;
        return f;
      });
      const phaserGain = ctx.createGain(); phaserGain.gain.value = 0;
      const phaserLfo = ctx.createOscillator(); phaserLfo.frequency.value = 0.45;
      const phaserLfoGain = ctx.createGain(); phaserLfoGain.gain.value = 500;
      phaserLfo.connect(phaserLfoGain);
      phaserFilters.forEach((f) => phaserLfoGain.connect(f.frequency));
      phaserLfo.start();
      presence.connect(phaserFilters[0]);
      phaserFilters[0].connect(phaserFilters[1]);
      phaserFilters[1].connect(phaserFilters[2]);
      phaserFilters[2].connect(phaserGain); phaserGain.connect(master);
      /* Delay */
      const delay = ctx.createDelay(1.6); delay.delayTime.value = 0.34;
      const delayFb = ctx.createGain(); delayFb.gain.value = 0;
      const delayWet = ctx.createGain(); delayWet.gain.value = 0;
      const delayTone = ctx.createBiquadFilter(); delayTone.type = 'lowpass'; delayTone.frequency.value = 3400;
      presence.connect(delay); delay.connect(delayTone); delayTone.connect(delayFb);
      delayFb.connect(delay); delay.connect(delayWet); delayWet.connect(master);
      /* Reverb */
      const conv = ctx.createConvolver();
      conv.buffer = tongueVerbBuffer(ctx, 'guitar-hall', 2.6);
      const verbWet = ctx.createGain(); verbWet.gain.value = 0;
      presence.connect(conv); conv.connect(verbWet); verbWet.connect(master);
      gBusRef.current = {
        input, dryPre, wah, wahGain, comp, pre, shaper, bass, mid, treble, presence,
        chorusDelay, chorusGain, chorusLfoGain, phaserGain, phaserFilters, phaserLfoGain,
        delay, delayFb, delayWet, verbWet, master,
      };
    }
    return gBusRef.current.input;
  }, [ensureCtx]);

  useEffect(() => { if (gBusRef.current) applyGuitarFx(); }, [applyGuitarFx]);

  const stopGuitar = useCallback(() => {
    gTimersRef.current.forEach((t) => window.clearTimeout(t));
    gTimersRef.current = [];
    gLearnRef.current.active = false;
    gVoicesRef.current.forEach((v) => v.stop());
    gVoicesRef.current.clear();
    gFeedbackOscRef.current?.stop();
    gFeedbackOscRef.current = null;
    setGActive([]);
    setGBendCents(0);
    setGWhammy(0);
  }, []);

  const hitGuitar = useCallback((s: number, fret: number, vel = 0.9,
    o: { tech?: string; user?: boolean; loopPlayback?: boolean } = {}) => {
    const cfg = gCfgRef.current;
    const user = o.user ?? true;
    if (s < 0 || s >= cfg.open.length || fret < 0 || fret > 22) return;
    const ctx = ensureCtx();
    const bus = ensureGuitarBus();
    applyGuitarFx();
    const midi = cfg.open[s] + fret;
    const now = performance.now() / 1000;
    let tech = o.tech;
    if (!tech && user) {
      if (cfg.pinch) tech = 'Pinch Harmonic';
      else if (cfg.tap) tech = 'Tapping';
      else if (cfg.palm) tech = 'Palm Mute';
      else if (gLastHitRef.current.s === s && now - gLastHitRef.current.at < 0.38
        && gLastHitRef.current.fret !== fret && gLastHitRef.current.fret >= 0) {
        tech = fret > gLastHitRef.current.fret ? 'Hammer-on' : 'Pull-off';
      }
    }
    const pickups = guitarTypeOf(cfg.type).pickups;
    const pickupPos = pickups.length > 1 ? Math.min(cfg.pickup, pickups.length - 1) / (pickups.length - 1) : 0.5;
    gVoicesRef.current.get(s)?.stop();
    const voice = playGuitarNote(ctx, bus, midi, vel, ctx.currentTime, {
      typeId: cfg.type, pickupPos, volKnob: cfg.vol, toneKnob: cfg.tone, tech,
    });
    gVoicesRef.current.set(s, voice);
    if (tech === 'Bend') {
      window.setTimeout(() => { voice.setBend(200); setGBendCents(200); }, 90);
      window.setTimeout(() => { voice.setBend(0); setGBendCents(0); }, 620);
    }
    setGStringFx((h) => ({ ...h, [s]: (h[s] ?? 0) + 1 }));
    setGActive((a) => [...a.filter((x) => x.s !== s), { s, fret }]);
    window.setTimeout(() => setGActive((a) => a.filter((x) => !(x.s === s && x.fret === fret))), 900);
    const interval = ((midi - cfg.open[0]) % 12 + 12) % 12;
    const intervalNames = ['Grundton', 'kleine Sekunde', 'große Sekunde', 'kleine Terz', 'große Terz', 'Quarte', 'Tritonus', 'Quinte', 'kleine Sexte', 'große Sexte', 'kleine Septime', 'große Septime'];
    setGLast(`${noteName(midi)} · ${gStringName(cfg.open, s)}-Saite Bund ${fret} · ${intervalNames[interval]}${tech ? ` · ${tech}` : ''}`);
    setLastNote(noteName(midi));
    const prevHit = gLastHitRef.current;
    gLastHitRef.current = { at: now, s, fret };
    void prevHit;
    if (o.loopPlayback) return;

    /* Looper-Aufnahme */
    const looper = gLooperRef.current;
    if (user && (looper.state === 'rec' || looper.state === 'overdub')) {
      const t = looper.state === 'rec' ? now - looper.startAt : (now - looper.cycleStart) % Math.max(0.1, looper.dur);
      looper.events.push({ t: Math.max(0, t), s, fret, vel, tech });
    }

    if (recordingRef.current) {
      eventsRef.current.push({
        t: Math.max(0, ctx.currentTime - recStartRef.current), type: 'guitar', midi,
        gString: s, gFret: fret, dur: tech === 'Palm Mute' ? 0.25 : 1.4, vel,
        technique: tech, guitarType: cfg.type, amp: cfg.amp,
      });
      setEventCount(eventsRef.current.length);
    }

    if (user && viewRef.current === 'guitar' && cfg.mode === 'free') {
      const secPerBeat = 60 / stateRef.current.bpm;
      const last = gLiveRef.current[gLiveRef.current.length - 1];
      const isChord = last && now - (gAnchorRef.current !== null ? 0 : 0) >= 0
        && Math.abs((last as GuitarLiveNote & { at?: number }).at !== undefined
          ? now - ((last as GuitarLiveNote & { at?: number }).at ?? 0) : 99) < 0.14
        && !last.notes.some((n) => n.s === s);
      if (isChord && last) {
        last.notes = [...last.notes, { s, fret, midi }].sort((a, b) => a.s - b.s);
        setGLiveNotes([...gLiveRef.current]);
      } else {
        if (gAnchorRef.current === null || now - prevHit.at > secPerBeat * 10) {
          const lastStart = gLiveRef.current.length
            ? Math.max(...gLiveRef.current.map((n) => n.start)) : -4;
          const nextBar = Math.max(0, Math.ceil((lastStart + 0.01) / 4) * 4);
          gAnchorRef.current = now - nextBar * secPerBeat;
        }
        const rawBeat = (now - gAnchorRef.current) / secPerBeat;
        const start = cfg.quantize === '1/8' ? Math.round(rawBeat * 2) / 2
          : cfg.quantize === '1/16' ? Math.round(rawBeat * 4) / 4
            : Math.round(rawBeat * 16) / 16;
        const note = {
          id: noteIdRef.current++, notes: [{ s, fret, midi }],
          start: Math.max(0, start), dur: tech === 'Palm Mute' ? 0.25 : 0.5, tech, at: now,
        } as GuitarLiveNote & { at: number };
        gLiveRef.current = [...gLiveRef.current.slice(-383), note];
        setGLiveNotes(gLiveRef.current);
      }
    }

    const gl = gLearnRef.current;
    if (user && gl.active) {
      const song = GUITAR_SONGS[cfg.songIdx];
      const exp = song.hits[gl.idx];
      if (exp) {
        const open = guitarTuningOf('standard').open as unknown as number[];
        const matchIdx = gl.remaining.findIndex((r) =>
          (r.s === s && r.fret === fret) || open[r.s] + r.fret === midi);
        if (matchIdx >= 0) {
          gl.remaining.splice(matchIdx, 1);
          if (gl.remaining.length === 0) {
            const secPerBeat = 60 / (song.bpm * cfg.tempo);
            let points = 100; let label = 'Perfect!';
            if (gl.lastAt > 0) {
              const expectedGap = (exp.start - gl.lastStart) * secPerBeat;
              if (expectedGap > 0.06) {
                const dev = Math.abs((now - gl.lastAt) - expectedGap) / expectedGap;
                if (dev > 0.45) { points = 30; label = 'Good – Timing üben'; }
                else if (dev > 0.2) { points = 60; label = 'Good!'; }
              }
            }
            setGFeedback(label);
            setCombo((c) => { setScore((sc) => sc + points + c * 5); return c + 1; });
            gl.lastAt = now; gl.lastStart = exp.start; gl.idx += 1;
            setGPos(gl.idx);
            if (gl.idx >= song.hits.length) {
              gl.active = false;
              setGPlayState('learnDone');
              if (cfg.loop) gTimersRef.current.push(window.setTimeout(() => startGLearnRef.current(), 1000));
            } else {
              gl.remaining = [...song.hits[gl.idx].notes];
            }
          } else {
            setGFeedback(`Akkord: noch ${gl.remaining.map((r) => `${gStringName(open, r.s)}-Saite Bund ${r.fret}`).join(' + ')}`);
          }
        } else {
          setErrors((e) => e + 1);
          setCombo(0);
          setGFeedback(`Miss – erwartet: ${gl.remaining.map((r) => `${gStringName(open, r.s)}-Saite Bund ${r.fret} (${noteName(open[r.s] + r.fret)})`).join(' + ')}`);
        }
      }
    }
  }, [ensureCtx, ensureGuitarBus, applyGuitarFx]);
  gHitRef.current = hitGuitar;

  const adaptChordFrets = useCallback((frets: number[], stringCount: number): number[] => {
    if (stringCount === 6) return [...frets];
    if (stringCount === 7) return [-1, ...frets];
    return frets.slice(0, stringCount);
  }, []);

  const selectGChord = useCallback((idx: number) => {
    const chord = GUITAR_CHORDS[idx];
    if (!chord) return;
    ensureCtx();
    const frets = adaptChordFrets(chord.frets, gCfgRef.current.open.length);
    setGChord(chord.name);
    setGFrets(frets);
    gCfgRef.current = { ...gCfgRef.current, frets };
    setGFeedback(`Akkord ${chord.name} gegriffen – jetzt strummen (Zone über den Tonabnehmern ziehen, ↓/↑ oder Leertaste).`);
  }, [ensureCtx, adaptChordFrets]);
  gChordRef.current = selectGChord;

  const strumGuitar = useCallback((dir: 'down' | 'up', vel = 0.9) => {
    ensureCtx();
    const cfg = gCfgRef.current;
    const order = cfg.open.map((_, s) => s).filter((s) => (cfg.frets[s] ?? -1) >= 0);
    const seq = dir === 'down' ? order : [...order].reverse();
    if (!seq.length) { setGFeedback('Alle Saiten gedämpft – erst einen Akkord greifen.'); return; }
    setGStrumDir(dir);
    window.setTimeout(() => setGStrumDir(null), 420);
    seq.forEach((s, i) => {
      gTimersRef.current.push(window.setTimeout(
        () => hitGuitar(s, cfg.frets[s], Math.min(1, vel * (0.88 + i * 0.035))),
        i * 30));
    });
  }, [ensureCtx, hitGuitar]);
  gStrumRef.current = strumGuitar;

  const applyGPreset = useCallback((presetName: string) => {
    const preset = GUITAR_PRESETS.find((p) => p.name === presetName);
    if (!preset) return;
    ensureCtx();
    const ampDef = GUITAR_AMPS.find((a) => a.id === preset.amp) ?? GUITAR_AMPS[0];
    setGAmp(preset.amp);
    setGGain(preset.gain);
    setGEq((eq) => ({ ...eq, bass: ampDef.bass, mid: ampDef.mid, treble: ampDef.treble, presence: ampDef.presence }));
    setGFx((fx) => ({ ...fx, ...preset.fx }));
    setGPreset(preset.name);
    gCfgRef.current = { ...gCfgRef.current, amp: preset.amp, gain: preset.gain };
    setGFeedback(`Preset „${preset.name}“ geladen (${ampDef.label}-Amp).`);
  }, [ensureCtx]);

  const listenGSong = useCallback(() => {
    stopGuitar();
    ensureCtx();
    const cfg = gCfgRef.current;
    const song = GUITAR_SONGS[cfg.songIdx];
    const secPerBeat = 60 / (song.bpm * cfg.tempo);
    setGMode('song');
    setGPlayState('listen');
    setGFeedback('');
    song.hits.forEach((h, i) => {
      gTimersRef.current.push(window.setTimeout(() => {
        setGPos(i);
        setGActive(h.notes.map((n) => ({ s: n.s, fret: n.fret })));
        h.notes.forEach((n, k) => {
          gTimersRef.current.push(window.setTimeout(
            () => hitGuitar(n.s, n.fret, h.tech === 'Palm Mute' ? 0.95 : 0.9, { tech: h.tech, user: false }),
            k * 32));
        });
      }, h.start * secPerBeat * 1000));
    });
    const total = (song.hits[song.hits.length - 1].start + song.hits[song.hits.length - 1].dur) * secPerBeat;
    gTimersRef.current.push(window.setTimeout(() => {
      setGActive([]);
      if (gCfgRef.current.loop) listenGSong();
      else { setGPlayState('idle'); setGPos(-1); }
    }, total * 1000 + 500));
  }, [ensureCtx, hitGuitar, stopGuitar]);

  const startGLearn = useCallback(() => {
    stopGuitar();
    ensureCtx();
    const song = GUITAR_SONGS[gCfgRef.current.songIdx];
    gLearnRef.current = {
      active: true, idx: 0, remaining: [...(song.hits[0]?.notes ?? [])],
      lastAt: 0, lastStart: song.hits[0]?.start ?? 0,
    };
    setGMode('song');
    setScore(0); setCombo(0); setErrors(0); setGFeedback('');
    setGPos(0);
    setGPlayState('learn');
  }, [ensureCtx, stopGuitar]);
  startGLearnRef.current = startGLearn;

  const selectGSong = (i: number) => {
    stopGuitar();
    const song = GUITAR_SONGS[i];
    setGSongIdx(i);
    gCfgRef.current = { ...gCfgRef.current, songIdx: i };
    setGMode('song');
    setGPlayState('idle');
    setGPos(-1);
    setGFeedback('');
    setBpm(song.bpm);
    if (gTuning !== 'standard') {
      setGTuning('standard');
      setGFrets([0, 2, 2, 0, 0, 0]);
      setGChord('Em');
    }
    applyGPreset(song.preset);
  };

  const setGuitarType = (id: GuitarTypeId) => {
    ensureCtx();
    setGType(id);
    gCfgRef.current = { ...gCfgRef.current, type: id };
    const pickups = guitarTypeOf(id).pickups;
    setGPickup(pickups.length - 1);
    if (id === 'seven' && gTuning !== 'seven') {
      setGTuning('seven');
      const frets = adaptChordFrets(GUITAR_CHORDS.find((c) => c.name === gChord)?.frets ?? [0, 2, 2, 0, 0, 0], 7);
      setGFrets(frets);
    } else if (id === 'bass' && gTuning !== 'bass') {
      setGTuning('bass');
      setGFrets([0, 2, 2, 0]);
    } else if (id !== 'seven' && id !== 'bass' && (gTuning === 'seven' || gTuning === 'bass')) {
      setGTuning('standard');
      const frets = adaptChordFrets(GUITAR_CHORDS.find((c) => c.name === gChord)?.frets ?? [0, 2, 2, 0, 0, 0], 6);
      setGFrets(frets);
    }
    window.setTimeout(() => hitGuitar(gCfgRef.current.open.length - 1, 0, 0.85, { user: false }), 40);
  };

  const setGuitarTuning = (id: GuitarTuningId) => {
    ensureCtx();
    setGTuning(id);
    const count = guitarTuningOf(id).open.length;
    const frets = adaptChordFrets(GUITAR_CHORDS.find((c) => c.name === gChord)?.frets ?? [0, 2, 2, 0, 0, 0], count);
    setGFrets(frets);
    gCfgRef.current = { ...gCfgRef.current, tuning: id, open: guitarTuningOf(id).open as unknown as number[], frets };
    setGFeedback(`Stimmung: ${guitarTuningOf(id).label} (${(guitarTuningOf(id).open as unknown as number[]).map((o) => NOTE_NAMES[o % 12]).join('-')}).`);
    window.setTimeout(() => {
      (guitarTuningOf(id).open as unknown as number[]).forEach((_, s) => {
        window.setTimeout(() => hitGuitar(s, 0, 0.8, { user: false }), s * 110);
      });
    }, 40);
  };

  const playTunerString = (s: number) => {
    ensureCtx();
    setGTunerString(s);
    hitGuitar(s, 0, 0.9, { user: false });
    window.setTimeout(() => setGTunerString(null), 2400);
  };

  const diveBomb = () => {
    ensureCtx();
    if (!gVoicesRef.current.size) {
      const open = gCfgRef.current.open;
      hitGuitar(open.length - 1, 12, 0.95, { user: false });
    }
    const start = performance.now();
    const step = () => {
      const p = Math.min(1, (performance.now() - start) / 1100);
      const cents = -1200 * Math.sin(p * Math.PI * 0.62);
      gVoicesRef.current.forEach((v) => v.setWhammy(cents));
      setGWhammy(Math.round(cents));
      if (p < 1) requestAnimationFrame(step);
      else { gVoicesRef.current.forEach((v) => v.setWhammy(0)); setGWhammy(0); }
    };
    requestAnimationFrame(step);
    setGFeedback('Dive Bomb! Whammy-Bar runter und wieder hoch.');
  };

  const toggleFeedback = () => {
    const ctx = ensureCtx();
    if (gFeedbackOscRef.current) {
      gFeedbackOscRef.current.stop();
      gFeedbackOscRef.current = null;
      setGFeedback('Feedback gestoppt.');
      return;
    }
    if (gGain < 55) {
      setGFeedback('Für Feedback Gain über 55 drehen (Lead/Metal-Amp) und Ton halten.');
      return;
    }
    const bus = ensureGuitarBus();
    const lastMidi = gLiveRef.current.length
      ? gLiveRef.current[gLiveRef.current.length - 1].notes[0].midi
      : gCfgRef.current.open[gCfgRef.current.open.length - 1] + 12;
    const osc = ctx.createOscillator(); osc.type = 'sine';
    osc.frequency.value = freq(lastMidi + 12);
    const osc2 = ctx.createOscillator(); osc2.type = 'triangle';
    osc2.frequency.value = freq(lastMidi + 19);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.16, ctx.currentTime + 1.6);
    const g2 = ctx.createGain(); g2.gain.value = 0.35;
    osc.connect(g); osc2.connect(g2); g2.connect(g); g.connect(bus);
    osc.start(); osc2.start();
    gFeedbackOscRef.current = {
      stop: () => {
        try {
          g.gain.cancelScheduledValues(ctx.currentTime);
          g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), ctx.currentTime);
          g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.3);
          osc.stop(ctx.currentTime + 0.4); osc2.stop(ctx.currentTime + 0.4);
        } catch { /* noop */ }
      },
    };
    setGFeedback(`Feedback hält ${noteName(lastMidi + 12)} – nochmal drücken zum Stoppen.`);
  };

  const pickSlide = () => {
    const ctx = ensureCtx();
    const bus = ensureGuitarBus();
    const src = ctx.createBufferSource(); src.buffer = noiseBuffer(ctx); src.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 6;
    bp.frequency.setValueAtTime(700, ctx.currentTime);
    bp.frequency.exponentialRampToValueAtTime(5200, ctx.currentTime + 0.55);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.22, ctx.currentTime + 0.3);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.62);
    src.connect(bp); bp.connect(g); g.connect(bus);
    src.start(); src.stop(ctx.currentTime + 0.7);
    const open = gCfgRef.current.open;
    window.setTimeout(() => hitGuitar(open.length - 1, 12, 0.95), 560);
    setGFeedback('Pick-Slide über die umwickelten Saiten!');
  };

  /* Looper-Pedal */
  const looperPlayCycle = useCallback(() => {
    const looper = gLooperRef.current;
    looper.cycleStart = performance.now() / 1000;
    looper.events.forEach((ev) => {
      gTimersRef.current.push(window.setTimeout(
        () => hitGuitar(ev.s, ev.fret, ev.vel, { tech: ev.tech, user: false, loopPlayback: true }),
        ev.t * 1000));
    });
  }, [hitGuitar]);

  const looperButton = () => {
    ensureCtx();
    const looper = gLooperRef.current;
    const secPerBeat = 60 / stateRef.current.bpm;
    if (looper.state === 'idle') {
      looper.events = [];
      looper.dur = gLoopBars * 4 * secPerBeat;
      looper.startAt = performance.now() / 1000;
      looper.state = 'rec';
      setGLooperState('rec');
      setGFeedback(`Looper nimmt ${gLoopBars} Takt(e) auf – Riff spielen!`);
      looper.timeout = window.setTimeout(() => {
        looper.state = 'play';
        setGLooperState('play');
        setGFeedback('Loop läuft – darüber solo spielen oder Overdub drücken.');
        looperPlayCycle();
        looper.timer = window.setInterval(looperPlayCycle, looper.dur * 1000);
      }, looper.dur * 1000);
    } else if (looper.state === 'rec') {
      if (looper.timeout) window.clearTimeout(looper.timeout);
      looper.dur = Math.max(0.5, performance.now() / 1000 - looper.startAt);
      looper.state = 'play';
      setGLooperState('play');
      looperPlayCycle();
      looper.timer = window.setInterval(looperPlayCycle, looper.dur * 1000);
    } else if (looper.state === 'play') {
      looper.state = 'overdub';
      setGLooperState('overdub');
      setGFeedback('Overdub: neue Schicht wird in den Loop aufgenommen.');
    } else {
      looper.state = 'play';
      setGLooperState('play');
      setGFeedback('Overdub fertig – Loop spielt weiter.');
    }
  };
  const looperStop = () => {
    const looper = gLooperRef.current;
    if (looper.timer) window.clearInterval(looper.timer);
    if (looper.timeout) window.clearTimeout(looper.timeout);
    looper.timer = null; looper.timeout = null;
    looper.state = 'idle';
    setGLooperState('idle');
    setGFeedback('Looper gestoppt (Loop bleibt gespeichert, Pedal startet neu).');
  };
  const looperClear = () => {
    looperStop();
    gLooperRef.current.events = [];
    setGFeedback('Loop gelöscht.');
  };

  /* Backing-Tracks */
  useEffect(() => {
    if (gBacking === 'aus' || view !== 'guitar') return;
    const ctx = ensureCtx();
    let beat = 0;
    const rootMidi = 28 + ((gKeyPc - 4 + 12) % 12) + (gKeyPc < 4 ? 12 : 0);
    const bluesBars = [0, 5, 0, 0, 5, 5, 0, 0, 7, 5, 0, 7];
    const playBeat = () => {
      const inBar = beat % 4;
      const bar = Math.floor(beat / 4);
      const secPerBeat = 60 / stateRef.current.bpm;
      const kit = kitRef.current; const mix = mixerRef.current; const tun = tuningRef.current;
      const dest = masterRef.current!.input;
      if (gBacking === 'rock') {
        if (inBar === 0 || inBar === 2) playKitSound(ctx, dest, 'kick', 1, ctx.currentTime, kit, mix, tun);
        if (inBar === 1 || inBar === 3) playKitSound(ctx, dest, 'snare', 0.95, ctx.currentTime, kit, mix, tun);
        playKitSound(ctx, dest, 'hihat', inBar % 2 ? 0.55 : 0.75, ctx.currentTime, kit, mix, tun);
        window.setTimeout(() => playKitSound(ctx, dest, 'hihat', 0.45, ctx.currentTime, kit, mix, tun), secPerBeat * 500);
        const bassNotes = [0, 0, 7, 10];
        startTone(ctx, dest, rootMidi + bassNotes[inBar], 0.85, 'Synth', ctx.currentTime, secPerBeat * 0.9);
      } else if (gBacking === 'blues') {
        const chordRoot = rootMidi + bluesBars[bar % 12];
        playKitSound(ctx, dest, 'ride', inBar % 2 ? 0.6 : 0.85, ctx.currentTime, kit, mix, tun);
        window.setTimeout(() => playKitSound(ctx, dest, 'ride', 0.45, ctx.currentTime, kit, mix, tun), secPerBeat * 667);
        if (inBar === 1 || inBar === 3) playKitSound(ctx, dest, 'pedal', 0.7, ctx.currentTime, kit, mix, tun);
        const walk = [0, 4, 7, 9][inBar];
        startTone(ctx, dest, chordRoot + walk, 0.8, 'E-Piano', ctx.currentTime, secPerBeat * 0.92);
        if (inBar === 0) [16, 19, 22].forEach((iv) => startTone(ctx, dest, chordRoot + iv, 0.3, 'Grand Piano', ctx.currentTime, secPerBeat * 1.8));
      } else if (gBacking === 'metal') {
        for (let i = 0; i < 2; i++) {
          window.setTimeout(() => playKitSound(ctx, dest, 'kick', 0.95, ctx.currentTime, kit, mix, tun), i * secPerBeat * 500);
        }
        if (inBar === 1 || inBar === 3) playKitSound(ctx, dest, 'snare', 1, ctx.currentTime, kit, mix, tun);
        playKitSound(ctx, dest, 'china', 0.5, ctx.currentTime, kit, mix, tun);
        startTone(ctx, dest, rootMidi, 0.9, 'Synth', ctx.currentTime, secPerBeat * 0.45);
        window.setTimeout(() => startTone(ctx, dest, rootMidi, 0.85, 'Synth', ctx.currentTime, secPerBeat * 0.45), secPerBeat * 500);
      } else if (gBacking === 'funk') {
        playKitSound(ctx, dest, 'hihat', 0.8, ctx.currentTime, kit, mix, tun);
        window.setTimeout(() => playKitSound(ctx, dest, 'hihat', 0.5, ctx.currentTime, kit, mix, tun), secPerBeat * 250);
        window.setTimeout(() => playKitSound(ctx, dest, 'hihat', 0.65, ctx.currentTime, kit, mix, tun), secPerBeat * 500);
        window.setTimeout(() => playKitSound(ctx, dest, 'hihat', 0.5, ctx.currentTime, kit, mix, tun), secPerBeat * 750);
        if (inBar === 0) playKitSound(ctx, dest, 'kick', 1, ctx.currentTime, kit, mix, tun);
        if (inBar === 2) window.setTimeout(() => playKitSound(ctx, dest, 'kick', 0.9, ctx.currentTime, kit, mix, tun), secPerBeat * 500);
        if (inBar === 1 || inBar === 3) playKitSound(ctx, dest, 'snare', 0.95, ctx.currentTime, kit, mix, tun);
        const funkBass = [0, -1, 12, 10][inBar];
        if (funkBass >= 0) startTone(ctx, dest, rootMidi + funkBass, 0.9, 'Synth', ctx.currentTime, secPerBeat * 0.6);
      } else {
        const prog = [[0, 4, 7, 11], [9, 12, 16, 19], [5, 9, 12, 16], [7, 11, 14, 17]];
        const chord = prog[bar % 4];
        startTone(ctx, dest, rootMidi + 12 + chord[inBar], 0.55, 'Grand Piano', ctx.currentTime, secPerBeat * 1.6);
        if (inBar === 0) startTone(ctx, dest, rootMidi + chord[0], 0.7, 'E-Piano', ctx.currentTime, secPerBeat * 3.6);
        if (inBar === 0 || inBar === 2) playKitSound(ctx, dest, 'kick', 0.5, ctx.currentTime, kit, mix, tun);
        playKitSound(ctx, dest, 'shaker', 0.35, ctx.currentTime, kit, mix, tun);
      }
      beat++;
    };
    playBeat();
    const timer = window.setInterval(playBeat, (60 / bpm) * 1000);
    return () => window.clearInterval(timer);
  }, [gBacking, view, bpm, gKeyPc, ensureCtx]);

  useEffect(() => {
    if (view !== 'guitar') {
      stopGuitar();
      setGPlayState((s) => (s === 'listen' || s === 'learn' ? 'idle' : s));
      setGBacking('aus');
    }
  }, [view, stopGuitar]);

  /* ---------- Fills, Roll, Blast ---------- */
  const scheduleHits = useCallback((hits: { piece: PieceId; at16: number; vel: number }[]) => {
    ensureCtx();
    const secPer16 = 60 / stateRef.current.bpm / 4;
    hits.forEach((h) => {
      window.setTimeout(() => hitPiece(h.piece, h.vel), h.at16 * secPer16 * 1000);
    });
  }, [ensureCtx, hitPiece]);

  const playFill = (level: 'leicht' | 'mittel' | 'krass') => {
    if (level === 'leicht') {
      scheduleHits([
        { piece: 'snare', at16: 0, vel: 0.7 }, { piece: 'snare', at16: 1, vel: 0.8 },
        { piece: 'snare', at16: 2, vel: 0.9 }, { piece: 'snare', at16: 3, vel: 1 },
        { piece: 'crash1', at16: 4, vel: 1 }, { piece: 'kick', at16: 4, vel: 1 },
      ]);
    } else if (level === 'mittel') {
      const seq: PieceId[] = ['tom1', 'tom1', 'tom2', 'tom2', 'floor', 'floor', 'snare', 'snare'];
      scheduleHits([
        ...seq.map((piece, i) => ({ piece, at16: i, vel: 0.75 + i * 0.035 })),
        { piece: 'crash1', at16: 8, vel: 1 }, { piece: 'kick', at16: 8, vel: 1 },
      ]);
    } else {
      const seq: PieceId[] = ['snare', 'snare', 'tom1', 'tom1', 'snare', 'tom2', 'tom2', 'floor',
        'snare', 'snare', 'tom1', 'tom2', 'floor', 'floor', 'rim', 'snare'];
      scheduleHits([
        ...seq.map((piece, i) => ({ piece, at16: i, vel: 0.7 + i * 0.02 })),
        { piece: 'kick', at16: 0, vel: 0.9 }, { piece: 'kick', at16: 6, vel: 0.9 },
        { piece: 'kick', at16: 10, vel: 0.95 }, { piece: 'kick', at16: 14, vel: 1 },
        { piece: 'crash1', at16: 16, vel: 1 }, { piece: 'china', at16: 16, vel: 0.9 },
        { piece: 'kick', at16: 16, vel: 1 },
      ]);
    }
  };

  const playRoll = () => {
    ensureCtx();
    let t = 0;
    for (let i = 0; i < 28; i++) {
      const at = t;
      const vel = 0.35 + (i / 27) * 0.65;
      window.setTimeout(() => hitPiece('snare', vel), at);
      t += 150 - i * 3.8;
    }
    window.setTimeout(() => { hitPiece('crash1', 1); hitPiece('kick', 1); }, t + 60);
  };

  const playBlast = () => {
    const hits: { piece: PieceId; at16: number; vel: number }[] = [];
    for (let i = 0; i < 16; i++) {
      hits.push({ piece: i % 2 === 0 ? 'kick' : 'snare', at16: i, vel: 0.95 });
      if (i % 2 === 0) hits.push({ piece: 'china', at16: i, vel: 0.8 });
    }
    hits.push({ piece: 'crash1', at16: 16, vel: 1 }, { piece: 'kick', at16: 16, vel: 1 });
    scheduleHits(hits);
  };

  /* ---------- Aufnahme / Playback ---------- */
  const sheetAsEvents = useCallback((): RecEvent[] => {
    const secPerBeat = 60 / stateRef.current.bpm;
    if (viewRef.current === 'drums') {
      return drumNotesRef.current.map((n) => ({
        t: n.start * secPerBeat, type: 'drum' as const, pad: PIECES[n.piece].label,
        piece: n.piece, kit: kitRef.current, dur: 0.2, vel: n.vel,
      }));
    }
    if (viewRef.current === 'violin') {
      return vLiveRef.current.map((n) => ({
        t: n.start * secPerBeat, type: 'violin' as const, midi: n.midi,
        dur: n.dur * secPerBeat, vel: V_DYNAMICS[vCfgRef.current.dyn].vel,
        technique: vCfgRef.current.technique, variant: vCfgRef.current.variant, stringIdx: n.stringIdx,
      }));
    }
    if (viewRef.current === 'sax') {
      return saxLiveRef.current.map((n) => ({
        t: n.start * secPerBeat, type: 'sax' as const, midi: n.midi,
        dur: n.dur * secPerBeat, vel: V_DYNAMICS[saxCfgRef.current.dyn].vel,
        technique: saxCfgRef.current.technique, saxType: saxCfgRef.current.type,
        mouthpiece: saxCfgRef.current.mouthpiece,
      }));
    }
    if (viewRef.current === 'blech') {
      const cfg = blechCfgRef.current;
      return blechLiveRef.current.map((n) => ({
        t: n.start * secPerBeat, type: 'blech' as const, zone: n.zone, midi: n.midi,
        dur: n.dur * secPerBeat, vel: n.vel, blechType: cfg.type, stick: cfg.stick,
        filling: cfg.filling, hand: n.hand,
      }));
    }
    if (viewRef.current === 'trumpet') {
      return trumpetLiveRef.current.map((n) => ({
        t: n.start * secPerBeat, type: 'trumpet' as const, midi: n.midi,
        dur: Math.max(0.3, n.dur * secPerBeat), vel: 0.9, valves: n.valves,
      }));
    }
    if (viewRef.current === 'bass') {
      return bassLiveRef.current.flatMap((n) => n.notes.map((nn) => ({
        t: n.start * secPerBeat, type: 'bass' as const, midi: nn.midi,
        gString: nn.s, gFret: nn.fret, dur: Math.max(0.3, n.dur * secPerBeat), vel: 0.92,
        technique: n.tech,
      })));
    }
    if (viewRef.current === 'flute') {
      return fluteLiveRef.current.map((n) => ({
        t: n.start * secPerBeat, type: 'flute' as const, midi: n.midi,
        dur: Math.max(0.3, n.dur * secPerBeat), vel: 0.9, technique: n.tech, fluteType: n.typeId,
      }));
    }
    if (viewRef.current === 'guitar') {
      const cfg = gCfgRef.current;
      return gLiveRef.current.flatMap((n) => n.notes.map((nn) => ({
        t: n.start * secPerBeat, type: 'guitar' as const, midi: nn.midi,
        gString: nn.s, gFret: nn.fret, dur: Math.max(0.3, n.dur * secPerBeat), vel: 0.9,
        technique: n.tech, guitarType: cfg.type, amp: cfg.amp,
      })));
    }
    if (viewRef.current === 'tongue') {
      const cfg = tongueCfgRef.current;
      const rootMidi = TONGUE_ROOTS.find((r) => r.label === cfg.root)?.midi ?? 60;
      return tongueLiveRef.current.flatMap((n) => {
        const degs = n.kind === 'note' ? (n.degs ?? [n.tongue ?? 0]) : [null];
        return degs.map((d) => ({
          t: n.start * secPerBeat, type: 'tongue' as const,
          midi: d !== null ? tongueMidiOf(rootMidi, cfg.scale, d) : n.midi,
          tongue: d ?? undefined, zone: n.kind, dur: n.dur * secPerBeat,
          vel: V_DYNAMICS[cfg.dyn].vel, technique: cfg.technique,
          variant: cfg.variant, scale: cfg.scale, rootMidi,
        }));
      });
    }
    return liveRef.current.map((n) => ({
      t: n.start * secPerBeat, type: 'note' as const, midi: n.midi,
      dur: n.dur * secPerBeat, vel: 0.9, instrument: stateRef.current.instrument,
    }));
  }, []);

  const stopPlayback = useCallback(() => {
    playbackTimersRef.current.forEach((t) => window.clearTimeout(t));
    playbackTimersRef.current = [];
    if (progressTimerRef.current) window.clearInterval(progressTimerRef.current);
    progressTimerRef.current = null;
    setPlayingBack(false);
    setProgress(0);
  }, []);

  const startPlayback = useCallback((overdub = false) => {
    const ctx = ensureCtx();
    stopPlayback();
    const evs = eventsRef.current.length ? [...eventsRef.current] : sheetAsEvents();
    if (!evs.length) { setApiMsg('Noch nichts aufgenommen – spiele etwas oder nimm auf.'); return; }
    const dur = Math.max(...evs.map((e) => e.t + e.dur)) + 0.3;
    playbackDurRef.current = dur;
    playbackStartRef.current = ctx.currentTime;
    setPlayingBack(true);
    evs.forEach((ev) => {
      playbackTimersRef.current.push(window.setTimeout(() => {
        if (ev.type === 'note' && ev.midi !== undefined) {
          startTone(ctx, masterRef.current!.input, ev.midi, ev.vel,
            (ev.instrument as Instrument) || stateRef.current.instrument, ctx.currentTime, ev.dur);
          flashNote(ev.midi, Math.min(600, ev.dur * 900));
        } else if (ev.type === 'violin' && ev.midi !== undefined) {
          const cfg = vCfgRef.current;
          startViolinTone(ctx, masterRef.current!.input, ev.midi, ev.vel, {
            technique: (ev.technique as VTechnique) || cfg.technique,
            variant: (ev.variant as VVariant) || cfg.variant,
            vibratoDepth: cfg.vibDepth, vibratoRate: cfg.vibRate,
            brightness: cfg.bowPressure, cents: ev.cents ?? 0,
          }, ctx.currentTime, ev.dur);
          const bp = ev.stringIdx !== undefined
            ? { stringIdx: ev.stringIdx, pos: Math.max(0, ev.midi - V_STRINGS[ev.stringIdx].midi) }
            : bestStringPos(ev.midi);
          setVActive([{ stringIdx: bp.stringIdx, pos: bp.pos, midi: ev.midi }]);
          setLastNote(noteName(ev.midi));
          window.setTimeout(() => setVActive([]), Math.min(900, ev.dur * 900));
        } else if (ev.type === 'sax' && ev.midi !== undefined) {
          const cfg = saxCfgRef.current;
          const typeId = ev.saxType || cfg.type;
          startSaxTone(ctx, masterRef.current!.input, ev.midi + saxTypeOf(typeId).transpose, ev.vel, {
            saxType: typeId, mouthpiece: ev.mouthpiece || cfg.mouthpiece,
            technique: (ev.technique as SaxTechnique) || cfg.technique,
            breathiness: cfg.breathiness, brightness: cfg.bright, vibratoDepth: cfg.vib,
          }, ctx.currentTime, ev.dur);
          saxCurrentRef.current = ev.midi;
          setSaxKeys(saxFingering(ev.midi));
          setLastNote(noteName(ev.midi));
          setSaxBlowing(true);
          window.setTimeout(() => setSaxBlowing(false), Math.min(900, ev.dur * 900));
        } else if (ev.type === 'blech' && ev.zone) {
          const cfg = blechCfgRef.current;
          playBlechSound(ctx, masterRef.current!.input, ev.zone as BlechZone, ev.vel, ctx.currentTime, {
            typeId: ev.blechType || cfg.type, stick: ev.stick || cfg.stick, rattle: cfg.rattle,
            tension: cfg.tension, damping: cfg.damping, filling: ev.filling || cfg.filling,
            midi: ev.midi, technique: ev.technique,
          });
          setBlechFx((h) => ({ ...h, [ev.zone as BlechZone]: (h[ev.zone as BlechZone] ?? 0) + 1 }));
          setBlechLastZone(BLECH_ZONES[ev.zone as BlechZone].label);
          if (ev.hand === 'L' || ev.hand === 'R') setStickFx((s) => ({ ...s, [ev.hand as 'L' | 'R']: s[ev.hand as 'L' | 'R'] + 1 }));
        } else if (ev.type === 'tongue' && ev.midi !== undefined) {
          const cfg = tongueCfgRef.current;
          const stopFn = playTongueSound(ctx, masterRef.current!.input, ev.midi, ev.vel, ctx.currentTime, {
            variant: ev.variant || cfg.variant, technique: ev.technique || cfg.technique,
            sustainSec: 0.6 + (cfg.sustain / 100) * 7, brightness: cfg.bright,
            hardness: cfg.hardness, room: cfg.room, kind: ev.zone,
          });
          const key = ev.tongue !== undefined ? `t${ev.tongue}` : (ev.zone ?? 'bass');
          tongueVoicesRef.current.set(key, [...(tongueVoicesRef.current.get(key) ?? []).slice(-3), stopFn]);
          setTongueFx((h) => ({ ...h, [key]: (h[key] ?? 0) + 1 }));
          setTongueLast(ev.tongue !== undefined ? `Zunge ${ev.tongue + 1} · ${noteName(ev.midi)}` : `Bass ${noteName(ev.midi)}`);
          if (ev.tongue !== undefined) {
            const n = tongueScaleOf(ev.scale || cfg.scale).intervals.length;
            const pos = tongueXY(ev.tongue, n);
            tongueSideRef.current = tongueSideRef.current === 'L' ? 'R' : 'L';
            setMalletFx((m) => ({ x: pos.x, y: pos.y, n: m.n + 1, side: tongueSideRef.current }));
          }
        } else if (ev.type === 'guitar' && ev.midi !== undefined) {
          const cfg = gCfgRef.current;
          const pickups = guitarTypeOf(ev.guitarType || cfg.type).pickups;
          const voice = playGuitarNote(ctx, ensureGuitarBus(), ev.midi, ev.vel, ctx.currentTime, {
            typeId: ev.guitarType || cfg.type,
            pickupPos: pickups.length > 1 ? Math.min(cfg.pickup, pickups.length - 1) / (pickups.length - 1) : 0.5,
            volKnob: cfg.vol, toneKnob: cfg.tone, tech: ev.technique, dur: Math.max(0.4, ev.dur),
          });
          if (ev.gString !== undefined) {
            gVoicesRef.current.set(ev.gString, voice);
            setGStringFx((h) => ({ ...h, [ev.gString as number]: (h[ev.gString as number] ?? 0) + 1 }));
            setGActive([{ s: ev.gString, fret: ev.gFret ?? 0 }]);
            window.setTimeout(() => setGActive([]), 800);
          }
          setGLast(`${noteName(ev.midi)}${ev.technique ? ` · ${ev.technique}` : ''}`);
          setLastNote(noteName(ev.midi));
        } else if (ev.type === 'bass' && ev.midi !== undefined) {
          playBassNote(ctx, masterRef.current!.input, ev.midi, ev.vel, ctx.currentTime, {
            typeId: ev.bassType || 'jazz', tech: ev.technique, dur: Math.max(0.35, ev.dur), simple: true,
          });
          setLastNote(noteName(ev.midi));
        } else if (ev.type === 'trumpet' && ev.midi !== undefined) {
          const tType = ev.trumpetType || 'bb';
          startTrumpetTone(ctx, masterRef.current!.input, ev.midi + trumpetTypeOf(tType).transpose, ev.vel, {
            typeId: tType, mute: ev.mute || 'offen', brightness: 58, breathAmt: 34, vibratoDepth: 16, hand: 0.65,
          }, ctx.currentTime, Math.max(0.25, ev.dur));
          setLastNote(noteName(ev.midi));
        } else if (ev.type === 'flute' && ev.midi !== undefined) {
          startFluteTone(ctx, masterRef.current!.input, ev.midi, ev.vel, {
            typeId: ev.fluteType || 'silber', breathiness: 35, brightness: 55, vibratoDepth: 12,
            technique: ev.technique === 'Whistle Tones' ? 'Normal' : (ev.technique as string) || 'Normal',
            whistle: ev.technique === 'Whistle Tones',
          }, ctx.currentTime, Math.max(0.3, ev.dur));
          setLastNote(noteName(ev.midi));
        } else if (ev.type === 'harp' && ev.midi !== undefined) {
          playHarpTone(ctx, masterRef.current!.input, ev.midi, ev.vel, ctx.currentTime);
          setLastNote(noteName(ev.midi));
        } else if (ev.type === 'xylo' && ev.midi !== undefined) {
          playXyloTone(ctx, masterRef.current!.input, ev.midi, ev.vel, ctx.currentTime, ev.variant || 'xylophon', true);
          setLastNote(noteName(ev.midi));
        } else if (ev.type === 'drum' && ev.piece) {
          playKitSound(ctx, masterRef.current!.input, ev.piece as PieceId, ev.vel, ctx.currentTime,
            (ev.kit as KitName) || kitRef.current, mixerRef.current, tuningRef.current);
          flashPiece(ev.piece as PieceId);
        } else if (ev.type === 'drum' && ev.pad) {
          playDrumSound(ctx, masterRef.current!.input, ev.pad, ev.vel, ctx.currentTime, ev.bank || 'A');
          setHitPad(ev.pad + (ev.bank || 'A'));
          window.setTimeout(() => setHitPad(null), 180);
        }
      }, ev.t * 1000));
    });
    progressTimerRef.current = window.setInterval(() => {
      const p = (ctx.currentTime - playbackStartRef.current) / playbackDurRef.current;
      setProgress(Math.min(1, p));
    }, 60);
    playbackTimersRef.current.push(window.setTimeout(() => {
      if (stateRef.current.loop && !overdub) startPlayback();
      else { stopPlayback(); if (overdub) { recordingRef.current = false; setRecording(false); } }
    }, dur * 1000));
    if (overdub) {
      recStartRef.current = playbackStartRef.current;
      recordingRef.current = true;
      setRecording(true);
    }
  }, [ensureCtx, flashNote, flashPiece, sheetAsEvents, stopPlayback]);

  const toggleRecord = () => {
    const ctx = ensureCtx();
    if (recording || counting > 0) {
      countTimersRef.current.forEach((t) => window.clearTimeout(t));
      countTimersRef.current = [];
      setCounting(0);
      recordingRef.current = false;
      setRecording(false);
      return;
    }
    const begin = () => {
      recStartRef.current = ctx.currentTime;
      recordingRef.current = true;
      setRecording(true);
      setCounting(0);
      setApiMsg('');
    };
    if (countIn) {
      const secPerBeat = 60 / stateRef.current.bpm;
      for (let i = 0; i < 4; i++) {
        countTimersRef.current.push(window.setTimeout(() => {
          setCounting(4 - i);
          const o = ctx.createOscillator(); o.type = 'sine';
          o.frequency.value = i === 0 ? 1568 : 1046;
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.3, ctx.currentTime);
          g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.09);
          o.connect(g); g.connect(masterRef.current!.input);
          o.start(); o.stop(ctx.currentTime + 0.11);
        }, i * secPerBeat * 1000));
      }
      countTimersRef.current.push(window.setTimeout(begin, 4 * secPerBeat * 1000));
    } else begin();
  };

  const clearAll = () => {
    stopPlayback();
    eventsRef.current = [];
    setEventCount(0);
    liveRef.current = [];
    setLiveNotes([]);
    cursorBeatRef.current = 0;
    drumNotesRef.current = [];
    setDrumNotes([]);
    drumAnchorRef.current = null;
    vLiveRef.current = [];
    setVLiveNotes([]);
    vCursorRef.current = 0;
    saxLiveRef.current = [];
    setSaxLiveNotes([]);
    saxCursorRef.current = 0;
    blechLiveRef.current = [];
    setBlechLiveNotes([]);
    blechAnchorRef.current = null;
    tongueLiveRef.current = [];
    setTongueLiveNotes([]);
    tongueAnchorRef.current = null;
    gLiveRef.current = [];
    setGLiveNotes([]);
    gAnchorRef.current = null;
    bassLiveRef.current = [];
    fluteLiveRef.current = [];
    trumpetLiveRef.current = [];
    setTrumpetClearNonce((n) => n + 1);
    setBassClearNonce((n) => n + 1);
    setTubesClearNonce((n) => n + 1);
    setFluteClearNonce((n) => n + 1);
    setProgress(0);
    setApiMsg('Aufnahme und Notenblatt gelöscht.');
  };

  const download = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename; a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 2000);
  };

  const exportJSON = () => {
    const data = {
      titel: recName || 'Studio-Aufnahme', bpm, instrument, kit,
      geige: { technik: vTechnique, variante: vVariant },
      saxophon: { typ: saxType, mundstueck: saxMouthpiece, technik: saxTechnique },
      blechtrommel: { typ: blechType, stick: blechStick, fuellung: blechFilling, schepper: blechRattle, fellSpannung: blechTension, daempfung: blechDamping },
      tongueDrum: { skala: tongueScale, grundton: tongueRoot, variante: tongueVariant, technik: tongueTechnique, raum: tongueRoom, sustain: tongueSustain },
      eGitarre: { typ: gType, farbe: gColor, stimmung: gTuning, pickup: guitarTypeOf(gType).pickups[gPickup], amp: gAmp, gain: gGain, eq: gEq, effekte: gFx, akkord: gChord },
      events: eventsRef.current, notenblatt: liveRef.current, drumNotenblatt: drumNotesRef.current,
      geigenNotenblatt: vLiveRef.current, saxNotenblatt: saxLiveRef.current, blechNotenblatt: blechLiveRef.current,
      tongueNotenblatt: tongueLiveRef.current, gitarrenTab: gLiveRef.current, bassTab: bassLiveRef.current,
    };
    download(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), 'aufnahme.json');
  };

  const exportWAV = async () => {
    const evs = eventsRef.current.length ? eventsRef.current : sheetAsEvents();
    if (!evs.length) { setApiMsg('Nichts zum Exportieren – erst etwas spielen.'); return; }
    const dur = Math.max(...evs.map((e) => e.t + e.dur)) + 1;
    const off = new OfflineAudioContext(2, Math.ceil(44100 * dur), 44100);
    const master = off.createGain(); master.gain.value = 0.85; master.connect(off.destination);
    evs.forEach((ev) => {
      if (ev.type === 'note' && ev.midi !== undefined) {
        startTone(off, master, ev.midi, ev.vel, (ev.instrument as Instrument) || instrument, ev.t, ev.dur);
      } else if (ev.type === 'violin' && ev.midi !== undefined) {
        startViolinTone(off, master, ev.midi, ev.vel, {
          technique: (ev.technique as VTechnique) || vTechnique,
          variant: (ev.variant as VVariant) || vVariant,
          vibratoDepth: vibDepth, vibratoRate: vibRate, brightness: bowPressure, cents: ev.cents ?? 0,
        }, ev.t, ev.dur);
      } else if (ev.type === 'sax' && ev.midi !== undefined) {
        const typeId = ev.saxType || saxType;
        startSaxTone(off, master, ev.midi + saxTypeOf(typeId).transpose, ev.vel, {
          saxType: typeId, mouthpiece: ev.mouthpiece || saxMouthpiece,
          technique: (ev.technique as SaxTechnique) || saxTechnique,
          breathiness: saxBreathiness, brightness: saxBright, vibratoDepth: saxVib,
        }, ev.t, ev.dur);
      } else if (ev.type === 'blech' && ev.zone) {
        playBlechSound(off, master, ev.zone as BlechZone, ev.vel, ev.t, {
          typeId: ev.blechType || blechType, stick: ev.stick || blechStick, rattle: blechRattle,
          tension: blechTension, damping: blechDamping, filling: ev.filling || blechFilling,
          midi: ev.midi, technique: ev.technique,
        });
      } else if (ev.type === 'tongue' && ev.midi !== undefined) {
        playTongueSound(off, master, ev.midi, ev.vel, ev.t, {
          variant: ev.variant || tongueVariant, technique: ev.technique || tongueTechnique,
          sustainSec: 0.6 + (tongueSustain / 100) * 7, brightness: tongueBright,
          hardness: tongueHardness, room: tongueRoom, kind: ev.zone,
        });
      } else if (ev.type === 'guitar' && ev.midi !== undefined) {
        playGuitarNote(off, master, ev.midi, ev.vel, ev.t, {
          typeId: ev.guitarType || gType, pickupPos: 0.75, volKnob: gVolKnob, toneKnob: gToneKnob,
          tech: ev.technique, dur: Math.max(0.4, ev.dur),
          simple: {
            drive: Math.min(100, gGain * 0.72 + (gFx.distOn ? gFx.dist * 0.55 : 0)),
            bass: gEq.bass, mid: gEq.mid, treble: gEq.treble, presence: gEq.presence,
          },
        });
      } else if (ev.type === 'trumpet' && ev.midi !== undefined) {
        const tType = ev.trumpetType || 'bb';
        startTrumpetTone(off, master, ev.midi + trumpetTypeOf(tType).transpose, ev.vel, {
          typeId: tType, mute: ev.mute || 'offen', brightness: 58, breathAmt: 34, vibratoDepth: 16, hand: 0.65,
        }, ev.t, Math.max(0.25, ev.dur));
      } else if (ev.type === 'drum' && ev.piece) {
        playKitSound(off, master, ev.piece as PieceId, ev.vel, ev.t,
          (ev.kit as KitName) || kit, mixer, tuning);
      } else if (ev.type === 'drum' && ev.pad) {
        playDrumSound(off, master, ev.pad, ev.vel, ev.t, ev.bank || 'A');
      }
    });
    const rendered = await off.startRendering();
    download(encodeWAV(rendered), 'aufnahme.wav');
    setApiMsg('WAV-Datei wurde erstellt.');
  };

  /* ---------- Gespeicherte Aufnahmen (Records-API) ---------- */
  const api = useCallback(async (action: string, args: Record<string, unknown>) => {
    const res = await fetch("actions", {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action, args }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || json.error) throw new Error(json.error || `Fehler ${res.status}`);
    return json.data;
  }, []);

  const loadSaved = useCallback(async () => {
    try {
      const data = await api("records.list", { collection: 'recordings' });
      setSaved((data?.records ?? []) as SavedRec[]);
    } catch {
      setApiMsg('Gespeicherte Aufnahmen sind in der Vorschau noch nicht erreichbar.');
    }
  }, [api]);

  useEffect(() => { void loadSaved(); }, [loadSaved]);

  const saveRecording = async () => {
    if (!eventsRef.current.length && !liveRef.current.length && !drumNotesRef.current.length && !vLiveRef.current.length && !saxLiveRef.current.length && !blechLiveRef.current.length && !tongueLiveRef.current.length && !gLiveRef.current.length) {
      setApiMsg('Spiele zuerst etwas, dann kannst du es speichern.');
      return;
    }
    const name = recName.trim() || `Aufnahme ${new Date().toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}`;
    try {
      await api("records.create", {
        collection: 'recordings',
        value: {
          name, events: eventsRef.current, notes: liveRef.current, vnotes: vLiveRef.current, snotes: saxLiveRef.current, bnotes: blechLiveRef.current, tnotes: tongueLiveRef.current, gnotes: gLiveRef.current, bpm, instrument,
          label: new Date().toLocaleString('de-DE'),
        },
      });
      setRecName('');
      setApiMsg(`„${name}“ gespeichert.`);
      await loadSaved();
    } catch (e) {
      setApiMsg(e instanceof Error ? `Speichern fehlgeschlagen: ${e.message}` : 'Speichern fehlgeschlagen.');
    }
  };

  const loadRecording = (rec: SavedRec) => {
    stopPlayback();
    eventsRef.current = rec.value.events ?? [];
    liveRef.current = rec.value.notes ?? [];
    setEventCount(eventsRef.current.length);
    setLiveNotes([...liveRef.current]);
    cursorBeatRef.current = liveRef.current.length
      ? Math.max(...liveRef.current.map((n) => n.start + n.dur)) : 0;
    vLiveRef.current = rec.value.vnotes ?? [];
    setVLiveNotes([...vLiveRef.current]);
    vCursorRef.current = vLiveRef.current.length
      ? Math.max(...vLiveRef.current.map((n) => n.start + n.dur)) : 0;
    saxLiveRef.current = rec.value.snotes ?? [];
    setSaxLiveNotes([...saxLiveRef.current]);
    saxCursorRef.current = saxLiveRef.current.length
      ? Math.max(...saxLiveRef.current.map((n) => n.start + n.dur)) : 0;
    blechLiveRef.current = rec.value.bnotes ?? [];
    setBlechLiveNotes([...blechLiveRef.current]);
    blechAnchorRef.current = null;
    tongueLiveRef.current = rec.value.tnotes ?? [];
    setTongueLiveNotes([...tongueLiveRef.current]);
    tongueAnchorRef.current = null;
    gLiveRef.current = rec.value.gnotes ?? [];
    setGLiveNotes([...gLiveRef.current]);
    gAnchorRef.current = null;
    setBpm(rec.value.bpm || 100);
    setMode('free');
    setApiMsg(`„${rec.value.name}“ geladen – Play drücken zum Anhören.`);
  };

  const deleteRecording = async (rec: SavedRec) => {
    try {
      await api("records.delete", { collection: 'recordings', id: rec.id });
      setApiMsg(`„${rec.value.name}“ gelöscht.`);
      await loadSaved();
    } catch (e) {
      setApiMsg(e instanceof Error ? `Löschen fehlgeschlagen: ${e.message}` : 'Löschen fehlgeschlagen.');
    }
  };

  /* ---------- Abgeleitete Daten ---------- */
  const sheetNotes: SheetNote[] = useMemo(() => {
    if (mode === 'song') {
      let acc = 0;
      return song.notes.map((n, i) => {
        const sn = { midi: n.midi, start: acc, dur: n.dur, key: `s${i}` };
        acc += n.dur;
        return sn;
      });
    }
    return liveNotes.map((n) => ({ midi: n.midi, start: n.start, dur: n.dur, key: `l${n.id}` }));
  }, [mode, song, liveNotes]);

  const grooveSheetNotes = useMemo(() => grooveNotes(groove), [groove]);
  const grooveTotal = grooveSheetNotes.length;
  const grooveDone = grooveState === 'done' ? grooveTotal
    : grooveSheetNotes.filter((n) => Math.round(n.start * 4) < grooveStep).length;
  const groovePct = grooveTotal ? Math.round((grooveDone / grooveTotal) * 100) : 0;
  const drumActiveKeys = useMemo(() => {
    const s = new Set<string>();
    if (drumMode === 'groove' && grooveState === 'listen' && grooveStep >= 0) {
      grooveSheetNotes.forEach((n) => {
        if (Math.round(n.start * 4) === grooveStep) s.add(`${n.start}-${n.piece}`);
      });
    }
    return s;
  }, [drumMode, grooveState, grooveStep, grooveSheetNotes]);
  const drumExpectedKeys = useMemo(() => {
    const s = new Set<string>();
    if (drumMode === 'groove' && grooveState === 'learn' && grooveStep >= 0) {
      expectedPieces.forEach((p) => s.add(`${grooveStep / 4}-${p}`));
    }
    return s;
  }, [drumMode, grooveState, grooveStep, expectedPieces]);

  const vSong = V_SONGS[vSongIdx];
  const vSheetNotes: VSheetNote[] = useMemo(() => {
    if (vMode === 'song') {
      let acc = 0; let bow = 0;
      return vSong.notes.map((n, i) => {
        const bp = n.midi > 0 ? bestStringPos(n.midi) : { stringIdx: 2, pos: 0 };
        const sn: VSheetNote = {
          midi: n.midi, start: acc, dur: n.dur, key: `vs${i}`,
          finger: fingerFor(bp.pos), roman: V_STRINGS[bp.stringIdx].roman,
          bowDown: n.midi > 0 ? bow++ % 2 === 0 : true,
        };
        acc += n.dur;
        return sn;
      });
    }
    return vLiveNotes.map((n, i) => ({
      midi: n.midi, start: n.start, dur: n.dur, key: `vl${n.id}`,
      finger: fingerFor(n.pos), roman: V_STRINGS[n.stringIdx].roman, bowDown: i % 2 === 0,
    }));
  }, [vMode, vSong, vLiveNotes]);
  const vPlayable = vSong.notes.filter((n) => n.midi > 0).length;
  const vDone = vSong.notes.slice(0, vSongPos).filter((n) => n.midi > 0).length;
  const vLearnPct = vPlayable ? Math.round((vDone / vPlayable) * 100) : 0;
  const vExpected = vMode === 'song' && vPlayState === 'learn' ? vExpectedMidi() : null;
  const vExpectedPos = vExpected !== null ? bestStringPos(vExpected) : null;

  const saxSong = SAX_SONGS[saxSongIdx];
  const saxTranspose = saxTypeOf(saxType).transpose;
  const saxWritten = saxMidiFromKeys(saxKeys);
  const saxSounding = saxWritten !== null ? saxWritten + saxTranspose : null;
  const saxSheetNotes: SaxSheetNote[] = useMemo(() => {
    const off = saxSheetMode === 'klingend' ? saxTranspose : 0;
    if (saxMode === 'song') {
      let acc = 0;
      return saxSong.notes.map((n, i) => {
        const sn = { midi: n.midi > 0 ? n.midi + off : 0, start: acc, dur: n.dur, key: `ss${i}` };
        acc += n.dur;
        return sn;
      });
    }
    return saxLiveNotes.map((n) => ({ midi: n.midi + off, start: n.start, dur: n.dur, key: `sl${n.id}` }));
  }, [saxMode, saxSong, saxLiveNotes, saxSheetMode, saxTranspose]);
  const saxPlayable = saxSong.notes.filter((n) => n.midi > 0).length;
  const saxDone = saxSong.notes.slice(0, saxSongPos).filter((n) => n.midi > 0).length;
  const saxLearnPct = saxPlayable ? Math.round((saxDone / saxPlayable) * 100) : 0;
  const saxExpected = saxMode === 'song' && saxPlayState === 'learn' ? saxExpectedMidi() : null;
  const saxExpectedKeys = saxExpected !== null ? saxFingering(saxExpected) : [];
  const saxScalePcs = useMemo(() => {
    const iv = saxScaleType === 'blues' ? [0, 3, 5, 6, 7, 10]
      : saxScaleType === 'dur' ? [0, 2, 4, 5, 7, 9, 11] : [0, 3, 5, 7, 10];
    return new Set(iv.map((i) => (saxScaleRoot + i) % 12));
  }, [saxScaleRoot, saxScaleType]);

  const blechSong = BLECH_SONGS[blechSongIdx];
  const blechSheetNotes: BlechSheetNote[] = useMemo(() => {
    if (blechMode === 'song') {
      return blechSong.hits.map((h, i) => ({
        id: i + 1, zone: h.zone, start: h.start, dur: h.dur, hand: h.hand, vel: h.vel, midi: h.midi,
      }));
    }
    return blechLiveNotes;
  }, [blechMode, blechSong, blechLiveNotes]);
  const blechDone = blechPlayState === 'learnDone' ? blechSong.hits.length : Math.max(0, blechPos);
  const blechLearnPct = blechSong.hits.length ? Math.round((blechDone / blechSong.hits.length) * 100) : 0;
  const blechExpected = blechMode === 'song' && blechPlayState === 'learn' ? blechSong.hits[blechPos] : undefined;
  const blechBeatsPerBar = blechMode === 'song' ? blechSong.beatsPerBar
    : blechTimeSig === '2/4' ? 2 : blechTimeSig === '6/8' ? 3 : 4;
  const tongueSong = TONGUE_SONGS[tongueSongIdx];
  const tongueRootMidi = TONGUE_ROOTS.find((r) => r.label === tongueRoot)?.midi ?? 60;
  const tongueScaleDef = tongueScaleOf(tongueScale);
  const tongueCount = tongueScaleDef.intervals.length;
  const tongueBeatsPerBar = tongueMode === 'song' ? tongueSong.beatsPerBar
    : tongueTimeSig === '4/4' ? 4 : 3;
  const tongueSheetNotes: TongueSheetNote[] = useMemo(() => {
    if (tongueMode === 'song') {
      return tongueSong.hits.map((h, i) => ({
        midis: h.kind === 'note' || h.kind === 'gliss'
          ? h.degs.map((d) => tongueMidiOf(tongueRootMidi, tongueScale, d))
          : [tongueRootMidi - 12],
        tongue: h.degs[0] ?? null, degs: h.degs, kind: h.kind,
        start: h.start, dur: h.dur, key: `ts${i}`,
      }));
    }
    return tongueLiveNotes.map((n) => ({
      midis: n.kind === 'note'
        ? (n.degs ?? [n.tongue ?? 0]).map((d) => tongueMidiOf(tongueRootMidi, tongueScale, d))
        : [n.midi],
      tongue: n.tongue, degs: n.degs ?? [], kind: n.kind,
      start: n.start, dur: n.dur, key: `tl${n.id}`,
    }));
  }, [tongueMode, tongueSong, tongueLiveNotes, tongueRootMidi, tongueScale]);
  const tongueDone = tonguePlayState === 'learnDone' ? tongueSong.hits.length : Math.max(0, tonguePos);
  const tongueLearnPct = tongueSong.hits.length ? Math.round((tongueDone / tongueSong.hits.length) * 100) : 0;
  const tongueExpected = tongueMode === 'song' && tonguePlayState === 'learn' ? tongueSong.hits[tonguePos] : undefined;
  const tongueSuggested = tongueLastDeg === null ? 0
    : Math.min(tongueCount - 1, Math.max(0, tongueLastDeg + (tongueLastDeg >= tongueCount - 3 ? -2 : 2)));
  const gSong = GUITAR_SONGS[gSongIdx];
  const gSheetNotes: GuitarSheetNote[] = useMemo(() => {
    if (gMode === 'song') {
      const open = guitarTuningOf('standard').open as unknown as number[];
      return gSong.hits.map((h, i) => ({
        notes: h.notes.map((n) => ({ s: n.s, fret: n.fret, midi: open[n.s] + n.fret })),
        start: h.start, dur: h.dur, key: `gs${i}`, tech: h.tech,
      }));
    }
    return gLiveNotes.map((n) => ({ notes: n.notes, start: n.start, dur: n.dur, key: `gl${n.id}`, tech: n.tech }));
  }, [gMode, gSong, gLiveNotes]);
  const gDone = gPlayState === 'learnDone' ? gSong.hits.length : Math.max(0, gPos);
  const gLearnPct = gSong.hits.length ? Math.round((gDone / gSong.hits.length) * 100) : 0;
  const gExpected = gMode === 'song' && gPlayState === 'learn' ? gSong.hits[gPos] : undefined;
  const gScalePcs = useMemo(() => {
    const iv = gScaleType === 'mollpenta' ? [0, 3, 5, 7, 10] : [0, 2, 4, 7, 9];
    return new Set(iv.map((i) => (gKeyPc + i) % 12));
  }, [gKeyPc, gScaleType]);
  const gBluePc = (gKeyPc + (gScaleType === 'mollpenta' ? 6 : 3)) % 12;
  const gChordPcs = useMemo(() => {
    const set = new Set<number>();
    gFrets.forEach((f, s) => { if (f >= 0 && gOpen[s] !== undefined) set.add((gOpen[s] + f) % 12); });
    return set;
  }, [gFrets, gOpen]);
  const playableCount = song.notes.filter((n) => n.midi > 0).length;
  const doneCount = song.notes.slice(0, songPos).filter((n) => n.midi > 0).length;
  const learnPct = playableCount ? Math.round((doneCount / playableCount) * 100) : 0;
  const accuracyBase = view === 'drums' ? grooveDone : view === 'violin' ? vDone : view === 'sax' ? saxDone : view === 'blech' ? blechDone : view === 'tongue' ? tongueDone : view === 'guitar' ? gDone : doneCount;
  const accuracy = accuracyBase + errors > 0 ? Math.round((accuracyBase / (accuracyBase + errors)) * 100) : 100;
  const rating = accuracy >= 95 ? '★★★★★ Virtuos!' : accuracy >= 85 ? '★★★★ Stark!' : accuracy >= 70 ? '★★★ Gut gemacht' : accuracy >= 50 ? '★★ Weiter üben' : '★ Nochmal versuchen';
  const currentBar = view === 'drums'
    ? (drumMode === 'groove' && grooveStep >= 0 ? Math.floor(grooveStep / 16) + 1
      : drumNotes.length ? Math.floor(Math.max(...drumNotes.map((n) => n.start)) / 4) + 1 : 1)
    : view === 'violin'
      ? (vMode === 'song'
        ? Math.floor((vSheetNotes[vSongPos]?.start ?? 0) / vTimeSig) + 1
        : Math.floor(vCursorRef.current / vTimeSig) + 1)
    : view === 'sax'
      ? (saxMode === 'song'
        ? Math.floor((saxSheetNotes[saxSongPos]?.start ?? 0) / saxSong.timeSig) + 1
        : Math.floor(saxCursorRef.current / 4) + 1)
    : view === 'blech'
      ? (blechMode === 'song'
        ? Math.floor((blechSheetNotes[Math.max(0, blechPos)]?.start ?? 0) / blechBeatsPerBar) + 1
        : blechLiveNotes.length ? Math.floor(Math.max(...blechLiveNotes.map((n) => n.start)) / blechBeatsPerBar) + 1 : 1)
    : view === 'tongue'
      ? (tongueMode === 'song'
        ? Math.floor((tongueSheetNotes[Math.max(0, tonguePos)]?.start ?? 0) / tongueBeatsPerBar) + 1
        : tongueLiveNotes.length ? Math.floor(Math.max(...tongueLiveNotes.map((n) => n.start)) / tongueBeatsPerBar) + 1 : 1)
    : view === 'guitar'
      ? (gMode === 'song'
        ? Math.floor((gSheetNotes[Math.max(0, gPos)]?.start ?? 0) / 4) + 1
        : gLiveNotes.length ? Math.floor(Math.max(...gLiveNotes.map((n) => n.start)) / 4) + 1 : 1)
    : mode === 'song'
      ? Math.floor((sheetNotes[songPos]?.start ?? 0) / 4) + 1
      : Math.floor(cursorBeatRef.current / 4) + 1;
  const padNames = bank === 'A' ? PAD_SOUNDS_A : PAD_SOUNDS_B;
  const recDuration = eventsRef.current.length
    ? Math.max(...eventsRef.current.map((e) => e.t + e.dur)) : 0;

  const patternToSheet = () => {
    const notes: DrumSheetNote[] = [];
    pattern.forEach((row, ti) => {
      const piece = SEQ_TO_PIECE[ti] ?? 'rim';
      row.forEach((on, s) => {
        if (on) notes.push({ id: drumIdRef.current++, piece, start: s / 4, vel: s % 4 === 0 ? 1 : 0.82 });
      });
    });
    drumNotesRef.current = notes.sort((a, b) => a.start - b.start);
    setDrumNotes(drumNotesRef.current);
    drumAnchorRef.current = null;
    setDrumMode('free');
    setApiMsg('Pattern ins Drum-Notenblatt übernommen (1 Takt).');
  };

  const btn = 'inline-flex items-center gap-1.5 px-3 py-2 rounded-lg font-semibold text-sm transition active:scale-95 disabled:opacity-40';
  const panel = 'rounded-2xl border border-[var(--line)] bg-[var(--panel)] shadow-[0_10px_30px_rgba(0,0,0,.45)]';

  /* ---------- Drum-Pads (beide Modi) ---------- */
  const padsSection = (
    <section className={`${panel} p-3 sm:p-4`} aria-label="Drum-Pads">
      <div className="flex items-center gap-2 mb-3 flex-wrap">
        <Drum size={18} className="text-[var(--orange)]" />
        <h2 className="font-bold">Drum-Pads</h2>
        <div className="ml-auto flex rounded-lg overflow-hidden border border-[var(--line)]" role="group" aria-label="Pad-Bank">
          {(['A', 'B'] as const).map((b) => (
            <button key={b} onClick={() => setBank(b)} aria-pressed={bank === b}
              className={`px-3.5 py-1.5 font-bold text-sm ${bank === b ? 'bg-[var(--red)] text-white' : 'bg-[var(--panel2)]'}`}>
              Bank {b}
            </button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-4 gap-2">
        {padNames.map((name, i) => {
          const hit = hitPad === name + bank;
          return (
            <button key={name} onPointerDown={(e) => { e.preventDefault(); triggerPad(name); }}
              className={`aspect-square rounded-xl border flex flex-col items-center justify-center gap-0.5 p-1 touch-none select-none transition ${hit ? 'pad-hit' : ''}`}
              style={{
                background: hit ? PAD_COLORS[i] : `linear-gradient(160deg, ${PAD_COLORS[i]}33, #17171c 75%)`,
                borderColor: hit ? '#fff' : `${PAD_COLORS[i]}88`,
                boxShadow: hit ? `0 0 26px ${PAD_COLORS[i]}` : `inset 0 -6px 12px rgba(0,0,0,.55), 0 0 10px ${PAD_COLORS[i]}22`,
              }}
              aria-label={`Pad ${name}`}>
              <span className="font-bold text-[11px] sm:text-[13px] leading-tight text-center [overflow-wrap:anywhere]"
                style={{ color: hit ? '#111' : PAD_COLORS[i] }}>{name}</span>
              <span className="mono text-[10px] text-white/50">{PAD_KEYS[i]}</span>
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-xs text-[var(--muted)]">Zahlentasten 1–0 triggern die ersten zehn Pads – sie spielen dieselben Kit-Sounds wie das Schlagzeug.</p>
    </section>
  );

  /* ---------- HEAVY BASS Panel ---------- */
  const hbCount = Object.keys(hbTracks).length;
  const hbPlay = (idx: number) => {
    const ctx = ensureCtx();
    playHeavyBass(ctx, masterRef.current!.input, idx, ctx.currentTime,
      { klirr: hbKlirr, flimmer: hbFlimmer, vol: hbVol, sub: hbSub, root: hbRoot, bpm });
    setHbFx((f) => ({ ...f, [idx]: (f[idx] ?? 0) + 1 }));
    setLastNote(`BASS ${String(idx + 1).padStart(2, '0')} ${HEAVY_BASS[idx].type}`);
  };
  const hbToggleAdopt = (idx: number) => {
    const def = HEAVY_BASS[idx];
    if (hbTracks[idx]) {
      setHbTracks((prev) => { const n = { ...prev }; delete n[idx]; return n; });
      setHbMsg(`BASS ${String(idx + 1).padStart(2, '0')} ${def.type} aus der Drum Machine entfernt.`);
    } else {
      setHbTracks((prev) => ({ ...prev, [idx]: { steps: def.pattern.split('').map((c) => c === 'x'), muted: false } }));
      ensureCtx(); setSeqPlaying(true);
      setHbMsg(`✓ BASS ${String(idx + 1).padStart(2, '0')} ${def.type} IN DRUM MACHINE – eigene Spur unten, Loop läuft (${Math.round(bpm)} BPM). Steps dort editierbar, M = stumm.`);
    }
    try { navigator.vibrate?.(90); } catch { /* kein Vibrationsmotor */ }
  };
  const hbHoldStart = (idx: number) => {
    hbPlay(idx);
    if (hbHoldRef.current.timer !== null) window.clearInterval(hbHoldRef.current.timer);
    const started = performance.now();
    hbHoldRef.current = { idx, timer: null, done: false };
    setHbHold({ idx, p: 0 });
    hbHoldRef.current.timer = window.setInterval(() => {
      const p = Math.min(1, (performance.now() - started) / 2000);
      setHbHold({ idx, p });
      if (p >= 1 && !hbHoldRef.current.done) {
        hbHoldRef.current.done = true;
        if (hbHoldRef.current.timer !== null) window.clearInterval(hbHoldRef.current.timer);
        hbHoldRef.current.timer = null;
        hbToggleAdopt(idx);
      }
    }, 50);
  };
  const hbHoldEnd = (idx: number) => {
    if (hbHoldRef.current.idx !== idx) return;
    if (hbHoldRef.current.timer !== null) window.clearInterval(hbHoldRef.current.timer);
    hbHoldRef.current = { idx: -1, timer: null, done: false };
    setHbHold(null);
  };
  const hbGoTo = () => {
    setView('drums'); ensureCtx();
    window.setTimeout(() => document.getElementById('heavy-bass')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 90);
  };
  const heavyBassSection = (
    <section id="heavy-bass" className={`${panel} mt-4 p-3 sm:p-4`} aria-label="Heavy Bass – 24 Bass-Buttons"
      style={{ borderColor: '#7a2a08', background: 'linear-gradient(180deg,#1d0f08,#141014 55%,var(--panel))' }}>
      <div className="flex flex-wrap items-center gap-2 mb-2">
        <Zap size={20} className="text-[var(--orange)]" />
        <h2 className="font-black text-lg sm:text-xl tracking-wide">🔥 HEAVY BASS</h2>
        <span className="mono text-xs sm:text-sm font-bold rounded-full px-2.5 py-1 bg-[var(--red)] text-white" role="status">
          {hbCount} von 24 IN DRUM MACHINE
        </span>
        <button className={`${btn} ml-auto ${seqPlaying ? 'bg-white text-black' : 'bg-[var(--red)] text-white'}`}
          onClick={() => { ensureCtx(); setSeqPlaying(!seqPlaying); }}>
          {seqPlaying ? <Square size={15} /> : <Play size={15} />} Drum-Machine-Loop {seqPlaying ? 'Stopp' : 'Play'} · {Math.round(bpm)} BPM
        </button>
      </div>
      <p className="text-sm text-[var(--muted)] mb-3" role="status">{hbMsg}</p>

      {/* Klirrfaktor + Kammerflimmern */}
      <div className="grid md:grid-cols-2 gap-3 mb-3">
        <div className="rounded-xl border border-[#5a3a08] bg-black/45 p-3">
          <label className="flex items-baseline justify-between gap-2 font-bold">
            <span>⚡ KLIRRFAKTOR</span>
            <span className="mono text-[var(--amber)]">{hbKlirr.toFixed(hbKlirr < 10 ? 1 : 0)} % THD</span>
          </label>
          <input type="range" min={0} max={100} step={0.1} value={hbKlirr} className="w-full mt-1"
            aria-label="Klirrfaktor in Prozent THD"
            onChange={(e) => { ensureCtx(); setHbKlirr(parseFloat(e.target.value)); }} />
          <div className="flex flex-wrap gap-1.5 mt-1" role="group" aria-label="Klirrfaktor-Presets">
            {([['Sauber', 0.1], ['Warm', 3], ['Röhre', 10], ['Heavy', 35], ['Kaputt', 80]] as [string, number][]).map(([label, v]) => (
              <button key={label} aria-pressed={hbKlirr === v} onClick={() => { ensureCtx(); setHbKlirr(v); }}
                className={`px-2.5 py-1.5 rounded-md text-xs font-bold transition active:scale-95 ${hbKlirr === v
                  ? 'bg-[var(--amber)] text-black' : 'bg-[var(--panel2)] border border-[var(--line)]'}`}>
                {label} {String(v).replace('.', ',')} %
              </button>
            ))}
          </div>
          <p className="text-[11px] text-[var(--muted)] mt-1.5">Waveshaper-Verzerrung, Sättigung &amp; Obertöne – wirkt live auf alle 24 Buttons und Drum-Machine-Spuren.</p>
        </div>
        <div className="rounded-xl border border-[#5a1020] bg-black/45 p-3">
          <label className="flex items-baseline justify-between gap-2 font-bold">
            <span>🫀 KAMMERFLIMMERN</span>
            <span className={`mono ${hbFlimmer > 55 ? 'text-[var(--red)]' : 'text-[var(--amber)]'}`}>{hbFlimmer} / 100</span>
          </label>
          <input type="range" min={0} max={100} step={1} value={hbFlimmer} className="w-full mt-1"
            aria-label="Kammerflimmern Stärke"
            onChange={(e) => { ensureCtx(); setHbFlimmer(parseInt(e.target.value, 10)); }} />
          <div className="flex flex-wrap gap-1.5 mt-1" role="group" aria-label="Kammerflimmern-Presets">
            {([['Ruhig', 0], ['Flimmern', 35], ['Kammerflimmern extrem', 90]] as [string, number][]).map(([label, v]) => (
              <button key={label} aria-pressed={hbFlimmer === v} onClick={() => { ensureCtx(); setHbFlimmer(v); }}
                className={`px-2.5 py-1.5 rounded-md text-xs font-bold transition active:scale-95 ${hbFlimmer === v
                  ? 'bg-[var(--red)] text-white' : 'bg-[var(--panel2)] border border-[var(--line)]'}`}>
                {label}
              </button>
            ))}
            <button onClick={() => { ensureCtx(); setHbFlimmer(0); setHbMsg('⚡ Defibrillator-Reset: Puls wieder ruhig und stabil.'); try { navigator.vibrate?.([40, 40, 120]); } catch { /* noop */ } }}
              className="px-2.5 py-1.5 rounded-md text-xs font-black bg-white text-black transition active:scale-95">
              ⚡ Defibrillator-Reset
            </button>
          </div>
          <p className="text-[11px] text-[var(--muted)] mt-1.5">Unregelmäßiges Pulsieren: zufällige Timing-, Lautstärke- &amp; Filter-Schwankungen. Spaß-Regler – kein medizinisches Gerät.</p>
        </div>
      </div>
      <div className="rounded-xl border border-[var(--line)] bg-black/45 px-3 py-2 mb-3">
        <HbLiveMeter klirr={hbKlirr} flimmer={hbFlimmer} bpm={Math.round(bpm)} />
      </div>

      {/* Master / Sub / Root / Tempo */}
      <div className="flex flex-wrap items-end gap-x-5 gap-y-2 mb-3">
        <label className="text-sm flex-1 min-w-[130px]">
          <span className="flex justify-between font-semibold"><span>Master Heavy-Bass Volume</span><b className="mono text-[var(--amber)]">{hbVol}</b></span>
          <input type="range" min={0} max={120} value={hbVol} className="w-full" aria-label="Master Heavy-Bass Volume"
            onChange={(e) => setHbVol(parseInt(e.target.value, 10))} />
        </label>
        <label className="text-sm flex-1 min-w-[130px]">
          <span className="flex justify-between font-semibold"><span>Sub-Boost</span><b className="mono text-[var(--amber)]">{hbSub}</b></span>
          <input type="range" min={0} max={100} value={hbSub} className="w-full" aria-label="Sub-Boost"
            onChange={(e) => setHbSub(parseInt(e.target.value, 10))} />
        </label>
        <div>
          <div className="text-xs uppercase tracking-wider text-[var(--muted)] font-bold mb-1">Tonhöhe / Root-Note</div>
          <div className="flex gap-1" role="group" aria-label="Root-Note">
            {HB_ROOTS.map((r) => (
              <button key={r.midi} aria-pressed={hbRoot === r.midi}
                onClick={() => { setHbRoot(r.midi); }}
                className={`px-2.5 py-2 rounded-lg font-bold text-sm transition active:scale-95 ${hbRoot === r.midi
                  ? 'bg-[var(--orange)] text-black' : 'bg-[var(--panel2)] border border-[var(--line)]'}`}>
                {r.label}
              </button>
            ))}
          </div>
        </div>
        <label className="text-sm flex-1 min-w-[150px]">
          <span className="flex justify-between font-semibold"><span>Tempo (sync Drum Machine)</span><b className="mono text-[var(--amber)]">{Math.round(bpm)} BPM</b></span>
          <input type="range" min={40} max={220} value={bpm} className="w-full" aria-label="Tempo synchron zur Drum Machine"
            onChange={(e) => setBpm(parseInt(e.target.value, 10))} />
        </label>
      </div>

      {/* 24 Buttons: Handy 4x6, ab sm 6x4 */}
      <div className="grid grid-cols-4 sm:grid-cols-6 gap-2" role="group" aria-label="24 Heavy Bass Buttons">
        {HEAVY_BASS.map((def, idx) => {
          const adopted = Boolean(hbTracks[idx]);
          const holding = hbHold?.idx === idx;
          const p = holding ? hbHold.p : 0;
          return (
            <div key={def.type} className="flex flex-col gap-1 min-w-0">
              <button
                aria-label={`BASS ${String(idx + 1).padStart(2, '0')} ${def.type} abspielen, 2 Sekunden halten zum ${adopted ? 'Entfernen aus der' : 'Übernehmen in die'} Drum Machine`}
                aria-pressed={adopted}
                className="relative overflow-hidden rounded-xl border-2 px-1 py-2.5 sm:py-3.5 min-h-[68px] sm:min-h-[84px] touch-none select-none transition active:scale-95"
                style={{
                  borderColor: adopted ? '#fff' : def.color,
                  background: `linear-gradient(160deg, ${def.color}dd, ${def.color}55 55%, #100a0c)`,
                  boxShadow: adopted ? `0 0 0 2px ${def.color}, 0 0 26px ${def.color}` : `0 0 14px ${def.color}66`,
                }}
                onPointerDown={(e) => { e.preventDefault(); (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId); hbHoldStart(idx); }}
                onPointerUp={() => hbHoldEnd(idx)}
                onPointerCancel={() => hbHoldEnd(idx)}
                onContextMenu={(e) => e.preventDefault()}
                onKeyDown={(e) => {
                  if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); hbHoldStart(idx); }
                }}
                onKeyUp={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); hbHoldEnd(idx); } }}>
                <span key={hbFx[idx] ?? 0} className={`relative z-10 flex flex-col items-center gap-0.5 ${(hbFx[idx] ?? 0) > 0 ? 'pad-hit' : ''}`}>
                  <span className="mono text-[10px] sm:text-[11px] font-black tracking-widest text-white/85">
                    BASS {String(idx + 1).padStart(2, '0')}
                  </span>
                  <span className="font-black text-[11px] sm:text-sm leading-tight text-white text-center [overflow-wrap:anywhere]"
                    style={{ textShadow: '0 1px 6px rgba(0,0,0,.8)' }}>
                    {def.type}
                  </span>
                  <span className="mono text-[9px] sm:text-[10px] font-bold text-white/75">
                    {adopted ? '✓ IN DRUM MACHINE' : holding ? `halten … ${Math.round(p * 100)} %` : 'tippen · 2 s halten'}
                  </span>
                </span>
                {holding && (
                  <span className="absolute left-0 bottom-0 h-2 bg-white transition-[width] duration-75" style={{ width: `${p * 100}%` }} aria-hidden />
                )}
                {holding && (
                  <span className="absolute inset-0 rounded-xl border-4 border-white/80 pointer-events-none" aria-hidden
                    style={{ clipPath: `inset(0 ${100 - p * 100}% 0 0)` }} />
                )}
              </button>
              <button onClick={() => { ensureCtx(); hbToggleAdopt(idx); }} aria-pressed={adopted}
                aria-label={`BASS ${String(idx + 1).padStart(2, '0')} ${def.type} ${adopted ? 'aus der Drum Machine entfernen' : 'in die Drum Machine übernehmen'}`}
                className={`rounded-lg px-1 py-1.5 text-[9px] sm:text-[10px] font-black leading-tight transition active:scale-95 ${adopted
                  ? 'bg-white text-black' : 'bg-black/60 border border-[var(--line)] text-[var(--muted)]'}`}>
                {adopted ? '✓ IN DRUM MACHINE · ✕' : '＋ DRUM MACHINE'}
              </button>
            </div>
          );
        })}
      </div>
      <p className="text-xs text-[var(--muted)] mt-2.5">
        Kurz tippen = sofort hören · <b className="text-white">2 Sekunden halten</b> (Fortschrittsbalken füllt sich, dann Vibration) = als eigene Spur in die Drum Machine übernehmen ·
        erneut 2 s halten = entfernen. Mehrere Bässe gleichzeitig möglich – aktuell <b className="text-[var(--amber)]">{hbCount} übernommen</b>.
        Tastatur/TV: Button fokussieren und Enter halten, oder den ＋-Knopf darunter drücken.
      </p>
    </section>
  );

  /* ---------- Drum Machine (beide Modi) ---------- */
  const seqSection = (
    <section className={`${panel} p-3 sm:p-4`} aria-label="Drum Machine Step-Sequencer">
      <div className="flex items-center gap-2 mb-3 flex-wrap">
        <Disc3 size={18} className="text-[var(--orange)]" />
        <h2 className="font-bold">Drum Machine</h2>
        <button className={`${btn} ${seqPlaying ? 'bg-white text-black' : 'bg-[var(--red)] text-white'}`}
          onClick={() => { ensureCtx(); setSeqPlaying(!seqPlaying); }}>
          {seqPlaying ? <Square size={15} /> : <Play size={15} />} {seqPlaying ? 'Stopp' : 'Play'}
        </button>
        <button aria-pressed={metronome}
          className={`${btn} border ${metronome ? 'bg-[var(--amber)] text-black border-[var(--amber)]' : 'bg-[var(--panel2)] border-[var(--line)]'}`}
          onClick={() => { ensureCtx(); setMetronome(!metronome); }}>
          Metronom
        </button>
        {view === 'drums' && (
          <button className={`${btn} bg-[var(--panel2)] border border-[var(--line)]`} onClick={patternToSheet}>
            <Music size={15} /> Pattern → Notenblatt
          </button>
        )}
        <button className={`${btn} bg-gradient-to-r from-[var(--red)] to-[var(--orange)] text-white`} onClick={hbGoTo}
          aria-label={`Heavy Bass öffnen, ${hbCount} Bässe in der Drum Machine`}>
          🔥 HEAVY BASS{hbCount > 0 ? ` · ${hbCount} drin` : ''}
        </button>
        <div className="flex gap-1 ml-auto" aria-hidden>
          {[0, 1, 2, 3].map((b) => (
            <span key={b} className="w-2.5 h-2.5 rounded-full transition"
              style={{ background: currentStep >= 0 && Math.floor(currentStep / 4) === b ? (b === 0 ? 'var(--red)' : 'var(--amber)') : '#33333c' }} />
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mb-3">
        <label className="flex items-center gap-2 text-sm flex-1 min-w-[180px]">
          <span className="mono font-bold whitespace-nowrap">{Math.round(bpm)} BPM</span>
          <input type="range" min={40} max={220} value={bpm} onChange={(e) => setBpm(parseInt(e.target.value, 10))}
            className="flex-1" aria-label="BPM" />
        </label>
        <label className="flex items-center gap-2 text-sm">
          <span className="whitespace-nowrap">Swing <b className="mono">{swing}%</b></span>
          <input type="range" min={0} max={60} value={swing} onChange={(e) => setSwing(parseInt(e.target.value, 10))}
            className="w-24" aria-label="Swing" />
        </label>
      </div>

      <div className="flex flex-wrap gap-1.5 mb-3" role="group" aria-label="Pattern-Presets">
        {Object.keys(SEQ_PRESETS).map((name) => (
          <button key={name}
            onClick={() => { setPattern(SEQ_PRESETS[name].map((r) => [...r])); setPresetName(name); }}
            className={`px-2.5 py-1.5 rounded-md text-xs font-bold transition active:scale-95 ${presetName === name
              ? 'bg-[var(--orange)] text-black' : 'bg-[var(--panel2)] border border-[var(--line)]'}`}>
            {name}
          </button>
        ))}
      </div>

      <div className="overflow-x-auto pb-1">
        <div className="min-w-[560px]">
          <div className="grid gap-1 mb-1" style={{ gridTemplateColumns: '64px repeat(16, 1fr)' }}>
            <span />
            {Array.from({ length: 16 }, (_, s) => (
              <span key={s} className={`mono text-center text-[10px] ${currentStep === s ? 'text-[var(--amber)] font-bold' : 'text-[var(--muted)]'}`}>
                {s + 1}
              </span>
            ))}
          </div>
          {SEQ_TRACKS.map((track, ti) => (
            <div key={track.name} className="grid gap-1 mb-1 items-center" style={{ gridTemplateColumns: '64px repeat(16, 1fr)' }}>
              <button className="text-left text-xs font-bold truncate" style={{ color: track.color }}
                onClick={() => triggerPad(track.sound)} title={`${track.name} vorhören`}>
                {track.name}
              </button>
              {pattern[ti].map((on, s) => (
                <button key={s} aria-label={`${track.name} Step ${s + 1} ${on ? 'an' : 'aus'}`} aria-pressed={on}
                  onClick={() => {
                    const next = pattern.map((r) => [...r]);
                    next[ti][s] = !next[ti][s];
                    setPattern(next);
                    setPresetName('Eigenes');
                    if (next[ti][s]) triggerPad(track.sound, 0.8);
                  }}
                  className="h-9 rounded-md border transition active:scale-90"
                  style={{
                    background: on ? track.color : s % 4 === 0 ? '#26262e' : '#1a1a20',
                    borderColor: currentStep === s ? '#fff' : on ? track.color : 'var(--line)',
                    boxShadow: on ? `0 0 10px ${track.color}66` : undefined,
                    outline: currentStep === s ? '2px solid rgba(255,255,255,.65)' : undefined,
                  }} />
              ))}
            </div>
          ))}
          {/* Übernommene HEAVY-BASS-Spuren (2 s halten im Heavy-Bass-Bereich) */}
          {Object.entries(hbTracks).sort((a, b) => Number(a[0]) - Number(b[0])).map(([k, tr]) => {
            const idx = Number(k); const def = HEAVY_BASS[idx];
            return (
              <div key={k} className="grid gap-1 mb-1 items-center" style={{ gridTemplateColumns: '64px repeat(16, 1fr)' }}>
                <span className="flex items-center gap-1 min-w-0">
                  <button className="text-left text-[11px] font-black truncate flex-1 min-w-0" style={{ color: def.color }}
                    onClick={() => hbPlay(idx)} title={`BASS ${String(idx + 1).padStart(2, '0')} ${def.type} vorhören`}>
                    🔥{String(idx + 1).padStart(2, '0')} {def.type}
                  </button>
                  <button aria-pressed={tr.muted} aria-label={`BASS ${String(idx + 1).padStart(2, '0')} ${def.type} ${tr.muted ? 'entstummen' : 'stummschalten'}`}
                    onClick={() => setHbTracks((prev) => ({ ...prev, [idx]: { ...prev[idx], muted: !prev[idx].muted } }))}
                    className={`shrink-0 w-6 h-6 rounded text-[10px] font-black transition active:scale-90 ${tr.muted
                      ? 'bg-[var(--red)] text-white' : 'bg-[var(--panel2)] border border-[var(--line)] text-[var(--muted)]'}`}>
                    M
                  </button>
                </span>
                {tr.steps.map((on, s) => (
                  <button key={s} aria-label={`BASS ${String(idx + 1).padStart(2, '0')} ${def.type} Step ${s + 1} ${on ? 'an' : 'aus'}`} aria-pressed={on}
                    onClick={() => {
                      setHbTracks((prev) => {
                        const steps = [...prev[idx].steps]; steps[s] = !steps[s];
                        return { ...prev, [idx]: { ...prev[idx], steps } };
                      });
                      if (!on) hbPlay(idx);
                    }}
                    className="h-9 rounded-md border transition active:scale-90"
                    style={{
                      background: on ? def.color : s % 4 === 0 ? '#2a1410' : '#1a1216',
                      borderColor: currentStep === s ? '#fff' : on ? def.color : 'var(--line)',
                      boxShadow: on && !tr.muted ? `0 0 12px ${def.color}99` : undefined,
                      opacity: tr.muted ? 0.35 : 1,
                      outline: currentStep === s ? '2px solid rgba(255,255,255,.65)' : undefined,
                    }} />
                ))}
              </div>
            );
          })}
        </div>
      </div>
      <p className="text-xs text-[var(--muted)]">Steps anklicken zum Ein-/Ausschalten · Spurname anklicken zum Vorhören · Pattern läuft synchron – live dazu trommeln geht immer.{hbCount > 0 ? ` 🔥 ${hbCount} Heavy-Bass-Spur${hbCount > 1 ? 'en' : ''} dabei (M = stumm, Klirrfaktor + Kammerflimmern wirken live).` : ' 🔥 Heavy-Bass-Button 2 s halten = Bass-Spur hier einfügen.'}</p>
    </section>
  );

  const savedSection = (
    <section className={`${panel} mt-4 p-3 sm:p-4`} aria-label="Gespeicherte Aufnahmen">
      <div className="flex flex-wrap items-center gap-2">
        <FolderOpen size={18} className="text-[var(--orange)]" />
        <h2 className="font-bold">Meine Aufnahmen</h2>
        <input value={recName} onChange={(e) => setRecName(e.target.value)} maxLength={60}
          placeholder="Name für die Aufnahme …"
          className="flex-1 min-w-[180px] bg-black/40 border border-[var(--line)] rounded-lg px-3 py-2 text-sm outline-none focus:border-[var(--orange)]" />
        <button className={`${btn} bg-[var(--red)] text-white`} onClick={() => void saveRecording()}>
          <Save size={15} /> Aufnahme speichern
        </button>
      </div>
      {saved.length === 0 ? (
        <p className="mt-3 text-sm text-[var(--muted)]">Noch keine gespeicherte Aufnahme.</p>
      ) : (
        <ul className="mt-3 grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {saved.map((rec) => (
            <li key={rec.id} className="rounded-xl border border-[var(--line)] bg-[var(--panel2)] p-3 flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <div className="font-bold truncate [overflow-wrap:anywhere]">{rec.value.name}</div>
                <div className="text-xs text-[var(--muted)]">
                  {rec.value.label} · {rec.value.events?.length ?? 0} Events · {rec.value.bpm} BPM · {rec.value.instrument}
                </div>
              </div>
              <button className={`${btn} bg-[var(--orange)] text-black`} onClick={() => loadRecording(rec)}>
                <FolderOpen size={14} /> Laden
              </button>
              <button className={`${btn} bg-black/40 border border-[var(--line)]`} aria-label={`${rec.value.name} löschen`}
                onClick={() => void deleteRecording(rec)}>
                <Trash2 size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );

  /* ---------- Geigen-Ansicht ---------- */
  const vStringY = [204, 186, 168, 150]; /* G D A E im SVG */
  const bowStringFromEvent = (e: React.PointerEvent) => {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const ySvg = ((e.clientY - r.top) / r.height) * 360;
    let best = 0; let bd = 1e9;
    vStringY.forEach((y, i) => { const d = Math.abs(y - ySvg); if (d < bd) { bd = d; best = i; } });
    return { stringIdx: best, xPct: Math.min(96, Math.max(4, ((e.clientX - r.left) / r.width) * 100)) };
  };
  const violinSection = (
    <>
      {/* ===== Geigen-Klassiker ===== */}
      <section className="mt-4">
        <div className="flex items-center gap-2 mb-2 flex-wrap">
          <ListMusic size={18} className="text-[var(--orange)]" />
          <h2 className="font-bold text-lg">10 Geigen-Klassiker zum Nachspielen</h2>
          <button className={`${btn} ml-auto ${vMode === 'free' ? 'bg-[var(--red)] text-white' : 'bg-[var(--panel2)] border border-[var(--line)]'}`}
            onClick={() => { stopAllViolin(); setVMode('free'); setVPlayState('idle'); setVFeedback(''); }}>
            <Sparkles size={15} /> Freemode
          </button>
        </div>
        <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar">
          {V_SONGS.map((s, i) => (
            <button key={s.id} onClick={() => selectVSong(i)}
              className={`shrink-0 w-[176px] text-left rounded-xl border p-3 transition active:scale-[0.98] ${vMode === 'song' && vSongIdx === i
                ? 'border-[var(--red)] bg-[#2a1210]' : 'border-[var(--line)] bg-[var(--panel)] hover:border-[#4a4a54]'}`}>
              <div className="mono text-[11px] text-[var(--muted)]">#{i + 1} · {s.bpm} BPM · {s.keyLabel}</div>
              <div className="font-bold leading-snug mt-0.5 [overflow-wrap:anywhere]">{s.title}</div>
              <div className="text-xs text-[var(--muted)] [overflow-wrap:anywhere]">{s.composer}</div>
              <div className="flex items-center gap-1 mt-1.5">
                <span className="flex" aria-label={`Schwierigkeit ${s.stars} von 10`}>
                  {Array.from({ length: 5 }, (_, k) => (
                    <Star key={k} size={12} className={k < Math.ceil(s.stars / 2) ? 'text-[var(--amber)]' : 'text-[#3a3a44]'}
                      fill={k < Math.ceil(s.stars / 2) ? 'currentColor' : 'none'} />
                  ))}
                </span>
                <span className="text-[11px] font-semibold text-[var(--orange)]">{s.level} · {s.stars}/10</span>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* ===== Geigen-Notenblatt ===== */}
      <section className={`${panel} mt-2 p-3 sm:p-4`}>
        <div className="flex flex-wrap items-center gap-2 mb-3">
          <Music size={18} className="text-[var(--orange)]" />
          <h2 className="font-bold">Notenblatt</h2>
          <span className="text-xs text-[var(--muted)]">Violinschlüssel · Fingersätze · Bogenzeichen · Saiten I–IV</span>
          <div className="flex rounded-lg overflow-hidden border border-[var(--line)]" role="group" aria-label="Taktart">
            {[4, 3].map((ts) => (
              <button key={ts} onClick={() => setVTimeSig(ts)} aria-pressed={vTimeSig === ts}
                className={`px-3 py-1.5 font-bold text-sm ${vTimeSig === ts ? 'bg-[var(--red)] text-white' : 'bg-[var(--panel2)]'}`}>
                {ts}/4
              </button>
            ))}
          </div>
          {vMode === 'song' ? (
            <>
              <button className={`${btn} bg-[var(--orange)] text-black ml-auto`} onClick={listenVSong}>
                <Play size={15} /> Anhören
              </button>
              <button className={`${btn} bg-[var(--red)] text-white`} onClick={startVLearn}>
                <Music4 size={15} /> Nachspielen
              </button>
              {(vPlayState === 'listen' || vPlayState === 'learn') && (
                <button className={`${btn} bg-[var(--panel2)] border border-[var(--line)]`}
                  onClick={() => { stopAllViolin(); setVPlayState('idle'); setVSongPos(0); setVActive([]); }}>
                  <Square size={15} /> Stopp
                </button>
              )}
              <label className="flex items-center gap-2 text-sm">
                <Gauge size={15} className="text-[var(--muted)]" />
                <span className="mono font-bold">{Math.round(vTempo * 100)}%</span>
                <input type="range" min={50} max={120} value={Math.round(vTempo * 100)}
                  onChange={(e) => setVTempo(parseInt(e.target.value, 10) / 100)}
                  className="w-24" aria-label="Tempo in Prozent" />
              </label>
              <button aria-pressed={vLoop}
                className={`${btn} border ${vLoop ? 'bg-[var(--amber)] text-black border-[var(--amber)]' : 'bg-[var(--panel2)] border-[var(--line)]'}`}
                onClick={() => setVLoop(!vLoop)} title="Stück / schwierige Stelle wiederholen">
                <Repeat size={15} /> Loop üben
              </button>
            </>
          ) : (
            <>
              <label className="ml-auto flex items-center gap-2 text-sm">
                <span className="text-[var(--muted)]">Quantisierung</span>
                <select value={vQuantize} onChange={(e) => setVQuantize(e.target.value as typeof vQuantize)}
                  className="bg-[var(--panel2)] border border-[var(--line)] rounded-lg px-2 py-1.5 font-semibold">
                  <option value="aus">Aus</option>
                  <option value="1/4">1/4</option>
                  <option value="1/8">1/8</option>
                </select>
              </label>
              <button className={`${btn} bg-[var(--panel2)] border border-[var(--line)]`}
                onClick={() => { vLiveRef.current = []; setVLiveNotes([]); vCursorRef.current = 0; }}>
                <RotateCcw size={15} /> Blatt leeren
              </button>
              <button className={`${btn} bg-[var(--orange)] text-black`} onClick={() => startPlayback()}>
                <Play size={15} /> Blatt abspielen
              </button>
            </>
          )}
        </div>

        <ViolinSheet notes={vSheetNotes} beatsPerBar={vTimeSig}
          currentKey={vMode === 'song' && vPlayState === 'listen' ? `vs${vSongPos}` : null}
          expectedKey={vMode === 'song' && vPlayState === 'learn' ? `vs${vSongPos}` : null} />

        {vMode === 'song' && (vPlayState === 'learn' || vPlayState === 'learnDone') && (
          <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2">
            <div className="flex items-center gap-2 flex-1 min-w-[180px]">
              <div className="h-2.5 flex-1 rounded-full bg-black/60 overflow-hidden border border-[var(--line)]">
                <div className="h-full bg-gradient-to-r from-[var(--amber)] to-[var(--red)] transition-all" style={{ width: `${vLearnPct}%` }} />
              </div>
              <span className="mono text-sm font-bold">{vLearnPct}%</span>
            </div>
            <span className="mono text-sm">Punkte <b className="text-[var(--amber)]">{score}</b></span>
            <span className="mono text-sm">Combo <b className="text-[var(--orange)]">×{combo}</b></span>
            <span className="mono text-sm">Fehler <b className="text-[var(--red)]">{errors}</b></span>
            <span className="mono text-sm">Genauigkeit <b className="text-[var(--amber)]">{accuracy}%</b></span>
            {vPlayState === 'learn' && vExpected !== null && vExpectedPos && (
              <span className="text-sm">Nächste Note: <b className="text-[var(--amber)]">
                {noteName(vExpected)} · {V_STRINGS[vExpectedPos.stringIdx].name}-Saite ({V_STRINGS[vExpectedPos.stringIdx].roman})
                · Finger {fingerFor(vExpectedPos.pos)}{vExpectedPos.pos === 0 ? ' (leer)' : ''}
              </b></span>
            )}
            {vFeedback && vPlayState === 'learn' && (
              <span className={`font-bold ${vFeedback.startsWith('Zu') || vFeedback.includes('Intonation') ? 'text-[var(--red)]' : 'text-[#06d6a0]'}`}>{vFeedback}</span>
            )}
            {vPlayState === 'learnDone' && (
              <span className="font-bold text-[var(--amber)] flex items-center gap-2 flex-wrap">
                <Check size={17} /> Geschafft! {rating} · Genauigkeit {accuracy}%
                <button className={`${btn} bg-[var(--red)] text-white`} onClick={startVLearn}>Nochmal</button>
              </span>
            )}
          </div>
        )}
        {vMode === 'song' && vPlayState === 'idle' && (
          <p className="mt-2 text-sm text-[var(--muted)]">
            „Anhören“ spielt mit Bogen-Animation und Griffbrett-Markierung vor, „Nachspielen“ wartet auf die richtige Tonhöhe und gibt Intonations-Feedback.
          </p>
        )}
      </section>

      {/* ===== Technik / Variante / Dynamik ===== */}
      <section className="mt-4 flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Spieltechnik">
          {V_TECHNIQUES.map((t) => (
            <button key={t} onClick={() => { setVTechnique(t); ensureCtx(); }}
              className={`px-3 py-2 rounded-lg font-semibold text-sm transition active:scale-95 ${vTechnique === t
                ? 'bg-[var(--red)] text-white' : 'bg-[var(--panel)] border border-[var(--line)] hover:border-[#4a4a54]'}`}>
              {t}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-1.5 sm:ml-auto" role="group" aria-label="Dynamik">
          <span className="text-xs uppercase tracking-wider text-[var(--muted)] font-semibold">Dynamik</span>
          {V_DYNAMICS.map((d, i) => (
            <button key={d.label} onClick={() => setDynIdx(i)} aria-pressed={dynIdx === i}
              className={`px-2.5 py-1.5 rounded-md font-bold italic text-sm transition active:scale-95 ${dynIdx === i
                ? 'bg-[var(--amber)] text-black' : 'bg-[var(--panel)] border border-[var(--line)]'}`}>
              {d.label}
            </button>
          ))}
          <button aria-pressed={crescendo}
            className={`${btn} border ${crescendo ? 'bg-[var(--amber)] text-black border-[var(--amber)]' : 'bg-[var(--panel)] border-[var(--line)]'}`}
            onClick={() => setCrescendo(!crescendo)} title="Ton wird beim Halten lauter">
            Crescendo &lt;
          </button>
        </div>
      </section>
      <section className="mt-2 flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Instrument-Variante">
          {V_VARIANTS.map((v) => (
            <button key={v}
              onClick={() => {
                setVVariant(v); vCfgRef.current = { ...vCfgRef.current, variant: v }; ensureCtx();
                window.setTimeout(() => {
                  vNoteOn('preview', 69, { stringIdx: 2, pos: 0, vel: 0.7, user: false });
                  window.setTimeout(() => vNoteOff('preview'), 900);
                }, 30);
              }}
              className={`px-3 py-2 rounded-lg font-semibold text-sm transition active:scale-95 ${vVariant === v
                ? 'bg-[var(--orange)] text-black' : 'bg-[var(--panel)] border border-[var(--line)] hover:border-[#4a4a54]'}`}>
              {v}
            </button>
          ))}
        </div>
        <span className="text-xs text-[var(--muted)]">Bratsche klingt eine Quinte, Cello eine Oktave tiefer als notiert.</span>
      </section>

      {/* ===== Geige XXL + Griffbrett ===== */}
      <div className="grid lg:grid-cols-[minmax(0,6fr)_minmax(0,6fr)] gap-4 mt-3">
        <section className={`${panel} p-2 sm:p-3`} aria-label="Geige">
          <div className="relative w-full rounded-xl overflow-hidden select-none touch-none cursor-crosshair"
            style={{ background: 'radial-gradient(800px 380px at 42% 0%, #3a1c10 0%, #1a1214 52%, #0a0a0c 100%)' }}
            onPointerDown={(e) => {
              e.preventDefault(); ensureCtx();
              const { stringIdx, xPct } = bowStringFromEvent(e);
              const key = `bow${stringIdx}`;
              bowDragRef.current = { active: true, stringIdx, lastX: e.clientX, lastT: performance.now(), dir: 0, key, lastStroke: performance.now() };
              vPointerRef.current.set(e.pointerId, key);
              const heldFb = vHeldRef.current.get(`fb${stringIdx}`);
              vNoteOn(key, heldFb ? heldFb.midi : V_STRINGS[stringIdx].midi,
                { stringIdx, pos: heldFb ? heldFb.pos : 0, vel: vTechnique === 'Pizzicato' ? 0.95 : 0.55 });
              setBowAnim({ x: xPct, down: true, active: true });
            }}
            onPointerMove={(e) => {
              const bd = bowDragRef.current;
              if (!bd.active || vTechnique === 'Pizzicato') return;
              const { stringIdx, xPct } = bowStringFromEvent(e);
              const now = performance.now();
              const dt = Math.max(8, now - bd.lastT);
              const dx = e.clientX - bd.lastX;
              const speed = Math.abs(dx) / dt;
              const dir = dx > 2 ? 1 : dx < -2 ? -1 : bd.dir;
              setBowAnim({ x: xPct, down: dir >= 0, active: true });
              if (stringIdx !== bd.stringIdx) {
                vNoteOff(bd.key);
                const key = `bow${stringIdx}`;
                bd.stringIdx = stringIdx; bd.key = key; bd.lastStroke = now;
                vPointerRef.current.set(e.pointerId, key);
                const heldFb = vHeldRef.current.get(`fb${stringIdx}`);
                vNoteOn(key, heldFb ? heldFb.midi : V_STRINGS[stringIdx].midi,
                  { stringIdx, pos: heldFb ? heldFb.pos : 0, vel: Math.min(1, 0.35 + speed * 0.55) });
              } else if (dir !== 0 && bd.dir !== 0 && dir !== bd.dir && speed > 0.12 && now - bd.lastStroke > 200) {
                /* Richtungswechsel = neuer Bogenstrich */
                bd.lastStroke = now;
                const held = vHeldRef.current.get(bd.key);
                if (held) vNoteOn(bd.key, held.midi, { stringIdx: bd.stringIdx, pos: held.pos, vel: Math.min(1, 0.4 + speed * 0.5) });
              } else {
                vVoicesRef.current.get(bd.key)?.setLevel(Math.min(1, 0.22 + speed * 0.75) * V_DYNAMICS[dynIdx].vel + 0.08);
              }
              bd.lastX = e.clientX; bd.lastT = now; if (dir !== 0) bd.dir = dir;
            }}
            onPointerUp={(e) => {
              const key = vPointerRef.current.get(e.pointerId);
              if (key) { vNoteOff(key); vPointerRef.current.delete(e.pointerId); }
              bowDragRef.current.active = false;
              setBowAnim((b) => ({ ...b, active: false }));
            }}
            onPointerCancel={(e) => {
              const key = vPointerRef.current.get(e.pointerId);
              if (key) { vNoteOff(key); vPointerRef.current.delete(e.pointerId); }
              bowDragRef.current.active = false;
            }}
            onContextMenu={(e) => e.preventDefault()}>
            <div className="spotlight absolute inset-y-0 left-[16%] w-[30%] pointer-events-none"
              style={{ background: 'linear-gradient(rgba(255,176,32,.22), transparent 72%)', clipPath: 'polygon(42% 0,58% 0,100% 100%,0 100%)' }} />
            <svg viewBox="0 0 800 360" className="w-full h-auto block" role="img" aria-label="Geige mit Saiten G D A E">
              <defs>
                <radialGradient id="vwood" cx="42%" cy="46%" r="72%">
                  <stop offset="0%" stopColor="#c96a28" />
                  <stop offset="45%" stopColor="#9c4416" />
                  <stop offset="78%" stopColor="#6e2a0c" />
                  <stop offset="100%" stopColor="#451a06" />
                </radialGradient>
                <linearGradient id="vneck" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#3a2415" />
                  <stop offset="100%" stopColor="#170d06" />
                </linearGradient>
              </defs>
              {/* Hals + Griffbrett */}
              <polygon points="318,152 648,164 648,196 318,208" fill="url(#vneck)" />
              <polygon points="330,158 646,168 646,192 330,202" fill="#100a06" />
              {/* Wirbelkasten + Schnecke */}
              <rect x={646} y={162} width={58} height={36} rx={8} fill="#4a2410" />
              <circle cx={722} cy={180} r={27} fill="none" stroke="#7a3a14" strokeWidth={11} />
              <circle cx={722} cy={180} r={12} fill="none" stroke="#9c521e" strokeWidth={8} />
              <circle cx={722} cy={180} r={3.5} fill="#c96a28" />
              {[0, 1, 2, 3].map((i) => (
                <g key={i} stroke="#1c1008" strokeWidth={5} strokeLinecap="round">
                  <line x1={658 + i * 13} y1={i % 2 ? 196 : 164} x2={658 + i * 13} y2={i % 2 ? 216 : 144} />
                </g>
              ))}
              {/* Korpus */}
              <path d="M128,82 C72,82 42,122 58,156 C66,173 66,187 58,204 C42,238 72,278 128,278 C166,278 182,252 204,243 C224,252 244,272 284,265 C330,257 346,224 332,196 C325,182 325,178 332,164 C346,136 330,103 284,95 C244,88 224,108 204,117 C182,108 166,82 128,82 Z"
                fill="url(#vwood)" stroke="#2e1204" strokeWidth={3} />
              <path d="M128,94 C82,94 56,126 69,155 C76,171 76,189 69,205 C56,234 82,266 128,266 C160,266 176,244 196,235 C216,244 238,260 276,254 C314,248 328,222 317,198 C311,186 311,174 317,162 C328,138 314,112 276,106 C238,100 216,116 196,125 C176,116 160,94 128,94 Z"
                fill="none" stroke="#e8a558" strokeWidth={1.4} opacity={0.55} />
              {/* F-Löcher */}
              <path d="M252,128 q16,10 8,26 q-7,14 4,26" fill="none" stroke="#1c0a02" strokeWidth={6} strokeLinecap="round" />
              <path d="M252,232 q16,-10 8,-26 q-7,-14 4,-26" fill="none" stroke="#1c0a02" strokeWidth={6} strokeLinecap="round" />
              <circle cx={258} cy={126} r={5} fill="#1c0a02" />
              <circle cx={258} cy={234} r={5} fill="#1c0a02" />
              {/* Steg, Saitenhalter, Kinnhalter */}
              <rect x={292} y={140} width={11} height={80} rx={3} fill="#e8c890" stroke="#8a5f2a" />
              <polygon points="86,158 176,168 176,192 86,202" fill="#170d06" />
              <ellipse cx={104} cy={238} rx={42} ry={24} fill="#100a06" stroke="#3a2415" strokeWidth={2} />
              {/* Saiten E oben bis G unten */}
              {[3, 2, 1, 0].map((si) => {
                const y = vStringY[si];
                const active = vActive.some((a) => a.stringIdx === si);
                const expected = vExpectedPos?.stringIdx === si;
                return (
                  <g key={si}>
                    <line x1={92} y1={y + (180 - y) * 0.18} x2={700} y2={180 + (y - 180) * 0.42}
                      stroke={active ? '#ffb020' : expected ? '#ff7a1a' : '#e8dcc0'}
                      strokeWidth={active ? 4.4 : 1.6 + (3 - si) * 0.55}
                      className={active ? 'string-vibrate' : ''} opacity={active || expected ? 1 : 0.88} />
                    <text x={660} y={y - 8} fontSize={17} fontWeight={700}
                      fill={active ? '#ffb020' : '#cbbf9f'}>{V_STRINGS[si].name}</text>
                  </g>
                );
              })}
            </svg>
            {/* Bogen */}
            <div className="absolute top-[6%] bottom-[6%] w-[5px] rounded-full pointer-events-none"
              style={{
                left: `${bowAnim.x}%`,
                background: 'linear-gradient(#e8c890,#8a5f2a)',
                boxShadow: '3px 0 0 rgba(255,243,214,.85), 0 0 18px rgba(255,176,32,.35)',
                transform: `rotate(${bowAnim.down ? 7 : -7}deg)`,
                opacity: bowAnim.active ? 1 : 0.45,
                transition: 'left .32s ease, transform .32s ease, opacity .2s',
              }}>
              <span className="absolute -top-1 left-1/2 -translate-x-1/2 mono text-[10px] font-bold bg-black/75 text-[var(--amber)] rounded px-1.5 py-0.5 whitespace-nowrap">
                {bowAnim.down ? '⊓ Abstrich' : '∨ Aufstrich'}
              </span>
            </div>
          </div>
          <p className="mt-2 text-xs text-[var(--muted)] flex items-center gap-1.5 flex-wrap">
            <Volume2 size={13} /> Über eine Saite ziehen = Bogenstrich (Tempo = Lautstärke, Richtungswechsel = neuer Strich) ·
            Klicken/Zupfen bei Pizzicato · Loslassen = natürlicher Ausklang.
          </p>
        </section>

        {/* ===== Griffbrett ===== */}
        <section className={`${panel} p-3 sm:p-4`} aria-label="Griffbrett"
          onPointerUp={(e) => {
            const key = vPointerRef.current.get(e.pointerId);
            if (key && key.startsWith('fb')) { vNoteOff(key); vPointerRef.current.delete(e.pointerId); }
          }}
          onPointerCancel={(e) => {
            const key = vPointerRef.current.get(e.pointerId);
            if (key && key.startsWith('fb')) { vNoteOff(key); vPointerRef.current.delete(e.pointerId); }
          }}>
          <div className="flex items-center gap-2 mb-2 flex-wrap">
            <Music4 size={18} className="text-[var(--orange)]" />
            <h2 className="font-bold">Griffbrett</h2>
            <span className="text-xs text-[var(--muted)]">0 = leer · 1–12 Halbtöne bis 3. Lage · Zahl = Finger</span>
            <div className="ml-auto flex rounded-lg overflow-hidden border border-[var(--line)]" role="group" aria-label="Tastatur-Modus">
              {(['chromatisch', 'saiten'] as const).map((m) => (
                <button key={m} onClick={() => setVKeyMode(m)} aria-pressed={vKeyMode === m}
                  className={`px-2.5 py-1.5 font-bold text-xs ${vKeyMode === m ? 'bg-[var(--red)] text-white' : 'bg-[var(--panel2)]'}`}>
                  {m === 'chromatisch' ? 'Tastatur A W S E D…' : 'Saiten Q W E R + Zahlen'}
                </button>
              ))}
            </div>
          </div>
          <div className="overflow-x-auto pb-1">
            <div className="min-w-[680px]">
              <div className="grid gap-1 mb-1" style={{ gridTemplateColumns: '64px repeat(13, 1fr)' }}>
                <span className="text-[10px] text-[var(--muted)] font-semibold">SAITE</span>
                {Array.from({ length: 13 }, (_, p) => (
                  <span key={p} className={`mono text-center text-[10px] ${p === 0 ? 'text-[var(--amber)] font-bold' : 'text-[var(--muted)]'}`}>
                    {p}{[3, 5, 7, 10].includes(p) ? ' ●' : p === 12 ? ' ●●' : ''}
                  </span>
                ))}
              </div>
              {[3, 2, 1, 0].map((si) => (
                <div key={si} className="grid gap-1 mb-1 items-stretch" style={{ gridTemplateColumns: '64px repeat(13, 1fr)' }}>
                  <button className={`rounded-lg border font-bold text-sm py-2 transition active:scale-95 ${vSelString === si && vKeyMode === 'saiten'
                    ? 'border-[var(--amber)] bg-[#2a1c05] text-[var(--amber)]' : 'border-[var(--line)] bg-[var(--panel2)]'}`}
                    onClick={() => { setVSelString(si); playTuner(si); }}
                    title={`${V_STRINGS[si].label} leer anspielen`}>
                    {V_STRINGS[si].name}<span className="block text-[10px] font-semibold text-[var(--muted)]">{V_STRINGS[si].roman} · {['Q', 'W', 'E', 'R'][si]}</span>
                  </button>
                  {Array.from({ length: 13 }, (_, pos) => {
                    const midi = V_STRINGS[si].midi + pos;
                    const active = vActive.some((a) => a.stringIdx === si && a.pos === pos);
                    const expected = vExpectedPos?.stringIdx === si && vExpectedPos?.pos === pos;
                    const keyLabel = vKeyMode === 'saiten' && vSelString === si
                      ? (pos === 0 ? ['Q', 'W', 'E', 'R'][si] : pos <= 9 ? String(pos) : pos === 10 ? '0' : pos === 11 ? '-' : 'ß')
                      : '';
                    return (
                      <button key={pos} aria-label={`${V_STRINGS[si].name}-Saite Position ${pos}, ${noteName(midi)}, Finger ${fingerFor(pos)}`}
                        className="relative rounded-lg border py-2 px-0.5 touch-none select-none transition"
                        style={{
                          background: active ? 'linear-gradient(#ffb020,#ff7a1a)'
                            : expected ? 'linear-gradient(#fff3d6,#ffd60a)'
                            : pos === 0 ? '#2a1c10' : `linear-gradient(160deg, #3a2415, #1a1008 ${55 + pos * 3}%)`,
                          borderColor: expected ? 'var(--orange)' : active ? '#fff' : '#4a3220',
                          boxShadow: expected ? '0 0 0 2px var(--orange), 0 0 16px rgba(255,176,32,.6)' : undefined,
                          color: active || expected ? '#1c1005' : 'var(--ink)',
                        }}
                        onPointerDown={(e) => {
                          e.preventDefault(); ensureCtx();
                          const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
                          const cents = pos === 0 ? 0 : Math.round(Math.max(-45, Math.min(45, ((e.clientX - r.left) / r.width - 0.5) * 90)));
                          const key = `fb${si}`;
                          vPointerRef.current.set(e.pointerId, key);
                          setVSelString(si);
                          vNoteOn(key, midi, { stringIdx: si, pos, cents });
                        }}
                        onPointerEnter={(e) => {
                          if (e.buttons === 0) return;
                          const key = `fb${si}`;
                          const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
                          const cents = pos === 0 ? 0 : Math.round(Math.max(-45, Math.min(45, ((e.clientX - r.left) / r.width - 0.5) * 90)));
                          vPointerRef.current.set(e.pointerId, key);
                          if (vHeldRef.current.has(key)) vGliss(key, midi, si, pos, cents);
                          else vNoteOn(key, midi, { stringIdx: si, pos, cents });
                        }}
                        onPointerMove={(e) => {
                          /* Wackeln = Vibrato verstärken */
                          const key = `fb${si}`;
                          if (vHeldRef.current.has(key) && e.buttons > 0) {
                            const wiggle = Math.min(34, Math.abs(e.movementX || 0) * 2.4);
                            if (wiggle > 3) vVoicesRef.current.get(key)?.setVibrato(vibDepth + wiggle);
                          }
                        }}
                        onContextMenu={(e) => e.preventDefault()}>
                        <span className="block font-bold text-[11px] leading-tight">{noteName(midi)}</span>
                        <span className={`block text-[10px] leading-tight ${active || expected ? 'text-[#571407]' : 'text-[var(--amber)]'}`}>
                          F{fingerFor(pos)}{keyLabel ? ` · ${keyLabel}` : ''}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
          <p className="text-xs text-[var(--muted)]">
            Ziehen auf einer Saite = Glissando/Portamento · Wackeln oder Taste <b className="mono text-[var(--amber)]">V</b> = Vibrato ·
            zwei Saiten gleichzeitig = Doppelgriff (Multi-Touch) · Zellenmitte = sauber intoniert, Rand = zu hoch/tief.
          </p>

          {/* Stimmgerät */}
          <div className="mt-3 rounded-xl border border-[var(--line)] bg-[var(--panel2)] p-3">
            <div className="flex items-center gap-2 flex-wrap">
              <Target size={16} className="text-[var(--orange)]" />
              <h3 className="font-bold text-sm">Stimmgerät</h3>
              {V_STRINGS.map((s, si) => (
                <button key={s.name} onClick={() => playTuner(si)}
                  className={`px-3 py-1.5 rounded-lg font-bold text-sm transition active:scale-95 ${tunerString === si
                    ? 'bg-[var(--amber)] text-black' : 'bg-black/40 border border-[var(--line)]'}`}>
                  {s.label}
                </button>
              ))}
              <span className="mono text-sm ml-auto">
                {lastNote} · <b className={Math.abs(vCents) <= 10 ? 'text-[#06d6a0]' : 'text-[var(--red)]'}>
                  {vCents > 0 ? `+${vCents}` : vCents} Cent
                </b> {Math.abs(vCents) <= 10 ? '✓ genau' : vCents > 0 ? 'zu hoch' : 'zu tief'}
              </span>
            </div>
            <div className="relative h-3 mt-2 rounded-full bg-black/60 border border-[var(--line)] overflow-hidden">
              <div className="absolute left-1/2 top-0 bottom-0 w-[3px] bg-[#06d6a0] -translate-x-1/2" />
              <div className="absolute top-0 bottom-0 w-[5px] rounded bg-[var(--amber)] transition-all duration-150"
                style={{ left: `calc(${Math.min(98, Math.max(2, 50 + vCents))}% - 2px)` }} />
            </div>
            <div className="flex justify-between text-[10px] text-[var(--muted)] mono mt-0.5">
              <span>-50 zu tief</span><span>0</span><span>+50 zu hoch</span>
            </div>
          </div>
        </section>
      </div>

      {/* ===== Klang-Regler + Begleitung ===== */}
      <section className={`${panel} mt-4 p-3 sm:p-4`} aria-label="Geigen-Klang und Begleitung">
        <div className="flex items-center gap-2 mb-3 flex-wrap">
          <AudioLines size={18} className="text-[var(--orange)]" />
          <h2 className="font-bold">Klang &amp; Begleitung</h2>
          <span className="text-xs text-[var(--muted)]">Volume / Konzertsaal-Reverb / Filter = Regler oben</span>
          <div className="ml-auto flex flex-wrap gap-1.5">
            <button aria-pressed={droneOn}
              className={`${btn} border ${droneOn ? 'bg-[var(--amber)] text-black border-[var(--amber)]' : 'bg-[var(--panel2)] border-[var(--line)]'}`}
              onClick={() => { ensureCtx(); setDroneOn(!droneOn); }}>
              <Waves size={15} /> Drone (Grundton)
            </button>
            <button aria-pressed={chordsOn}
              className={`${btn} border ${chordsOn ? 'bg-[var(--amber)] text-black border-[var(--amber)]' : 'bg-[var(--panel2)] border-[var(--line)]'}`}
              onClick={() => { ensureCtx(); setChordsOn(!chordsOn); }}>
              <Piano size={15} /> Klavier-Akkorde
            </button>
            <button aria-pressed={metronome}
              className={`${btn} border ${metronome ? 'bg-[var(--amber)] text-black border-[var(--amber)]' : 'bg-[var(--panel2)] border-[var(--line)]'}`}
              onClick={() => { ensureCtx(); setMetronome(!metronome); }}>
              Metronom {Math.round(bpm)} BPM
            </button>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-x-5 gap-y-3">
          <label className="text-sm">
            <span className="flex justify-between font-semibold">
              <span>Vibrato-Stärke</span><span className="mono text-[var(--amber)]">{vibDepth} Cent</span>
            </span>
            <input type="range" min={0} max={60} value={vibDepth} className="w-full" aria-label="Vibrato-Stärke"
              onChange={(e) => {
                const v = parseInt(e.target.value, 10); setVibDepth(v);
                vVoicesRef.current.forEach((voice) => voice.setVibrato(v));
              }} />
          </label>
          <label className="text-sm">
            <span className="flex justify-between font-semibold">
              <span>Vibrato-Geschwindigkeit</span><span className="mono text-[var(--amber)]">{vibRate.toFixed(1)} Hz</span>
            </span>
            <input type="range" min={30} max={80} value={Math.round(vibRate * 10)} className="w-full" aria-label="Vibrato-Geschwindigkeit"
              onChange={(e) => setVibRate(parseInt(e.target.value, 10) / 10)} />
          </label>
          <label className="text-sm">
            <span className="flex justify-between font-semibold">
              <span>Bogen-Druck / Helligkeit</span><span className="mono text-[var(--amber)]">{bowPressure}</span>
            </span>
            <input type="range" min={0} max={100} value={bowPressure} className="w-full" aria-label="Bogen-Druck und Helligkeit"
              onChange={(e) => setBowPressure(parseInt(e.target.value, 10))} />
          </label>
        </div>
      </section>

      <div className="grid lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] gap-4 mt-4">
        {seqSection}
        {padsSection}
      </div>
    </>
  );

  /* ---------- Saxophon-Ansicht ---------- */
  const saxKeyBtn = (key: SaxKeyId, big = false) => {
    const pressed = saxKeys.includes(key);
    const expected = saxExpectedKeys.includes(key);
    return (
      <button key={key} aria-label={`Klappe ${SAX_KEY_LABELS[key]}`} aria-pressed={pressed}
        onPointerDown={(e) => { e.preventDefault(); toggleSaxKey(key); }}
        onContextMenu={(e) => e.preventDefault()}
        className={`relative flex flex-col items-center justify-center rounded-full border touch-none select-none transition active:scale-95 ${big ? 'w-14 h-14 sm:w-16 sm:h-16' : 'min-h-[44px] px-2 py-1.5 rounded-xl w-full'}`}
        style={{
          background: pressed
            ? 'radial-gradient(circle at 35% 30%, #fff3d6, #ffb020 55%, #b8740a)'
            : 'radial-gradient(circle at 35% 30%, #fdf8ec, #d8c9a8 60%, #8a7d5c)',
          borderColor: expected ? 'var(--orange)' : pressed ? '#fff' : '#6e5a34',
          boxShadow: expected
            ? '0 0 0 3px var(--orange), 0 0 18px rgba(255,176,32,.75)'
            : pressed ? '0 0 20px rgba(255,176,32,.8), inset 0 -4px 8px rgba(0,0,0,.3)'
            : 'inset 0 -4px 8px rgba(0,0,0,.25), 0 4px 10px rgba(0,0,0,.45)',
          color: '#3a2a08',
        }}>
        <span className={`font-bold leading-tight text-center ${big ? 'text-[11px] sm:text-xs' : 'text-[11px]'}`}>
          {SAX_KEY_LABELS[key]}
        </span>
        {expected && !pressed && <span className="absolute -top-1.5 -right-1.5 w-3.5 h-3.5 rounded-full bg-[var(--red)] border-2 border-white animate-pulse" />}
      </button>
    );
  };
  const saxSection = (
    <>
      {/* ===== Sax-Klassiker ===== */}
      <section className="mt-4">
        <div className="flex items-center gap-2 mb-2 flex-wrap">
          <ListMusic size={18} className="text-[var(--orange)]" />
          <h2 className="font-bold text-lg">10 Saxophon-Klassiker zum Nachspielen</h2>
          <button className={`${btn} ml-auto ${saxMode === 'free' ? 'bg-[var(--red)] text-white' : 'bg-[var(--panel2)] border border-[var(--line)]'}`}
            onClick={() => { stopAllSax(); setSaxMode('free'); setSaxPlayState('idle'); setSaxFeedback(''); }}>
            <Sparkles size={15} /> Freemode
          </button>
        </div>
        <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar">
          {SAX_SONGS.map((s, i) => (
            <button key={s.id} onClick={() => selectSaxSong(i)}
              className={`shrink-0 w-[182px] text-left rounded-xl border p-3 transition active:scale-[0.98] ${saxMode === 'song' && saxSongIdx === i
                ? 'border-[var(--amber)] bg-[#2a1c05]' : 'border-[var(--line)] bg-[var(--panel)] hover:border-[#4a4a54]'}`}>
              <div className="mono text-[11px] text-[var(--muted)]">#{i + 1} · {s.bpm} BPM · {s.timeSig}/4{s.swing ? ' · Swing' : ''}</div>
              <div className="font-bold leading-snug mt-0.5 [overflow-wrap:anywhere]">{s.title}</div>
              <div className="text-xs text-[var(--muted)] [overflow-wrap:anywhere]">{s.composer}</div>
              <div className="text-[11px] text-[var(--muted)] [overflow-wrap:anywhere]">{s.style} · {s.keyLabel}</div>
              <div className="flex items-center gap-1 mt-1.5">
                <span className="flex" aria-label={`Schwierigkeit ${s.stars} von 10`}>
                  {Array.from({ length: 5 }, (_, k) => (
                    <Star key={k} size={12} className={k < Math.ceil(s.stars / 2) ? 'text-[var(--amber)]' : 'text-[#3a3a44]'}
                      fill={k < Math.ceil(s.stars / 2) ? 'currentColor' : 'none'} />
                  ))}
                </span>
                <span className="text-[11px] font-semibold text-[var(--orange)]">{s.level} · {s.stars}/10</span>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* ===== Sax-Notenblatt ===== */}
      <section className={`${panel} mt-2 p-3 sm:p-4`}>
        <div className="flex flex-wrap items-center gap-2 mb-3">
          <Music size={18} className="text-[var(--orange)]" />
          <h2 className="font-bold">Notenblatt</h2>
          <div className="flex rounded-lg overflow-hidden border border-[var(--line)]" role="group" aria-label="Notenblatt gegriffen oder klingend">
            {(['gegriffen', 'klingend'] as const).map((m) => (
              <button key={m} onClick={() => setSaxSheetMode(m)} aria-pressed={saxSheetMode === m}
                className={`px-3 py-1.5 font-bold text-xs sm:text-sm ${saxSheetMode === m ? 'bg-[var(--amber)] text-black' : 'bg-[var(--panel2)]'}`}>
                {m === 'gegriffen' ? 'Gegriffen' : `Klingend (${saxType})`}
              </button>
            ))}
          </div>
          <span className="mono text-xs sm:text-sm bg-black/50 border border-[#4a3205] rounded-lg px-2.5 py-1.5 text-[var(--lcd)]">
            Griff <b>{saxWritten !== null ? noteName(saxWritten) : '—'}</b>
            {' → '}klingt <b>{saxSounding !== null ? noteName(saxSounding) : '—'}</b>
          </span>
          {saxMode === 'song' ? (
            <>
              <button className={`${btn} bg-[var(--orange)] text-black ml-auto`} onClick={listenSaxSong}>
                <Play size={15} /> Anhören
              </button>
              <button className={`${btn} bg-[var(--red)] text-white`} onClick={startSaxLearn}>
                <Wind size={15} /> Nachspielen
              </button>
              {(saxPlayState === 'listen' || saxPlayState === 'learn') && (
                <button className={`${btn} bg-[var(--panel2)] border border-[var(--line)]`}
                  onClick={() => { stopAllSax(); setSaxPlayState('idle'); setSaxSongPos(0); }}>
                  <Square size={15} /> Stopp
                </button>
              )}
              <label className="flex items-center gap-2 text-sm">
                <Gauge size={15} className="text-[var(--muted)]" />
                <span className="mono font-bold">{Math.round(saxTempo * 100)}%</span>
                <input type="range" min={50} max={120} value={Math.round(saxTempo * 100)}
                  onChange={(e) => setSaxTempo(parseInt(e.target.value, 10) / 100)}
                  className="w-24" aria-label="Tempo in Prozent" />
              </label>
              <button aria-pressed={saxLoop}
                className={`${btn} border ${saxLoop ? 'bg-[var(--amber)] text-black border-[var(--amber)]' : 'bg-[var(--panel2)] border-[var(--line)]'}`}
                onClick={() => setSaxLoop(!saxLoop)}>
                <Repeat size={15} /> Loop üben
              </button>
            </>
          ) : (
            <>
              <label className="ml-auto flex items-center gap-2 text-sm">
                <span className="text-[var(--muted)]">Quantisierung</span>
                <select value={saxQuantize} onChange={(e) => setSaxQuantize(e.target.value as typeof saxQuantize)}
                  className="bg-[var(--panel2)] border border-[var(--line)] rounded-lg px-2 py-1.5 font-semibold">
                  <option value="aus">Aus</option>
                  <option value="1/4">1/4</option>
                  <option value="1/8">1/8</option>
                  <option value="1/16">1/16</option>
                  <option value="swing">Swing (Jazz)</option>
                </select>
              </label>
              <button className={`${btn} bg-[var(--panel2)] border border-[var(--line)]`}
                onClick={() => { saxLiveRef.current = []; setSaxLiveNotes([]); saxCursorRef.current = 0; }}>
                <RotateCcw size={15} /> Blatt leeren
              </button>
              <button className={`${btn} bg-[var(--orange)] text-black`} onClick={() => startPlayback()}>
                <Play size={15} /> Blatt abspielen
              </button>
            </>
          )}
        </div>

        <SaxSheet notes={saxSheetNotes} beatsPerBar={saxMode === 'song' ? saxSong.timeSig : 4}
          dynamic={V_DYNAMICS[saxDynIdx].label}
          currentKey={saxMode === 'song' && saxPlayState === 'listen' ? `ss${saxSongPos}` : null}
          expectedKey={saxMode === 'song' && saxPlayState === 'learn' ? `ss${saxSongPos}` : null} />

        {saxMode === 'song' && (saxPlayState === 'learn' || saxPlayState === 'learnDone') && (
          <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2">
            <div className="flex items-center gap-2 flex-1 min-w-[180px]">
              <div className="h-2.5 flex-1 rounded-full bg-black/60 overflow-hidden border border-[var(--line)]">
                <div className="h-full bg-gradient-to-r from-[var(--amber)] to-[var(--red)] transition-all" style={{ width: `${saxLearnPct}%` }} />
              </div>
              <span className="mono text-sm font-bold">{saxLearnPct}%</span>
            </div>
            <span className="mono text-sm">Punkte <b className="text-[var(--amber)]">{score}</b></span>
            <span className="mono text-sm">Combo <b className="text-[var(--orange)]">×{combo}</b></span>
            <span className="mono text-sm">Fehler <b className="text-[var(--red)]">{errors}</b></span>
            <span className="mono text-sm">Genauigkeit <b className="text-[var(--amber)]">{accuracy}%</b></span>
            {saxPlayState === 'learn' && saxExpected !== null && (
              <span className="text-sm">Nächste Note: <b className="text-[var(--amber)]">
                {noteName(saxExpected)} greifen (klingt {noteName(saxExpected + saxTranspose)})
              </b> · Klappen mit rotem Punkt drücken, dann anblasen</span>
            )}
            {saxFeedback && saxPlayState === 'learn' && (
              <span className={`font-bold ${saxFeedback.startsWith('Zu') ? 'text-[var(--red)]' : 'text-[#06d6a0]'}`}>{saxFeedback}</span>
            )}
            {saxPlayState === 'learnDone' && (
              <span className="font-bold text-[var(--amber)] flex items-center gap-2 flex-wrap">
                <Check size={17} /> Geschafft! {rating} · Genauigkeit {accuracy}%
                <button className={`${btn} bg-[var(--red)] text-white`} onClick={startSaxLearn}>Nochmal</button>
              </span>
            )}
          </div>
        )}
        {saxMode === 'song' && saxPlayState === 'idle' && (
          <p className="mt-2 text-sm text-[var(--muted)]">
            „Anhören“ spielt mit Griff-Anzeige und Schallbecher-Animation vor, „Nachspielen“ wartet auf den richtigen Griff.
            {saxSong.swing ? ' Dieses Stück wird mit Swing-Feeling gespielt.' : ''}
          </p>
        )}
      </section>

      {/* ===== Typ / Mundstück / Technik / Dynamik ===== */}
      <section className="mt-4 flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Saxophon-Typ">
          {SAX_TYPES.map((t) => (
            <button key={t.id}
              onClick={() => {
                setSaxType(t.id);
                saxCfgRef.current = { ...saxCfgRef.current, type: t.id };
                ensureCtx();
                const m = saxCurrentRef.current ?? 69;
                window.setTimeout(() => { saxNoteOn(m); window.setTimeout(() => saxNoteOff(), 800); }, 30);
              }}
              className={`px-3 py-2 rounded-lg font-semibold text-sm transition active:scale-95 ${saxType === t.id
                ? 'bg-[var(--amber)] text-black' : 'bg-[var(--panel)] border border-[var(--line)] hover:border-[#4a4a54]'}`}>
              {t.id} <span className="text-[11px] opacity-75">{t.desc}</span>
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-1.5 sm:ml-auto" role="group" aria-label="Dynamik">
          <span className="text-xs uppercase tracking-wider text-[var(--muted)] font-semibold">Dynamik</span>
          {V_DYNAMICS.map((d, i) => (
            <button key={d.label} onClick={() => setSaxDynIdx(i)} aria-pressed={saxDynIdx === i}
              className={`px-2.5 py-1.5 rounded-md font-bold italic text-sm transition active:scale-95 ${saxDynIdx === i
                ? 'bg-[var(--amber)] text-black' : 'bg-[var(--panel)] border border-[var(--line)]'}`}>
              {d.label}
            </button>
          ))}
        </div>
      </section>
      <section className="mt-2 flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Spieltechnik">
          {SAX_TECHNIQUES.map((t) => (
            <button key={t}
              onClick={() => {
                ensureCtx();
                saxSetTechniqueLive(t);
                if (t === 'Altissimo' && !saxBlowRef.current.active) {
                  window.setTimeout(() => { saxNoteOn(88); window.setTimeout(() => saxNoteOff(), 900); }, 30);
                }
              }}
              className={`px-3 py-2 rounded-lg font-semibold text-sm transition active:scale-95 ${saxTechnique === t
                ? 'bg-[var(--red)] text-white' : 'bg-[var(--panel)] border border-[var(--line)] hover:border-[#4a4a54]'}`}>
              {t}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-1.5 sm:ml-auto" role="group" aria-label="Mundstück">
          <span className="text-xs uppercase tracking-wider text-[var(--muted)] font-semibold self-center">Mundstück</span>
          {SAX_MOUTHPIECES.map((m) => (
            <button key={m.id} onClick={() => { setSaxMouthpiece(m.id); ensureCtx(); }}
              className={`px-3 py-2 rounded-lg font-semibold text-sm transition active:scale-95 ${saxMouthpiece === m.id
                ? 'bg-[var(--orange)] text-black' : 'bg-[var(--panel)] border border-[var(--line)] hover:border-[#4a4a54]'}`}>
              {m.id} <span className="text-[11px] opacity-75">{m.desc}</span>
            </button>
          ))}
        </div>
      </section>

      {/* ===== Saxophon XXL + Griffsystem ===== */}
      <div className="grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-4 mt-3">
        <section className={`${panel} p-2 sm:p-3`} aria-label="Saxophon">
          <div className="relative w-full rounded-xl overflow-hidden select-none"
            style={{ background: 'radial-gradient(760px 420px at 50% 0%, #3a2a10 0%, #1a1214 52%, #0a0a0c 100%)' }}>
            <div className="spotlight absolute inset-y-0 left-[30%] w-[36%] pointer-events-none"
              style={{ background: 'linear-gradient(rgba(255,176,32,.26), transparent 72%)', clipPath: 'polygon(42% 0,58% 0,100% 100%,0 100%)' }} />
            <svg viewBox="0 0 520 560" className="w-full h-auto block max-h-[560px]" role="img"
              aria-label={`${saxType}-Saxophon`}>
              <defs>
                <linearGradient id="saxgold" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#8a5a0a" />
                  <stop offset="28%" stopColor="#f4c95d" />
                  <stop offset="52%" stopColor="#ffe29a" />
                  <stop offset="76%" stopColor="#c98f1e" />
                  <stop offset="100%" stopColor="#6e4406" />
                </linearGradient>
                <radialGradient id="saxbell" cx="50%" cy="50%" r="55%">
                  <stop offset="0%" stopColor="#2a1a04" />
                  <stop offset="55%" stopColor="#7a5208" />
                  <stop offset="82%" stopColor="#f4c95d" />
                  <stop offset="100%" stopColor="#8a5a0a" />
                </radialGradient>
              </defs>
              {saxType === 'Sopran' ? (
                <>
                  <polygon points="238,18 282,18 272,64 248,64" fill="#1c1008" />
                  <path d="M248,64 L272,64 L286,430 L234,430 Z" fill="url(#saxgold)" stroke="#5c3c06" strokeWidth={3} />
                  <ellipse cx={260} cy={468} rx={74} ry={42} fill="url(#saxbell)" stroke="#f4c95d" strokeWidth={4}
                    style={{ transform: saxBlowing ? 'scale(1.07)' : 'scale(1)', transformOrigin: '260px 468px', transition: 'transform .18s' }} />
                  <ellipse cx={260} cy={468} rx={40} ry={20} fill="#1a0f02" opacity={saxBlowing ? 0.55 : 0.9} />
                </>
              ) : (
                <>
                  <polygon points="330,26 378,14 392,52 352,70" fill="#1c1008" />
                  <path d="M352,64 C310,40 262,52 252,96 L246,150 L300,150 L306,104 C312,78 338,72 360,86 Z"
                    fill="url(#saxgold)" stroke="#5c3c06" strokeWidth={3} />
                  <path d="M246,140 L302,140 L318,420 C320,478 282,516 228,516 C168,516 132,476 136,416 L142,330 L196,330 L192,414 C190,450 206,468 230,468 C256,468 268,448 266,412 Z"
                    fill="url(#saxgold)" stroke="#5c3c06" strokeWidth={3} />
                  <path d="M142,330 L196,330 L202,238 C204,196 232,168 276,162 L300,190 C262,198 248,218 246,248 Z"
                    fill="url(#saxgold)" stroke="#5c3c06" strokeWidth={3} />
                  <ellipse cx={262} cy={196} rx={86} ry={58} fill="url(#saxbell)" stroke="#f4c95d" strokeWidth={5}
                    transform="rotate(-14 262 196)"
                    style={{ transform: saxBlowing ? 'scale(1.08)' : 'scale(1)', transformOrigin: '262px 196px', transition: 'transform .18s' }} />
                  <ellipse cx={262} cy={196} rx={46} ry={28} fill="#1a0f02" transform="rotate(-14 262 196)"
                    opacity={saxBlowing ? 0.5 : 0.92} />
                </>
              )}
              {/* Perlmutt-Klappen am Korpus spiegeln den Griff */}
              {(['L1', 'L2', 'L3', 'R1', 'R2', 'R3'] as SaxKeyId[]).map((k, i) => {
                const x = saxType === 'Sopran' ? 260 : 274;
                const y = (saxType === 'Sopran' ? 130 : 248) + i * 42;
                const pressed = saxKeys.includes(k);
                const expected = saxExpectedKeys.includes(k);
                return (
                  <g key={k}>
                    <line x1={x - 34} y1={y} x2={x + 34} y2={y} stroke="#8a5a0a" strokeWidth={5} />
                    <circle cx={x} cy={y} r={19}
                      fill={pressed ? '#ffb020' : '#fdf8ec'}
                      stroke={expected ? '#e8321e' : '#8a6a2a'} strokeWidth={expected ? 4 : 2.5} />
                    <circle cx={x - 6} cy={y - 6} r={6} fill="#ffffff" opacity={0.75} />
                    <text x={x} y={y + 4} textAnchor="middle" fontSize={12} fontWeight={700} fill="#5c3c06">
                      {k}
                    </text>
                  </g>
                );
              })}
              {saxKeys.includes('oct') && (
                <g>
                  <circle cx={saxType === 'Sopran' ? 226 : 236} cy={saxType === 'Sopran' ? 100 : 216} r={13}
                    fill="#ffb020" stroke="#fff" strokeWidth={2.5} />
                  <text x={saxType === 'Sopran' ? 226 : 236} y={saxType === 'Sopran' ? 104 : 220}
                    textAnchor="middle" fontSize={10} fontWeight={700} fill="#5c3c06">OKT</text>
                </g>
              )}
              {saxBlowing && (
                <g fill="none" stroke="#ffb020" strokeWidth={3.5} opacity={0.85}>
                  <path d="M150,150 q-26,46 0,92" />
                  <path d="M118,132 q-38,64 0,128" opacity={0.55} />
                  <path d="M374,150 q26,46 0,92" />
                  <path d="M406,132 q38,64 0,128" opacity={0.55} />
                </g>
              )}
            </svg>
            <div className="absolute top-2 left-2 mono text-[11px] font-bold bg-black/75 text-[var(--amber)] rounded-lg px-2.5 py-1.5">
              {saxType.toUpperCase()} ({saxTypeOf(saxType).tuning}) · {saxTechnique.toUpperCase()}
              {saxBlowing ? ' · ♪ BLÄST' : ''}
            </div>
          </div>

          {/* Anblasen */}
          <div className="mt-3 flex items-stretch gap-2">
            <button
              className={`flex-1 min-h-[64px] rounded-2xl font-bold text-lg tracking-wide touch-none select-none transition active:scale-[0.98] ${saxBlowing
                ? 'bg-[var(--amber)] text-black shadow-[0_0_28px_rgba(255,176,32,.65)]'
                : 'bg-[var(--red)] text-white shadow-[0_0_20px_rgba(232,50,30,.4)]'}`}
              aria-label="Anblasen, halten zum Spielen"
              onPointerDown={(e) => {
                e.preventDefault(); ensureCtx();
                const m = saxCurrentRef.current;
                if (m !== null) saxNoteOn(m);
                else setSaxFeedback('Dieser Griff ergibt keinen Ton – Klappen anpassen oder Ton unten wählen.');
              }}
              onPointerMove={(e) => {
                if (e.buttons === 0) return;
                const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
                const v = Math.round(Math.min(100, Math.max(5, 100 - ((e.clientY - r.top) / r.height) * 100)));
                setSaxBreath(v);
                saxCfgRef.current = { ...saxCfgRef.current, breath: v };
                saxVoiceRef.current?.setLevel(Math.min(1, (v / 100) * 0.75 + V_DYNAMICS[saxDynIdx].vel * 0.45));
              }}
              onWheel={(e) => {
                const v = Math.round(Math.min(100, Math.max(5, saxBreath - Math.sign(e.deltaY) * 6)));
                setSaxBreath(v);
                saxCfgRef.current = { ...saxCfgRef.current, breath: v };
                saxVoiceRef.current?.setLevel(Math.min(1, (v / 100) * 0.75 + V_DYNAMICS[saxDynIdx].vel * 0.45));
              }}
              onPointerUp={() => saxNoteOff()}
              onPointerLeave={() => { if (saxBlowing) saxNoteOff(); }}
              onPointerCancel={() => saxNoteOff()}
              onContextMenu={(e) => e.preventDefault()}>
              <Wind size={20} className="inline -mt-1 mr-1.5" />
              {saxBlowing ? '♪ Klingt … loslassen = Ausklang' : 'ANBLASEN (halten)'}
              <span className="block text-[11px] font-semibold opacity-80">
                Leertaste geht auch · Ziehen ↑↓ / Mausrad = Anblasstärke {saxBreath}%
              </span>
            </button>
            <div className="w-5 rounded-xl bg-black/60 border border-[var(--line)] relative overflow-hidden" aria-hidden>
              <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-[var(--red)] via-[var(--orange)] to-[var(--amber)] transition-all"
                style={{ height: `${saxBlowing ? saxBreath : Math.round(saxBreath * 0.35)}%` }} />
            </div>
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <button className={`${btn} bg-[var(--panel2)] border border-[var(--line)]`} onClick={saxTongue}>
              Zungenstoß <span className="mono text-[10px] opacity-70">T</span>
            </button>
            <button className={`${btn} bg-[var(--panel2)] border border-[var(--line)]`} onClick={() => saxFallDoit(-1)}>
              Fall ↘
            </button>
            <button className={`${btn} bg-[var(--panel2)] border border-[var(--line)]`} onClick={() => saxFallDoit(1)}>
              Doit ↗
            </button>
            <button className={`${btn} bg-[var(--panel2)] border border-[var(--line)]`}
              onClick={() => { ensureCtx(); saxSetTechniqueLive('Multiphonic'); const m = saxCurrentRef.current ?? 62; saxNoteOn(m); window.setTimeout(() => saxNoteOff(), 1200); }}>
              <Sparkles size={15} /> Multiphonic-Spaß
            </button>
            <label className="flex items-center gap-2 text-sm flex-1 min-w-[170px]">
              <span className="whitespace-nowrap font-semibold">Bend/Gliss <span className="mono text-[var(--amber)]">{saxBend > 0 ? `+${saxBend}` : saxBend}¢</span></span>
              <input type="range" min={-100} max={100} value={saxBend} className="flex-1" aria-label="Bend in Cent"
                onChange={(e) => {
                  const v = parseInt(e.target.value, 10);
                  setSaxBend(v);
                  saxCfgRef.current = { ...saxCfgRef.current, bend: v };
                  saxVoiceRef.current?.bend(v, 0.09);
                }}
                onPointerUp={() => { setSaxBend(0); saxCfgRef.current = { ...saxCfgRef.current, bend: 0 }; saxVoiceRef.current?.bend(0, 0.14); }} />
            </label>
          </div>
          <p className="mt-2 text-xs text-[var(--muted)]">
            Griffwechsel während des Anblasens = Legato ohne Neuansatz · Taste <b className="mono text-[var(--amber)]">G</b> halten = Growl ·
            <b className="mono text-[var(--amber)]"> V</b> = Vibrato verstärken · Wackeln auf der Notenleiste = Vibrato.
          </p>
        </section>

        {/* ===== Griffsystem ===== */}
        <section className={`${panel} p-3 sm:p-4`} aria-label="Griffsystem">
          <div className="flex items-center gap-2 mb-3 flex-wrap">
            <Music4 size={18} className="text-[var(--orange)]" />
            <h2 className="font-bold">Griffsystem</h2>
            <span className="text-sm">
              {saxWritten !== null
                ? <>Ton: <b className="text-[var(--amber)]">{noteName(saxWritten)}</b> gegriffen → <b className="text-[var(--orange)]">{noteName(saxSounding!)}</b> klingend</>
                : <span className="text-[var(--red)] font-semibold">Kein Standard-Griff – Klappen anpassen</span>}
            </span>
            <button className={`${btn} ml-auto bg-[var(--amber)] text-black`} onClick={() => setShowFingering(true)}>
              <BookOpen size={15} /> Grifftabelle
            </button>
          </div>
          <div className="grid grid-cols-[1fr_auto_auto_1fr] gap-x-3 sm:gap-x-5 items-start">
            <div className="space-y-1.5">
              <div className="text-[10px] uppercase tracking-wider text-[var(--muted)] font-semibold text-center">Palm Keys</div>
              {(['palmD', 'palmEb', 'palmE', 'palmF'] as SaxKeyId[]).map((k) => saxKeyBtn(k))}
              <div className="text-[10px] uppercase tracking-wider text-[var(--muted)] font-semibold text-center pt-1">Tief (links)</div>
              {(['lowBb', 'lowB', 'lowCs', 'gsharp'] as SaxKeyId[]).map((k) => saxKeyBtn(k))}
            </div>
            <div className="flex flex-col items-center gap-2">
              <div className="text-[10px] uppercase tracking-wider text-[var(--muted)] font-semibold">Linke Hand</div>
              {saxKeyBtn('oct', true)}
              {saxKeyBtn('L1', true)}
              {saxKeyBtn('bis', true)}
              {saxKeyBtn('L2', true)}
              {saxKeyBtn('L3', true)}
            </div>
            <div className="flex flex-col items-center gap-2">
              <div className="text-[10px] uppercase tracking-wider text-[var(--muted)] font-semibold">Rechte Hand</div>
              <div className="h-14 sm:h-16 flex items-center text-[10px] text-[var(--muted)] text-center leading-tight">Daumen:<br />Oktav links</div>
              {saxKeyBtn('R1', true)}
              <div className="h-14 sm:h-16" />
              {saxKeyBtn('R2', true)}
              {saxKeyBtn('R3', true)}
            </div>
            <div className="space-y-1.5">
              <div className="text-[10px] uppercase tracking-wider text-[var(--muted)] font-semibold text-center">Seitenklappen</div>
              {(['sideBb', 'sideC'] as SaxKeyId[]).map((k) => saxKeyBtn(k))}
              <div className="text-[10px] uppercase tracking-wider text-[var(--muted)] font-semibold text-center pt-1">Tief (rechts)</div>
              {(['lowC', 'lowEb'] as SaxKeyId[]).map((k) => saxKeyBtn(k))}
              <button className={`${btn} w-full justify-center bg-[var(--panel2)] border border-[var(--line)] mt-1`}
                onClick={() => { setSaxKeys([]); saxCurrentRef.current = 73; setLastNote(noteName(73)); }}>
                <RotateCcw size={14} /> Alle los (Cis offen)
              </button>
            </div>
          </div>
          <p className="mt-3 text-xs text-[var(--muted)]">
            Klappen antippen zum Greifen/Loslassen – gedrückte Klappen leuchten gold, der Ton ergibt sich aus der echten Grifftabelle
            (tiefes Bb bis Palm-Key-F). Seiten-Bb/Seiten-C wirken auf den B-Griff. Dann ANBLASEN halten oder Leertaste.
          </p>

          {/* Einfach-Modus: Notenleiste */}
          <div className="mt-4">
            <div className="flex items-center gap-2 flex-wrap mb-2">
              <h3 className="font-bold text-sm">Einfach-Modus: Ton antippen &amp; halten</h3>
              <span className="text-xs text-[var(--muted)]">Klappen werden automatisch gezeigt · Tastatur A W S E D … (T/G/V = Technik)</span>
              <div className="ml-auto flex items-center gap-1.5 flex-wrap">
                <span className="text-[11px] uppercase tracking-wider text-[var(--muted)] font-semibold">Impro-Skala</span>
                <select value={saxScaleRoot} onChange={(e) => setSaxScaleRoot(parseInt(e.target.value, 10))}
                  className="bg-[var(--panel2)] border border-[var(--line)] rounded-lg px-2 py-1.5 text-sm font-semibold"
                  aria-label="Grundton der Skala, gegriffen">
                  {[58, 60, 62, 63, 65, 67, 69, 70, 72, 74].map((m) => (
                    <option key={m} value={m}>{noteName(m).replace(/[0-9]/g, '')}</option>
                  ))}
                </select>
                <select value={saxScaleType} onChange={(e) => setSaxScaleType(e.target.value as typeof saxScaleType)}
                  className="bg-[var(--panel2)] border border-[var(--line)] rounded-lg px-2 py-1.5 text-sm font-semibold"
                  aria-label="Skalenart">
                  <option value="blues">Blues-Skala</option>
                  <option value="dur">Dur</option>
                  <option value="mollpenta">Moll-Pentatonik</option>
                </select>
              </div>
            </div>
            <div className="flex gap-1 overflow-x-auto pb-1.5 no-scrollbar" role="group" aria-label="Notenleiste">
              {Array.from({ length: 29 }, (_, i) => 58 + i).map((midi) => {
                const black = isBlack(midi);
                const active = saxBlowing && saxWritten === midi;
                const expected = saxExpected === midi;
                const inScale = saxScalePcs.has(midi % 12);
                const keyLabel = MIDI_TO_KEY[midi] && !['T', 'G'].includes(MIDI_TO_KEY[midi]) ? MIDI_TO_KEY[midi] : '';
                return (
                  <button key={midi} aria-label={`Ton ${noteName(midi)} greifen und anblasen`}
                    className="relative shrink-0 w-[46px] h-[104px] rounded-b-lg border flex flex-col justify-end items-center pb-1.5 gap-0.5 touch-none select-none transition"
                    style={{
                      background: active ? 'linear-gradient(#ffb020,#ff7a1a)'
                        : expected ? 'linear-gradient(#fff3d6,#ffd60a)'
                        : black ? 'linear-gradient(#3a3a42,#0c0c0f)' : 'linear-gradient(#fffdf6,#e9e2d2)',
                      borderColor: expected ? 'var(--orange)' : '#00000055',
                      boxShadow: expected ? '0 0 0 2px var(--orange), 0 0 14px rgba(255,176,32,.6)' : undefined,
                      color: black && !active && !expected ? '#f4f1ea' : '#2b2620',
                    }}
                    onPointerDown={(e) => { e.preventDefault(); ensureCtx(); saxNoteOn(midi); }}
                    onPointerEnter={(e) => {
                      if (e.buttons > 0 && saxBlowRef.current.active) saxNoteOn(midi);
                      if (e.buttons > 0 && Math.abs(e.movementX || 0) > 4) {
                        saxVoiceRef.current?.setVibrato(saxVib + 26);
                      }
                    }}
                    onPointerUp={() => saxNoteOff()}
                    onPointerLeave={() => { if (saxBlowing && saxWritten === midi) saxNoteOff(); }}
                    onPointerCancel={() => saxNoteOff()}
                    onContextMenu={(e) => e.preventDefault()}>
                    {inScale && (
                      <span className="absolute top-1.5 w-2.5 h-2.5 rounded-full"
                        style={{ background: midi % 12 === saxScaleRoot % 12 ? 'var(--red)' : '#06d6a0' }}
                        title={midi % 12 === saxScaleRoot % 12 ? 'Grundton' : 'Skalenton'} />
                    )}
                    {keyLabel && <span className="mono text-[10px] font-bold opacity-60">{keyLabel}</span>}
                    <span className={`text-[11px] font-bold ${midi % 12 === 0 ? 'text-[var(--red)]' : ''}`}>{noteName(midi)}</span>
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-[var(--muted)]">
              <span className="inline-block w-2.5 h-2.5 rounded-full bg-[#06d6a0] align-middle mr-1" /> Skalenton ·
              <span className="inline-block w-2.5 h-2.5 rounded-full bg-[var(--red)] align-middle mx-1" /> Grundton – damit zum Backing improvisieren.
              Ziehen über die Leiste = Legato/Glissando.
            </p>
          </div>
        </section>
      </div>

      {/* ===== Klang & Begleitung ===== */}
      <section className={`${panel} mt-4 p-3 sm:p-4`} aria-label="Saxophon-Klang und Begleitung">
        <div className="flex items-center gap-2 mb-3 flex-wrap">
          <AudioLines size={18} className="text-[var(--orange)]" />
          <h2 className="font-bold">Klang &amp; Begleitung</h2>
          <div className="flex rounded-lg overflow-hidden border border-[var(--line)]" role="group" aria-label="Raumklang">
            {([['trocken', 'Trocken', 5], ['jazzclub', 'Jazz-Club', 35], ['saal', 'Konzertsaal', 70]] as const).map(([id, label, rev]) => (
              <button key={id} aria-pressed={saxRoom === id}
                onClick={() => { setSaxRoom(id); setReverb(rev); ensureCtx(); }}
                className={`px-3 py-1.5 font-bold text-xs sm:text-sm ${saxRoom === id ? 'bg-[var(--amber)] text-black' : 'bg-[var(--panel2)]'}`}>
                {label}
              </button>
            ))}
          </div>
          <div className="ml-auto flex flex-wrap gap-1.5">
            <button aria-pressed={saxBacking === 'jazz'}
              className={`${btn} border ${saxBacking === 'jazz' ? 'bg-[var(--amber)] text-black border-[var(--amber)]' : 'bg-[var(--panel2)] border-[var(--line)]'}`}
              onClick={() => { ensureCtx(); setSaxBacking(saxBacking === 'jazz' ? 'aus' : 'jazz'); }}
              title="Walking Bass + Ride + Klavier, II-V-I in Bb klingend">
              <Music size={15} /> Jazz-Backing II–V–I
            </button>
            <button aria-pressed={saxBacking === 'blues'}
              className={`${btn} border ${saxBacking === 'blues' ? 'bg-[var(--amber)] text-black border-[var(--amber)]' : 'bg-[var(--panel2)] border-[var(--line)]'}`}
              onClick={() => { ensureCtx(); setSaxBacking(saxBacking === 'blues' ? 'aus' : 'blues'); }}
              title="12 Takte Blues in F klingend">
              Blues-Backing 12 Takte
            </button>
            <button aria-pressed={saxBacking === 'drone'}
              className={`${btn} border ${saxBacking === 'drone' ? 'bg-[var(--amber)] text-black border-[var(--amber)]' : 'bg-[var(--panel2)] border-[var(--line)]'}`}
              onClick={() => { ensureCtx(); setSaxBacking(saxBacking === 'drone' ? 'aus' : 'drone'); }}>
              <Waves size={15} /> Drone
            </button>
            <button aria-pressed={metronome}
              className={`${btn} border ${metronome ? 'bg-[var(--amber)] text-black border-[var(--amber)]' : 'bg-[var(--panel2)] border-[var(--line)]'}`}
              onClick={() => { ensureCtx(); setMetronome(!metronome); }}>
              Metronom {Math.round(bpm)} BPM
            </button>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-x-5 gap-y-3">
          <label className="text-sm">
            <span className="flex justify-between font-semibold">
              <span>Anblasstärke</span><span className="mono text-[var(--amber)]">{saxBreath}%</span>
            </span>
            <input type="range" min={5} max={100} value={saxBreath} className="w-full" aria-label="Anblasstärke"
              onChange={(e) => {
                const v = parseInt(e.target.value, 10); setSaxBreath(v);
                saxCfgRef.current = { ...saxCfgRef.current, breath: v };
                saxVoiceRef.current?.setLevel(Math.min(1, (v / 100) * 0.75 + V_DYNAMICS[saxDynIdx].vel * 0.45));
              }} />
          </label>
          <label className="text-sm">
            <span className="flex justify-between font-semibold">
              <span>Atem / Breathiness</span><span className="mono text-[var(--amber)]">{saxBreathiness}</span>
            </span>
            <input type="range" min={0} max={100} value={saxBreathiness} className="w-full" aria-label="Atemgeräusch"
              onChange={(e) => setSaxBreathiness(parseInt(e.target.value, 10))} />
          </label>
          <label className="text-sm">
            <span className="flex justify-between font-semibold">
              <span>Helligkeit</span><span className="mono text-[var(--amber)]">{saxBright}</span>
            </span>
            <input type="range" min={0} max={100} value={saxBright} className="w-full" aria-label="Helligkeit"
              onChange={(e) => setSaxBright(parseInt(e.target.value, 10))} />
          </label>
          <label className="text-sm">
            <span className="flex justify-between font-semibold">
              <span>Vibrato-Stärke</span><span className="mono text-[var(--amber)]">{saxVib} Cent</span>
            </span>
            <input type="range" min={0} max={60} value={saxVib} className="w-full" aria-label="Vibrato-Stärke"
              onChange={(e) => {
                const v = parseInt(e.target.value, 10); setSaxVib(v);
                saxVoiceRef.current?.setVibrato(v);
              }} />
          </label>
        </div>
        <p className="mt-2 text-xs text-[var(--muted)]">
          Volume / Reverb / Filter = Drehregler oben · Aufnahme, Overdub über Klavier/Drums/Geige, Loop, Count-in und Export wie in allen Modi.
        </p>
      </section>

      <div className="grid lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] gap-4 mt-4">
        {seqSection}
        {padsSection}
      </div>
    </>
  );

  /* ---------- Blechtrommel-Ansicht ---------- */
  const blechVelFromEvent = (e: React.PointerEvent) => {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
    const dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
    const rad = Math.min(1, Math.sqrt(dx * dx + dy * dy));
    return Math.max(0.35, 1.05 - rad * 0.55);
  };
  const blechZoneBtn = (zone: BlechZone) => {
    const meta = BLECH_ZONES[zone];
    const expected = blechExpected?.zone === zone;
    return (
      <button key={zone} aria-label={`${meta.label}, Taste ${meta.keys}`}
        className="relative rounded-xl border px-2 py-2.5 text-left touch-none select-none transition active:scale-95 min-h-[52px]"
        style={{
          background: expected ? 'linear-gradient(#fff3d6,#ffd60a)' : `linear-gradient(160deg, ${meta.color}30, #17171c 78%)`,
          borderColor: expected ? 'var(--orange)' : `${meta.color}88`,
          boxShadow: expected ? '0 0 0 2px var(--orange), 0 0 16px rgba(255,176,32,.65)' : undefined,
          color: expected ? '#1c1005' : 'var(--ink)',
        }}
        onPointerDown={(e) => {
          e.preventDefault();
          hitBlech(zone, blechVelFromEvent(e), zone === 'steel' ? { midi: 72 } : {});
        }}
        onContextMenu={(e) => e.preventDefault()}>
        <span key={blechFx[zone] ?? 0} className={`block font-bold text-[12px] leading-tight [overflow-wrap:anywhere] ${(blechFx[zone] ?? 0) > 0 ? 'pad-hit' : ''}`}>
          {meta.label}
        </span>
        <span className="mono text-[10px] font-bold opacity-70">{meta.keys}</span>
      </button>
    );
  };
  const blechOverlay = (zone: BlechZone, style: React.CSSProperties, label: string, hand?: 'L' | 'R') => {
    const meta = BLECH_ZONES[zone];
    const expected = blechExpected?.zone === zone && (!hand || blechExpected.hand === hand);
    return (
      <button key={`${zone}-${label}`} aria-label={`${meta.label}${hand ? ` ${hand === 'L' ? 'links' : 'rechts'}` : ''}, Taste ${meta.keys}`}
        className="absolute z-20 flex items-center justify-center touch-none select-none rounded-full transition active:scale-95"
        style={{
          ...style,
          background: expected ? 'rgba(255,214,10,.55)' : 'rgba(255,255,255,.04)',
          border: expected ? '3px solid var(--orange)' : '2px dashed rgba(60,40,20,.35)',
          boxShadow: expected ? '0 0 0 3px rgba(255,176,32,.6), 0 0 26px rgba(255,176,32,.8)' : undefined,
        }}
        onPointerDown={(e) => { e.preventDefault(); hitBlech(zone, blechVelFromEvent(e), { hand }); }}
        onContextMenu={(e) => e.preventDefault()}>
        <span key={blechFx[zone] ?? 0}
          className={`mono text-[9px] sm:text-[10px] font-bold bg-black/70 text-[var(--amber)] rounded px-1.5 py-0.5 text-center leading-tight ${(blechFx[zone] ?? 0) > 0 ? 'pad-hit' : ''}`}>
          {label}
        </span>
      </button>
    );
  };
  const steelNotes = blechScale === 'dur' ? [72, 74, 76, 77, 79, 81, 83, 84]
    : Array.from({ length: 13 }, (_, i) => 72 + i);
  const blechBody = blechTypeOf(blechType);
  const blechSection = (
    <>
      {/* ===== Blechtrommel-Stücke ===== */}
      <section className="mt-4">
        <div className="flex items-center gap-2 mb-2 flex-wrap">
          <ListMusic size={18} className="text-[var(--orange)]" />
          <h2 className="font-bold text-lg">10 Blechtrommel-Stücke zum Nachspielen</h2>
          <span className="text-xs text-[var(--muted)]">+ Steel-Drum-Melodie als Bonus</span>
          <button className={`${btn} ml-auto ${blechMode === 'free' ? 'bg-[var(--red)] text-white' : 'bg-[var(--panel2)] border border-[var(--line)]'}`}
            onClick={() => { stopBlech(); setBlechMode('free'); setBlechPlayState('idle'); setBlechPos(-1); setBlechFeedback(''); }}>
            <Sparkles size={15} /> Freemode
          </button>
        </div>
        <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar">
          {BLECH_SONGS.map((s, i) => (
            <button key={s.id} onClick={() => selectBlechSong(i)}
              className={`shrink-0 w-[182px] text-left rounded-xl border p-3 transition active:scale-[0.98] ${blechMode === 'song' && blechSongIdx === i
                ? 'border-[var(--red)] bg-[#2a1210]' : 'border-[var(--line)] bg-[var(--panel)] hover:border-[#4a4a54]'}`}>
              <div className="mono text-[11px] text-[var(--muted)]">#{i + 1} · {s.bpm} BPM · {s.timeSig}</div>
              <div className="font-bold leading-snug mt-0.5 [overflow-wrap:anywhere]">{s.title}</div>
              <div className="text-xs text-[var(--muted)] [overflow-wrap:anywhere]">{s.style}</div>
              <div className="flex items-center gap-1 mt-1.5">
                <span className="flex" aria-label={`Schwierigkeit ${s.stars} von 10`}>
                  {Array.from({ length: 5 }, (_, k) => (
                    <Star key={k} size={12} className={k < Math.ceil(s.stars / 2) ? 'text-[var(--amber)]' : 'text-[#3a3a44]'}
                      fill={k < Math.ceil(s.stars / 2) ? 'currentColor' : 'none'} />
                  ))}
                </span>
                <span className="text-[11px] font-semibold text-[var(--orange)]">{s.level} · {s.stars}/10</span>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* ===== Rhythmusblatt ===== */}
      <section className={`${panel} mt-2 p-3 sm:p-4`}>
        <div className="flex flex-wrap items-center gap-2 mb-3">
          <Music size={18} className="text-[var(--orange)]" />
          <h2 className="font-bold">Rhythmusblatt</h2>
          <span className="text-xs text-[var(--muted)]">Percussion-System · R/L Handsatz · Akzente · Dynamik {V_DYNAMICS[blechDynIdx].label}</span>
          {blechMode === 'free' && (
            <div className="flex rounded-lg overflow-hidden border border-[var(--line)]" role="group" aria-label="Taktart">
              {(['4/4', '2/4', '6/8'] as const).map((ts) => (
                <button key={ts} onClick={() => setBlechTimeSig(ts)} aria-pressed={blechTimeSig === ts}
                  className={`px-3 py-1.5 font-bold text-sm ${blechTimeSig === ts ? 'bg-[var(--red)] text-white' : 'bg-[var(--panel2)]'}`}>
                  {ts}{ts === '2/4' ? ' Marsch' : ''}
                </button>
              ))}
            </div>
          )}
          {blechMode === 'song' ? (
            <>
              <button className={`${btn} bg-[var(--orange)] text-black ml-auto`} onClick={listenBlechSong}>
                <Play size={15} /> Anhören
              </button>
              <button className={`${btn} bg-[var(--red)] text-white`} onClick={startBlechLearn}>
                <Drum size={15} /> Nachspielen
              </button>
              {(blechPlayState === 'listen' || blechPlayState === 'learn') && (
                <button className={`${btn} bg-[var(--panel2)] border border-[var(--line)]`}
                  onClick={() => { stopBlech(); setBlechPlayState('idle'); setBlechPos(-1); }}>
                  <Square size={15} /> Stopp
                </button>
              )}
              <label className="flex items-center gap-2 text-sm">
                <Gauge size={15} className="text-[var(--muted)]" />
                <span className="mono font-bold">{Math.round(blechTempo * 100)}%</span>
                <input type="range" min={50} max={120} value={Math.round(blechTempo * 100)}
                  onChange={(e) => setBlechTempo(parseInt(e.target.value, 10) / 100)}
                  className="w-24" aria-label="Tempo in Prozent" />
              </label>
              <button aria-pressed={blechLoop}
                className={`${btn} border ${blechLoop ? 'bg-[var(--amber)] text-black border-[var(--amber)]' : 'bg-[var(--panel2)] border-[var(--line)]'}`}
                onClick={() => setBlechLoop(!blechLoop)}>
                <Repeat size={15} /> Loop üben
              </button>
            </>
          ) : (
            <>
              <label className="ml-auto flex items-center gap-2 text-sm">
                <span className="text-[var(--muted)]">Quantisierung</span>
                <select value={blechQuantize} onChange={(e) => setBlechQuantize(e.target.value as typeof blechQuantize)}
                  className="bg-[var(--panel2)] border border-[var(--line)] rounded-lg px-2 py-1.5 font-semibold">
                  <option value="aus">Aus</option>
                  <option value="1/8">1/8</option>
                  <option value="1/16">1/16</option>
                </select>
              </label>
              <button className={`${btn} bg-[var(--panel2)] border border-[var(--line)]`}
                onClick={() => { blechLiveRef.current = []; setBlechLiveNotes([]); blechAnchorRef.current = null; }}>
                <RotateCcw size={15} /> Blatt leeren
              </button>
              <button className={`${btn} bg-[var(--orange)] text-black`} onClick={() => startPlayback()}>
                <Play size={15} /> Blatt abspielen
              </button>
            </>
          )}
        </div>

        <BlechSheet notes={blechSheetNotes} beatsPerBar={blechBeatsPerBar}
          timeSig={blechMode === 'song' ? blechSong.timeSig : blechTimeSig}
          dynamic={V_DYNAMICS[blechDynIdx].label}
          activeIdx={blechMode === 'song' && blechPlayState === 'listen' ? blechPos : -1}
          expectedIdx={blechMode === 'song' && blechPlayState === 'learn' ? blechPos : -1} />

        {blechMode === 'song' && (blechPlayState === 'learn' || blechPlayState === 'learnDone') && (
          <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2">
            <div className="flex items-center gap-2 flex-1 min-w-[180px]">
              <div className="h-2.5 flex-1 rounded-full bg-black/60 overflow-hidden border border-[var(--line)]">
                <div className="h-full bg-gradient-to-r from-[var(--amber)] to-[var(--red)] transition-all" style={{ width: `${blechLearnPct}%` }} />
              </div>
              <span className="mono text-sm font-bold">{blechLearnPct}%</span>
            </div>
            <span className="mono text-sm">Punkte <b className="text-[var(--amber)]">{score}</b></span>
            <span className="mono text-sm">Combo <b className="text-[var(--orange)]">×{combo}</b></span>
            <span className="mono text-sm">Fehler <b className="text-[var(--red)]">{errors}</b></span>
            <span className="mono text-sm">Genauigkeit <b className="text-[var(--amber)]">{accuracy}%</b></span>
            {blechPlayState === 'learn' && blechExpected && (
              <span className="text-sm">Nächster Schlag: <b className="text-[var(--amber)]">
                {blechExpected.zone === 'steel' && blechExpected.midi ? noteName(blechExpected.midi) : BLECH_ZONES[blechExpected.zone].label}
                {' '}({blechExpected.hand === 'L' ? 'links' : 'rechts'} · {BLECH_ZONES[blechExpected.zone].keys})
              </b></span>
            )}
            {blechFeedback && blechPlayState === 'learn' && (
              <span className={`font-bold ${blechFeedback.startsWith('Miss') ? 'text-[var(--red)]' : 'text-[#06d6a0]'}`}>{blechFeedback}</span>
            )}
            {blechPlayState === 'learnDone' && (
              <span className="font-bold text-[var(--amber)] flex items-center gap-2 flex-wrap">
                <Check size={17} /> Geschafft! {rating} · Genauigkeit {accuracy}%
                <button className={`${btn} bg-[var(--red)] text-white`} onClick={startBlechLearn}>Nochmal</button>
              </span>
            )}
          </div>
        )}
        {blechMode === 'song' && blechPlayState === 'idle' && (
          <p className="mt-2 text-sm text-[var(--muted)]">
            „Anhören“ spielt mit Markierung auf Blatt und Trommel plus Stock-Animation vor, „Nachspielen“ bewertet Zone und Timing (Perfect/Good/Miss).
            {blechSong.id === 'bolero' ? ' Bolero startet leise und steigert sich langsam bis ff.' : ''}
          </p>
        )}
        {blechFeedback && blechMode === 'free' && (
          <p className="mt-2 text-sm font-semibold text-[var(--amber)]">{blechFeedback}</p>
        )}
      </section>

      {/* ===== Typ / Stick / Füllung / Dynamik ===== */}
      <section className="mt-4 flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Blechtrommel-Typ">
          {BLECH_TYPES.map((t) => (
            <button key={t.id}
              onClick={() => {
                setBlechType(t.id);
                blechCfgRef.current = { ...blechCfgRef.current, type: t.id };
                ensureCtx();
                window.setTimeout(() => hitBlech(t.id === 'steel' ? 'steel' : 'fell', 0.9,
                  t.id === 'steel' ? { midi: 79, user: false } : { user: false }), 30);
              }}
              className={`px-3 py-2 rounded-lg font-semibold text-sm transition active:scale-95 ${blechType === t.id
                ? 'bg-[var(--red)] text-white' : 'bg-[var(--panel)] border border-[var(--line)] hover:border-[#4a4a54]'}`}>
              <span className="inline-block w-2.5 h-2.5 rounded-full mr-1.5 align-middle" style={{ background: t.body }} />
              {t.label} <span className="text-[11px] opacity-75">{t.desc}</span>
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-1.5 sm:ml-auto" role="group" aria-label="Dynamik">
          <span className="text-xs uppercase tracking-wider text-[var(--muted)] font-semibold">Dynamik</span>
          {V_DYNAMICS.map((d, i) => (
            <button key={d.label} onClick={() => setBlechDynIdx(i)} aria-pressed={blechDynIdx === i}
              className={`px-2.5 py-1.5 rounded-md font-bold italic text-sm transition active:scale-95 ${blechDynIdx === i
                ? 'bg-[var(--amber)] text-black' : 'bg-[var(--panel)] border border-[var(--line)]'}`}>
              {d.label}
            </button>
          ))}
        </div>
      </section>
      <section className="mt-2 flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Stick-Typ">
          {BLECH_STICKS.map((s) => (
            <button key={s.id}
              onClick={() => {
                setBlechStick(s.id);
                blechCfgRef.current = { ...blechCfgRef.current, stick: s.id };
                ensureCtx();
                window.setTimeout(() => hitBlech(s.id === 'buersten' ? 'buerste' : 'rand', 0.85, { user: false }), 30);
              }}
              className={`px-3 py-2 rounded-lg font-semibold text-sm transition active:scale-95 ${blechStick === s.id
                ? 'bg-[var(--orange)] text-black' : 'bg-[var(--panel)] border border-[var(--line)] hover:border-[#4a4a54]'}`}>
              {s.label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-1.5 sm:ml-auto" role="group" aria-label="Schüttel-Inhalt">
          <span className="text-xs uppercase tracking-wider text-[var(--muted)] font-semibold">Inhalt</span>
          {BLECH_FILLINGS.map((f) => (
            <button key={f.id}
              onClick={() => {
                setBlechFilling(f.id);
                blechCfgRef.current = { ...blechCfgRef.current, filling: f.id };
                ensureCtx();
                window.setTimeout(() => hitBlech('schuetteln', 0.9, { user: false }), 30);
              }}
              className={`px-2.5 py-1.5 rounded-md font-semibold text-sm transition active:scale-95 ${blechFilling === f.id
                ? 'bg-[#06d6a0] text-black' : 'bg-[var(--panel)] border border-[var(--line)]'}`}>
              {f.label}
            </button>
          ))}
        </div>
      </section>

      {/* ===== Blechtrommel XXL + Zonen ===== */}
      <div className="grid lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] gap-4 mt-3">
        <section className={`${panel} p-2 sm:p-3`} aria-label="Blechtrommel">
          <div className={`relative w-full h-[500px] sm:h-[580px] rounded-xl overflow-hidden select-none ${glassFx ? 'scene-wobble' : ''}`}
            style={{ background: 'radial-gradient(900px 430px at 50% 0%, #3a1712 0%, #171114 50%, #0a0a0c 100%)' }}>
            <div className="spotlight absolute inset-y-0 left-[22%] w-[34%] pointer-events-none"
              style={{ background: 'linear-gradient(rgba(255,176,32,.24), transparent 72%)', clipPath: 'polygon(42% 0,58% 0,100% 100%,0 100%)' }} />
            <div className="absolute left-1/2 -translate-x-1/2 bottom-[2%] w-[88%] h-[11%] rounded-[50%] pointer-events-none"
              style={{ background: 'radial-gradient(ellipse at center, rgba(232,50,30,.3), rgba(0,0,0,0) 70%)' }} />
            {glassFx > 0 && Array.from({ length: 36 }, (_, i) => (
              <span key={`${glassFx}-${i}`} className="confetti-piece absolute top-0 z-40 pointer-events-none rounded-[2px]"
                style={{
                  left: `${(i * 37) % 100}%`, width: 7 + (i % 3) * 3, height: 11 + (i % 4) * 3,
                  background: ['#e8321e', '#fff8ec', '#ffb020', '#06d6a0', '#118ab2'][i % 5],
                  animationDelay: `${(i % 9) * 0.09}s`,
                }} />
            ))}
            {/* Tragegurt */}
            <div className="absolute left-[4%] top-0 w-[26px] h-[46%] bg-gradient-to-b from-[#7a1a10] to-[#4a0f08] border-x-2 border-[#ffb020]/50 pointer-events-none"
              style={{ transform: 'rotate(24deg)', transformOrigin: 'top center' }} />
            <div className="absolute right-[4%] top-0 w-[26px] h-[46%] bg-gradient-to-b from-[#7a1a10] to-[#4a0f08] border-x-2 border-[#ffb020]/50 pointer-events-none"
              style={{ transform: 'rotate(-24deg)', transformOrigin: 'top center' }} />

            <div key={shakeFx} className={`absolute inset-0 ${shakeFx > 0 ? 'drum-shake' : ''}`}>
              {/* Blechkörper mit Rillen */}
              <div className="absolute left-[7%] right-[7%] top-[33%] h-[55%] rounded-b-[46%] overflow-hidden pointer-events-none"
                style={{
                  background: `repeating-linear-gradient(90deg, ${blechBody.body} 0 54px, ${blechBody.stripe} 54px 108px)`,
                  border: '3px solid rgba(0,0,0,.55)',
                  boxShadow: 'inset 0 -34px 44px rgba(0,0,0,.5), inset 0 18px 26px rgba(255,255,255,.28), 0 24px 34px rgba(0,0,0,.6)',
                }}>
                <div className="absolute inset-0"
                  style={{ background: 'repeating-linear-gradient(90deg, rgba(0,0,0,.16) 0 2px, transparent 2px 18px), linear-gradient(rgba(255,255,255,.2), transparent 30%, rgba(0,0,0,.32))' }} />
                <div className="absolute left-0 right-0 top-[16%] h-[7px] bg-black/30" />
                <div className="absolute left-0 right-0 top-[58%] h-[7px] bg-black/30" />
                <div className="absolute left-1/2 top-[34%] -translate-x-1/2 font-bold tracking-[0.3em] text-black/35 text-xl sm:text-3xl whitespace-nowrap">
                  BLECH
                </div>
              </div>
              {/* Fell + Spannreifen */}
              <div className="absolute left-[4%] right-[4%] top-[5%] h-[40%] rounded-[50%] pointer-events-none"
                style={{
                  background: blechType === 'steel'
                    ? 'radial-gradient(ellipse at 50% 42%, #d7e6ea 0%, #9db8c0 55%, #5c7a84 100%)'
                    : 'radial-gradient(ellipse at 50% 42%, #fffdf6 0%, #f3ead6 58%, #cbbf9f 88%, #8a7d66 100%)',
                  border: '10px solid #c8ccd2',
                  boxShadow: '0 0 0 4px #7a1a10, inset 0 -18px 28px rgba(0,0,0,.28), inset 0 10px 18px rgba(255,255,255,.65), 0 18px 28px rgba(0,0,0,.55)',
                }}>
                <div className="absolute inset-[13%] rounded-[50%] border-2 border-dashed border-[#b8a888]/70" />
                <div className="absolute inset-[30%] rounded-[50%] border border-[#d8cbb0]" />
              </div>
              {/* Schrauben am Spannreifen */}
              {Array.from({ length: 10 }, (_, i) => {
                const a = (i / 10) * Math.PI * 2;
                return (
                  <span key={i} className="absolute z-10 w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full pointer-events-none"
                    style={{
                      left: `calc(${50 + Math.cos(a) * 45}% - 7px)`,
                      top: `calc(${25 + Math.sin(a) * 19}% - 7px)`,
                      background: 'radial-gradient(circle at 35% 30%, #fff, #9aa3ad 60%, #4a4a54)',
                      border: '1px solid rgba(0,0,0,.6)',
                    }} />
                );
              })}
              {/* Stöcke */}
              <div key={`L${stickFx.L}`} className={`absolute z-30 left-[16%] top-[1%] w-[9px] h-[34%] rounded-full pointer-events-none ${stickFx.L > 0 ? 'stick-hit-l' : ''}`}
                style={{ background: 'linear-gradient(#f0d8a8,#b8863c)', transform: 'rotate(-30deg)', transformOrigin: '88% 92%', boxShadow: '2px 4px 8px rgba(0,0,0,.5)' }}>
                <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-5 h-5 rounded-full bg-[#e8c890] border border-[#8a5f2a]" />
                <span className="absolute top-0 left-1/2 -translate-x-1/2 mono text-[10px] font-bold bg-black/70 text-white rounded px-1">L</span>
              </div>
              <div key={`R${stickFx.R}`} className={`absolute z-30 right-[16%] top-[1%] w-[9px] h-[34%] rounded-full pointer-events-none ${stickFx.R > 0 ? 'stick-hit-r' : ''}`}
                style={{ background: 'linear-gradient(#f0d8a8,#b8863c)', transform: 'rotate(30deg)', transformOrigin: '12% 92%', boxShadow: '-2px 4px 8px rgba(0,0,0,.5)' }}>
                <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-5 h-5 rounded-full bg-[#e8c890] border border-[#8a5f2a]" />
                <span className="absolute top-0 left-1/2 -translate-x-1/2 mono text-[10px] font-bold bg-black/70 text-white rounded px-1">R</span>
              </div>

              {/* Spielzonen auf der Trommel */}
              {blechType === 'steel' ? (
                <>
                  {steelNotes.map((midi, i) => {
                    const a = (i / steelNotes.length) * Math.PI * 2 - Math.PI / 2;
                    const expected = blechExpected?.zone === 'steel' && blechExpected.midi === midi;
                    return (
                      <button key={midi} aria-label={`Steel-Drum Tonfeld ${noteName(midi)}`}
                        className="absolute z-20 w-11 h-11 sm:w-14 sm:h-14 rounded-full touch-none select-none font-bold text-[11px] sm:text-xs transition active:scale-90"
                        style={{
                          left: `calc(${50 + Math.cos(a) * 31}% - 22px)`,
                          top: `calc(${25 + Math.sin(a) * 12.5}% - 22px)`,
                          background: expected ? 'radial-gradient(circle at 35% 30%, #fff3d6, #ffb020)'
                            : isBlack(midi) ? 'radial-gradient(circle at 35% 30%, #5c7a84, #24343a)'
                            : 'radial-gradient(circle at 35% 30%, #fdf8ec, #b8ccd2 65%, #6e8a94)',
                          border: expected ? '3px solid var(--orange)' : '2px solid rgba(0,0,0,.45)',
                          boxShadow: expected ? '0 0 0 3px rgba(255,176,32,.6), 0 0 22px rgba(255,176,32,.85)' : 'inset 0 -5px 9px rgba(0,0,0,.3), 0 5px 10px rgba(0,0,0,.4)',
                          color: isBlack(midi) && !expected ? '#fff' : '#24343a',
                        }}
                        onPointerDown={(e) => { e.preventDefault(); hitBlech('steel', blechVelFromEvent(e), { midi }); }}
                        onContextMenu={(e) => e.preventDefault()}>
                        {noteName(midi)}
                      </button>
                    );
                  })}
                  <div className="absolute z-10 left-1/2 top-[25%] -translate-x-1/2 -translate-y-1/2 mono text-[10px] font-bold bg-black/70 text-[var(--amber)] rounded px-2 py-1 pointer-events-none">
                    {blechScale === 'dur' ? 'C-DUR' : 'CHROMATISCH'}
                  </div>
                </>
              ) : (
                <>
                  {blechOverlay('rand', { left: '9%', top: '17%', width: '17%', height: '17%' }, 'Rand D', 'L')}
                  {blechOverlay('rand', { right: '9%', top: '17%', width: '17%', height: '17%' }, 'Rand K', 'R')}
                  <button aria-label="Fell Mitte, Tasten F und J"
                    className="absolute z-20 left-[29%] right-[29%] top-[13%] h-[24%] rounded-[50%] touch-none select-none flex items-center justify-center transition active:scale-[0.98]"
                    style={{
                      background: blechExpected?.zone === 'fell' ? 'rgba(255,214,10,.5)' : 'rgba(255,255,255,.05)',
                      border: blechExpected?.zone === 'fell' ? '3px solid var(--orange)' : '2px dashed rgba(60,40,20,.35)',
                      boxShadow: blechExpected?.zone === 'fell' ? '0 0 0 3px rgba(255,176,32,.6), 0 0 28px rgba(255,176,32,.8)' : undefined,
                    }}
                    onPointerDown={(e) => {
                      e.preventDefault();
                      const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
                      hitBlech('fell', blechVelFromEvent(e), { hand: e.clientX < r.left + r.width / 2 ? 'L' : 'R' });
                      blechDragRef.current = { x: e.clientX, y: e.clientY, t: performance.now(), last: performance.now() };
                    }}
                    onPointerMove={(e) => {
                      if (e.buttons === 0) return;
                      const now = performance.now();
                      const speed = Math.hypot(e.clientX - blechDragRef.current.x, e.clientY - blechDragRef.current.y)
                        / Math.max(8, now - blechDragRef.current.t);
                      if (speed > 0.55 && now - blechDragRef.current.last > 260) {
                        blechDragRef.current.last = now;
                        hitBlech(blechStick === 'buersten' ? 'buerste' : 'kratzen', Math.min(1, 0.4 + speed * 0.35));
                      }
                      blechDragRef.current.x = e.clientX; blechDragRef.current.y = e.clientY; blechDragRef.current.t = now;
                    }}
                    onContextMenu={(e) => e.preventDefault()}>
                    <span key={blechFx.fell ?? 0}
                      className={`mono text-[10px] sm:text-xs font-bold bg-black/70 text-[var(--amber)] rounded px-2 py-1 text-center ${(blechFx.fell ?? 0) > 0 ? 'pad-hit' : ''}`}>
                      FELL MITTE · Bumm<br />F / J · ziehen = {blechStick === 'buersten' ? 'Bürste' : 'Kratzen'}
                    </span>
                  </button>
                  {blechOverlay('daempft', { left: '42%', top: '34%', width: '16%', height: '10%' }, 'Gedämpft G/H')}
                </>
              )}
              {blechOverlay('rim', { left: '13%', top: '4.5%', width: '24%', height: '8%' }, 'Rimshot S', 'L')}
              {blechOverlay('rim', { right: '13%', top: '4.5%', width: '24%', height: '8%' }, 'Rimshot L', 'R')}
              {blechOverlay('klick', { left: '1.5%', top: '20%', width: '9%', height: '12%' }, 'Klick R', 'L')}
              {blechOverlay('klick', { right: '1.5%', top: '20%', width: '9%', height: '12%' }, 'Klick U', 'R')}
              {blechOverlay('deckel', { left: '0.5%', top: '38%', width: '13%', height: '13%' }, 'Deckel O')}
              {blechOverlay('schrauben', { right: '0.5%', top: '38%', width: '13%', height: '13%' }, 'Schrauben Q')}
              {/* Körper: klicken = hohl, ziehen = kratzen */}
              <button aria-label="Blechkörper Seite, Tasten A und Ö, ziehen zum Kratzen"
                className="absolute z-20 left-[24%] right-[24%] top-[50%] h-[26%] rounded-[42%] touch-none select-none flex items-center justify-center transition active:scale-[0.99]"
                style={{
                  background: blechExpected?.zone === 'koerper' ? 'rgba(255,214,10,.45)' : 'rgba(255,255,255,.04)',
                  border: blechExpected?.zone === 'koerper' ? '3px solid var(--orange)' : '2px dashed rgba(0,0,0,.4)',
                  boxShadow: blechExpected?.zone === 'koerper' ? '0 0 0 3px rgba(255,176,32,.6), 0 0 26px rgba(255,176,32,.8)' : undefined,
                }}
                onPointerDown={(e) => {
                  e.preventDefault();
                  blechDragRef.current = { x: e.clientX, y: e.clientY, t: 0, last: performance.now() };
                }}
                onPointerMove={(e) => {
                  if (e.buttons === 0) return;
                  const now = performance.now();
                  const dist = Math.hypot(e.clientX - blechDragRef.current.x, e.clientY - blechDragRef.current.y);
                  if (dist > 34 && now - blechDragRef.current.last > 240) {
                    blechDragRef.current.last = now;
                    blechDragRef.current.t = 1;
                    blechDragRef.current.x = e.clientX; blechDragRef.current.y = e.clientY;
                    hitBlech('kratzen', Math.min(1, 0.45 + dist / 160));
                  }
                }}
                onPointerUp={(e) => {
                  if (blechDragRef.current.t === 0) {
                    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
                    hitBlech('koerper', blechVelFromEvent(e), { hand: e.clientX < r.left + r.width / 2 ? 'L' : 'R' });
                  }
                }}
                onContextMenu={(e) => e.preventDefault()}>
                <span key={blechFx.koerper ?? 0}
                  className={`mono text-[10px] sm:text-xs font-bold bg-black/70 text-[var(--amber)] rounded px-2 py-1 text-center ${(blechFx.koerper ?? 0) > 0 ? 'pad-hit' : ''}`}>
                  BLECHKÖRPER · hohl &amp; scheppernd<br />A / Ö · ziehen = Kratzen E/I
                </span>
              </button>
              {blechOverlay('boden', { left: '34%', right: '34%', top: '82%', height: '9%' }, 'Boden W')}
            </div>
            <div className="absolute top-2 left-2 z-40 mono text-[11px] font-bold bg-black/75 text-[var(--amber)] rounded-lg px-2.5 py-1.5 max-w-[72%] [overflow-wrap:anywhere]">
              {blechBody.label.toUpperCase()} · {blechLastZone.toUpperCase()} · {V_DYNAMICS[blechDynIdx].label}
            </div>
            <button aria-label="Trommel schütteln, ziehen oder klicken"
              className="absolute top-2 right-2 z-40 rounded-xl bg-[var(--red)] text-white font-bold text-sm px-3 py-2.5 touch-none select-none transition active:scale-95 shadow-[0_0_18px_rgba(232,50,30,.45)]"
              onPointerDown={(e) => {
                e.preventDefault();
                blechDragRef.current = { x: e.clientX, y: e.clientY, t: performance.now(), last: 0 };
                hitBlech('schuetteln', 0.95);
              }}
              onPointerMove={(e) => {
                if (e.buttons === 0) return;
                const now = performance.now();
                if (Math.abs(e.clientX - blechDragRef.current.x) > 42 && now - blechDragRef.current.last > 300) {
                  blechDragRef.current.last = now;
                  blechDragRef.current.x = e.clientX;
                  hitBlech('schuetteln', 0.9);
                }
              }}
              onContextMenu={(e) => e.preventDefault()}>
              Schütteln ↔ <span className="mono text-[10px] opacity-80">C</span>
            </button>
          </div>
          <p className="mt-2 text-xs text-[var(--muted)] flex items-center gap-1.5 flex-wrap">
            <Volume2 size={13} /> Zwei Daumen = links/rechts wie auf einer echten Trommel · Mitte = satt &amp; tief, Rand = heller ·
            über Fell/Körper ziehen = Kratzen bzw. Bürsten-Wischen · Schütteln-Button hin/her ziehen = Inhalt scheppert.
          </p>
          {/* Rudiments & Krachmacher */}
          <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Rudiments und Effekte">
            <button className={`${btn} bg-[var(--red)] text-white`} onClick={() => hitBlech('wirbel', 0.92, { technique: 'offen' })}>
              Wirbel offen <span className="mono text-[10px] opacity-75">LEER</span>
            </button>
            <button className={`${btn} bg-[var(--panel2)] border border-[var(--line)]`} onClick={() => hitBlech('wirbel', 0.92, { technique: 'press' })}>
              Presswirbel / Buzz
            </button>
            <button className={`${btn} bg-[var(--panel2)] border border-[var(--line)]`} onClick={() => hitBlech('wirbel', 0.95, { technique: 'crescendo' })}>
              Wirbel-Crescendo &lt;
            </button>
            <button className={`${btn} bg-[var(--panel2)] border border-[var(--line)]`} onClick={() => hitBlech('flam', 0.95)}>
              Flam <span className="mono text-[10px] opacity-75">V</span>
            </button>
            <button className={`${btn} bg-[var(--panel2)] border border-[var(--line)]`} onClick={() => hitBlech('drag', 0.95)}>
              Drag / Ruff <span className="mono text-[10px] opacity-75">B</span>
            </button>
            <button className={`${btn} bg-[var(--orange)] text-black`} onClick={() => blechRudiment('paradiddle')}>
              Paradiddle RLRR LRLL
            </button>
            <button className={`${btn} bg-[var(--panel2)] border border-[var(--line)]`} onClick={() => blechRudiment('double')}>
              Double Stroke RRLL
            </button>
            <button className={`${btn} bg-[var(--panel2)] border border-[var(--line)]`} onClick={() => blechRudiment('flam-tap')}>
              Flam-Tap
            </button>
            <button className={`${btn} bg-[var(--panel2)] border border-[var(--line)]`}
              onClick={() => hitBlech('schuetteln', 0.85, { technique: 'kippen' })}>
              Kippen (Inhalt rollt)
            </button>
            <button className={`${btn} bg-[var(--amber)] text-black`} onClick={blechGlassGag}
              title="Spaß-Button: ff-Wirbel, Szene wackelt, Konfetti statt Scherben">
              <Sparkles size={15} /> Glas-Splitter-Gag (ff)
            </button>
          </div>
          <p className="mt-2 text-xs text-[var(--muted)]">
            Lautstärke-Warnung mit Augenzwinkern: Bei ff-Wirbeln scheppert hier alles mit – in echt bitte Ohren und Nachbarn schonen.
          </p>
        </section>

        {/* ===== Seitenansicht / alle Zonen ===== */}
        <section className={`${panel} p-3 sm:p-4`} aria-label="Alle Blechtrommel-Zonen">
          <div className="flex items-center gap-2 mb-2 flex-wrap">
            <Drum size={18} className="text-[var(--orange)]" />
            <h2 className="font-bold">Zonen &amp; Krachmacher</h2>
            <span className="text-xs text-[var(--muted)]">Seitenansicht: Fell oben, Reifen, Körper, Boden unten</span>
          </div>
          <svg viewBox="0 0 520 150" className="w-full h-auto block mb-3" role="img" aria-label="Seitenansicht der Blechtrommel">
            <ellipse cx={260} cy={30} rx={210} ry={24} fill="#f3ead6" stroke="#c8ccd2" strokeWidth={9} />
            <rect x={62} y={38} width={396} height={82} rx={10}
              fill={blechBody.body} stroke="rgba(0,0,0,.55)" strokeWidth={3} />
            {Array.from({ length: 7 }, (_, i) => (
              <rect key={i} x={62 + i * 57} y={38} width={28} height={82} fill={i % 2 ? blechBody.stripe : blechBody.body} opacity={0.92} />
            ))}
            <rect x={62} y={62} width={396} height={6} fill="rgba(0,0,0,.3)" />
            <rect x={62} y={98} width={396} height={6} fill="rgba(0,0,0,.3)" />
            <ellipse cx={260} cy={124} rx={198} ry={16} fill="rgba(0,0,0,.35)" />
            <text x={260} y={26} textAnchor="middle" fontSize={15} fontWeight={700} fill="#571407">FELL</text>
            <text x={260} y={84} textAnchor="middle" fontSize={15} fontWeight={700} fill="rgba(0,0,0,.55)">BLECHKÖRPER</text>
            <text x={260} y={144} textAnchor="middle" fontSize={12} fontWeight={700} fill="#a49f96">BODEN</text>
          </svg>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
            {BLECH_ZONE_LIST.map((zone) => blechZoneBtn(zone))}
          </div>
          {blechType === 'steel' && (
            <div className="mt-3 flex items-center gap-2 flex-wrap">
              <span className="text-xs uppercase tracking-wider text-[var(--muted)] font-semibold">Tonfelder</span>
              <div className="flex rounded-lg overflow-hidden border border-[var(--line)]" role="group" aria-label="Steel-Drum Skala">
                {(['dur', 'chromatisch'] as const).map((s) => (
                  <button key={s} onClick={() => setBlechScale(s)} aria-pressed={blechScale === s}
                    className={`px-3 py-1.5 font-bold text-sm ${blechScale === s ? 'bg-[#06d6a0] text-black' : 'bg-[var(--panel2)]'}`}>
                    {s === 'dur' ? 'Dur-Tonleiter' : 'Chromatisch'}
                  </button>
                ))}
              </div>
              <span className="text-xs text-[var(--muted)]">Melodien direkt auf dem Deckel spielen.</span>
            </div>
          )}
        </section>
      </div>

      {/* ===== Klang & Begleitung ===== */}
      <section className={`${panel} mt-4 p-3 sm:p-4`} aria-label="Blechtrommel-Klang und Begleitung">
        <div className="flex items-center gap-2 mb-3 flex-wrap">
          <AudioLines size={18} className="text-[var(--orange)]" />
          <h2 className="font-bold">Klang &amp; Begleitung</h2>
          <div className="flex rounded-lg overflow-hidden border border-[var(--line)]" role="group" aria-label="Raum">
            {([['zimmer', 'Zimmer', 18], ['hof', 'Hof', 38], ['halle', 'Halle', 72], ['strasse', 'Straße', 28]] as const).map(([id, label, rev]) => (
              <button key={id} aria-pressed={blechRoom === id}
                onClick={() => { setBlechRoom(id); setReverb(rev); ensureCtx(); }}
                className={`px-3 py-1.5 font-bold text-xs sm:text-sm ${blechRoom === id ? 'bg-[var(--amber)] text-black' : 'bg-[var(--panel2)]'}`}>
                {label}
              </button>
            ))}
          </div>
          <div className="ml-auto flex flex-wrap gap-1.5">
            <button aria-pressed={blechBacking === 'marsch'}
              className={`${btn} border ${blechBacking === 'marsch' ? 'bg-[var(--amber)] text-black border-[var(--amber)]' : 'bg-[var(--panel2)] border-[var(--line)]'}`}
              onClick={() => { ensureCtx(); setBlechBacking(blechBacking === 'marsch' ? 'aus' : 'marsch'); }}
              title="Fanfare/Pfeifen-Melodie plus Bassdrum-Marsch">
              <Music size={15} /> Marsch-Begleitung
            </button>
            <button aria-pressed={blechBacking === 'strasse'}
              className={`${btn} border ${blechBacking === 'strasse' ? 'bg-[var(--amber)] text-black border-[var(--amber)]' : 'bg-[var(--panel2)] border-[var(--line)]'}`}
              onClick={() => { ensureCtx(); setBlechBacking(blechBacking === 'strasse' ? 'aus' : 'strasse'); }}>
              Straßenmusik-Backing
            </button>
            <button aria-pressed={metronome}
              className={`${btn} border ${metronome ? 'bg-[var(--amber)] text-black border-[var(--amber)]' : 'bg-[var(--panel2)] border-[var(--line)]'}`}
              onClick={() => { ensureCtx(); setMetronome(!metronome); }}>
              Metronom {Math.round(bpm)} BPM
            </button>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-x-5 gap-y-3">
          <label className="text-sm">
            <span className="flex justify-between font-semibold">
              <span>Schepper / Rattle-Anteil</span><span className="mono text-[var(--amber)]">{blechRattle}</span>
            </span>
            <input type="range" min={0} max={100} value={blechRattle} className="w-full" aria-label="Schepper-Anteil"
              onChange={(e) => setBlechRattle(parseInt(e.target.value, 10))} />
          </label>
          <label className="text-sm">
            <span className="flex justify-between font-semibold">
              <span>Fell-Spannung (Stimmung)</span>
              <span className="mono text-[var(--amber)]">{blechTension < 40 ? 'tief' : blechTension > 62 ? 'hoch' : 'mittel'} {blechTension}</span>
            </span>
            <input type="range" min={0} max={100} value={blechTension} className="w-full" aria-label="Fell-Spannung"
              onChange={(e) => setBlechTension(parseInt(e.target.value, 10))} />
          </label>
          <label className="text-sm">
            <span className="flex justify-between font-semibold">
              <span>Dämpfung (Hand/Tuch auf Fell)</span><span className="mono text-[var(--amber)]">{blechDamping}</span>
            </span>
            <input type="range" min={0} max={100} value={blechDamping} className="w-full" aria-label="Dämpfung"
              onChange={(e) => setBlechDamping(parseInt(e.target.value, 10))} />
          </label>
        </div>
        <p className="mt-2 text-xs text-[var(--muted)]">
          Volume / Raum-Reverb / Filter = Drehregler oben · BPM 40–200 über Regler oder Drum Machine ·
          Aufnahme, Overdub über Klavier/Drums/Geige/Sax, Loop, Count-in, JSON/WAV-Export wie in allen Modi.
        </p>
      </section>

      <div className="grid lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] gap-4 mt-4">
        {seqSection}
        {padsSection}
      </div>
    </>
  );

  /* ---------- Steel-Tongue-Drum-Ansicht ---------- */
  const tongueSection = (() => {
    const colorDef = TONGUE_COLORS.find((c) => c.id === tongueColor) ?? TONGUE_COLORS[0];
    const expectedDegs = new Set<number>(
      tongueExpected && (tongueExpected.kind === 'note' || tongueExpected.kind === 'gliss') ? tongueExpected.degs : []);
    const listenDegs = new Set<number>(
      tongueMode === 'song' && tonguePlayState === 'listen' && tongueSong.hits[tonguePos]
        ? tongueSong.hits[tonguePos].degs : []);
    const chordDots = ['#ffb020', '#06d6a0', '#f72585'];
    const velFromEvent = (e: React.PointerEvent) => {
      const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
      const frac = Math.min(1, Math.max(0, (e.clientY - r.top) / Math.max(1, r.height)));
      const pressure = e.pressure > 0 && e.pressure !== 0.5 ? e.pressure : 0;
      return Math.min(1, 0.5 + frac * 0.4 + pressure * 0.35);
    };
    const sliderRow = (label: string, value: number, set: (v: number) => void, aria: string) => (
      <label className="text-sm block">
        <span className="flex justify-between font-semibold">
          <span>{label}</span><span className="mono text-[#2ec4b6]">{value}</span>
        </span>
        <input type="range" min={0} max={100} value={value} className="w-full" aria-label={aria}
          onChange={(e) => set(parseInt(e.target.value, 10))} />
      </label>
    );
    return (
      <>
        {/* ===== Ton aktivieren (Autoplay-Entsperrung + Testton) ===== */}
        <section className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-[#134e4a] bg-[#06231f] px-3 py-2.5" aria-label="Ton aktivieren">
          <button className={`${btn} ${tongueAudioReady ? 'bg-[#0f766e] text-white' : 'bg-[var(--amber)] text-black'}`}
            onClick={() => {
              const ctx = ensureCtx();
              void ctx.resume().then(() => setTongueAudioReady(true)).catch(() => {});
              if (volume < 35) setVolume(75);
              if (filterHz < 45) setFilterHz(72);
              hitTongue(2, 0.95, { user: false });
              window.setTimeout(() => hitTongue(4, 0.9, { user: false }), 220);
              setTongueFeedback('Ton aktiv – Testton gespielt. Die Tongue Drum spielt jetzt bei Klick, Touch und Tastatur (Tasten 1–0, Q–T).');
            }}>
            <Volume2 size={16} /> {tongueAudioReady ? '✓ Ton aktiv – Testton' : 'Ton aktivieren'}
          </button>
          <span className="text-sm text-[#99f6e4]">
            {tongueAudioReady
              ? 'Audio läuft – einfach eine Zunge antippen.'
              : 'Falls du nichts hörst: einmal antippen, das entsperrt den Ton und spielt einen Testton.'}
          </span>
        </section>
        {/* ===== Stücke ===== */}
        <section className="mt-4">
          <div className="flex items-center gap-2 mb-2 flex-wrap">
            <Leaf size={18} className="text-[#2ec4b6]" />
            <h2 className="font-bold text-lg">10 Tongue-Drum-Stücke zum Nachspielen</h2>
            <button className={`${btn} ml-auto ${tongueMode === 'free' ? 'bg-[#0f766e] text-white' : 'bg-[var(--panel2)] border border-[var(--line)]'}`}
              onClick={() => { stopTongue(); setTongueMode('free'); setTonguePlayState('idle'); setTonguePos(-1); setTongueFeedback(''); }}>
              <Sparkles size={15} /> Freemode / Meditation
            </button>
          </div>
          <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar">
            {TONGUE_SONGS.map((s, i) => (
              <button key={s.id} onClick={() => selectTongueSong(i)}
                className={`shrink-0 w-[182px] text-left rounded-xl border p-3 transition active:scale-[0.98] ${tongueMode === 'song' && tongueSongIdx === i
                  ? 'border-[#2ec4b6] bg-[#06231f]' : 'border-[var(--line)] bg-[var(--panel)] hover:border-[#4a4a54]'}`}>
                <div className="mono text-[11px] text-[var(--muted)]">#{i + 1} · {s.bpm} BPM · {s.timeSig}</div>
                <div className="font-bold leading-snug mt-0.5 [overflow-wrap:anywhere]">{s.title}</div>
                <div className="text-xs text-[var(--muted)] [overflow-wrap:anywhere]">{s.style}</div>
                <div className="text-[11px] text-[#2ec4b6] font-semibold [overflow-wrap:anywhere]">
                  {s.root}-{tongueScaleOf(s.scale).label} · {tongueScaleOf(s.scale).intervals.length} Zungen
                </div>
                <div className="flex items-center gap-1 mt-1.5">
                  <span className="flex" aria-label={`Schwierigkeit ${s.stars} von 10`}>
                    {Array.from({ length: 5 }, (_, k) => (
                      <Star key={k} size={12} className={k < Math.ceil(s.stars / 2) ? 'text-[var(--amber)]' : 'text-[#3a3a44]'}
                        fill={k < Math.ceil(s.stars / 2) ? 'currentColor' : 'none'} />
                    ))}
                  </span>
                  <span className="text-[11px] font-semibold text-[var(--orange)]">{s.level} · {s.stars}/10</span>
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* ===== Notenblatt / Tabulatur ===== */}
        <section className={`${panel} mt-2 p-3 sm:p-4`}>
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <Music size={18} className="text-[#2ec4b6]" />
            <h2 className="font-bold">{tongueSheetView === 'notation' ? 'Notenblatt' : 'Tabulatur'}</h2>
            <div className="flex rounded-lg overflow-hidden border border-[var(--line)]" role="group" aria-label="Notation oder Tabulatur">
              {(['notation', 'tab'] as const).map((v) => (
                <button key={v} onClick={() => setTongueSheetView(v)} aria-pressed={tongueSheetView === v}
                  className={`px-3 py-1.5 font-bold text-sm ${tongueSheetView === v ? 'bg-[#0f766e] text-white' : 'bg-[var(--panel2)]'}`}>
                  {v === 'notation' ? 'Notation' : 'Tab'}
                </button>
              ))}
            </div>
            {tongueMode === 'free' && (
              <div className="flex rounded-lg overflow-hidden border border-[var(--line)]" role="group" aria-label="Taktart">
                {(['4/4', '3/4', '6/8'] as const).map((ts) => (
                  <button key={ts} onClick={() => setTongueTimeSig(ts)} aria-pressed={tongueTimeSig === ts}
                    className={`px-2.5 py-1.5 font-bold text-sm ${tongueTimeSig === ts ? 'bg-[#0f766e] text-white' : 'bg-[var(--panel2)]'}`}>
                    {ts}
                  </button>
                ))}
              </div>
            )}
            <span className="mono text-xs sm:text-sm bg-black/50 border border-[#134e4a] rounded-lg px-2.5 py-1.5 text-[#5eead4]">
              {tongueRoot}-{tongueScaleDef.label} · {tongueCount} Zungen · {tongueLast}
            </span>
            {tongueMode === 'song' ? (
              <>
                <button className={`${btn} bg-[var(--orange)] text-black ml-auto`} onClick={listenTongueSong}>
                  <Play size={15} /> Anhören
                </button>
                <button className={`${btn} bg-[#0f766e] text-white`} onClick={startTongueLearn}>
                  <Leaf size={15} /> Nachspielen
                </button>
                {(tonguePlayState === 'listen' || tonguePlayState === 'learn') && (
                  <button className={`${btn} bg-[var(--panel2)] border border-[var(--line)]`}
                    onClick={() => { stopTongue(); setTonguePlayState('idle'); setTonguePos(-1); }}>
                    <Square size={15} /> Stopp
                  </button>
                )}
                <label className="flex items-center gap-2 text-sm">
                  <Gauge size={15} className="text-[var(--muted)]" />
                  <span className="mono font-bold">{Math.round(tongueTempo * 100)}%</span>
                  <input type="range" min={50} max={120} value={Math.round(tongueTempo * 100)}
                    onChange={(e) => setTongueTempo(parseInt(e.target.value, 10) / 100)}
                    className="w-24" aria-label="Tempo in Prozent" />
                </label>
                <button aria-pressed={tongueLoop}
                  className={`${btn} border ${tongueLoop ? 'bg-[var(--amber)] text-black border-[var(--amber)]' : 'bg-[var(--panel2)] border-[var(--line)]'}`}
                  onClick={() => setTongueLoop(!tongueLoop)}>
                  <Repeat size={15} /> Loop üben
                </button>
              </>
            ) : (
              <>
                <label className="ml-auto flex items-center gap-2 text-sm">
                  <span className="text-[var(--muted)]">Quantisierung</span>
                  <select value={tongueQuantize} onChange={(e) => setTongueQuantize(e.target.value as typeof tongueQuantize)}
                    className="bg-[var(--panel2)] border border-[var(--line)] rounded-lg px-2 py-1.5 font-semibold">
                    <option value="aus">Aus</option>
                    <option value="1/4">1/4</option>
                    <option value="1/8">1/8</option>
                  </select>
                </label>
                <button className={`${btn} bg-[var(--panel2)] border border-[var(--line)]`}
                  onClick={() => { tongueLiveRef.current = []; setTongueLiveNotes([]); tongueAnchorRef.current = null; }}>
                  <RotateCcw size={15} /> Blatt leeren
                </button>
                <button className={`${btn} bg-[var(--orange)] text-black`} onClick={() => startPlayback()}>
                  <Play size={15} /> Blatt abspielen
                </button>
              </>
            )}
          </div>

          {tongueSheetView === 'notation' ? (
            <TongueSheet notes={tongueSheetNotes} beatsPerBar={tongueBeatsPerBar}
              timeSig={tongueMode === 'song' ? tongueSong.timeSig : tongueTimeSig}
              dynamic={V_DYNAMICS[tongueDynIdx].label}
              currentKey={tongueMode === 'song' && tonguePlayState === 'listen' ? `ts${tonguePos}` : null}
              expectedKey={tongueMode === 'song' && tonguePlayState === 'learn' ? `ts${tonguePos}` : null} />
          ) : (
            <TongueTab notes={tongueSheetNotes} beatsPerBar={tongueBeatsPerBar}
              currentIdx={tongueMode === 'song' && tonguePlayState === 'listen' ? tonguePos : -1}
              expectedIdx={tongueMode === 'song' && tonguePlayState === 'learn' ? tonguePos : -1} />
          )}

          {tongueMode === 'song' && (tonguePlayState === 'learn' || tonguePlayState === 'learnDone') && (
            <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2">
              <div className="flex items-center gap-2 flex-1 min-w-[180px]">
                <div className="h-2.5 flex-1 rounded-full bg-black/60 overflow-hidden border border-[var(--line)]">
                  <div className="h-full bg-gradient-to-r from-[#2ec4b6] to-[var(--amber)] transition-all" style={{ width: `${tongueLearnPct}%` }} />
                </div>
                <span className="mono text-sm font-bold">{tongueLearnPct}%</span>
              </div>
              <span className="mono text-sm">Punkte <b className="text-[var(--amber)]">{score}</b></span>
              <span className="mono text-sm">Combo <b className="text-[var(--orange)]">×{combo}</b></span>
              <span className="mono text-sm">Fehler <b className="text-[var(--red)]">{errors}</b></span>
              <span className="mono text-sm">Genauigkeit <b className="text-[var(--amber)]">{accuracy}%</b></span>
              {tonguePlayState === 'learn' && tongueExpected && (
                <span className="text-sm">Nächster Klang: <b className="text-[var(--amber)]">
                  {tongueExpected.kind === 'bass' ? 'Bass-Mitte'
                    : tongueExpected.kind === 'perc' ? 'Gu-Percussion (Mitte)'
                      : tongueExpected.kind === 'body' ? 'Körper klopfen (Rand)'
                        : tongueExpected.kind === 'gliss' ? `Glissando Zunge ${(tongueExpected.glissFrom ?? 0) + 1} → ${tongueExpected.degs[0] + 1}`
                          : `Zunge ${tongueExpected.degs.map((d) => d + 1).join(' + ')} (${tongueExpected.degs.map((d) => noteName(tongueMidiOf(tongueRootMidi, tongueScale, d))).join('·')})`}
                </b></span>
              )}
              {tongueFeedback && tonguePlayState === 'learn' && (
                <span className={`font-bold ${tongueFeedback.startsWith('Fast') ? 'text-[var(--orange)]' : 'text-[#2ec4b6]'}`}>{tongueFeedback}</span>
              )}
              {tonguePlayState === 'learnDone' && (
                <span className="font-bold text-[var(--amber)] flex items-center gap-2 flex-wrap">
                  <Check size={17} /> Geschafft! {rating} · Genauigkeit {accuracy}%
                  <button className={`${btn} bg-[#0f766e] text-white`} onClick={startTongueLearn}>Nochmal</button>
                </span>
              )}
            </div>
          )}
          {tongueMode === 'song' && tonguePlayState === 'idle' && (
            <p className="mt-2 text-sm text-[var(--muted)]">
              Stimmung {tongueRoot}-{tongueScaleDef.label} ist automatisch eingestellt. „Anhören“ markiert Blatt und Zungen mit Schlägel-Animation, „Nachspielen“ wartet sanft auf den richtigen Klang.
            </p>
          )}
          {tongueFeedback && tongueMode === 'free' && (
            <p className="mt-2 text-sm font-semibold text-[#5eead4]">{tongueFeedback}</p>
          )}
        </section>

        {/* ===== Stimmung / Variante / Technik ===== */}
        <section className="mt-4 flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Stimmung und Skala">
            {TONGUE_SCALES.map((s) => (
              <button key={s.id}
                onClick={() => {
                  setTongueScale(s.id);
                  tongueCfgRef.current = { ...tongueCfgRef.current, scale: s.id };
                  ensureCtx();
                  window.setTimeout(() => { hitTongue(0, 0.85, { user: false }); hitTongue(Math.min(4, s.intervals.length - 1), 0.8, { user: false }); }, 30);
                }}
                className={`px-3 py-2 rounded-lg font-semibold text-sm transition active:scale-95 ${tongueScale === s.id
                  ? 'bg-[#0f766e] text-white' : 'bg-[var(--panel)] border border-[var(--line)] hover:border-[#4a4a54]'}`}>
                {s.label} <span className="text-[11px] opacity-75">{s.intervals.length} Zungen · {s.desc}</span>
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1.5 sm:ml-auto" role="group" aria-label="Grundton">
            <span className="text-xs uppercase tracking-wider text-[var(--muted)] font-semibold">Grundton</span>
            {TONGUE_ROOTS.map((r) => (
              <button key={r.label} aria-pressed={tongueRoot === r.label}
                onClick={() => {
                  setTongueRoot(r.label);
                  tongueCfgRef.current = { ...tongueCfgRef.current, root: r.label };
                  ensureCtx();
                  window.setTimeout(() => hitTongue(null, 0.9, { kind: 'bass', user: false }), 30);
                }}
                className={`w-9 h-9 rounded-lg font-bold transition active:scale-95 ${tongueRoot === r.label
                  ? 'bg-[var(--amber)] text-black' : 'bg-[var(--panel)] border border-[var(--line)]'}`}>
                {r.label}
              </button>
            ))}
          </div>
        </section>
        <section className="mt-2 flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Instrument-Variante">
            {TONGUE_VARIANTS.map((v) => (
              <button key={v.id}
                onClick={() => {
                  setTongueVariant(v.id);
                  tongueCfgRef.current = { ...tongueCfgRef.current, variant: v.id };
                  ensureCtx();
                  window.setTimeout(() => hitTongue(2, 0.9, { user: false }), 30);
                }}
                className={`px-3 py-2 rounded-lg font-semibold text-sm transition active:scale-95 ${tongueVariant === v.id
                  ? 'bg-[var(--orange)] text-black' : 'bg-[var(--panel)] border border-[var(--line)] hover:border-[#4a4a54]'}`}>
                {v.label} <span className="text-[11px] opacity-75">{v.desc}</span>
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1.5 sm:ml-auto" role="group" aria-label="Farbe">
            {TONGUE_COLORS.map((c) => (
              <button key={c.id} aria-pressed={tongueColor === c.id} onClick={() => setTongueColor(c.id)}
                className={`px-3 py-2 rounded-lg font-semibold text-sm transition active:scale-95 ${tongueColor === c.id
                  ? 'bg-white text-black' : 'bg-[var(--panel)] border border-[var(--line)]'}`}>
                {c.label}
              </button>
            ))}
          </div>
        </section>
        <section className="mt-2 flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Spieltechnik">
            {TONGUE_TECHNIQUES.map((t) => (
              <button key={t}
                onClick={() => {
                  setTongueTechnique(t);
                  tongueCfgRef.current = { ...tongueCfgRef.current, technique: t };
                  ensureCtx();
                  if (t !== 'Dämpfen') window.setTimeout(() => hitTongue(4, 0.9, { user: false }), 30);
                }}
                className={`px-3 py-2 rounded-lg font-semibold text-sm transition active:scale-95 ${tongueTechnique === t
                  ? 'bg-[var(--red)] text-white' : 'bg-[var(--panel)] border border-[var(--line)] hover:border-[#4a4a54]'}`}>
                {t}
              </button>
            ))}
            <button className={`${btn} bg-[var(--panel)] border border-[var(--line)]`}
              onClick={() => { dampTongue(); setTongueFeedback('Alle Zungen gedämpft – Stille.'); }}>
              <Hand size={15} /> Alle dämpfen <span className="mono text-[10px] opacity-70">X</span>
            </button>
            <button aria-pressed={tongueHands}
              className={`${btn} border ${tongueHands ? 'bg-[var(--amber)] text-black border-[var(--amber)]' : 'bg-[var(--panel)] border-[var(--line)]'}`}
              onClick={() => {
                setTongueHands(!tongueHands);
                if (!tongueHands) { setTongueTechnique('Finger'); tongueCfgRef.current = { ...tongueCfgRef.current, technique: 'Finger' }; }
              }}>
              <Hand size={15} /> {tongueHands ? 'Hände/Finger' : 'Zwei Schlägel'}
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 sm:ml-auto" role="group" aria-label="Dynamik">
            <span className="text-xs uppercase tracking-wider text-[var(--muted)] font-semibold">Dynamik</span>
            {V_DYNAMICS.map((d, i) => (
              <button key={d.label} onClick={() => setTongueDynIdx(i)} aria-pressed={tongueDynIdx === i}
                className={`px-2.5 py-1.5 rounded-md font-bold italic text-sm transition active:scale-95 ${tongueDynIdx === i
                  ? 'bg-[var(--amber)] text-black' : 'bg-[var(--panel)] border border-[var(--line)]'}`}>
                {d.label}
              </button>
            ))}
          </div>
        </section>

        {/* ===== Tongue Drum XXL + Seitenpanel ===== */}
        <div className="grid lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] gap-4 mt-3">
          <section className={`${panel} p-2 sm:p-3`} aria-label="Steel Tongue Drum">
            <div className="relative w-full max-w-[720px] mx-auto aspect-square rounded-2xl overflow-hidden select-none touch-none"
              style={{ background: 'radial-gradient(700px 500px at 50% 0%, #123b35 0%, #10161a 55%, #0a0a0c 100%)' }}
              onPointerDown={(e) => {
                if ((e.target as HTMLElement).dataset.body === '1') {
                  e.preventDefault();
                  hitTongue(null, velFromEvent(e), { kind: 'body' });
                }
              }}
              onContextMenu={(e) => e.preventDefault()}>
              <div className="absolute inset-0 zen-glow pointer-events-none"
                style={{ background: 'radial-gradient(circle at 50% 42%, rgba(46,196,182,.22), transparent 62%)' }} />
              {/* Stahlkörper */}
              <div data-body="1" className="absolute inset-[2.5%] rounded-full cursor-pointer"
                style={{
                  background: tongueVariant === 'holz'
                    ? 'repeating-radial-gradient(circle at 42% 36%, #9a6a3f 0 14px, #7c522c 14px 28px, #5d3c1e 28px 42px)'
                    : tongueVariant === 'kristall'
                      ? 'radial-gradient(circle at 38% 30%, rgba(220,245,255,.95), rgba(140,200,230,.55) 45%, rgba(70,120,170,.75) 80%)'
                      : colorDef.body,
                  boxShadow: 'inset 0 -28px 60px rgba(0,0,0,.65), inset 0 18px 34px rgba(255,255,255,.22), 0 30px 60px rgba(0,0,0,.7)',
                  border: `3px solid ${colorDef.edge}55`,
                }} />
              {tongueVariant === 'hank' && (
                <div className="absolute inset-[9%] rounded-full border-4 border-dashed border-black/45 pointer-events-none" aria-hidden />
              )}
              {tongueVariant === 'handpan' && (
                <div className="absolute inset-[16%] rounded-full pointer-events-none" aria-hidden
                  style={{ background: 'radial-gradient(circle at 42% 34%, rgba(255,255,255,.28), transparent 60%)', boxShadow: 'inset 0 0 0 2px rgba(0,0,0,.35)' }} />
              )}
              {/* Wellenringe */}
              {Array.from({ length: tongueCount }, (_, deg) => {
                const fx = tongueFx[`t${deg}`] ?? 0;
                if (!fx) return null;
                const pos = tongueXY(deg, tongueCount);
                return (
                  <span key={`${deg}-${fx}`} aria-hidden className="tongue-ripple absolute rounded-full border-2 border-[#5eead4] pointer-events-none z-20"
                    style={{ left: `${pos.x}%`, top: `${pos.y}%`, width: '17%', height: '17%' }} />
                );
              })}
              {/* Zungen */}
              {Array.from({ length: tongueCount }, (_, deg) => {
                const pos = tongueXY(deg, tongueCount);
                const midi = tongueMidiOf(tongueRootMidi, tongueScale, deg);
                const fx = tongueFx[`t${deg}`] ?? 0;
                const isExpected = expectedDegs.has(deg);
                const isListen = listenDegs.has(deg);
                const isSuggested = tongueMode === 'free' && deg === tongueSuggested && tongueLastDeg !== null;
                const rot = pos.angle + 90;
                return (
                  <button key={`${tongueScale}-${tongueRoot}-${deg}`}
                    aria-label={`Zunge ${deg + 1}, Note ${noteName(midi)}, Taste ${TONGUE_KEYS[deg]}`}
                    className={`absolute z-10 touch-none pointer-events-auto cursor-pointer ${fx ? 'tongue-hit' : ''}`}
                    style={{
                      left: `${pos.x}%`, top: `${pos.y}%`,
                      width: tongueCount > 12 ? '12.5%' : '14.5%',
                      height: tongueCount > 12 ? '23%' : '26%',
                      transform: `translate(-50%,-50%) rotate(${rot}deg)`,
                      ['--rot' as string]: `${rot}deg`,
                      borderRadius: '50% 50% 46% 46% / 64% 64% 36% 36%',
                      background: tongueVariant === 'holz'
                        ? 'linear-gradient(180deg,#b9854e,#6e4a26)'
                        : tongueVariant === 'kristall'
                          ? 'linear-gradient(180deg,rgba(240,252,255,.95),rgba(150,210,240,.75))'
                          : colorDef.tongue,
                      border: `2.5px solid ${isExpected ? '#ffb020' : 'rgba(0,0,0,.6)'}`,
                      boxShadow: isExpected
                        ? '0 0 0 4px rgba(255,176,32,.75), 0 0 34px rgba(255,176,32,.8), inset 0 -10px 18px rgba(0,0,0,.45)'
                        : isListen
                          ? '0 0 0 3px rgba(46,196,182,.8), 0 0 28px rgba(46,196,182,.75), inset 0 -10px 18px rgba(0,0,0,.45)'
                          : isSuggested
                            ? '0 0 0 3px rgba(94,234,212,.65), inset 0 -10px 18px rgba(0,0,0,.45)'
                            : 'inset 0 -10px 18px rgba(0,0,0,.5), inset 0 6px 10px rgba(255,255,255,.25), 0 6px 14px rgba(0,0,0,.45)',
                    }}
                    onPointerDown={(e) => {
                      e.preventDefault(); e.stopPropagation();
                      tonguePointerAtRef.current = performance.now();
                      hitTongue(deg, velFromEvent(e));
                    }}
                    onClick={() => {
                      /* Fallback für WebViews ohne Pointer-Events; kein Doppelanschlag */
                      if (performance.now() - tonguePointerAtRef.current > 400) hitTongue(deg, 0.9);
                    }}
                    onPointerEnter={(e) => {
                      if (e.buttons > 0) hitTongue(deg, 0.74);
                    }}
                    onContextMenu={(e) => e.preventDefault()}>
                    <span className="absolute left-1/2 top-[16%] w-2.5 h-2.5 rounded-full border border-black/40 pointer-events-none"
                      style={{ background: chordDots[deg % 3], transform: 'translateX(-50%)' }} aria-hidden />
                    <span className="absolute inset-0 flex flex-col items-center justify-center leading-none pointer-events-none"
                      style={{ transform: `rotate(${-rot}deg)`, color: colorDef.ink }}>
                      <span className="font-bold text-[clamp(13px,3.4vw,24px)]">{deg + 1}</span>
                      <span className="font-bold text-[clamp(9px,2vw,14px)]">{noteName(midi)}</span>
                      <span className="mono text-[clamp(8px,1.7vw,11px)] opacity-75 bg-black/15 rounded px-1 mt-0.5">{TONGUE_KEYS[deg]}</span>
                    </span>
                  </button>
                );
              })}
              {/* Mitte: Bass / Ding + Gu */}
              <button aria-label={`Bass-Mitte ${noteName(tongueRootMidi - 12)}, Leertaste`}
                className={`absolute left-1/2 top-1/2 z-10 w-[21%] aspect-square rounded-full touch-none ${(tongueFx.bass ?? 0) ? 'drum-hit' : ''}`}
                style={{
                  transform: 'translate(-50%,-50%)',
                  background: tongueVariant === 'handpan'
                    ? 'radial-gradient(circle at 40% 32%, #f4e3c2, #b98d54 58%, #6e4f28)'
                    : 'radial-gradient(circle at 40% 32%, rgba(255,255,255,.5), rgba(0,0,0,.28) 62%, rgba(0,0,0,.55))',
                  border: `3px solid ${tongueExpected?.kind === 'bass' ? '#ffb020' : 'rgba(0,0,0,.55)'}`,
                  boxShadow: tongueExpected?.kind === 'bass'
                    ? '0 0 0 4px rgba(255,176,32,.75), 0 0 34px rgba(255,176,32,.8)'
                    : 'inset 0 -12px 22px rgba(0,0,0,.55), inset 0 8px 14px rgba(255,255,255,.3)',
                  color: colorDef.ink,
                }}
                onPointerDown={(e) => { e.preventDefault(); e.stopPropagation(); tonguePointerAtRef.current = performance.now(); hitTongue(null, velFromEvent(e), { kind: 'bass' }); }}
                onClick={() => { if (performance.now() - tonguePointerAtRef.current > 400) hitTongue(null, 0.92, { kind: 'bass' }); }}
                onContextMenu={(e) => e.preventDefault()}>
                <span className="flex flex-col items-center leading-tight pointer-events-none">
                  <span className="font-bold text-[clamp(11px,2.6vw,18px)]">{tongueVariant === 'handpan' ? 'DING' : 'BASS'}</span>
                  <span className="font-semibold text-[clamp(9px,2vw,13px)]">{noteName(tongueRootMidi - 12)}</span>
                  <span className="mono text-[clamp(8px,1.6vw,10px)] opacity-75">LEER</span>
                </span>
              </button>
              <button aria-label="Gu-Percussion, Taste B"
                className="absolute left-1/2 top-[63%] z-10 -translate-x-1/2 rounded-full bg-black/65 text-[#5eead4] mono text-[10px] sm:text-xs font-bold px-2.5 py-1.5 border border-[#2ec4b6]/60 touch-none active:scale-95"
                onPointerDown={(e) => { e.preventDefault(); e.stopPropagation(); tonguePointerAtRef.current = performance.now(); hitTongue(null, 0.92, { kind: 'perc' }); }}
                onClick={() => { if (performance.now() - tonguePointerAtRef.current > 400) hitTongue(null, 0.92, { kind: 'perc' }); }}
                onContextMenu={(e) => e.preventDefault()}>
                GU · B
              </button>
              <button aria-label="Körper klopfen, Taste N"
                className="absolute right-2 bottom-2 z-10 rounded-full bg-black/65 text-[var(--amber)] mono text-[10px] sm:text-xs font-bold px-2.5 py-1.5 border border-[var(--amber)]/50 touch-none active:scale-95"
                onPointerDown={(e) => { e.preventDefault(); e.stopPropagation(); tonguePointerAtRef.current = performance.now(); hitTongue(null, 0.88, { kind: 'body' }); }}
                onClick={() => { if (performance.now() - tonguePointerAtRef.current > 400) hitTongue(null, 0.88, { kind: 'body' }); }}
                onContextMenu={(e) => e.preventDefault()}>
                KÖRPER · N
              </button>
              {/* Schlägel / Hand */}
              {malletFx.n > 0 && (
                <div key={malletFx.n} aria-hidden className="mallet-strike absolute z-30 pointer-events-none"
                  style={{ left: `${malletFx.x}%`, top: `${malletFx.y}%` }}>
                  {tongueHands ? (
                    <Hand size={44} className="text-[#f4c95d] drop-shadow-[0_4px_8px_rgba(0,0,0,.7)]" />
                  ) : (
                    <svg width="34" height="92" viewBox="0 0 34 92" className="drop-shadow-[0_4px_8px_rgba(0,0,0,.7)]">
                      <rect x="15" y="18" width="4.5" height="72" rx="2" fill="#c99a63" transform={`rotate(${malletFx.side === 'L' ? -7 : 7} 17 90)`} />
                      <circle cx="17" cy="14" r="13" fill="#2ec4b6" stroke="#0f5249" strokeWidth="2.5" />
                      <circle cx="12" cy="9" r="4" fill="#b8fff2" opacity="0.85" />
                    </svg>
                  )}
                </div>
              )}
              <div className="absolute top-2 left-2 z-40 pointer-events-none mono text-[11px] font-bold bg-black/75 text-[#5eead4] rounded-lg px-2.5 py-1.5 max-w-[76%] [overflow-wrap:anywhere]">
                {tongueVariantOf(tongueVariant).label.toUpperCase()} · {tongueRoot}-{tongueScaleDef.label.toUpperCase()} · {tongueLast.toUpperCase()} · {Math.round(bpm)} BPM
              </div>
            </div>
            <p className="mt-2 text-xs text-[var(--muted)] flex items-center gap-1.5 flex-wrap">
              <Volume2 size={13} /> Zwei Daumen wie auf einer echten Tongue Drum · Multi-Touch = Akkorde · über die Zungen ziehen = Glissando ·
              Zungenspitze = lauter &amp; heller, Basis = weicher · Mitte = Bass/Ding, Rand = Körper-Klopfen.
              {tongueMode === 'free' && tongueLastDeg !== null && (
                <span className="text-[#5eead4] font-semibold">
                  Impro-Tipp: Als Nächstes klingt Zunge {tongueSuggested + 1} ({noteName(tongueMidiOf(tongueRootMidi, tongueScale, tongueSuggested))}) wunderschön – alle Zungen passen zur Skala.
                </span>
              )}
            </p>
            <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Harmonische Akkorde">
              <button className={`${btn} bg-[#0f766e] text-white`} onClick={() => playTongueChord([0, 2, 4].filter((d) => d < tongueCount))}>
                Grundakkord 1+3+5
              </button>
              <button className={`${btn} bg-[var(--panel2)] border border-[var(--line)]`} onClick={() => playTongueChord([0, 3, 5].filter((d) => d < tongueCount))}>
                Klangteppich 1+4+6
              </button>
              <button className={`${btn} bg-[var(--panel2)] border border-[var(--line)]`} onClick={() => playTongueChord([4, 6, 8].filter((d) => d < tongueCount))}>
                Hoch &amp; hell 5+7+9
              </button>
              <button className={`${btn} bg-[var(--amber)] text-black`}
                onClick={() => { hitTongue(null, 0.95, { kind: 'bass' }); window.setTimeout(() => playTongueChord([0, 2, 4].filter((d) => d < tongueCount)), 160); }}>
                Bass + Grundakkord
              </button>
              <span className="text-xs text-[var(--muted)] self-center flex items-center gap-2 flex-wrap">
                {chordDots.map((c, i) => (
                  <span key={c} className="inline-flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-full inline-block" style={{ background: c }} />
                    Akkordgruppe {['I', 'II', 'III'][i]}
                  </span>
                ))}
              </span>
            </div>
          </section>

          {/* ===== Seitenansicht / Meditation / Natur ===== */}
          <div className="flex flex-col gap-4 min-w-0">
            <section className={`${panel} p-3 sm:p-4`} aria-label="Seitenansicht und Klang">
              <div className="flex items-center gap-2 mb-2 flex-wrap">
                <Disc3 size={18} className="text-[#2ec4b6]" />
                <h2 className="font-bold">Seitenansicht &amp; Klang</h2>
                <span className="text-xs text-[var(--muted)]">{tongueVariantOf(tongueVariant).desc}</span>
              </div>
              <svg viewBox="0 0 520 150" className="w-full h-auto block mb-3" role="img" aria-label="Seitenansicht der Tongue Drum">
                <path d="M60 108 Q90 34 260 26 Q430 34 460 108 Q440 130 260 132 Q80 130 60 108 Z"
                  fill={tongueVariant === 'holz' ? '#7c522c' : tongueColor === 'tuerkis' ? '#177a6c' : tongueColor === 'schwarz' ? '#26262c' : '#a85a30'}
                  stroke="rgba(0,0,0,.6)" strokeWidth={2.5} />
                <ellipse cx={260} cy={40} rx={52} ry={13} fill="rgba(255,255,255,.28)" />
                {[110, 165, 215, 305, 355, 410].map((x) => (
                  <path key={x} d={`M${x} 52 q10 22 0 44`} fill="none" stroke="rgba(0,0,0,.65)" strokeWidth={5} strokeLinecap="round" />
                ))}
                <rect x={120} y={130} width={34} height={12} rx={4} fill="#17171c" />
                <rect x={366} y={130} width={34} height={12} rx={4} fill="#17171c" />
                <text x={260} y={146} textAnchor="middle" fontSize={12} fill="#a49f96">
                  {tongueVariant === 'handpan' ? 'Handpan: Ding oben, Gu-Loch unten' : tongueVariant === 'hank' ? 'Hank Drum: Gasflaschen-Körper mit Schweißnaht' : 'Resonanzkörper mit geschnittenen Zungen'}
                </text>
              </svg>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-x-4 gap-y-3">
                {sliderRow('Sustain / Nachklang', tongueSustain, setTongueSustain, 'Sustain-Länge')}
                {sliderRow('Helligkeit', tongueBright, setTongueBright, 'Helligkeit')}
                {sliderRow('Schlägel-Härte', tongueHardness, setTongueHardness, 'Schlägel-Härte')}
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-1.5" role="group" aria-label="Raum und Reverb">
                <span className="text-xs uppercase tracking-wider text-[var(--muted)] font-semibold">Raum</span>
                {TONGUE_ROOMS.map((r) => (
                  <button key={r.id} aria-pressed={tongueRoom === r.id}
                    onClick={() => { setTongueRoom(r.id); tongueCfgRef.current = { ...tongueCfgRef.current, room: r.id }; ensureCtx(); window.setTimeout(() => hitTongue(2, 0.85, { user: false }), 30); }}
                    className={`px-2.5 py-1.5 rounded-md text-sm font-semibold transition active:scale-95 ${tongueRoom === r.id
                      ? 'bg-[#0f766e] text-white' : 'bg-[var(--panel2)] border border-[var(--line)]'}`}>
                    {r.label}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-xs text-[var(--muted)]">
                Volume / Filter = Drehregler oben · langer warmer Sustain mit metallischem Nachschwingen, komplett synthetisiert.
              </p>
            </section>

            <section className={`${panel} p-3 sm:p-4`} aria-label="Meditation und Begleitung">
              <div className="flex items-center gap-2 mb-2 flex-wrap">
                <Leaf size={18} className="text-[#2ec4b6]" />
                <h2 className="font-bold">Meditation &amp; Begleitung</h2>
              </div>
              <div className="flex items-center gap-4 flex-wrap">
                <div className="relative w-24 h-24 shrink-0 grid place-items-center" aria-live="polite">
                  <div className={`absolute inset-0 rounded-full ${meditation ? 'breathe-circle' : ''}`}
                    style={{ background: 'radial-gradient(circle, rgba(46,196,182,.5), rgba(15,118,110,.12) 68%, transparent 72%)', border: '2px solid rgba(94,234,212,.55)' }} />
                  <span className="relative text-xs font-bold text-[#5eead4] text-center leading-tight">
                    {meditation ? breathPhase : 'bereit'}<br />
                    {medRemaining !== null && (
                      <span className="mono">{Math.floor(medRemaining / 60)}:{String(medRemaining % 60).padStart(2, '0')}</span>
                    )}
                  </span>
                </div>
                <div className="flex flex-col gap-2 min-w-[190px] flex-1">
                  <div className="flex flex-wrap gap-1.5">
                    <button aria-pressed={meditation}
                      className={`${btn} ${meditation ? 'bg-white text-black' : 'bg-[#0f766e] text-white'}`}
                      onClick={() => { ensureCtx(); setMeditation(!meditation); if (meditation) setMedRemaining(null); }}>
                      <Leaf size={15} /> {meditation ? 'Meditation stoppen' : 'Auto-Arpeggio / Klangteppich'}
                    </button>
                    <label className="flex items-center gap-1.5 text-sm">
                      <Timer size={15} className="text-[var(--muted)]" />
                      <select value={medTimerMin} onChange={(e) => setMedTimerMin(parseInt(e.target.value, 10))}
                        className="bg-[var(--panel2)] border border-[var(--line)] rounded-lg px-2 py-1.5 font-semibold" aria-label="Meditations-Timer in Minuten">
                        {[1, 3, 5, 10, 15].map((m) => <option key={m} value={m}>{m} Min</option>)}
                      </select>
                    </label>
                    <button className={`${btn} bg-[var(--amber)] text-black`}
                      onClick={() => { ensureCtx(); setMeditation(true); setMedRemaining(medTimerMin * 60); }}>
                      <Timer size={15} /> Timer starten
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button aria-pressed={tongueDrone}
                      className={`${btn} border ${tongueDrone ? 'bg-[var(--amber)] text-black border-[var(--amber)]' : 'bg-[var(--panel2)] border-[var(--line)]'}`}
                      onClick={() => { ensureCtx(); setTongueDrone(!tongueDrone); }}>
                      Drone-Grundton {tongueRoot}
                    </button>
                    <button aria-pressed={tongueShaker}
                      className={`${btn} border ${tongueShaker ? 'bg-[var(--amber)] text-black border-[var(--amber)]' : 'bg-[var(--panel2)] border-[var(--line)]'}`}
                      onClick={() => { ensureCtx(); setTongueShaker(!tongueShaker); }}>
                      Sanfte Shaker-Begleitung
                    </button>
                    <button aria-pressed={tongueMetro}
                      className={`${btn} border ${tongueMetro ? 'bg-[var(--amber)] text-black border-[var(--amber)]' : 'bg-[var(--panel2)] border-[var(--line)]'}`}
                      onClick={() => { ensureCtx(); setTongueMetro(!tongueMetro); }}>
                      Holzblock-Metronom
                    </button>
                  </div>
                  <label className="flex items-center gap-2 text-sm">
                    <span className="mono font-bold whitespace-nowrap">{Math.min(160, Math.max(40, Math.round(bpm)))} BPM</span>
                    <input type="range" min={40} max={160} value={Math.min(160, Math.max(40, Math.round(bpm)))}
                      onChange={(e) => setBpm(parseInt(e.target.value, 10))} className="flex-1" aria-label="BPM 40 bis 160" />
                  </label>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-3 mt-3">
                {sliderRow('🌧 Regen', nature.regen, (v) => setNature((n) => ({ ...n, regen: v })), 'Regen-Geräusch')}
                {sliderRow('🌲 Wald', nature.wald, (v) => setNature((n) => ({ ...n, wald: v })), 'Wald-Geräusch')}
                {sliderRow('💧 Bach', nature.bach, (v) => setNature((n) => ({ ...n, bach: v })), 'Bach-Geräusch')}
                {sliderRow('🍃 Wind', nature.wind, (v) => setNature((n) => ({ ...n, wind: v })), 'Wind-Geräusch')}
              </div>
              <p className="mt-2 text-xs text-[var(--muted)]">
                Naturgeräusche sind gefiltertes, synthetisiertes Rauschen. Aufnahme, Overdub über andere Instrumente, Loop, Count-in und JSON/WAV-Export wie in allen Modi.
              </p>
            </section>
          </div>
        </div>

        <div className="grid lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] gap-4 mt-4">
          {seqSection}
          {padsSection}
        </div>
      </>
    );
  })();

  /* ---------- E-Gitarren-Ansicht ---------- */
  const gTypeDef = guitarTypeOf(gType);
  const gColorDef = GUITAR_COLORS.find((c) => c.id === gColor) ?? GUITAR_COLORS[0];
  const gPickupLabel = gTypeDef.pickups[Math.min(gPickup, gTypeDef.pickups.length - 1)];
  const gBodyPath = gTypeDef.shape === 'v'
    ? 'M600,120 L760,150 L950,40 L905,175 L950,310 L760,205 L600,235 C575,200 575,155 600,120 Z'
    : gTypeDef.shape === 'lp'
      ? 'M625,85 C700,45 830,55 890,115 C945,170 925,265 845,300 C765,335 660,315 625,255 C600,210 615,175 600,140 C592,115 605,95 625,85 Z'
      : gTypeDef.shape === 'semi'
        ? 'M610,70 C700,25 845,35 905,100 C960,160 940,260 855,300 C770,340 655,320 615,255 C588,210 600,170 585,130 C578,100 592,80 610,70 Z'
        : gTypeDef.shape === 'sg'
          ? 'M615,60 L665,120 C730,80 845,85 895,140 C940,190 920,275 840,305 C760,335 655,315 620,250 L585,300 L600,190 L560,120 L615,150 Z'
          : 'M620,65 C665,95 700,60 770,55 C855,50 925,105 930,180 C935,260 860,320 765,318 C680,316 625,285 610,235 C598,195 615,165 598,130 C588,100 600,78 620,65 Z';
  const fxRow = (label: string, on: boolean, toggle: () => void,
    value: number, set: (v: number) => void, min = 0, max = 100, unit = '') => (
    <div key={label} className="rounded-xl border border-[var(--line)] bg-[var(--panel2)] p-2.5">
      <div className="flex items-center gap-2">
        <button aria-pressed={on} onClick={toggle}
          className={`w-9 h-5 rounded-full relative transition shrink-0 ${on ? 'bg-[var(--red)]' : 'bg-[#33333c]'}`}
          aria-label={`${label} ${on ? 'aus' : 'an'}schalten`}>
          <span className="absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all" style={{ left: on ? 18 : 2 }} />
        </button>
        <span className="font-bold text-sm flex-1">{label}</span>
        <span className="mono text-xs text-[var(--amber)]">{Math.round(value)}{unit}</span>
      </div>
      <input type="range" min={min} max={max} value={value} disabled={!on}
        onChange={(e) => set(parseInt(e.target.value, 10))}
        className="w-full mt-1.5 disabled:opacity-35" aria-label={`${label} Stärke`} />
    </div>
  );
  const guitarSection = (
    <>
      {/* ===== Riff-Klassiker ===== */}
      <section className="mt-4">
        <div className="flex items-center gap-2 mb-2 flex-wrap">
          <ListMusic size={18} className="text-[var(--orange)]" />
          <h2 className="font-bold text-lg">10 E-Gitarren-Klassiker &amp; Riffs</h2>
          <button className={`${btn} ml-auto ${gMode === 'free' ? 'bg-[var(--red)] text-white' : 'bg-[var(--panel2)] border border-[var(--line)]'}`}
            onClick={() => { stopGuitar(); setGMode('free'); setGPlayState('idle'); setGFeedback(''); }}>
            <Sparkles size={15} /> Freemode
          </button>
        </div>
        <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar">
          {GUITAR_SONGS.map((s, i) => (
            <button key={s.id} onClick={() => selectGSong(i)}
              className={`shrink-0 w-[178px] text-left rounded-xl border p-3 transition active:scale-[0.98] ${gMode === 'song' && gSongIdx === i
                ? 'border-[var(--red)] bg-[#2a1210]' : 'border-[var(--line)] bg-[var(--panel)] hover:border-[#4a4a54]'}`}>
              <div className="mono text-[11px] text-[var(--muted)]">#{i + 1} · {s.bpm} BPM · {s.keyLabel}</div>
              <div className="font-bold leading-snug mt-0.5 [overflow-wrap:anywhere]">{s.title}</div>
              <div className="text-xs text-[var(--muted)] [overflow-wrap:anywhere]">{s.artist}</div>
              <div className="flex items-center gap-1 mt-1.5">
                <span className="flex" aria-label={`Schwierigkeit ${s.stars} von 10`}>
                  {Array.from({ length: 5 }, (_, k) => (
                    <Star key={k} size={12} className={k < Math.ceil(s.stars / 2) ? 'text-[var(--amber)]' : 'text-[#3a3a44]'}
                      fill={k < Math.ceil(s.stars / 2) ? 'currentColor' : 'none'} />
                  ))}
                </span>
                <span className="text-[11px] font-semibold text-[var(--orange)]">{s.level} · {s.stars}/10</span>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* ===== Tabulatur / Notenblatt ===== */}
      <section className={`${panel} mt-2 p-3 sm:p-4`}>
        <div className="flex flex-wrap items-center gap-2 mb-3">
          <Music size={18} className="text-[var(--orange)]" />
          <h2 className="font-bold">{gSheetView === 'tab' ? 'Gitarrentabulatur' : 'Notenblatt'}</h2>
          <div className="flex rounded-lg overflow-hidden border border-[var(--line)]" role="group" aria-label="Tabulatur oder Notation">
            {(['tab', 'notation'] as const).map((v) => (
              <button key={v} onClick={() => setGSheetView(v)} aria-pressed={gSheetView === v}
                className={`px-3 py-1.5 font-bold text-sm ${gSheetView === v ? 'bg-[var(--red)] text-white' : 'bg-[var(--panel2)]'}`}>
                {v === 'tab' ? 'Tabulatur' : 'Notation'}
              </button>
            ))}
          </div>
          <span className="mono text-xs sm:text-sm bg-black/50 border border-[#4a3205] rounded-lg px-2.5 py-1.5 text-[var(--lcd)]">
            {gLast}
          </span>
          {gMode === 'song' ? (
            <>
              <button className={`${btn} bg-[var(--orange)] text-black ml-auto`} onClick={listenGSong}>
                <Play size={15} /> Anhören
              </button>
              <button className={`${btn} bg-[var(--red)] text-white`} onClick={startGLearn}>
                <Zap size={15} /> Nachspielen
              </button>
              {(gPlayState === 'listen' || gPlayState === 'learn') && (
                <button className={`${btn} bg-[var(--panel2)] border border-[var(--line)]`}
                  onClick={() => { stopGuitar(); setGPlayState('idle'); setGPos(-1); }}>
                  <Square size={15} /> Stopp
                </button>
              )}
              <label className="flex items-center gap-2 text-sm">
                <Gauge size={15} className="text-[var(--muted)]" />
                <span className="mono font-bold">{Math.round(gTempo * 100)}%</span>
                <input type="range" min={50} max={120} value={Math.round(gTempo * 100)}
                  onChange={(e) => setGTempo(parseInt(e.target.value, 10) / 100)}
                  className="w-24" aria-label="Tempo in Prozent" />
              </label>
              <button aria-pressed={gLoop}
                className={`${btn} border ${gLoop ? 'bg-[var(--amber)] text-black border-[var(--amber)]' : 'bg-[var(--panel2)] border-[var(--line)]'}`}
                onClick={() => setGLoop(!gLoop)}>
                <Repeat size={15} /> Loop üben
              </button>
            </>
          ) : (
            <>
              <label className="ml-auto flex items-center gap-2 text-sm">
                <span className="text-[var(--muted)]">Quantisierung</span>
                <select value={gQuantize} onChange={(e) => setGQuantize(e.target.value as typeof gQuantize)}
                  className="bg-[var(--panel2)] border border-[var(--line)] rounded-lg px-2 py-1.5 font-semibold">
                  <option value="aus">Aus</option>
                  <option value="1/8">1/8</option>
                  <option value="1/16">1/16</option>
                </select>
              </label>
              <button className={`${btn} bg-[var(--panel2)] border border-[var(--line)]`}
                onClick={() => { gLiveRef.current = []; setGLiveNotes([]); gAnchorRef.current = null; }}>
                <RotateCcw size={15} /> Blatt leeren
              </button>
              <button className={`${btn} bg-[var(--orange)] text-black`} onClick={() => startPlayback()}>
                <Play size={15} /> Blatt abspielen
              </button>
            </>
          )}
        </div>
        {gSheetView === 'tab'
          ? <GuitarTab notes={gSheetNotes} open={gMode === 'song' ? (guitarTuningOf('standard').open as unknown as number[]) : gOpen}
              currentKey={gMode === 'song' && gPlayState === 'listen' ? `gs${gPos}` : null}
              expectedKey={gMode === 'song' && gPlayState === 'learn' ? `gs${gPos}` : null} />
          : <GuitarSheet notes={gSheetNotes}
              currentKey={gMode === 'song' && gPlayState === 'listen' ? `gs${gPos}` : null}
              expectedKey={gMode === 'song' && gPlayState === 'learn' ? `gs${gPos}` : null} />}
        {gMode === 'song' && (gPlayState === 'learn' || gPlayState === 'learnDone') && (
          <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2">
            <div className="flex items-center gap-2 flex-1 min-w-[180px]">
              <div className="h-2.5 flex-1 rounded-full bg-black/60 overflow-hidden border border-[var(--line)]">
                <div className="h-full bg-gradient-to-r from-[var(--amber)] to-[var(--red)] transition-all" style={{ width: `${gLearnPct}%` }} />
              </div>
              <span className="mono text-sm font-bold">{gLearnPct}%</span>
            </div>
            <span className="mono text-sm">Punkte <b className="text-[var(--amber)]">{score}</b></span>
            <span className="mono text-sm">Combo <b className="text-[var(--orange)]">×{combo}</b></span>
            <span className="mono text-sm">Fehler <b className="text-[var(--red)]">{errors}</b></span>
            <span className="mono text-sm">Genauigkeit <b className="text-[var(--amber)]">{accuracy}%</b></span>
            {gPlayState === 'learn' && gExpected && (
              <span className="text-sm">Nächster Griff: <b className="text-[var(--amber)]">
                {gExpected.notes.map((n) => {
                  const open = guitarTuningOf('standard').open as unknown as number[];
                  return `${gStringName(open, n.s)}-Saite Bund ${n.fret} (${noteName(open[n.s] + n.fret)})`;
                }).join(' + ')}{gExpected.tech ? ` · ${gExpected.tech}` : ''}
              </b></span>
            )}
            {gFeedback && gPlayState === 'learn' && (
              <span className={`font-bold ${gFeedback.startsWith('Miss') ? 'text-[var(--red)]' : 'text-[#06d6a0]'}`}>{gFeedback}</span>
            )}
            {gPlayState === 'learnDone' && (
              <span className="font-bold text-[var(--amber)] flex items-center gap-2 flex-wrap">
                <Check size={17} /> Riff geschafft! {rating} · Genauigkeit {accuracy}%
                <button className={`${btn} bg-[var(--red)] text-white`} onClick={startGLearn}>Nochmal</button>
              </span>
            )}
          </div>
        )}
        {gMode === 'song' && gPlayState === 'idle' && (
          <p className="mt-2 text-sm text-[var(--muted)]">
            „Anhören“ spielt das Riff mit Markierung in Tab und auf dem Griffbrett vor (Preset {gSong.preset} ist geladen), „Nachspielen“ wartet auf den richtigen Bund.
          </p>
        )}
        {gMode === 'free' && gFeedback && <p className="mt-2 text-sm text-[var(--amber)]" role="status">{gFeedback}</p>}
      </section>

      {/* ===== Gitarre XXL + Amp-Stack ===== */}
      <div className="grid xl:grid-cols-[minmax(0,9fr)_minmax(0,3fr)] gap-4 mt-4">
        <section className={`${panel} p-2 sm:p-3`} aria-label="E-Gitarre">
          <div className="relative w-full rounded-xl overflow-hidden select-none"
            style={{ background: 'radial-gradient(900px 380px at 55% 0%, #3a1712 0%, #171114 52%, #0a0a0c 100%)' }}>
            <div className="spotlight absolute inset-y-0 left-[38%] w-[30%] pointer-events-none"
              style={{ background: 'linear-gradient(rgba(255,176,32,.20), transparent 72%)', clipPath: 'polygon(42% 0,58% 0,100% 100%,0 100%)' }} />
            <svg viewBox="0 0 980 340" className="w-full h-auto block relative" role="img"
              aria-label={`${gTypeDef.label} in ${gColorDef.label}`}>
              <defs>
                <linearGradient id="gbody" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor={gColorDef.solid} />
                  <stop offset="55%" stopColor={gColorDef.solid} stopOpacity="0.82" />
                  <stop offset="100%" stopColor="#120604" />
                </linearGradient>
                <linearGradient id="gneck" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#8a5a30" />
                  <stop offset="100%" stopColor="#4a2c14" />
                </linearGradient>
              </defs>
              {/* Hals + Kopfplatte */}
              <polygon points="88,138 640,128 640,212 88,202" fill="url(#gneck)" stroke="rgba(0,0,0,.6)" />
              <polygon points="18,118 92,132 92,208 30,228 8,205 22,150" fill="#2a1a0e" stroke="rgba(0,0,0,.7)" />
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <circle key={i} cx={34 + (i % 3) * 22} cy={i < 3 ? 128 : 214} r={7} fill="#c8ccd2" stroke="#555" />
              ))}
              {Array.from({ length: 22 }, (_, f) => {
                const x = 110 + f * 24 - f * f * 0.16;
                return <line key={f} x1={x} x2={x} y1={130} y2={210} stroke="#c8ccd2" strokeWidth={f === 0 ? 4 : 1.6} opacity={0.85} />;
              })}
              {[3, 5, 7, 9, 12, 15, 17, 19, 21].map((f) => (
                <circle key={f} cx={110 + (f - 0.5) * 24 - f * f * 0.16} cy={170} r={f === 12 ? 4 : 5} fill="#f4ead2" opacity={0.9} />
              ))}
              {/* Korpus */}
              <path d={gBodyPath} fill="url(#gbody)" stroke="rgba(0,0,0,.75)" strokeWidth={3} />
              <ellipse cx={760} cy={120} rx={150} ry={52} fill="rgba(255,255,255,.20)" />
              {gTypeDef.shape === 'semi' && (
                <>
                  <path d="M680,105 q26,42 4,86" fill="none" stroke="#1c0d04" strokeWidth={9} strokeLinecap="round" />
                  <path d="M858,105 q26,42 4,86" fill="none" stroke="#1c0d04" strokeWidth={9} strokeLinecap="round" />
                </>
              )}
              <path d="M640,128 L830,118 C880,150 880,225 825,248 L650,240 C625,205 625,160 640,128 Z"
                fill={gColor === 'weiss' ? '#2a2a30' : '#f4ead2'} opacity={0.92} />
              {/* Tonabnehmer */}
              {(gTypeDef.pickups.length >= 5 ? [672, 724, 776] : [688, 768]).map((x, i, arr) => {
                const active = Math.round((gPickup / Math.max(1, gTypeDef.pickups.length - 1)) * (arr.length - 1)) === i
                  || (gPickupLabel.includes('+') && Math.abs(i - (arr.length - 1) / 2) < 1);
                return (
                  <g key={x}>
                    <rect x={x} y={132} width={gType === 'lespaul' || gType === 'sg' || gType === 'semi' ? 34 : 20} height={76} rx={7}
                      fill={active ? '#fff3d6' : '#1c1c21'} stroke={active ? '#ffb020' : '#555'} strokeWidth={active ? 3 : 1.5} />
                    {gOpen.map((_, s) => (
                      <circle key={s} cx={x + (gType === 'lespaul' || gType === 'sg' || gType === 'semi' ? 17 : 10)}
                        cy={142 + s * (56 / Math.max(1, gOpen.length - 1))} r={3.2} fill="#9aa3ad" />
                    ))}
                  </g>
                );
              })}
              {/* Bridge */}
              <rect x={838} y={130} width={22} height={80} rx={5} fill="#c8ccd2" stroke="#555" />
              {/* Saiten */}
              {gOpen.map((o, s) => {
                const y = 142 + s * (56 / Math.max(1, gOpen.length - 1));
                const active = gActive.some((a) => a.s === s);
                return (
                  <line key={`${s}-${gStringFx[s] ?? 0}`} x1={30} x2={852} y1={y} y2={y}
                    className={active ? 'string-vibrate' : ''}
                    stroke={active ? '#ffd60a' : s < 3 ? '#b8a888' : '#e8e8ee'}
                    strokeWidth={active ? 3.4 : 2.6 - s * 0.28} opacity={0.95} />
                );
              })}
              <text x={770} y={292} textAnchor="middle" fontSize={17} fontWeight={800} fill="rgba(255,255,255,.85)">
                {gTypeDef.label.replace('-artig', '')} · {gChord}
              </text>
              <text x={770} y={314} textAnchor="middle" fontSize={12.5} fontWeight={700} fill="rgba(255,214,10,.95)">
                Pickup: {gPickupLabel}
              </text>
            </svg>
            {/* Strumming-Zone über den Tonabnehmern */}
            <div role="button" tabIndex={0} aria-label="Strumming-Zone: rauf oder runter ziehen zum Strummen, Leertaste für Abschlag"
              className="absolute z-20 rounded-xl touch-none cursor-ns-resize"
              style={{
                left: '63%', top: '16%', width: '24%', height: '68%',
                background: gStrumDir ? 'rgba(255,176,32,.20)' : 'rgba(255,255,255,.045)',
                border: '2px dashed rgba(255,214,10,.5)',
              }}
              onPointerDown={(e) => {
                e.preventDefault();
                (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
                const frac = (e.clientY - r.top) / r.height;
                const s = Math.min(gOpen.length - 1, Math.max(0, Math.floor(frac * gOpen.length)));
                gStrumZoneRef.current = { y: e.clientY, t: performance.now(), lastString: s };
                if ((gFrets[s] ?? -1) >= 0) hitGuitar(s, gFrets[s], 0.9);
                if (gFx.wahOn) setGFx((fx) => ({ ...fx, wahPos: Math.round((1 - frac) * 100) }));
              }}
              onPointerMove={(e) => {
                if (!(e.buttons > 0)) return;
                const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
                const frac = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
                const s = Math.min(gOpen.length - 1, Math.max(0, Math.floor(frac * gOpen.length)));
                const now = performance.now();
                const speed = Math.abs(e.clientY - gStrumZoneRef.current.y) / Math.max(1, now - gStrumZoneRef.current.t);
                if (s !== gStrumZoneRef.current.lastString) {
                  setGStrumDir(s > gStrumZoneRef.current.lastString ? 'down' : 'up');
                  gStrumZoneRef.current.lastString = s;
                  if ((gFrets[s] ?? -1) >= 0) hitGuitar(s, gFrets[s], Math.min(1, 0.55 + speed * 0.55));
                }
                gStrumZoneRef.current.y = e.clientY;
                gStrumZoneRef.current.t = now;
                if (gFx.wahOn) setGFx((fx) => ({ ...fx, wahPos: Math.round((1 - frac) * 100) }));
              }}
              onPointerUp={() => window.setTimeout(() => setGStrumDir(null), 250)}
              onKeyDown={(e) => {
                if (e.code === 'Space' || e.key === 'ArrowDown') { e.preventDefault(); strumGuitar('down', 0.92); }
                if (e.key === 'ArrowUp') { e.preventDefault(); strumGuitar('up', 0.85); }
              }}
              onContextMenu={(e) => e.preventDefault()}>
              <span className="absolute inset-x-0 top-1 text-center mono text-[10px] sm:text-[11px] font-bold text-[#ffd60a] bg-black/55 rounded px-1 py-0.5 pointer-events-none">
                STRUM ↕ {gStrumDir === 'down' ? '↓ Abschlag' : gStrumDir === 'up' ? '↑ Aufschlag' : ''}
              </span>
            </div>
            {/* Pickup-Schalter + Potis + Whammy */}
            <button aria-label={`Pickup-Schalter: ${gPickupLabel}. Klicken für nächsten Pickup`}
              className="absolute z-30 rounded-full bg-black/75 border-2 border-[var(--amber)] text-[var(--amber)] mono text-[10px] font-bold px-2 py-1.5 touch-none active:scale-95"
              style={{ left: '61%', bottom: '6%' }}
              onClick={() => {
                const next = (gPickup + 1) % gTypeDef.pickups.length;
                setGPickup(next);
                gCfgRef.current = { ...gCfgRef.current, pickup: next };
                ensureCtx();
                window.setTimeout(() => hitGuitar(gOpen.length - 1, Math.max(0, gFrets[gOpen.length - 1] ?? 0), 0.85, { user: false }), 30);
              }}>
              {gPickup + 1}/{gTypeDef.pickups.length} {gPickupLabel}
            </button>
            {([['Volume', gVolKnob, setGVolKnob, '89%'], ['Tone', gToneKnob, setGToneKnob, '94.5%']] as const).map(([label, val, set, left]) => (
              <button key={label} aria-label={`${label}-Poti ${val}. Ziehen oder klicken zum Ändern`}
                className="absolute z-30 w-11 h-11 sm:w-12 sm:h-12 rounded-full touch-none active:scale-95 shadow-[0_6px_16px_rgba(0,0,0,.7)]"
                style={{
                  left, bottom: '7%',
                  background: 'radial-gradient(circle at 35% 30%, #5a5a64, #141418 72%)',
                  border: '2px solid #c8ccd2',
                }}
                onPointerDown={(e) => {
                  e.preventDefault();
                  const startY = e.clientY; const startVal = val;
                  const move = (ev: PointerEvent) => set(Math.min(100, Math.max(0, Math.round(startVal + (startY - ev.clientY)))));
                  const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
                  window.addEventListener('pointermove', move);
                  window.addEventListener('pointerup', up);
                }}
                onClick={() => ensureCtx()}>
                <span className="absolute left-1/2 top-1/2 w-[3px] h-[38%] bg-[var(--amber)] rounded-full"
                  style={{ transform: `translate(-50%,-100%) rotate(${-135 + (val / 100) * 270}deg)`, transformOrigin: '50% 100%' }} />
                <span className="absolute -bottom-4 left-1/2 -translate-x-1/2 mono text-[9px] font-bold text-white/85">{label} {val}</span>
              </button>
            ))}
            <div role="slider" aria-label="Whammy-Bar: ziehen für Dive, loslassen federt zurück" aria-valuenow={gWhammy}
              tabIndex={0}
              className="absolute z-30 touch-none cursor-ns-resize select-none"
              style={{ left: '84%', top: '58%', width: 90, height: 54, transform: `rotate(${gWhammy / 55}deg)`, transformOrigin: '0 0' }}
              onPointerDown={(e) => {
                e.preventDefault();
                ensureCtx();
                if (!gVoicesRef.current.size) hitGuitar(gOpen.length - 1, 12, 0.95, { user: false });
                const startY = e.clientY;
                const move = (ev: PointerEvent) => {
                  const cents = Math.min(300, Math.max(-1200, Math.round((startY - ev.clientY) * 9)));
                  gVoicesRef.current.forEach((v) => v.setWhammy(cents));
                  setGWhammy(cents);
                };
                const up = () => {
                  window.removeEventListener('pointermove', move);
                  window.removeEventListener('pointerup', up);
                  gVoicesRef.current.forEach((v) => v.setWhammy(0));
                  setGWhammy(0);
                };
                window.addEventListener('pointermove', move);
                window.addEventListener('pointerup', up);
              }}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.code === 'Space') { e.preventDefault(); diveBomb(); } }}>
              <span className="block h-[5px] w-[78px] rounded-full bg-gradient-to-r from-[#c8ccd2] to-[#777] shadow" />
              <span className="absolute right-0 -top-2 w-6 h-6 rounded-full bg-[#f4ead2] border-2 border-[#999] shadow" />
              <span className="mono text-[9px] font-bold text-white/85 bg-black/55 rounded px-1">WHAMMY {gWhammy}¢</span>
            </div>
          </div>
          <p className="mt-2 text-xs text-[var(--muted)] flex items-center gap-1.5 flex-wrap">
            <Volume2 size={13} /> Strum-Zone über den Tonabnehmern rauf/runter ziehen (schnell = härter) · Pickup-Schalter, Volume/Tone-Potis und Whammy-Bar sind echt bedienbar · Bend-Anzeige: <b className="text-[var(--amber)]">{gBendCents} Cent{gBendCents >= 190 ? ' (Ganzton)' : gBendCents >= 90 ? ' (Halbton)' : ''}</b>
          </p>
        </section>

        {/* Amp-Stack */}
        <section className={`${panel} p-3`} aria-label="Amp-Stack">
          <div className="rounded-xl border-2 border-[#3a2a18] overflow-hidden" style={{ background: 'linear-gradient(#2a1c10,#17100a)' }}>
            <div className="px-3 py-2 flex items-center gap-2 border-b border-black/60">
              <Zap size={16} className="text-[var(--amber)]" />
              <span className="font-bold text-sm">{GUITAR_AMPS.find((a) => a.id === gAmp)?.label} Amp</span>
              <span className="mono text-[10px] ml-auto text-[var(--amber)]">GAIN {gGain}</span>
            </div>
            <div className="flex justify-center gap-3 py-3 bg-black/50" aria-hidden>
              {[0, 1, 2, 3].map((i) => (
                <span key={i} className="relative block w-6 h-12 rounded-t-full border border-[#6a5a3a]"
                  style={{
                    background: `radial-gradient(ellipse at 50% 72%, rgba(255,${140 + Math.round(gGain)},40,${0.25 + gGain / 130}) 0%, rgba(120,50,10,.35) 55%, rgba(20,12,6,.9) 100%)`,
                    boxShadow: gGain > 35 ? `0 0 ${8 + gGain / 4}px rgba(255,140,30,${gGain / 160})` : 'none',
                  }}>
                  <span className="absolute left-1/2 bottom-1 -translate-x-1/2 w-2.5 h-6 rounded bg-[#3a3a42]" />
                </span>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2 p-3" aria-hidden>
              {[0, 1].map((i) => (
                <span key={i} className="block aspect-square rounded-full border-4 border-[#241708]"
                  style={{ background: 'radial-gradient(circle at 50% 45%, #4a3a26 0%, #241a0e 42%, #0d0906 78%)' }} />
              ))}
            </div>
            <div className="px-3 pb-3 mono text-[11px] text-[var(--lcd)] leading-relaxed">
              <div>{gTypeDef.label} · {gColorDef.label}</div>
              <div>Pickup {gPickupLabel} · {guitarTuningOf(gTuning).label}</div>
              <div>{bpm} BPM · Akkord {gChord} · {gPreset || 'Eigenes Setup'}</div>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-1.5 mt-3">
            <button className={`${btn} bg-[var(--red)] text-white justify-center`} onClick={() => strumGuitar('down', 0.95)}>↓ Abschlag</button>
            <button className={`${btn} bg-[var(--orange)] text-black justify-center`} onClick={() => strumGuitar('up', 0.85)}>↑ Aufschlag</button>
            <button className={`${btn} bg-[var(--panel2)] border border-[var(--line)] justify-center`} onClick={diveBomb}>Dive Bomb</button>
            <button className={`${btn} bg-[var(--panel2)] border border-[var(--line)] justify-center`} onClick={pickSlide}>Pick-Slide</button>
            <button aria-pressed={gPalmMute}
              className={`${btn} border justify-center ${gPalmMute ? 'bg-[var(--amber)] text-black border-[var(--amber)]' : 'bg-[var(--panel2)] border-[var(--line)]'}`}
              onClick={() => { setGPalmMute(!gPalmMute); gCfgRef.current = { ...gCfgRef.current, palm: !gPalmMute }; }}>
              Palm Mute <span className="mono text-[10px]">M</span>
            </button>
            <button className={`${btn} bg-[var(--panel2)] border border-[var(--line)] justify-center`} onClick={toggleFeedback}>
              Feedback halten
            </button>
          </div>
        </section>
      </div>

      {/* ===== Griffbrett XXL ===== */}
      <section className={`${panel} mt-4 p-3 sm:p-4`} aria-label="Griffbrett">
        <div className="flex items-center gap-2 mb-2 flex-wrap">
          <Music4 size={18} className="text-[var(--orange)]" />
          <h2 className="font-bold">Griffbrett XXL · Bund 0–22</h2>
          <span className="text-xs text-[var(--muted)]">
            Klicken = Anschlag · über Saiten ziehen = Strumming/Arpeggio · auf Saite ziehen = Slide · nach oben ziehen = Bend · Doppelklick = Tapping
          </span>
          <span className="mono text-xs ml-auto bg-black/50 border border-[#4a3205] rounded-lg px-2.5 py-1.5 text-[var(--lcd)]">{gLast}</span>
        </div>
        <div className="overflow-x-auto pb-1">
          <div className="min-w-[1040px] rounded-xl p-2" style={{ background: 'linear-gradient(#5a3a1e,#33200f)' }}>
            <div className="grid gap-[3px] mb-1" style={{ gridTemplateColumns: '54px repeat(23, 1fr)' }}>
              <span className="mono text-[10px] text-[#e8dcc0] font-bold flex items-center">SAITE</span>
              {Array.from({ length: 23 }, (_, f) => (
                <span key={f} className={`mono text-center text-[10px] font-bold ${[3, 5, 7, 9, 12, 15, 17, 19, 21].includes(f) ? 'text-[#ffd60a]' : 'text-[#cbbf9f]'}`}>
                  {f === 0 ? 'leer' : f}
                </span>
              ))}
            </div>
            {[...gOpen.keys()].reverse().map((s) => (
              <div key={s} className="grid gap-[3px] mb-[3px] items-stretch" style={{ gridTemplateColumns: '54px repeat(23, 1fr)' }}>
                <button aria-label={`${gStringName(gOpen, s)}-Saite ${gFrets[s] === -1 ? 'gedämpft, klicken zum Öffnen' : 'klicken zum Dämpfen'}`}
                  className={`mono rounded-md font-bold text-sm touch-none active:scale-95 ${gFrets[s] === -1 ? 'bg-[#571407] text-[#ff9a8a]' : 'bg-black/55 text-[#ffd60a]'}`}
                  onClick={() => {
                    const next = [...gFrets];
                    next[s] = next[s] === -1 ? 0 : -1;
                    setGFrets(next);
                    gCfgRef.current = { ...gCfgRef.current, frets: next };
                    if (next[s] >= 0) hitGuitar(s, 0, 0.85);
                  }}>
                  {gStringName(gOpen, s)}{gFrets[s] === -1 ? ' ×' : ''}
                </button>
                {Array.from({ length: 23 }, (_, fret) => {
                  const midi = gOpen[s] + fret;
                  const pc = midi % 12;
                  const isFinger = gFrets[s] === fret;
                  const isExpected = Boolean(gExpected?.notes.some((n) => n.s === s && n.fret === fret));
                  const isActive = gActive.some((a) => a.s === s && a.fret === fret);
                  const inScale = gShowScale && gScalePcs.has(pc);
                  const isRoot = gShowScale && pc === gKeyPc;
                  const isBlue = gShowScale && pc === gBluePc;
                  const isChordTone = gChordPcs.has(pc);
                  const inlay = [3, 5, 7, 9, 15, 17, 19, 21].includes(fret) && s === Math.floor(gOpen.length / 2)
                    || fret === 12 && (s === 1 || s === gOpen.length - 2);
                  return (
                    <button key={fret}
                      aria-label={`${gStringName(gOpen, s)}-Saite Bund ${fret}, Note ${noteName(midi)}${isExpected ? ', nächster Griff' : ''}`}
                      className={`relative h-11 rounded-md touch-none select-none transition active:scale-95 ${isExpected ? 'animate-pulse' : ''}`}
                      style={{
                        background: isActive ? 'linear-gradient(#ffd60a,#ff7a1a)'
                          : isExpected ? 'linear-gradient(#fff3d6,#ffb020)'
                            : fret === 0 ? 'linear-gradient(#6e4a26,#4a2c14)' : 'linear-gradient(#4a2f18,#2e1c0c)',
                        border: isExpected ? '2.5px solid #fff' : '1px solid rgba(0,0,0,.55)',
                        boxShadow: isExpected ? '0 0 16px rgba(255,176,32,.85)' : undefined,
                      }}
                      onPointerDown={(e) => {
                        e.preventDefault();
                        const next = [...gFrets];
                        next[s] = fret;
                        setGFrets(next);
                        gCfgRef.current = { ...gCfgRef.current, frets: next };
                        gDragRef.current = { s, fret, x: e.clientX, y: e.clientY, t: performance.now(), bending: false };
                        hitGuitar(s, fret, 0.92);
                      }}
                      onPointerEnter={(e) => {
                        if (!(e.buttons > 0)) return;
                        const drag = gDragRef.current;
                        if (drag.s === s && drag.fret !== fret) {
                          const next = [...gFrets];
                          next[s] = fret;
                          setGFrets(next);
                          gCfgRef.current = { ...gCfgRef.current, frets: next };
                          gDragRef.current = { ...drag, fret };
                          hitGuitar(s, fret, 0.78, { tech: 'Slide' });
                        } else if (drag.s !== s) {
                          const speed = Math.abs(e.clientY - drag.y) / Math.max(1, performance.now() - drag.t);
                          gDragRef.current = { s, fret, x: e.clientX, y: e.clientY, t: performance.now(), bending: false };
                          if (speed > 1.6) pickSlide();
                          else hitGuitar(s, fret, Math.min(1, 0.6 + speed * 0.5));
                        }
                      }}
                      onPointerMove={(e) => {
                        if (!(e.buttons > 0)) return;
                        const drag = gDragRef.current;
                        if (drag.s !== s) return;
                        const dy = drag.y - e.clientY;
                        if (dy > 16) {
                          const cents = Math.min(200, Math.round((dy - 16) * 3.2));
                          gVoicesRef.current.get(s)?.setBend(cents);
                          setGBendCents(cents);
                          gDragRef.current = { ...drag, bending: true };
                        }
                        if (Math.abs(e.clientX - drag.x) > 26 && Math.abs(dy) <= 16) {
                          gVoicesRef.current.get(s)?.setVibrato(36);
                        }
                      }}
                      onPointerUp={() => {
                        if (gDragRef.current.bending) {
                          gVoicesRef.current.get(s)?.setBend(0);
                          setGBendCents(0);
                          setGFeedback(`Bend ${gBendCents >= 190 ? 'Ganzton' : gBendCents >= 90 ? 'Halbton' : `${gBendCents} Cent`} – losgelassen.`);
                        }
                        gVoicesRef.current.get(s)?.setVibrato(0);
                        gDragRef.current = { s: -1, fret: -1, x: 0, y: 0, t: 0, bending: false };
                      }}
                      onDoubleClick={(e) => { e.preventDefault(); hitGuitar(s, fret, 0.85, { tech: 'Tapping' }); }}
                      onContextMenu={(e) => e.preventDefault()}>
                      <span aria-hidden className="absolute left-0 right-0 top-1/2 -translate-y-1/2 pointer-events-none"
                        style={{ height: 1.4 + (gOpen.length - 1 - s) * 0.35, background: isActive ? '#571407' : 'rgba(232,232,238,.75)' }} />
                      {inlay && <span aria-hidden className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full bg-[#f4ead2]/85 pointer-events-none" />}
                      {inScale && (
                        <span aria-hidden className="absolute left-1 top-1 w-2.5 h-2.5 rounded-full pointer-events-none"
                          style={{ background: isRoot ? '#e8321e' : '#ffb020', boxShadow: '0 0 6px rgba(255,176,32,.8)' }} />
                      )}
                      {isBlue && !inScale && (
                        <span aria-hidden className="absolute left-1 top-1 w-2.5 h-2.5 rounded-full bg-[#4361ee] pointer-events-none" style={{ boxShadow: '0 0 6px rgba(67,97,238,.9)' }} />
                      )}
                      {isChordTone && <span aria-hidden className="absolute right-1 top-1 w-2 h-2 rounded-full bg-[#06d6a0] pointer-events-none" />}
                      {isFinger && (
                        <span aria-hidden className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-6 h-6 rounded-full pointer-events-none flex items-center justify-center mono text-[10px] font-bold text-black"
                          style={{ background: 'radial-gradient(circle at 38% 32%, #fff3d6, #ffb020 70%)', border: '2px solid #571407' }}>
                          {fret}
                        </span>
                      )}
                      <span className={`absolute inset-x-0 bottom-0.5 text-center mono text-[8.5px] font-bold pointer-events-none ${isActive || isExpected ? 'text-black' : 'text-[#e8dcc0]/85'}`}>
                        {noteName(midi)}
                      </span>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
        <p className="mt-2 text-xs text-[var(--muted)]">
          <span className="text-[#e8321e] font-bold">●</span> Grundton · <span className="text-[var(--amber)] font-bold">●</span> Pentatonik ({NOTE_NAMES[gKeyPc]}-{gScaleType === 'mollpenta' ? 'Moll' : 'Dur'}) · <span className="text-[#4361ee] font-bold">●</span> Blue Note · <span className="text-[#06d6a0] font-bold">●</span> Akkordton ({gChord}) · großer Punkt = Fingergriff · Saiten-Label klicken = dämpfen/öffnen
        </p>
      </section>

      {/* ===== Akkorde + Techniken ===== */}
      <div className="grid lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] gap-4 mt-4">
        <section className={`${panel} p-3 sm:p-4`} aria-label="Akkord-Bibliothek">
          <div className="flex items-center gap-2 mb-2 flex-wrap">
            <Music size={18} className="text-[var(--orange)]" />
            <h2 className="font-bold">Akkord-Bibliothek</h2>
            <span className="text-xs text-[var(--muted)]">Ein Klick greift den Akkord – dann strummen. Tasten 1–0 = erste zehn Akkorde.</span>
          </div>
          {['Offen', 'Barré', 'Powerchords', '7er & Farbe'].map((group) => (
            <div key={group} className="mb-2">
              <div className="text-[11px] uppercase tracking-wider text-[var(--muted)] font-bold mb-1">{group}</div>
              <div className="flex flex-wrap gap-1.5">
                {GUITAR_CHORDS.map((c, i) => c.group === group && (
                  <button key={c.name} onClick={() => selectGChord(i)} aria-pressed={gChord === c.name}
                    className={`px-3 py-2 rounded-lg font-bold text-sm transition active:scale-95 ${gChord === c.name
                      ? 'bg-[var(--red)] text-white' : 'bg-[var(--panel2)] border border-[var(--line)] hover:border-[#4a4a54]'}`}>
                    {c.name}
                    {i < 10 && <span className="mono text-[10px] opacity-70 ml-1">{i === 9 ? 0 : i + 1}</span>}
                  </button>
                ))}
              </div>
            </div>
          ))}
          <div className="flex items-center gap-4 mt-3 flex-wrap">
            <div aria-label={`Akkorddiagramm ${gChord}`}>
              <div className="mono text-xs font-bold text-center mb-1">{gChord}</div>
              <div className="grid gap-[3px]" style={{ gridTemplateColumns: `repeat(${gOpen.length}, 22px)` }}>
                {[...gOpen.keys()].map((s) => (
                  <span key={`x${s}`} className="mono text-center text-[11px] font-bold text-[var(--muted)]">
                    {gFrets[s] === -1 ? '×' : gFrets[s] === 0 ? '○' : ''}
                  </span>
                ))}
                {[1, 2, 3, 4, 5].map((fret) => [...gOpen.keys()].map((s) => (
                  <span key={`${fret}-${s}`} className="relative h-[22px] rounded-sm bg-[#2e1c0c] border border-black/60">
                    {gFrets[s] === fret && (
                      <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-4 h-4 rounded-full bg-[var(--amber)] border border-[#571407]" />
                    )}
                  </span>
                )))}
                {[...gOpen.keys()].map((s) => (
                  <span key={`n${s}`} className="mono text-center text-[10px] font-bold text-[var(--muted)]">{gStringName(gOpen, s)}</span>
                ))}
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button className={`${btn} bg-[var(--red)] text-white`} onClick={() => strumGuitar('down', 0.95)}>↓ Strum</button>
              <button className={`${btn} bg-[var(--orange)] text-black`} onClick={() => strumGuitar('up', 0.85)}>↑ Strum</button>
              <button className={`${btn} bg-[var(--panel2)] border border-[var(--line)]`}
                onClick={() => {
                  const order = gOpen.map((_, s) => s).filter((s) => (gFrets[s] ?? -1) >= 0);
                  [...order, ...[...order].reverse().slice(1)].forEach((s, i) => {
                    gTimersRef.current.push(window.setTimeout(() => hitGuitar(s, gFrets[s], 0.85), i * 130));
                  });
                }}>
                Arpeggio
              </button>
              <button className={`${btn} bg-[var(--panel2)] border border-[var(--line)]`}
                onClick={() => {
                  [0, 1, 2, 3].forEach((i) => {
                    gTimersRef.current.push(window.setTimeout(
                      () => strumGuitar(i % 2 === 0 ? 'down' : 'up', i % 2 === 0 ? 0.95 : 0.8),
                      i * (60 / bpm) * 500));
                  });
                }}>
                Strum-Pattern ↓↑↓↑
              </button>
            </div>
          </div>
        </section>

        <section className={`${panel} p-3 sm:p-4`} aria-label="Spieltechniken">
          <div className="flex items-center gap-2 mb-2">
            <Zap size={18} className="text-[var(--orange)]" />
            <h2 className="font-bold">Techniken</h2>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button aria-pressed={gPalmMute}
              className={`${btn} border ${gPalmMute ? 'bg-[var(--amber)] text-black border-[var(--amber)]' : 'bg-[var(--panel2)] border-[var(--line)]'}`}
              onClick={() => { setGPalmMute(!gPalmMute); gCfgRef.current = { ...gCfgRef.current, palm: !gPalmMute }; }}>
              Palm Mute <span className="mono text-[10px]">M halten</span>
            </button>
            <button aria-pressed={gPinchMode}
              className={`${btn} border ${gPinchMode ? 'bg-[var(--amber)] text-black border-[var(--amber)]' : 'bg-[var(--panel2)] border-[var(--line)]'}`}
              onClick={() => { setGPinchMode(!gPinchMode); gCfgRef.current = { ...gCfgRef.current, pinch: !gPinchMode }; }}>
              Pinch Harmonic <span className="mono text-[10px]">H</span>
            </button>
            <button aria-pressed={gTapMode}
              className={`${btn} border ${gTapMode ? 'bg-[var(--amber)] text-black border-[var(--amber)]' : 'bg-[var(--panel2)] border-[var(--line)]'}`}
              onClick={() => { setGTapMode(!gTapMode); gCfgRef.current = { ...gCfgRef.current, tap: !gTapMode }; }}>
              Tapping-Modus
            </button>
            <button className={`${btn} bg-[var(--panel2)] border border-[var(--line)]`}
              onPointerDown={(e) => { e.preventDefault(); gVoicesRef.current.forEach((v) => v.setVibrato(40)); }}
              onPointerUp={() => gVoicesRef.current.forEach((v) => v.setVibrato(0))}
              onPointerLeave={() => gVoicesRef.current.forEach((v) => v.setVibrato(0))}>
              Vibrato halten <span className="mono text-[10px]">V</span>
            </button>
            {[100, 200].map((cents) => (
              <button key={cents} className={`${btn} bg-[var(--panel2)] border border-[var(--line)]`}
                onPointerDown={(e) => {
                  e.preventDefault();
                  if (!gVoicesRef.current.size) hitGuitar(gOpen.length - 1, 12, 0.92, { user: false });
                  window.setTimeout(() => {
                    gVoicesRef.current.forEach((v) => v.setBend(cents));
                    setGBendCents(cents);
                  }, 60);
                }}
                onPointerUp={() => { gVoicesRef.current.forEach((v) => v.setBend(0)); setGBendCents(0); }}
                onPointerLeave={() => { gVoicesRef.current.forEach((v) => v.setBend(0)); setGBendCents(0); }}>
                Bend {cents === 100 ? 'Halbton' : 'Ganzton'} halten
              </button>
            ))}
            <button className={`${btn} bg-[var(--panel2)] border border-[var(--line)]`} onClick={diveBomb}>Whammy Dive Bomb</button>
            <button className={`${btn} bg-[var(--panel2)] border border-[var(--line)]`} onClick={pickSlide}>Pick-Slide</button>
            <button className={`${btn} bg-[var(--panel2)] border border-[var(--line)]`} onClick={toggleFeedback}>Feedback (Gain &gt; 55)</button>
            <button className={`${btn} bg-[var(--panel2)] border border-[var(--line)]`}
              onClick={() => {
                const s = gOpen.length - 1;
                hitGuitar(s, 5, 0.9);
                window.setTimeout(() => hitGuitar(s, 8, 0.85, { tech: 'Hammer-on' }), 220);
                window.setTimeout(() => hitGuitar(s, 5, 0.8, { tech: 'Pull-off' }), 440);
                window.setTimeout(() => hitGuitar(s, 12, 0.9, { tech: 'Slide' }), 660);
              }}>
              Hammer-on / Pull-off / Slide Demo
            </button>
          </div>
          <p className="mt-2 text-xs text-[var(--muted)]">
            Hammer-on/Pull-off erkennt die App automatisch bei schnellen Griffen auf derselben Saite. Slide = auf der Saite ziehen, Bend = Zelle nach oben ziehen, Vibrato = wackeln oder V halten, Tapping = Doppelklick oder Modus.
          </p>
          <div className="mt-3">
            <div className="text-[11px] uppercase tracking-wider text-[var(--muted)] font-bold mb-1.5">Impro-Hilfe: Pentatonik zum Backing</div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button aria-pressed={gShowScale}
                className={`${btn} border ${gShowScale ? 'bg-[var(--amber)] text-black border-[var(--amber)]' : 'bg-[var(--panel2)] border-[var(--line)]'}`}
                onClick={() => setGShowScale(!gShowScale)}>
                Skala anzeigen
              </button>
              {(['mollpenta', 'durpenta'] as const).map((t) => (
                <button key={t} onClick={() => setGScaleType(t)} aria-pressed={gScaleType === t}
                  className={`px-3 py-2 rounded-lg font-bold text-sm ${gScaleType === t ? 'bg-[var(--red)] text-white' : 'bg-[var(--panel2)] border border-[var(--line)]'}`}>
                  {t === 'mollpenta' ? 'Moll-Pentatonik' : 'Dur-Pentatonik'}
                </button>
              ))}
              <label className="flex items-center gap-2 text-sm">
                <span className="text-[var(--muted)]">Tonart</span>
                <select value={gKeyPc} onChange={(e) => setGKeyPc(parseInt(e.target.value, 10))}
                  className="bg-[var(--panel2)] border border-[var(--line)] rounded-lg px-2 py-1.5 font-semibold" aria-label="Tonart für Skala und Backing">
                  {NOTE_NAMES.map((n, pc) => <option key={n} value={pc}>{n}</option>)}
                </select>
              </label>
            </div>
          </div>
        </section>
      </div>

      {/* ===== Gitarren-Typ / Farbe / Stimmung / Pickup ===== */}
      <section className={`${panel} mt-4 p-3 sm:p-4`} aria-label="Gitarre wählen">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Gitarren-Typ">
          {GUITAR_TYPES.map((t) => (
            <button key={t.id} onClick={() => setGuitarType(t.id)} aria-pressed={gType === t.id}
              className={`px-3 py-2 rounded-lg font-semibold text-sm text-left transition active:scale-95 ${gType === t.id
                ? 'bg-[var(--red)] text-white' : 'bg-[var(--panel2)] border border-[var(--line)] hover:border-[#4a4a54]'}`}>
              {t.label}
              <span className="block text-[11px] font-medium opacity-75">{t.desc}</span>
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3 mt-3">
          <div className="flex items-center gap-1.5" role="group" aria-label="Farbe">
            <span className="text-xs uppercase tracking-wider text-[var(--muted)] font-bold">Farbe</span>
            {GUITAR_COLORS.map((c) => (
              <button key={c.id} onClick={() => { setGColor(c.id); ensureCtx(); }} aria-pressed={gColor === c.id}
                aria-label={`Farbe ${c.label}`} title={c.label}
                className="w-9 h-9 rounded-full transition active:scale-90"
                style={{ background: c.body, border: gColor === c.id ? '3px solid #ffb020' : '2px solid #444' }} />
            ))}
            <span className="text-sm font-semibold">{gColorDef.label}</span>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <span className="text-[var(--muted)] font-semibold">Stimmung</span>
            <select value={gTuning} onChange={(e) => setGuitarTuning(e.target.value as GuitarTuningId)}
              className="bg-[var(--panel2)] border border-[var(--line)] rounded-lg px-2 py-1.5 font-semibold" aria-label="Stimmung">
              {GUITAR_TUNINGS.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
            </select>
          </label>
          <div className="flex items-center gap-1.5 flex-wrap" role="group" aria-label="Pickup wählen">
            <span className="text-xs uppercase tracking-wider text-[var(--muted)] font-bold">Pickup</span>
            {gTypeDef.pickups.map((p, i) => (
              <button key={p} aria-pressed={gPickup === i}
                onClick={() => {
                  setGPickup(i);
                  gCfgRef.current = { ...gCfgRef.current, pickup: i };
                  ensureCtx();
                  window.setTimeout(() => hitGuitar(gOpen.length - 1, Math.max(0, gFrets[gOpen.length - 1] ?? 0), 0.85, { user: false }), 30);
                }}
                className={`px-2.5 py-1.5 rounded-md text-xs font-bold ${gPickup === i ? 'bg-[var(--amber)] text-black' : 'bg-[var(--panel2)] border border-[var(--line)]'}`}>
                {i + 1} {p}
              </button>
            ))}
          </div>
          <label className="flex items-center gap-2 text-sm">
            <span className="font-semibold">Volume-Poti <b className="mono text-[var(--amber)]">{gVolKnob}</b></span>
            <input type="range" min={0} max={100} value={gVolKnob} className="w-24" aria-label="Volume-Poti"
              onChange={(e) => setGVolKnob(parseInt(e.target.value, 10))} />
          </label>
          <label className="flex items-center gap-2 text-sm">
            <span className="font-semibold">Tone-Poti <b className="mono text-[var(--amber)]">{gToneKnob}</b></span>
            <input type="range" min={0} max={100} value={gToneKnob} className="w-24" aria-label="Tone-Poti"
              onChange={(e) => setGToneKnob(parseInt(e.target.value, 10))} />
          </label>
        </div>
        {/* Stimmgerät */}
        <div className="flex flex-wrap items-center gap-2 mt-3">
          <span className="text-xs uppercase tracking-wider text-[var(--muted)] font-bold flex items-center gap-1.5">
            <Target size={14} /> Stimmgerät
          </span>
          {gOpen.map((o, s) => (
            <button key={s} onClick={() => playTunerString(s)}
              className={`px-3 py-2 rounded-lg font-bold text-sm transition active:scale-95 ${gTunerString === s
                ? 'bg-[#06d6a0] text-black' : 'bg-[var(--panel2)] border border-[var(--line)]'}`}>
              {gStringName(gOpen, s)} <span className="mono text-[11px] opacity-75">{noteName(o)}</span>
            </button>
          ))}
          <button className={`${btn} bg-[var(--orange)] text-black`}
            onClick={() => gOpen.forEach((_, s) => window.setTimeout(() => playTunerString(s), s * 420))}>
            Alle Saiten stimmen
          </button>
          <span className="mono text-sm" aria-live="polite">
            {gTunerString !== null
              ? <>{noteName(gOpen[gTunerString])} · <b className="text-[#06d6a0]">0 Cent ✓ gestimmt</b> <span aria-hidden>◀━━●━━▶</span></>
              : 'Saite antippen zum Vorhören'}
          </span>
        </div>
      </section>

      {/* ===== Amp & Effekte ===== */}
      <section className={`${panel} mt-4 p-3 sm:p-4`} aria-label="Amp und Effekte">
        <div className="flex items-center gap-2 mb-2 flex-wrap">
          <SlidersHorizontal size={18} className="text-[var(--orange)]" />
          <h2 className="font-bold">Amp &amp; Effekte</h2>
          <div className="flex flex-wrap gap-1.5 ml-auto" role="group" aria-label="Presets">
            {GUITAR_PRESETS.map((p) => (
              <button key={p.name} onClick={() => applyGPreset(p.name)} aria-pressed={gPreset === p.name}
                className={`px-2.5 py-1.5 rounded-md text-xs font-bold transition active:scale-95 ${gPreset === p.name
                  ? 'bg-[var(--amber)] text-black' : 'bg-[var(--panel2)] border border-[var(--line)]'}`}>
                {p.name}
              </button>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5 mb-3" role="group" aria-label="Amp-Modell">
          {GUITAR_AMPS.map((a) => (
            <button key={a.id} aria-pressed={gAmp === a.id}
              onClick={() => {
                ensureCtx();
                setGAmp(a.id); setGGain(a.gain);
                setGEq((eq) => ({ ...eq, bass: a.bass, mid: a.mid, treble: a.treble, presence: a.presence }));
                setGPreset('');
                gCfgRef.current = { ...gCfgRef.current, amp: a.id, gain: a.gain };
                window.setTimeout(() => strumGuitar('down', 0.9), 60);
              }}
              className={`px-3 py-2 rounded-lg font-bold text-sm transition active:scale-95 ${gAmp === a.id
                ? 'bg-[var(--red)] text-white' : 'bg-[var(--panel2)] border border-[var(--line)]'}`}>
              {a.label}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-x-5 gap-y-3">
          {([
            ['Gain', gGain, (v: number) => { setGGain(v); gCfgRef.current = { ...gCfgRef.current, gain: v }; }],
            ['Bass', gEq.bass, (v: number) => setGEq((eq) => ({ ...eq, bass: v }))],
            ['Mid', gEq.mid, (v: number) => setGEq((eq) => ({ ...eq, mid: v }))],
            ['Treble', gEq.treble, (v: number) => setGEq((eq) => ({ ...eq, treble: v }))],
            ['Presence', gEq.presence, (v: number) => setGEq((eq) => ({ ...eq, presence: v }))],
            ['Master Volume', gEq.master, (v: number) => setGEq((eq) => ({ ...eq, master: v }))],
          ] as [string, number, (v: number) => void][]).map(([label, val, set]) => (
            <label key={label} className="text-sm">
              <span className="flex justify-between font-semibold">
                <span>{label}</span><span className="mono text-[var(--amber)]">{val}</span>
              </span>
              <input type="range" min={0} max={100} value={val} className="w-full" aria-label={label}
                onChange={(e) => { ensureCtx(); ensureGuitarBus(); set(parseInt(e.target.value, 10)); }} />
            </label>
          ))}
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2 mt-3">
          {fxRow('Distortion / Overdrive', gFx.distOn, () => { ensureCtx(); ensureGuitarBus(); setGFx((f) => ({ ...f, distOn: !f.distOn })); },
            gFx.dist, (v) => setGFx((f) => ({ ...f, dist: v })))}
          {fxRow('Chorus', gFx.chorusOn, () => { ensureCtx(); ensureGuitarBus(); setGFx((f) => ({ ...f, chorusOn: !f.chorusOn })); },
            gFx.chorus, (v) => setGFx((f) => ({ ...f, chorus: v })))}
          {fxRow('Phaser / Flanger', gFx.phaserOn, () => { ensureCtx(); ensureGuitarBus(); setGFx((f) => ({ ...f, phaserOn: !f.phaserOn })); },
            gFx.phaser, (v) => setGFx((f) => ({ ...f, phaser: v })))}
          {fxRow('Kompressor', gFx.compOn, () => { ensureCtx(); ensureGuitarBus(); setGFx((f) => ({ ...f, compOn: !f.compOn })); },
            gFx.comp, (v) => setGFx((f) => ({ ...f, comp: v })))}
          {fxRow('Reverb (Halle)', gFx.verbOn, () => { ensureCtx(); ensureGuitarBus(); setGFx((f) => ({ ...f, verbOn: !f.verbOn })); },
            gFx.verb, (v) => setGFx((f) => ({ ...f, verb: v })))}
          <div className="rounded-xl border border-[var(--line)] bg-[var(--panel2)] p-2.5">
            <div className="flex items-center gap-2">
              <button aria-pressed={gFx.delayOn} aria-label={`Delay ${gFx.delayOn ? 'aus' : 'an'}schalten`}
                onClick={() => { ensureCtx(); ensureGuitarBus(); setGFx((f) => ({ ...f, delayOn: !f.delayOn })); }}
                className={`w-9 h-5 rounded-full relative transition shrink-0 ${gFx.delayOn ? 'bg-[var(--red)]' : 'bg-[#33333c]'}`}>
                <span className="absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all" style={{ left: gFx.delayOn ? 18 : 2 }} />
              </button>
              <span className="font-bold text-sm flex-1">Delay</span>
              <button className="mono text-[11px] font-bold bg-black/50 border border-[var(--line)] rounded px-2 py-1 active:scale-95"
                onClick={() => {
                  const now = performance.now();
                  gTapTimesRef.current = [...gTapTimesRef.current.filter((t) => now - t < 2400), now];
                  if (gTapTimesRef.current.length >= 2) {
                    const taps = gTapTimesRef.current;
                    const ms = Math.round((taps[taps.length - 1] - taps[0]) / (taps.length - 1));
                    setGFx((f) => ({ ...f, delayOn: true, delayMs: Math.min(1200, Math.max(60, ms)) }));
                    setGFeedback(`Tap Tempo: Delay ${Math.min(1200, Math.max(60, ms))} ms.`);
                  } else setGFeedback('Tap Tempo: nochmal im Takt tippen …');
                }}>
                TAP
              </button>
            </div>
            <label className="block text-xs mt-1.5">
              <span className="flex justify-between"><span>Zeit</span><b className="mono text-[var(--amber)]">{gFx.delayMs} ms</b></span>
              <input type="range" min={60} max={1200} step={10} value={gFx.delayMs} disabled={!gFx.delayOn}
                className="w-full disabled:opacity-35" aria-label="Delay-Zeit"
                onChange={(e) => setGFx((f) => ({ ...f, delayMs: parseInt(e.target.value, 10) }))} />
            </label>
            <label className="block text-xs">
              <span className="flex justify-between"><span>Feedback</span><b className="mono text-[var(--amber)]">{gFx.delayFb}</b></span>
              <input type="range" min={0} max={90} value={gFx.delayFb} disabled={!gFx.delayOn}
                className="w-full disabled:opacity-35" aria-label="Delay-Feedback"
                onChange={(e) => setGFx((f) => ({ ...f, delayFb: parseInt(e.target.value, 10) }))} />
            </label>
            <label className="block text-xs">
              <span className="flex justify-between"><span>Mix</span><b className="mono text-[var(--amber)]">{gFx.delayMix}</b></span>
              <input type="range" min={0} max={80} value={gFx.delayMix} disabled={!gFx.delayOn}
                className="w-full disabled:opacity-35" aria-label="Delay-Mix"
                onChange={(e) => setGFx((f) => ({ ...f, delayMix: parseInt(e.target.value, 10) }))} />
            </label>
          </div>
          <div className="rounded-xl border border-[var(--line)] bg-[var(--panel2)] p-2.5">
            <div className="flex items-center gap-2">
              <button aria-pressed={gFx.wahOn} aria-label={`Wah-Wah ${gFx.wahOn ? 'aus' : 'an'}schalten`}
                onClick={() => { ensureCtx(); ensureGuitarBus(); setGFx((f) => ({ ...f, wahOn: !f.wahOn })); }}
                className={`w-9 h-5 rounded-full relative transition shrink-0 ${gFx.wahOn ? 'bg-[var(--red)]' : 'bg-[#33333c]'}`}>
                <span className="absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all" style={{ left: gFx.wahOn ? 18 : 2 }} />
              </button>
              <span className="font-bold text-sm flex-1">Wah-Wah Pedal</span>
              <span className="mono text-xs text-[var(--amber)]">{gFx.wahPos}%</span>
            </div>
            <div role="slider" aria-label="Wah-Pedal ziehen" aria-valuenow={gFx.wahPos} tabIndex={0}
              className="relative h-16 mt-2 rounded-lg touch-none cursor-ns-resize overflow-hidden"
              style={{ background: 'linear-gradient(#3a3a44,#141418)', border: '2px solid #555' }}
              onPointerDown={(e) => {
                e.preventDefault();
                ensureCtx(); ensureGuitarBus();
                if (!gFx.wahOn) setGFx((f) => ({ ...f, wahOn: true }));
                const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
                const setFromY = (clientY: number) => {
                  const frac = Math.min(1, Math.max(0, (clientY - r.top) / r.height));
                  setGFx((f) => ({ ...f, wahOn: true, wahPos: Math.round((1 - frac) * 100) }));
                };
                setFromY(e.clientY);
                const move = (ev: PointerEvent) => setFromY(ev.clientY);
                const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
                window.addEventListener('pointermove', move);
                window.addEventListener('pointerup', up);
              }}
              onKeyDown={(e) => {
                if (e.key === 'ArrowUp') setGFx((f) => ({ ...f, wahOn: true, wahPos: Math.min(100, f.wahPos + 8) }));
                if (e.key === 'ArrowDown') setGFx((f) => ({ ...f, wahOn: true, wahPos: Math.max(0, f.wahPos - 8) }));
              }}>
              <span className="absolute inset-x-2 h-7 rounded-md bg-gradient-to-b from-[#6a6a74] to-[#26262e] border border-black/70 flex items-center justify-center mono text-[10px] font-bold text-white/85"
                style={{ top: `${(1 - gFx.wahPos / 100) * 58}%` }}>
                WAH ↕ ziehen
              </span>
            </div>
            <p className="text-[11px] text-[var(--muted)] mt-1">Oder Maus in der Strum-Zone bewegen.</p>
          </div>
        </div>
      </section>

      {/* ===== Backing + Looper ===== */}
      <div className="grid lg:grid-cols-2 gap-4 mt-4">
        <section className={`${panel} p-3 sm:p-4`} aria-label="Backing-Tracks">
          <div className="flex items-center gap-2 mb-2 flex-wrap">
            <Disc3 size={18} className="text-[var(--orange)]" />
            <h2 className="font-bold">Backing-Tracks</h2>
            <label className="flex items-center gap-2 text-sm ml-auto">
              <span className="text-[var(--muted)]">Tonart</span>
              <select value={gKeyPc} onChange={(e) => setGKeyPc(parseInt(e.target.value, 10))}
                className="bg-[var(--panel2)] border border-[var(--line)] rounded-lg px-2 py-1.5 font-semibold" aria-label="Backing-Tonart">
                {NOTE_NAMES.map((n, pc) => <option key={n} value={pc}>{n}</option>)}
              </select>
            </label>
          </div>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Backing wählen">
            {([
              ['aus', 'Aus'], ['rock', 'Rock-Drums + Bass'], ['blues', 'Blues 12 Takte'],
              ['metal', 'Metal Double-Kick'], ['funk', 'Funk Groove'], ['ballade', 'Balladen-Arpeggio'],
            ] as const).map(([id, label]) => (
              <button key={id} aria-pressed={gBacking === id}
                onClick={() => { ensureCtx(); setGBacking(id); }}
                className={`px-3 py-2 rounded-lg font-bold text-sm transition active:scale-95 ${gBacking === id
                  ? 'bg-[var(--red)] text-white' : 'bg-[var(--panel2)] border border-[var(--line)]'}`}>
                {label}
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-[var(--muted)]">
            Läuft mit {bpm} BPM (BPM-Regler oben) in {NOTE_NAMES[gKeyPc]}. Dazu mit der markierten {NOTE_NAMES[gKeyPc]}-{gScaleType === 'mollpenta' ? 'Moll' : 'Dur'}-Pentatonik solieren – Blue Note nicht vergessen!
          </p>
          <div className="flex flex-wrap gap-1.5 mt-3">
            <button aria-pressed={metronome}
              className={`${btn} border ${metronome ? 'bg-[var(--amber)] text-black border-[var(--amber)]' : 'bg-[var(--panel2)] border-[var(--line)]'}`}
              onClick={() => { ensureCtx(); setMetronome(!metronome); }}>
              <Timer size={15} /> Metronom {bpm} BPM
            </button>
            <button aria-pressed={countIn}
              className={`${btn} border ${countIn ? 'bg-[var(--amber)] text-black border-[var(--amber)]' : 'bg-[var(--panel2)] border-[var(--line)]'}`}
              onClick={() => setCountIn(!countIn)}>
              Count-in bei Aufnahme
            </button>
          </div>
        </section>

        <section className={`${panel} p-3 sm:p-4`} aria-label="Looper-Pedal">
          <div className="flex items-center gap-2 mb-2 flex-wrap">
            <Repeat size={18} className="text-[var(--orange)]" />
            <h2 className="font-bold">Looper-Pedal</h2>
            <span className={`mono text-xs font-bold rounded px-2 py-1 ${gLooperState === 'rec' ? 'bg-[var(--red)] text-white rec-blink'
              : gLooperState === 'play' ? 'bg-[#06d6a0] text-black'
                : gLooperState === 'overdub' ? 'bg-[var(--amber)] text-black' : 'bg-black/50 text-[var(--muted)]'}`}>
              {gLooperState === 'rec' ? '● REC' : gLooperState === 'play' ? '▶ LOOP' : gLooperState === 'overdub' ? '● OVERDUB' : 'BEREIT'}
            </span>
            <div className="flex rounded-lg overflow-hidden border border-[var(--line)] ml-auto" role="group" aria-label="Loop-Länge">
              {[1, 2, 4].map((bars) => (
                <button key={bars} onClick={() => setGLoopBars(bars)} aria-pressed={gLoopBars === bars}
                  className={`px-3 py-1.5 font-bold text-sm ${gLoopBars === bars ? 'bg-[var(--amber)] text-black' : 'bg-[var(--panel2)]'}`}>
                  {bars} Takt{bars > 1 ? 'e' : ''}
                </button>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button className={`${btn} ${gLooperState === 'rec' ? 'bg-white text-black' : 'bg-[var(--red)] text-white'} px-5 py-3`}
              onClick={looperButton}>
              <Circle size={16} fill="currentColor" />
              {gLooperState === 'idle' ? 'Loop aufnehmen' : gLooperState === 'rec' ? 'Loop starten' : gLooperState === 'play' ? 'Overdub' : 'Overdub fertig'}
            </button>
            <button className={`${btn} bg-[var(--panel2)] border border-[var(--line)]`} onClick={looperStop}>
              <Square size={15} /> Stopp
            </button>
            <button className={`${btn} bg-[var(--panel2)] border border-[var(--line)]`} onClick={looperClear}>
              <Trash2 size={15} /> Loop löschen
            </button>
          </div>
          <p className="mt-2 text-xs text-[var(--muted)]">
            Pedal drücken, {gLoopBars} Takt(e) Riff spielen – der Loop läuft automatisch weiter. Darüber solo spielen oder per Overdub Schichten stapeln. Aufnahme/Overdub/Export oben nimmt alles inklusive Gitarre auf.
          </p>
        </section>
      </div>

      <div className="grid lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] gap-4 mt-4">
        {seqSection}
        {padsSection}
      </div>
    </>
  );

  const karaokeTitle =
    view === 'piano' ? (mode === 'song' ? song.title : BLAUEN_TITLE)
    : view === 'drums' ? (drumMode === 'groove' ? groove.title : BLAUEN_TITLE)
    : view === 'violin' ? (vMode === 'song' ? vSong.title : BLAUEN_TITLE)
    : view === 'sax' ? (saxMode === 'song' ? saxSong.title : BLAUEN_TITLE)
    : view === 'blech' ? (blechMode === 'song' ? blechSong.title : BLAUEN_TITLE)
    : view === 'tongue' ? (tongueMode === 'song' ? tongueSong.title : BLAUEN_TITLE)
    : view === 'guitar' ? (gMode === 'song' ? gSong.title : BLAUEN_TITLE)
    : view === 'bass' ? bassHead.title
    : view === 'trumpet' ? (trumpetHead.title === 'TROMPETE' ? BLAUEN_TITLE : trumpetHead.title)
    : view === 'flute' ? fluteHead.title
    : view === 'harp' ? harpHead.title
    : view === 'xylo' ? xyloHead.title
    : tubesHead.title;

  const loadTrack = (e: LibEntry) => {
    ensureCtx();
    setBpm(e.bpm);
    if (e.view === 'piano') { setSongIdx(e.idx); setMode('song'); setPlayState('idle'); }
    else if (e.view === 'drums') { setGrooveIdx(e.idx); setDrumMode('groove'); setGrooveState('idle'); }
    else if (e.view === 'violin') { setVSongIdx(e.idx); setVMode('song'); setVPlayState('idle'); }
    else if (e.view === 'sax') { setSaxSongIdx(e.idx); setSaxMode('song'); setSaxPlayState('idle'); }
    else if (e.view === 'blech') { setBlechSongIdx(e.idx); setBlechMode('song'); setBlechPlayState('idle'); }
    else if (e.view === 'tongue') {
      const s = TONGUE_SONGS[e.idx];
      setTongueSongIdx(e.idx); setTongueMode('song'); setTonguePlayState('idle');
      if (s) { setTongueScale(s.scale); setTongueRoot(s.root); if (s.variant) setTongueVariant(s.variant); }
    } else if (e.view === 'guitar') { setGSongIdx(e.idx); setGMode('song'); setGPlayState('idle'); }
    else {
      setExternalLoads((prev) => ({ ...prev, [e.view]: { idx: e.idx, nonce: (prev[e.view]?.nonce ?? 0) + 1 } }));
    }
    setView(e.view as typeof view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div data-safe-area-inset-root className="min-h-[100dvh] overflow-x-clip"
      style={{ boxSizing: 'border-box', paddingTop: 'var(--safe-area-inset-top)', background: 'radial-gradient(1200px 500px at 50% -10%, #2a1210 0%, var(--bg) 55%)' }}>
      <div className="max-w-[1440px] mx-auto px-3 sm:px-5 pb-10">

        {/* ===== Modus-Umschalter ===== */}
        <nav data-safe-area-sticky-top data-inst-nav className="sticky top-[var(--safe-area-inset-top)] z-40 pt-2 pb-2 bg-[var(--bg)]/97 backdrop-blur rounded-b-2xl" aria-label="Instrument wählen">
          <h2 className="text-center font-black text-2xl sm:text-4xl text-[var(--amber)] pb-1 tracking-tight">Instrument wählen</h2>
          <p className="text-center font-bold text-xs sm:text-base text-[var(--ink)] pb-2" role="status">
            Aktiv: {({ piano: '🎹 Klavier', drums: '🥁 Schlagzeug', violin: '🎻 Geige', sax: '🎷 Saxophon', blech: '🪘 Blechtrommel', tongue: '🌿 Tongue Drum', guitar: '🎸 E-Gitarre', bass: '🎸 E-Bass', tubes: '🟢 Plastikrohre', trumpet: '🎺 Trompete', flute: '🪈 Querflöte', harp: '🎵 Harfe', xylo: '🔨 Xylophon' } as Record<string, string>)[view] ?? ''}
          </p>
          <div role="tablist" aria-label="Instrument wählen" className="grid grid-cols-4 sm:grid-cols-7 rounded-2xl border-2 border-[var(--amber)]/70 bg-black/70 p-2 gap-1.5 sm:gap-2 w-full shadow-[0_10px_30px_rgba(0,0,0,.6)]">
            <button role="tab" aria-selected={view === 'piano'}
              onClick={() => { setView('piano'); stopGroove(); setGrooveState('idle'); stopAllViolin(); setVPlayState('idle'); stopAllSax(); setSaxPlayState('idle'); setSaxBacking('aus'); stopBlech(); setBlechPlayState('idle'); setBlechBacking('aus'); }}
              className={`min-w-0 inline-flex items-center justify-center gap-1 sm:gap-2 px-0.5 sm:px-5 py-3 rounded-xl font-bold sm:tracking-[0.1em] text-[9px] sm:text-base transition active:scale-95 ${view === 'piano'
                ? 'bg-[var(--red)] text-white shadow-[0_0_24px_rgba(232,50,30,.45)]' : 'text-[var(--muted)] hover:text-white'}`}>
              <Piano size={18} className="shrink-0 hidden sm:block" /> KLAVIER
            </button>
            <button role="tab" aria-selected={view === 'drums'}
              onClick={() => { setView('drums'); stopListen(); learnRef.current.active = false; setPlayState('idle'); stopAllViolin(); setVPlayState('idle'); stopAllSax(); setSaxPlayState('idle'); setSaxBacking('aus'); stopBlech(); setBlechPlayState('idle'); setBlechBacking('aus'); ensureCtx(); }}
              className={`min-w-0 inline-flex items-center justify-center gap-1 sm:gap-2 px-0.5 sm:px-5 py-3 rounded-xl font-bold sm:tracking-[0.1em] text-[8px] sm:text-base transition active:scale-95 ${view === 'drums'
                ? 'bg-[var(--red)] text-white shadow-[0_0_24px_rgba(232,50,30,.45)]' : 'text-[var(--muted)] hover:text-white'}`}>
              <Drum size={18} className="shrink-0 hidden sm:block" /> SCHLAGZEUG
            </button>
            <button onClick={hbGoTo} aria-label={`Heavy Bass öffnen, ${hbCount} Bässe in der Drum Machine`}
              className="relative min-w-0 inline-flex items-center justify-center gap-1 sm:gap-2 px-0.5 sm:px-5 py-3 rounded-xl font-black sm:tracking-[0.08em] text-[8px] sm:text-base transition active:scale-95 bg-gradient-to-r from-[#7a1408] via-[var(--red)] to-[var(--orange)] text-white shadow-[0_0_24px_rgba(232,50,30,.55)]">
              🔥 HEAVY BASS
              <span className="absolute -top-1.5 -right-1.5 mono text-[9px] font-black bg-[var(--amber)] text-black rounded-full px-1.5 py-0.5 leading-none">
                {hbCount > 0 ? `${hbCount} DRIN` : '24'}
              </span>
            </button>
            <button role="tab" aria-selected={view === 'violin'}
              onClick={() => { setView('violin'); stopListen(); learnRef.current.active = false; setPlayState('idle'); stopGroove(); setGrooveState('idle'); stopAllSax(); setSaxPlayState('idle'); setSaxBacking('aus'); stopBlech(); setBlechPlayState('idle'); setBlechBacking('aus'); ensureCtx(); }}
              className={`min-w-0 inline-flex items-center justify-center gap-1 sm:gap-2 px-0.5 sm:px-5 py-3 rounded-xl font-bold sm:tracking-[0.1em] text-[9px] sm:text-base transition active:scale-95 ${view === 'violin'
                ? 'bg-[var(--red)] text-white shadow-[0_0_24px_rgba(232,50,30,.45)]' : 'text-[var(--muted)] hover:text-white'}`}>
              <Music4 size={18} className="shrink-0 hidden sm:block" /> GEIGE
            </button>
            <button role="tab" aria-selected={view === 'sax'}
              onClick={() => { setView('sax'); stopListen(); learnRef.current.active = false; setPlayState('idle'); stopGroove(); setGrooveState('idle'); stopAllViolin(); setVPlayState('idle'); stopBlech(); setBlechPlayState('idle'); setBlechBacking('aus'); ensureCtx(); }}
              className={`min-w-0 inline-flex items-center justify-center gap-1 sm:gap-2 px-0.5 sm:px-5 py-3 rounded-xl font-bold sm:tracking-[0.1em] text-[9px] sm:text-base transition active:scale-95 ${view === 'sax'
                ? 'bg-[var(--amber)] text-black shadow-[0_0_24px_rgba(255,176,32,.5)]' : 'text-[var(--muted)] hover:text-white'}`}>
              <Wind size={18} className="shrink-0 hidden sm:block" /> SAXOPHON
            </button>
            <button role="tab" aria-selected={view === 'blech'}
              onClick={() => { setView('blech'); stopListen(); learnRef.current.active = false; setPlayState('idle'); stopGroove(); setGrooveState('idle'); stopAllViolin(); setVPlayState('idle'); stopAllSax(); setSaxPlayState('idle'); setSaxBacking('aus'); ensureCtx(); }}
              className={`min-w-0 inline-flex items-center justify-center gap-1 sm:gap-2 px-0.5 sm:px-5 py-3 rounded-xl font-bold sm:tracking-[0.1em] text-[8px] sm:text-base transition active:scale-95 ${view === 'blech'
                ? 'bg-white text-[#a11208] shadow-[0_0_24px_rgba(255,248,236,.45)]' : 'text-[var(--muted)] hover:text-white'}`}>
              <Disc3 size={18} className="shrink-0 hidden sm:block" /> BLECHTROMMEL
            </button>
            <button role="tab" aria-selected={view === 'tongue'}
              onClick={() => { setView('tongue'); stopListen(); learnRef.current.active = false; setPlayState('idle'); stopGroove(); setGrooveState('idle'); stopAllViolin(); setVPlayState('idle'); stopAllSax(); setSaxPlayState('idle'); setSaxBacking('aus'); stopBlech(); setBlechPlayState('idle'); setBlechBacking('aus'); ensureCtx(); }}
              className={`min-w-0 inline-flex items-center justify-center gap-1 sm:gap-2 px-0.5 sm:px-5 py-3 rounded-xl font-bold sm:tracking-[0.1em] text-[8px] sm:text-base transition active:scale-95 ${view === 'tongue'
                ? 'bg-[#0f766e] text-white shadow-[0_0_24px_rgba(46,196,182,.5)]' : 'text-[var(--muted)] hover:text-white'}`}>
              <Leaf size={18} className="shrink-0 hidden sm:block" /> TONGUE DRUM
            </button>
            <button role="tab" aria-selected={view === 'guitar'}
              onClick={() => { setView('guitar'); stopListen(); learnRef.current.active = false; setPlayState('idle'); stopGroove(); setGrooveState('idle'); stopAllViolin(); setVPlayState('idle'); stopAllSax(); setSaxPlayState('idle'); setSaxBacking('aus'); stopBlech(); setBlechPlayState('idle'); setBlechBacking('aus'); ensureCtx(); }}
              className={`min-w-0 inline-flex items-center justify-center gap-1 sm:gap-2 px-0.5 sm:px-5 py-3 rounded-xl font-bold sm:tracking-[0.1em] text-[8px] sm:text-base transition active:scale-95 ${view === 'guitar'
                ? 'bg-gradient-to-r from-[var(--red)] to-[var(--orange)] text-white shadow-[0_0_24px_rgba(255,122,26,.55)]' : 'text-[var(--muted)] hover:text-white'}`}>
              <Zap size={18} className="shrink-0 hidden sm:block" /> E-GITARRE
            </button>
            <button role="tab" aria-selected={view === 'bass'}
              onClick={() => { setView('bass'); stopListen(); learnRef.current.active = false; setPlayState('idle'); stopGroove(); setGrooveState('idle'); stopAllViolin(); setVPlayState('idle'); stopAllSax(); setSaxPlayState('idle'); setSaxBacking('aus'); stopBlech(); setBlechPlayState('idle'); setBlechBacking('aus'); ensureCtx(); }}
              className={`min-w-0 inline-flex items-center justify-center gap-1 sm:gap-2 px-0.5 sm:px-5 py-3 rounded-xl font-bold sm:tracking-[0.1em] text-[8px] sm:text-base transition active:scale-95 ${view === 'bass'
                ? 'bg-gradient-to-r from-[#7a1408] to-[var(--red)] text-white shadow-[0_0_24px_rgba(232,50,30,.55)]' : 'text-[var(--muted)] hover:text-white'}`}>
              <AudioLines size={18} className="shrink-0 hidden sm:block" /> E-BASS
            </button>
            <button role="tab" aria-selected={view === 'tubes'}
              onClick={() => { setView('tubes'); stopListen(); learnRef.current.active = false; setPlayState('idle'); stopGroove(); setGrooveState('idle'); stopAllViolin(); setVPlayState('idle'); stopAllSax(); setSaxPlayState('idle'); setSaxBacking('aus'); stopBlech(); setBlechPlayState('idle'); setBlechBacking('aus'); ensureCtx(); }}
              className={`relative min-w-0 inline-flex items-center justify-center gap-1 sm:gap-2 px-2 sm:px-5 py-3 rounded-xl font-bold sm:tracking-[0.1em] text-[10px] sm:text-base transition active:scale-95 ${view === 'tubes'
                ? 'bg-gradient-to-r from-[#06d6a0] to-[#4361ee] text-white shadow-[0_0_24px_rgba(46,196,182,.55)]' : 'text-[var(--muted)] hover:text-white'}`}>
              <Music size={18} className="shrink-0 hidden sm:block" /> PLASTIKROHRE
              <span className="absolute -top-1.5 -right-1.5 mono text-[9px] font-black bg-[var(--amber)] text-black rounded-full px-1.5 py-0.5 leading-none">NEU</span>
            </button>
            <button role="tab" aria-selected={view === 'trumpet'}
              onClick={() => { setView('trumpet'); stopListen(); learnRef.current.active = false; setPlayState('idle'); stopGroove(); setGrooveState('idle'); stopAllViolin(); setVPlayState('idle'); stopAllSax(); setSaxPlayState('idle'); setSaxBacking('aus'); stopBlech(); setBlechPlayState('idle'); setBlechBacking('aus'); ensureCtx(); }}
              className={`relative min-w-0 inline-flex items-center justify-center gap-1 sm:gap-2 px-1 sm:px-5 py-3.5 rounded-xl font-black sm:tracking-[0.08em] text-[11px] sm:text-lg transition active:scale-95 ${view === 'trumpet'
                ? 'bg-gradient-to-b from-[#ffe9a8] via-[var(--amber)] to-[var(--orange)] text-black shadow-[0_0_30px_rgba(255,176,32,.75)] ring-2 ring-white'
                : 'bg-[#2a1c05] text-[var(--amber)] border border-[var(--amber)] hover:text-white'}`}>
              🎺 TROMPETE
              <span className="absolute -top-1.5 -right-1.5 mono text-[9px] font-black bg-[var(--red)] text-white rounded-full px-1.5 py-0.5 leading-none">START</span>
            </button>
            <button role="tab" aria-selected={view === 'flute'}
              onClick={() => { setView('flute'); stopListen(); learnRef.current.active = false; setPlayState('idle'); stopGroove(); setGrooveState('idle'); stopAllViolin(); setVPlayState('idle'); stopAllSax(); setSaxPlayState('idle'); setSaxBacking('aus'); stopBlech(); setBlechPlayState('idle'); setBlechBacking('aus'); ensureCtx(); }}
              className={`relative min-w-0 inline-flex items-center justify-center gap-1 sm:gap-2 px-2 sm:px-5 py-3 rounded-xl font-bold sm:tracking-[0.1em] text-[10px] sm:text-base transition active:scale-95 ${view === 'flute'
                ? 'bg-gradient-to-r from-[#e8e8ec] to-[#9a9aa2] text-black shadow-[0_0_24px_rgba(200,204,210,.55)]' : 'text-[var(--muted)] hover:text-white'}`}>
              <Wind size={18} className="shrink-0 hidden sm:block" /> QUERFLÖTE
              <span className="absolute -top-1.5 -right-1.5 mono text-[9px] font-black bg-[var(--amber)] text-black rounded-full px-1.5 py-0.5 leading-none">NEU</span>
            </button>
            <button role="tab" aria-selected={view === 'harp'}
              onClick={() => { setView('harp'); stopListen(); learnRef.current.active = false; setPlayState('idle'); stopGroove(); setGrooveState('idle'); stopAllViolin(); setVPlayState('idle'); stopAllSax(); setSaxPlayState('idle'); setSaxBacking('aus'); stopBlech(); setBlechPlayState('idle'); setBlechBacking('aus'); ensureCtx(); }}
              className={`relative min-w-0 inline-flex items-center justify-center gap-1 sm:gap-2 px-1 sm:px-5 py-3 rounded-xl font-bold sm:tracking-[0.1em] text-[9px] sm:text-base transition active:scale-95 ${view === 'harp'
                ? 'bg-gradient-to-b from-[#ffe9a8] via-[#d99a26] to-[#7a4d08] text-black shadow-[0_0_24px_rgba(217,154,38,.65)]' : 'text-[var(--muted)] hover:text-white'}`}>
              <Music size={18} className="shrink-0 hidden sm:block" /> HARFE
              <span className="absolute -top-1.5 -right-1.5 mono text-[9px] font-black bg-[var(--amber)] text-black rounded-full px-1.5 py-0.5 leading-none">NEU</span>
            </button>
            <button role="tab" aria-selected={view === 'xylo'}
              onClick={() => { setView('xylo'); stopListen(); learnRef.current.active = false; setPlayState('idle'); stopGroove(); setGrooveState('idle'); stopAllViolin(); setVPlayState('idle'); stopAllSax(); setSaxPlayState('idle'); setSaxBacking('aus'); stopBlech(); setBlechPlayState('idle'); setBlechBacking('aus'); ensureCtx(); }}
              className={`relative min-w-0 inline-flex items-center justify-center gap-1 sm:gap-2 px-0.5 sm:px-5 py-3 rounded-xl font-bold sm:tracking-[0.1em] text-[8px] sm:text-base transition active:scale-95 ${view === 'xylo'
                ? 'bg-gradient-to-r from-[#c47a24] to-[var(--amber)] text-black shadow-[0_0_24px_rgba(255,176,32,.6)]' : 'text-[var(--muted)] hover:text-white'}`}>
              <ListMusic size={18} className="shrink-0 hidden sm:block" /> XYLOPHON
              <span className="absolute -top-1.5 -right-1.5 mono text-[9px] font-black bg-[var(--amber)] text-black rounded-full px-1.5 py-0.5 leading-none">NEU</span>
            </button>
          </div>
        </nav>

        {/* ===== Kopf / LCD / Regler ===== */}
        <header className="pt-3 pb-3 flex flex-wrap items-end gap-x-5 gap-y-3">
          <div className="min-w-0">
            <div className="mono text-[11px] tracking-[0.3em] text-[var(--red)] font-bold">XXL STUDIO KEYS · PRO</div>
            <h1 className="text-2xl sm:text-4xl font-bold leading-tight [overflow-wrap:anywhere]">
              {view === 'drums'
                ? (drumMode === 'free' ? 'Drum-Freemode' : groove.title)
                : view === 'violin'
                  ? (vMode === 'free' ? 'Geigen-Freemode' : vSong.title)
                  : view === 'sax'
                    ? (saxMode === 'free' ? 'Saxophon-Freemode' : saxSong.title)
                    : view === 'blech'
                      ? (blechMode === 'free' ? 'Blechtrommel-Freemode' : blechSong.title)
                      : view === 'tongue'
                        ? (tongueMode === 'free' ? 'Tongue-Drum-Freemode' : tongueSong.title)
                        : view === 'guitar'
                          ? (gMode === 'free' ? 'E-Gitarren-Freemode' : gSong.title)
                          : view === 'bass'
                            ? bassHead.title
                            : view === 'trumpet'
                              ? trumpetHead.title
                              : view === 'flute'
                                ? fluteHead.title
                                : view === 'harp'
                                  ? harpHead.title
                                  : view === 'xylo'
                                    ? xyloHead.title
                                    : view === 'tubes'
                                      ? tubesHead.title
                                : mode === 'free' ? 'Freemode' : song.title}
            </h1>
            <p className="text-sm text-[var(--muted)]">
              {view === 'drums'
                ? (drumMode === 'free'
                  ? 'Frei trommeln – die Drum-Notation füllt sich live.'
                  : `${groove.style} · ${groove.level} · ${groove.bpm} BPM · 2 Takte`)
                : view === 'violin'
                  ? (vMode === 'free'
                    ? 'Frei streichen und zupfen – die Notation füllt sich live.'
                    : `${vSong.composer} · ${vSong.level} · ${vSong.keyLabel}`)
                  : view === 'sax'
                    ? (saxMode === 'free'
                      ? `${saxType}-Saxophon (${saxTypeOf(saxType).tuning}) – greifen, anblasen, Notation füllt sich live.`
                      : `${saxSong.composer} · ${saxSong.style} · ${saxSong.keyLabel}`)
                    : view === 'blech'
                      ? (blechMode === 'free'
                        ? `${blechBody.label} – trommeln, scheppern, kratzen, schütteln. Notation füllt sich live.`
                        : `${blechSong.style} · ${blechSong.level} · ${blechSong.bpm} BPM · ${blechSong.timeSig}`)
                      : view === 'tongue'
                        ? (tongueMode === 'free'
                          ? `${tongueRoot}-${tongueScaleDef.label} · ${tongueCount} Zungen – frei spielen und meditieren, Notation & Tab füllen sich live.`
                          : `${tongueSong.style} · ${tongueSong.level} · ${tongueSong.bpm} BPM · ${tongueSong.timeSig}`)
                        : view === 'guitar'
                          ? (gMode === 'free'
                            ? `${guitarTypeOf(gType).label} · ${guitarTuningOf(gTuning).label} – Riffs, Akkorde und Soli, Tab & Notation füllen sich live.`
                            : `${gSong.artist} · ${gSong.level} · ${gSong.keyLabel} · Preset ${gSong.preset}`)
                          : view === 'bass'
                            ? bassHead.sub
                            : view === 'trumpet'
                              ? trumpetHead.sub
                              : view === 'flute'
                                ? fluteHead.sub
                                : view === 'harp'
                                  ? harpHead.sub
                                  : view === 'xylo'
                                    ? xyloHead.sub
                                    : view === 'tubes'
                                      ? tubesHead.sub
                              : mode === 'free' ? 'Frei spielen – das Notenblatt füllt sich live.' : `${song.composer} · ${song.level} · ${song.keyLabel}`}
            </p>
          </div>

          <div className="mono rounded-xl px-4 py-2.5 border border-[#4a3205] bg-black shadow-[inset_0_0_24px_rgba(255,176,32,.15)] text-[var(--lcd)] text-xs sm:text-sm leading-relaxed">
            <div className="flex gap-x-4 flex-wrap">
              <span>BPM <b>{Math.round(bpm)}</b></span>
              {view === 'piano'
                ? <span>OKT <b>{octaveShift > 0 ? `+${octaveShift}` : octaveShift}</b></span>
                : view === 'violin'
                  ? <span>SAITE <b>{vActive.length ? vActive.map((a) => `${V_STRINGS[a.stringIdx].name}·F${fingerFor(a.pos)}`).join('+') : `${V_STRINGS[vSelString].name} (${V_STRINGS[vSelString].roman})`}</b></span>
                  : view === 'sax'
                    ? <span className="uppercase">{saxType} ({saxTypeOf(saxType).tuning})</span>
                    : view === 'blech'
                      ? <span className="uppercase">{blechBody.label}</span>
                      : view === 'tongue'
                        ? <span className="uppercase">{tongueRoot}-{tongueScaleDef.label} · {tongueCount} Zungen</span>
                        : view === 'guitar'
                          ? <span className="uppercase">{guitarTypeOf(gType).label} · {guitarTuningOf(gTuning).label}</span>
                          : view === 'bass'
                            ? <span className="uppercase">E-Bass · {bassHead.title}</span>
                            : view === 'flute'
                              ? <span className="uppercase">Querflöte · {fluteHead.title}</span>
                              : <span>KIT <b className="uppercase">{kit}</b></span>}
              <span>TAKT <b>{currentBar}</b></span>
              {view === 'sax'
                ? <span>GRIFF <b>{saxWritten !== null ? noteName(saxWritten) : '—'}</b> → KLINGT <b>{saxSounding !== null ? noteName(saxSounding) : '—'}</b></span>
                : view === 'blech'
                  ? <span>ZONE <b className="uppercase">{blechLastZone}</b></span>
                  : view === 'tongue'
                    ? <span>ZUNGE <b className="uppercase">{tongueLast}</b></span>
                    : view === 'guitar'
                      ? <span>NOTE <b className="uppercase">{gLast}</b></span>
                      : <span>{view === 'drums' ? 'DRUM' : 'NOTE'} <b>{view === 'drums' ? lastPiece : lastNote}</b></span>}
              {view === 'violin' && <span>{vCents > 0 ? `+${vCents}` : vCents} CENT</span>}
              {view === 'sax' && <span>ATEM <b>{saxBreath}%</b></span>}
              {view === 'blech' && <span>DYNAMIK <b>{V_DYNAMICS[blechDynIdx].label}</b></span>}
              {view === 'tongue' && <span className="uppercase">{tongueVariantOf(tongueVariant).label} · {tongueTechnique} · {V_DYNAMICS[tongueDynIdx].label}</span>}
              {view === 'guitar' && <span className="uppercase">Pickup {guitarTypeOf(gType).pickups[Math.min(gPickup, guitarTypeOf(gType).pickups.length - 1)]} · Amp {GUITAR_AMPS.find((a) => a.id === gAmp)?.label} · Gain {gGain}</span>}
            </div>
            <div className="flex gap-x-4 flex-wrap">
              <span className="uppercase">{view === 'drums' ? `${kit}-Kit` : view === 'violin' ? `${vVariant} · ${vTechnique} · ${V_DYNAMICS[dynIdx].label}` : view === 'sax' ? `${saxType} · ${saxTechnique} · ${saxMouthpiece} · ${V_DYNAMICS[saxDynIdx].label}` : view === 'blech' ? `${blechBody.label} · ${BLECH_STICKS.find((s) => s.id === blechStick)?.label} · Inhalt ${BLECH_FILLINGS.find((f) => f.id === blechFilling)?.label}` : view === 'tongue' ? `${tongueVariantOf(tongueVariant).label} · ${tongueRoot}-${tongueScaleDef.label} · Raum ${TONGUE_ROOMS.find((r) => r.id === tongueRoom)?.label}` : view === 'guitar' ? `${guitarTypeOf(gType).label} · ${GUITAR_COLORS.find((c) => c.id === gColor)?.label} · Akkord ${gChord}${gPreset ? ` · ${gPreset}` : ''}` : instrument}</span>
              <span className="uppercase">
                {view === 'drums'
                  ? drumMode === 'free' ? 'Freemode' : grooveState === 'learn' ? 'Lernmodus' : grooveState === 'listen' ? 'Anhören' : 'Groove'
                  : view === 'violin'
                    ? vMode === 'free' ? 'Freemode' : vPlayState === 'learn' ? 'Lernmodus' : vPlayState === 'listen' ? 'Anhören' : 'Klassiker'
                    : view === 'sax'
                      ? saxMode === 'free' ? 'Freemode' : saxPlayState === 'learn' ? 'Lernmodus' : saxPlayState === 'listen' ? 'Anhören' : 'Klassiker'
                      : view === 'blech'
                        ? blechMode === 'free' ? 'Freemode' : blechPlayState === 'learn' ? 'Lernmodus' : blechPlayState === 'listen' ? 'Anhören' : 'Stück'
                        : view === 'tongue'
                          ? tongueMode === 'free' ? 'Freemode' : tonguePlayState === 'learn' ? 'Lernmodus' : tonguePlayState === 'listen' ? 'Anhören' : 'Stück'
                          : view === 'guitar'
                            ? gMode === 'free' ? 'Freemode' : gPlayState === 'learn' ? 'Lernmodus' : gPlayState === 'listen' ? 'Anhören' : 'Riff'
                            : view === 'flute'
                              ? 'Flöte' : mode === 'free' ? 'Freemode' : playState === 'learn' ? 'Lernmodus' : playState === 'listen' ? 'Anhören' : 'Klassiker'}
              </span>
              {counting > 0 && <span className="text-[var(--amber)] font-bold">COUNT-IN {counting}</span>}
              {recording && <span className="text-[var(--red)] rec-blink font-bold">● REC</span>}
              {view === 'piano' && sustain && <span>SUSTAIN</span>}
              {view === 'drums' && doubleKick && <span>DOUBLE-KICK</span>}
              {view === 'violin' && bowAnim.active && <span>{bowAnim.down ? '⊓ ABSTRICH' : '∨ AUFSTRICH'}</span>}
              {view === 'violin' && droneOn && <span>DRONE</span>}
              {view === 'violin' && chordsOn && <span>AKKORDE</span>}
              {view === 'sax' && saxBlowing && <span>♪ BLÄST</span>}
              {view === 'sax' && saxBacking !== 'aus' && <span className="uppercase">{saxBacking}-Backing</span>}
              {view === 'blech' && blechBacking !== 'aus' && <span className="uppercase">{blechBacking}-Backing</span>}
              {view === 'blech' && <span className="uppercase">Raum {blechRoom}</span>}
              {view === 'tongue' && meditation && <span className="uppercase">Meditation · {breathPhase}</span>}
              {view === 'tongue' && tongueDrone && <span>DRONE</span>}
              {view === 'guitar' && gPalmMute && <span>PALM MUTE</span>}
              {view === 'guitar' && gBacking !== 'aus' && <span className="uppercase">{gBacking}-Backing {NOTE_NAMES[gKeyPc]}</span>}
              {view === 'guitar' && gLooperState !== 'idle' && <span className="uppercase">Looper {gLooperState}</span>}
              {view === 'guitar' && gFx.wahOn && <span>WAH {gFx.wahPos}%</span>}
            </div>
          </div>

          <div className="flex gap-3 sm:gap-4 ml-auto">
            <Knob label="Volume" value={volume} min={0} max={100} onChange={setVolume} />
            <Knob label="Reverb" value={reverb} min={0} max={100} onChange={setReverb} color="#ffb020" />
            <Knob label="Filter" value={filterHz} min={0} max={100} onChange={setFilterHz} color="#06d6a0" />
            <Knob label="BPM" value={bpm} min={40} max={220} onChange={(v) => setBpm(Math.round(v))} color="#e8321e" />
          </div>

          <DeviceLayer view={view} playing={playingBack} recording={recording} loopOn={loop} metronomeOn={metronome}
            onPlayToggle={() => (playingBack ? stopPlayback() : startPlayback())}
            onStop={stopPlayback}
            onRecord={toggleRecord}
            onLoop={() => setLoop(!loop)}
            onMetronome={() => { ensureCtx(); setMetronome(!metronome); }}
            onFirstInteract={ensureCtx}
            onOctave={(dir) => setOctaveShift((o: number) => Math.max(-1, Math.min(1, o + dir)))} />
          <GithubRepoPanel onJump={(v) => { setView(v as typeof view); window.scrollTo({ top: 0 }); }} />
        </header>

        {/* ===== Transport ===== */}
        <section className={`${panel} px-3 py-3 flex flex-wrap items-center gap-2`}>
          <button className={`${btn} ${recording || counting > 0 ? 'bg-white text-black' : 'bg-[var(--red)] text-white'}`} onClick={toggleRecord}>
            <Circle size={15} fill="currentColor" /> {counting > 0 ? `Count-in ${counting} …` : recording ? 'Aufnahme stoppen' : 'Aufnehmen'}
          </button>
          <button className={`${btn} bg-[var(--orange)] text-black`} onClick={() => (playingBack ? stopPlayback() : startPlayback())}>
            {playingBack ? <Square size={15} /> : <Play size={15} />} {playingBack ? 'Stopp' : 'Abspielen'}
          </button>
          <button className={`${btn} bg-[var(--panel2)] border border-[var(--line)]`} onClick={() => startPlayback(true)}
            title="Abspielen und gleichzeitig weitere Noten darüber aufnehmen">
            <Disc3 size={15} /> Overdub
          </button>
          <button className={`${btn} border ${loop ? 'bg-[var(--amber)] text-black border-[var(--amber)]' : 'bg-[var(--panel2)] border-[var(--line)]'}`}
            onClick={() => setLoop(!loop)} aria-pressed={loop}>
            <Repeat size={15} /> Loop
          </button>
          <button aria-pressed={countIn}
            className={`${btn} border ${countIn ? 'bg-[var(--amber)] text-black border-[var(--amber)]' : 'bg-[var(--panel2)] border-[var(--line)]'}`}
            onClick={() => setCountIn(!countIn)} title="1 Takt einzählen vor der Aufnahme">
            Count-in
          </button>
          <button className={`${btn} bg-[var(--panel2)] border border-[var(--line)]`} onClick={clearAll}>
            <Trash2 size={15} /> Löschen
          </button>
          <div className="flex items-center gap-2 flex-1 min-w-[140px]">
            <div className="h-2 flex-1 rounded-full bg-black/60 overflow-hidden border border-[var(--line)]">
              <div className="h-full bg-gradient-to-r from-[var(--orange)] to-[var(--red)] transition-[width] duration-100"
                style={{ width: `${Math.round(progress * 100)}%` }} />
            </div>
            <span className="mono text-xs text-[var(--muted)] whitespace-nowrap">
              {eventCount} Events{recDuration ? ` · ${recDuration.toFixed(1)}s` : ''}
            </span>
          </div>
          <button className={`${btn} bg-[var(--panel2)] border border-[var(--line)]`} onClick={exportJSON}>
            <Download size={15} /> JSON
          </button>
          <button className={`${btn} bg-[var(--panel2)] border border-[var(--line)]`} onClick={() => void exportWAV()}>
            <Download size={15} /> WAV
          </button>
          <button className={`${btn} bg-[var(--panel2)] border border-[var(--line)]`} onClick={() => setShowHelp(true)}>
            <HelpCircle size={15} /> Hilfe
          </button>
          <button className={`${btn} bg-[var(--amber)] text-black`}
            onClick={() => { ensureCtx(); document.getElementById('karaoke')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}>
            🎤 Text &amp; Karaoke
          </button>
          <button className={`${btn} bg-[var(--panel2)] border border-[var(--amber)] text-[var(--amber)]`}
            onClick={() => { ensureCtx(); document.getElementById('alle-tracks')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}>
            <ListMusic size={15} /> Alle Tracks
          </button>
        </section>
        {apiMsg && <p className="mt-2 text-sm text-[var(--amber)] [overflow-wrap:anywhere]" role="status">{apiMsg}</p>}

        {view === 'piano' ? (
          <>
            {/* ===== Klassiker-Auswahl ===== */}
            <section className="mt-4">
              <div className="flex items-center gap-2 mb-2 flex-wrap">
                <ListMusic size={18} className="text-[var(--orange)]" />
                <h2 className="font-bold text-lg">10 Klassiker zum Nachspielen</h2>
                <button className={`${btn} ml-auto ${mode === 'free' ? 'bg-[var(--red)] text-white' : 'bg-[var(--panel2)] border border-[var(--line)]'}`}
                  onClick={() => { stopListen(); learnRef.current.active = false; setMode('free'); setPlayState('idle'); }}>
                  <Sparkles size={15} /> Freemode
                </button>
              </div>
              <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar">
                {SONGS.map((s, i) => (
                  <button key={s.id} onClick={() => selectSong(i)}
                    className={`shrink-0 w-[168px] text-left rounded-xl border p-3 transition active:scale-[0.98] ${mode === 'song' && songIdx === i
                      ? 'border-[var(--red)] bg-[#2a1210]' : 'border-[var(--line)] bg-[var(--panel)] hover:border-[#4a4a54]'}`}>
                    <div className="mono text-[11px] text-[var(--muted)]">#{i + 1} · {s.bpm} BPM · {s.keyLabel}</div>
                    <div className="font-bold leading-snug mt-0.5 [overflow-wrap:anywhere]">{s.title}</div>
                    <div className="text-xs text-[var(--muted)] [overflow-wrap:anywhere]">{s.composer}</div>
                    <div className="flex items-center gap-1 mt-1.5">
                      <span className="flex" aria-label={`Schwierigkeit ${s.stars} von 10`}>
                        {Array.from({ length: 5 }, (_, k) => (
                          <Star key={k} size={12} className={k < Math.ceil(s.stars / 2) ? 'text-[var(--amber)]' : 'text-[#3a3a44]'}
                            fill={k < Math.ceil(s.stars / 2) ? 'currentColor' : 'none'} />
                        ))}
                      </span>
                      <span className="text-[11px] font-semibold text-[var(--orange)]">{s.level} · {s.stars}/10</span>
                    </div>
                  </button>
                ))}
              </div>
            </section>

            {/* ===== Klavier-Notenblatt ===== */}
            <section className={`${panel} mt-2 p-3 sm:p-4`}>
              <div className="flex flex-wrap items-center gap-2 mb-3">
                <Music size={18} className="text-[var(--orange)]" />
                <h2 className="font-bold">Notenblatt</h2>
                <span className="text-xs text-[var(--muted)]">Violin- &amp; Bassschlüssel · 4/4</span>
                {mode === 'song' ? (
                  <>
                    <button className={`${btn} bg-[var(--orange)] text-black ml-auto`} onClick={listenSong}>
                      <Play size={15} /> Anhören
                    </button>
                    <button className={`${btn} bg-[var(--red)] text-white`} onClick={startLearn}>
                      <Piano size={15} /> Nachspielen
                    </button>
                    {(playState === 'listen' || playState === 'learn') && (
                      <button className={`${btn} bg-[var(--panel2)] border border-[var(--line)]`}
                        onClick={() => { stopListen(); learnRef.current.active = false; setPlayState('idle'); setSongPos(0); }}>
                        <Square size={15} /> Stopp
                      </button>
                    )}
                    <div className="flex items-center gap-1" role="group" aria-label="Tempo">
                      <Gauge size={15} className="text-[var(--muted)]" />
                      {[0.5, 0.75, 1, 1.25].map((f) => (
                        <button key={f} onClick={() => setTempoFactor(f)}
                          className={`px-2 py-1.5 rounded-md text-xs font-bold ${tempoFactor === f ? 'bg-[var(--amber)] text-black' : 'bg-[var(--panel2)] border border-[var(--line)]'}`}>
                          {Math.round(f * 100)}%
                        </button>
                      ))}
                    </div>
                  </>
                ) : (
                  <>
                    <label className="ml-auto flex items-center gap-2 text-sm">
                      <span className="text-[var(--muted)]">Quantisierung</span>
                      <select value={quantize} onChange={(e) => setQuantize(e.target.value as typeof quantize)}
                        className="bg-[var(--panel2)] border border-[var(--line)] rounded-lg px-2 py-1.5 font-semibold">
                        <option value="aus">Aus</option>
                        <option value="1/4">1/4</option>
                        <option value="1/8">1/8</option>
                        <option value="1/16">1/16</option>
                      </select>
                    </label>
                    <button className={`${btn} bg-[var(--panel2)] border border-[var(--line)]`}
                      onClick={() => { liveRef.current = []; setLiveNotes([]); cursorBeatRef.current = 0; }}>
                      <RotateCcw size={15} /> Blatt leeren
                    </button>
                    <button className={`${btn} bg-[var(--orange)] text-black`} onClick={() => startPlayback()}>
                      <Play size={15} /> Blatt abspielen
                    </button>
                  </>
                )}
              </div>

              <Sheet notes={sheetNotes}
                currentKey={mode === 'song' && playState === 'listen' ? `s${songPos}` : null}
                expectedKey={mode === 'song' && playState === 'learn' ? `s${songPos}` : null} />

              {mode === 'song' && (playState === 'learn' || playState === 'learnDone') && (
                <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2">
                  <div className="flex items-center gap-2 flex-1 min-w-[180px]">
                    <div className="h-2.5 flex-1 rounded-full bg-black/60 overflow-hidden border border-[var(--line)]">
                      <div className="h-full bg-gradient-to-r from-[var(--amber)] to-[var(--red)] transition-all" style={{ width: `${learnPct}%` }} />
                    </div>
                    <span className="mono text-sm font-bold">{learnPct}%</span>
                  </div>
                  <span className="mono text-sm">Punkte <b className="text-[var(--amber)]">{score}</b></span>
                  <span className="mono text-sm">Combo <b className="text-[var(--orange)]">×{combo}</b></span>
                  <span className="mono text-sm">Fehler <b className="text-[var(--red)]">{errors}</b></span>
                  {playState === 'learn' && expectedMidi() !== null && (
                    <span className="text-sm">Nächste Note: <b className="text-[var(--amber)]">{noteName(expectedMidi()!)}</b>
                      {wrongMidi !== null && <span className="text-[var(--red)] font-semibold"> · Das war {noteName(wrongMidi)} – nochmal!</span>}
                    </span>
                  )}
                  {playState === 'learnDone' && (
                    <span className="font-bold text-[var(--amber)] flex items-center gap-2 flex-wrap">
                      <Check size={17} /> Geschafft! {rating} · Trefferquote {accuracy}%
                      <button className={`${btn} bg-[var(--red)] text-white`} onClick={startLearn}>Nochmal</button>
                    </span>
                  )}
                </div>
              )}
              {mode === 'song' && playState === 'idle' && (
                <p className="mt-2 text-sm text-[var(--muted)]">
                  „Anhören“ spielt den Klassiker mit Markierung vor, „Nachspielen“ wartet auf deine richtige Taste.
                </p>
              )}
            </section>

            {/* ===== Instrument + Oktave + Sustain ===== */}
            <section className="mt-4 flex flex-wrap items-center gap-2">
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Instrument">
                {INSTRUMENTS.map((inst) => (
                  <button key={inst} onClick={() => { setInstrument(inst); ensureCtx(); }}
                    className={`px-3 py-2 rounded-lg font-semibold text-sm transition active:scale-95 ${instrument === inst
                      ? 'bg-[var(--red)] text-white' : 'bg-[var(--panel)] border border-[var(--line)] hover:border-[#4a4a54]'}`}>
                    {inst}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-1.5 sm:ml-auto w-full sm:w-auto">
                <span className="text-xs uppercase tracking-wider text-[var(--muted)] font-semibold mr-1">Oktave</span>
                <button className={`${btn} bg-[var(--panel)] border border-[var(--line)]`} aria-label="Oktave runter"
                  onClick={() => setOctaveShift(Math.max(-1, octaveShift - 1))}><ChevronLeft size={16} /></button>
                <span className="mono font-bold w-16 text-center">{noteName(baseMidi)}–{noteName(baseMidi + 36)}</span>
                <button className={`${btn} bg-[var(--panel)] border border-[var(--line)]`} aria-label="Oktave hoch"
                  onClick={() => setOctaveShift(Math.min(1, octaveShift + 1))}><ChevronRight size={16} /></button>
                <button aria-pressed={sustain}
                  className={`${btn} ml-2 ${sustain ? 'bg-[var(--amber)] text-black' : 'bg-[var(--panel)] border border-[var(--line)]'}`}
                  onPointerDown={(e) => { e.preventDefault(); setSustainPedal(true); }}
                  onPointerUp={() => setSustainPedal(false)}
                  onPointerLeave={() => { if (sustain) setSustainPedal(false); }}>
                  Sustain-Pedal <span className="mono text-[10px] opacity-70">LEERTASTE</span>
                </button>
              </div>
            </section>

            {/* ===== Klavier XXL ===== */}
            <section className={`${panel} mt-2 p-2 sm:p-3`} aria-label="Klavier">
              <div className="relative flex h-[190px] sm:h-[240px] select-none touch-none rounded-lg overflow-hidden"
                onPointerDown={() => { pointerDownRef.current = true; }}>
                {whites.map((midi) => {
                  const expected = playState === 'learn' && mode === 'song' ? expectedMidi() : null;
                  const isActive = activeNotes.includes(midi);
                  const isExpected = expected === midi;
                  const isWrong = wrongMidi === midi;
                  return (
                    <button key={midi} aria-label={`Taste ${noteName(midi)}`}
                      className="relative flex-1 min-w-0 border-r border-[#b8b0a0] last:border-r-0 flex flex-col justify-end items-center pb-2 gap-0.5"
                      style={{
                        background: isWrong ? '#f3a49a' : isActive ? 'linear-gradient(#ffb020,#ff7a1a)'
                          : isExpected ? 'linear-gradient(#fff3d6,#ffd60a)' : 'linear-gradient(#fffdf6,#e9e2d2)',
                        boxShadow: isExpected ? 'inset 0 0 0 3px var(--orange)' : undefined,
                      }}
                      onPointerDown={(e) => {
                        e.preventDefault(); pointerDownRef.current = true;
                        const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
                        const vel = 0.45 + 0.55 * Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
                        noteOn(midi, vel);
                      }}
                      onPointerEnter={(e) => { if (pointerDownRef.current && e.buttons > 0) noteOn(midi, 0.8); }}
                      onPointerUp={() => noteOff(midi)}
                      onPointerLeave={() => { if (heldRef.current.has(midi)) noteOff(midi); }}
                      onContextMenu={(e) => e.preventDefault()}>
                      {MIDI_TO_KEY[midi - octaveShift * 12] && (
                        <span className="mono text-[10px] sm:text-[11px] font-bold text-[#8a7d66] bg-black/5 rounded px-1">
                          {MIDI_TO_KEY[midi - octaveShift * 12]}
                        </span>
                      )}
                      <span className={`text-[10px] sm:text-xs font-semibold ${midi % 12 === 0 ? 'text-[var(--red)]' : 'text-[#a3987f]'}`}>
                        {midi % 12 === 0 ? noteName(midi) : NOTE_NAMES[midi % 12]}
                      </span>
                    </button>
                  );
                })}
                {range.filter(isBlack).map((midi) => {
                  const whiteIndexBefore = whites.filter((w) => w < midi).length;
                  const leftPct = (whiteIndexBefore / whites.length) * 100;
                  const wPct = (100 / whites.length) * 0.62;
                  const expected = playState === 'learn' && mode === 'song' ? expectedMidi() : null;
                  const isActive = activeNotes.includes(midi);
                  const isExpected = expected === midi;
                  const isWrong = wrongMidi === midi;
                  return (
                    <button key={midi} aria-label={`Taste ${noteName(midi)}`}
                      className="absolute top-0 z-10 h-[60%] rounded-b-md flex flex-col justify-end items-center pb-2"
                      style={{
                        left: `calc(${leftPct}% - ${wPct / 2}%)`, width: `${wPct}%`,
                        background: isWrong ? '#a11' : isActive ? 'linear-gradient(#ff7a1a,#e8321e)'
                          : isExpected ? 'linear-gradient(#8a5a00,#ffb020)' : 'linear-gradient(#3a3a42,#0c0c0f)',
                        boxShadow: isExpected ? '0 0 0 3px var(--amber), 0 8px 14px rgba(0,0,0,.5)' : '0 8px 14px rgba(0,0,0,.5)',
                        border: '1px solid #000',
                      }}
                      onPointerDown={(e) => {
                        e.preventDefault(); e.stopPropagation(); pointerDownRef.current = true;
                        const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
                        const vel = 0.45 + 0.55 * Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
                        noteOn(midi, vel);
                      }}
                      onPointerEnter={(e) => { if (pointerDownRef.current && e.buttons > 0) noteOn(midi, 0.8); }}
                      onPointerUp={() => noteOff(midi)}
                      onPointerLeave={() => { if (heldRef.current.has(midi)) noteOff(midi); }}
                      onContextMenu={(e) => e.preventDefault()}>
                      {MIDI_TO_KEY[midi - octaveShift * 12] && (
                        <span className="mono text-[9px] sm:text-[10px] font-bold text-white/70">{MIDI_TO_KEY[midi - octaveShift * 12]}</span>
                      )}
                    </button>
                  );
                })}
              </div>
              <p className="mt-2 text-xs text-[var(--muted)] flex items-center gap-1.5">
                <Volume2 size={13} /> Klicken, ziehen (Glissando), Touch oder Tastatur A W S E D … · Anschlagstärke je nach Klickhöhe auf der Taste.
              </p>
            </section>

            <div className="grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-4 mt-4">
              {padsSection}
              {seqSection}
            </div>
          </>
        ) : view === 'drums' ? (
          <>
            {/* ===== Groove-Auswahl ===== */}
            <section className="mt-4">
              <div className="flex items-center gap-2 mb-2 flex-wrap">
                <ListMusic size={18} className="text-[var(--orange)]" />
                <h2 className="font-bold text-lg">10 Grooves zum Nachspielen</h2>
                <button className={`${btn} ml-auto ${drumMode === 'free' ? 'bg-[var(--red)] text-white' : 'bg-[var(--panel2)] border border-[var(--line)]'}`}
                  onClick={() => { stopGroove(); setDrumMode('free'); setGrooveState('idle'); setGrooveStep(-1); setExpectedPieces([]); }}>
                  <Sparkles size={15} /> Freemode
                </button>
              </div>
              <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar">
                {GROOVES.map((g, i) => (
                  <button key={g.id} onClick={() => selectGroove(i)}
                    className={`shrink-0 w-[176px] text-left rounded-xl border p-3 transition active:scale-[0.98] ${drumMode === 'groove' && grooveIdx === i
                      ? 'border-[var(--red)] bg-[#2a1210]' : 'border-[var(--line)] bg-[var(--panel)] hover:border-[#4a4a54]'}`}>
                    <div className="mono text-[11px] text-[var(--muted)]">#{i + 1} · {g.bpm} BPM · 2 Takte</div>
                    <div className="font-bold leading-snug mt-0.5 [overflow-wrap:anywhere]">{g.title}</div>
                    <div className="text-xs text-[var(--muted)] [overflow-wrap:anywhere]">{g.style}</div>
                    <div className="flex items-center gap-1 mt-1.5">
                      <span className="flex" aria-label={`Schwierigkeit ${g.stars} von 10`}>
                        {Array.from({ length: 5 }, (_, k) => (
                          <Star key={k} size={12} className={k < Math.ceil(g.stars / 2) ? 'text-[var(--amber)]' : 'text-[#3a3a44]'}
                            fill={k < Math.ceil(g.stars / 2) ? 'currentColor' : 'none'} />
                        ))}
                      </span>
                      <span className="text-[11px] font-semibold text-[var(--orange)]">{g.level} · {g.stars}/10</span>
                    </div>
                  </button>
                ))}
              </div>
            </section>

            {/* ===== Drum-Notation ===== */}
            <section className={`${panel} mt-2 p-3 sm:p-4`}>
              <div className="flex flex-wrap items-center gap-2 mb-3">
                <Music size={18} className="text-[var(--orange)]" />
                <h2 className="font-bold">Drum-Notation</h2>
                <span className="text-xs text-[var(--muted)]">Percussion-System · 4/4 · Stems up Becken, down Trommeln</span>
                {drumMode === 'groove' ? (
                  <>
                    <button className={`${btn} bg-[var(--orange)] text-black ml-auto`} onClick={listenGroove}>
                      <Play size={15} /> Anhören
                    </button>
                    <button className={`${btn} bg-[var(--red)] text-white`} onClick={startGrooveLearn}>
                      <Drum size={15} /> Nachspielen
                    </button>
                    {(grooveState === 'listen' || grooveState === 'learn') && (
                      <button className={`${btn} bg-[var(--panel2)] border border-[var(--line)]`}
                        onClick={() => { stopGroove(); setGrooveState('idle'); setGrooveStep(-1); setExpectedPieces([]); }}>
                        <Square size={15} /> Stopp
                      </button>
                    )}
                    <label className="flex items-center gap-2 text-sm">
                      <Gauge size={15} className="text-[var(--muted)]" />
                      <span className="mono font-bold">{Math.round(grooveTempo * 100)}%</span>
                      <input type="range" min={50} max={120} value={Math.round(grooveTempo * 100)}
                        onChange={(e) => setGrooveTempo(parseInt(e.target.value, 10) / 100)}
                        className="w-24" aria-label="Groove-Tempo in Prozent" />
                    </label>
                    <button aria-pressed={loopGroove}
                      className={`${btn} border ${loopGroove ? 'bg-[var(--amber)] text-black border-[var(--amber)]' : 'bg-[var(--panel2)] border-[var(--line)]'}`}
                      onClick={() => setLoopGroove(!loopGroove)}>
                      <Repeat size={15} /> Loop üben
                    </button>
                  </>
                ) : (
                  <>
                    <label className="ml-auto flex items-center gap-2 text-sm">
                      <span className="text-[var(--muted)]">Quantisierung</span>
                      <select value={drumQuantize} onChange={(e) => setDrumQuantize(e.target.value as typeof drumQuantize)}
                        className="bg-[var(--panel2)] border border-[var(--line)] rounded-lg px-2 py-1.5 font-semibold">
                        <option value="aus">Aus</option>
                        <option value="1/8">1/8</option>
                        <option value="1/16">1/16</option>
                      </select>
                    </label>
                    <button className={`${btn} bg-[var(--panel2)] border border-[var(--line)]`}
                      onClick={() => { drumNotesRef.current = []; setDrumNotes([]); drumAnchorRef.current = null; }}>
                      <RotateCcw size={15} /> Blatt leeren
                    </button>
                    <button className={`${btn} bg-[var(--orange)] text-black`} onClick={() => startPlayback()}>
                      <Play size={15} /> Blatt abspielen
                    </button>
                  </>
                )}
              </div>

              <DrumSheet notes={drumMode === 'groove' ? grooveSheetNotes : drumNotes}
                activeKeys={drumActiveKeys} expectedKeys={drumExpectedKeys} />

              {drumMode === 'groove' && (grooveState === 'learn' || grooveState === 'done') && (
                <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2">
                  <div className="flex items-center gap-2 flex-1 min-w-[180px]">
                    <div className="h-2.5 flex-1 rounded-full bg-black/60 overflow-hidden border border-[var(--line)]">
                      <div className="h-full bg-gradient-to-r from-[var(--amber)] to-[var(--red)] transition-all" style={{ width: `${groovePct}%` }} />
                    </div>
                    <span className="mono text-sm font-bold">{groovePct}%</span>
                  </div>
                  <span className="mono text-sm">Punkte <b className="text-[var(--amber)]">{score}</b></span>
                  <span className="mono text-sm">Combo <b className="text-[var(--orange)]">×{combo}</b></span>
                  <span className="mono text-sm">Fehler <b className="text-[var(--red)]">{errors}</b></span>
                  <span className="mono text-sm">Genauigkeit <b className="text-[var(--amber)]">{accuracy}%</b></span>
                  {grooveState === 'learn' && expectedPieces.length > 0 && (
                    <span className="text-sm">Nächster Schlag: <b className="text-[var(--amber)]">
                      {expectedPieces.map((p) => `${PIECES[p].label} (${PIECES[p].key})`).join(' + ')}
                    </b></span>
                  )}
                  {judgement && grooveState === 'learn' && (
                    <span className={`font-bold ${judgement.startsWith('Miss') ? 'text-[var(--red)]' : 'text-[#06d6a0]'}`}>{judgement}</span>
                  )}
                  {grooveState === 'done' && (
                    <span className="font-bold text-[var(--amber)] flex items-center gap-2 flex-wrap">
                      <Check size={17} /> Groove geschafft! {rating} · Genauigkeit {accuracy}%
                      <button className={`${btn} bg-[var(--red)] text-white`} onClick={startGrooveLearn}>Nochmal</button>
                    </span>
                  )}
                </div>
              )}
              {drumMode === 'groove' && grooveState === 'idle' && (
                <p className="mt-2 text-sm text-[var(--muted)]">
                  „Anhören“ spielt den Groove mit Markierung auf Blatt und Kit vor, „Nachspielen“ wartet auf deine Schläge und bewertet das Timing.
                </p>
              )}
            </section>

            {/* ===== Kit-Wahl + Fills ===== */}
            <section className="mt-4 flex flex-wrap items-center gap-2">
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Drum-Kit wählen">
                {KITS.map((k) => (
                  <button key={k} onClick={() => { setKit(k); ensureCtx(); window.setTimeout(() => hitPiece('snare', 0.9, { user: false }), 30); }}
                    className={`px-3 py-2 rounded-lg font-semibold text-sm transition active:scale-95 ${kit === k
                      ? 'bg-[var(--red)] text-white' : 'bg-[var(--panel)] border border-[var(--line)] hover:border-[#4a4a54]'}`}>
                    {k}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-1.5 sm:ml-auto">
                <button aria-pressed={doubleKick}
                  className={`${btn} border ${doubleKick ? 'bg-[var(--amber)] text-black border-[var(--amber)]' : 'bg-[var(--panel)] border-[var(--line)]'}`}
                  onClick={() => setDoubleKick(!doubleKick)} title="Jeder Kick-Schlag wird doppelt gespielt">
                  <Zap size={15} /> Double-Kick
                </button>
                <span className="text-xs uppercase tracking-wider text-[var(--muted)] font-semibold">Fill</span>
                <button className={`${btn} bg-[var(--panel)] border border-[var(--line)]`} onClick={() => playFill('leicht')}>leicht</button>
                <button className={`${btn} bg-[var(--panel)] border border-[var(--line)]`} onClick={() => playFill('mittel')}>mittel</button>
                <button className={`${btn} bg-[var(--orange)] text-black`} onClick={() => playFill('krass')}>krass</button>
                <button className={`${btn} bg-[var(--panel)] border border-[var(--line)]`} onClick={playRoll}>Snare-Roll</button>
                <button className={`${btn} bg-[var(--panel)] border border-[var(--line)]`} onClick={playBlast}>Blast Beat</button>
              </div>
            </section>

            {/* ===== Drum-Kit Bühne ===== */}
            <section className={`${panel} mt-2 p-2 sm:p-3`} aria-label="Schlagzeug">
              <div className="relative w-full h-[470px] sm:h-[560px] lg:h-[620px] rounded-xl overflow-hidden select-none"
                style={{ background: 'radial-gradient(900px 420px at 50% 0%, #3a1712 0%, #171114 48%, #0a0a0c 100%)' }}>
                {/* Spotlights */}
                <div className="spotlight absolute inset-y-0 left-[6%] w-[26%] pointer-events-none"
                  style={{ background: 'linear-gradient(rgba(255,176,32,.20), transparent 72%)', clipPath: 'polygon(42% 0,58% 0,100% 100%,0 100%)' }} />
                <div className="spotlight absolute inset-y-0 right-[6%] w-[26%] pointer-events-none"
                  style={{ background: 'linear-gradient(rgba(255,122,26,.18), transparent 72%)', clipPath: 'polygon(42% 0,58% 0,100% 100%,0 100%)', animationDelay: '1.6s' }} />
                <div className="absolute left-1/2 -translate-x-1/2 bottom-[2%] w-[86%] h-[13%] rounded-[50%] pointer-events-none"
                  style={{ background: 'radial-gradient(ellipse at center, rgba(232,50,30,.28), rgba(0,0,0,0) 70%)' }} />
                {/* Ständer */}
                {[13, 30, 68, 86, 84].map((x, i) => (
                  <div key={i} className="absolute w-[3px] bg-gradient-to-b from-[#6a6a74] to-[#26262e] pointer-events-none"
                    style={{ left: `${x}%`, top: i < 2 ? '18%' : '16%', height: '68%' }} />
                ))}
                <div className="absolute w-[3px] bg-gradient-to-b from-[#6a6a74] to-[#26262e] pointer-events-none"
                  style={{ left: '13%', top: '40%', height: '48%' }} />

                {KIT_LAYOUT.map(({ piece, left, top, w, h, z }) => {
                  const meta = PIECES[piece];
                  const fx = hitFx[piece] ?? 0;
                  const isExpected = grooveState === 'learn' && drumMode === 'groove' && expectedPieces.includes(piece)
                    || (piece === 'snare' && grooveState === 'learn' && expectedPieces.includes('rim'))
                    || (piece === 'ride' && grooveState === 'learn' && expectedPieces.includes('bell'));
                  const isCymbal = meta.cymbal;
                  const bg = piece === 'kick'
                    ? 'radial-gradient(circle at 50% 42%, #fdf8ec 0%, #efe3c8 46%, #c9b489 72%, #7a1a10 73%, #4a0f08 100%)'
                    : isCymbal
                      ? `radial-gradient(ellipse at 50% 42%, #fff3cf 0%, ${meta.color} 38%, #a8741a 72%, #6e4a0e 100%)`
                      : piece === 'snare' || piece === 'openhat' || piece === 'pedal'
                        ? 'radial-gradient(circle at 50% 40%, #fffdf6 0%, #e9e2d2 58%, #9a917e 82%, #3a3a42 100%)'
                        : `radial-gradient(circle at 50% 38%, #fff6e8 0%, #f0dfC4 34%, ${meta.color} 68%, #571407 100%)`;
                  return (
                    <button key={piece} aria-label={`${meta.label}, Taste ${meta.key}`}
                      className="absolute touch-none"
                      style={{ left: `${left}%`, top: `${top}%`, width: `${w}%`, height: `${h}%`, zIndex: z }}
                      onPointerDown={(e) => {
                        e.preventDefault();
                        const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
                        const dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
                        const dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
                        const rad = Math.min(1, Math.sqrt(dx * dx + dy * dy));
                        const vel = Math.max(0.35, 1.05 - rad * 0.55);
                        let p: PieceId = piece;
                        if (piece === 'snare' && rad > 0.8) p = 'rim';
                        if (piece === 'ride' && rad < 0.34) p = 'bell';
                        hitPiece(p, vel);
                      }}
                      onContextMenu={(e) => e.preventDefault()}>
                      <span key={fx}
                        className={`relative flex flex-col items-center justify-center w-full h-full rounded-[50%] ${fx > 0 ? (isCymbal ? 'cymbal-hit' : 'drum-hit') : ''}`}
                        style={{
                          background: bg,
                          border: isExpected ? '3px solid var(--amber)' : '2px solid rgba(0,0,0,.65)',
                          boxShadow: isExpected
                            ? '0 0 0 4px rgba(255,176,32,.55), 0 0 34px rgba(255,176,32,.8), 0 14px 24px rgba(0,0,0,.6)'
                            : 'inset 0 -10px 18px rgba(0,0,0,.35), inset 0 6px 12px rgba(255,255,255,.35), 0 14px 24px rgba(0,0,0,.6)',
                        }}>
                        {fx > 0 && (
                          <span key={`s${fx}`} className="stick-flash absolute left-1/2 top-0 w-1.5 h-12 rounded-full bg-[#e8c890] shadow pointer-events-none" />
                        )}
                        {piece === 'kick' && (
                          <>
                            <span className="font-bold tracking-[0.22em] text-[#7a1a10] text-sm sm:text-2xl">XXL</span>
                            <span className="absolute right-[16%] bottom-[18%] w-[13%] aspect-square rounded-full bg-black/85 border-2 border-[#8a7d66]" />
                          </>
                        )}
                        {isCymbal && <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[16%] aspect-square rounded-full bg-[#8a5f14] border border-black/40 pointer-events-none" />}
                        <span className={`relative font-bold leading-none text-center px-0.5 [overflow-wrap:anywhere] ${piece === 'kick' ? 'text-[#571407] text-xs sm:text-base mt-1' : 'text-[#2b1c05] text-[10px] sm:text-sm'}`}
                          style={{ textShadow: '0 1px 0 rgba(255,255,255,.55)' }}>
                          {meta.label}
                        </span>
                        <span className="relative mono font-bold text-[10px] sm:text-xs bg-black/70 text-[var(--amber)] rounded px-1.5 py-0.5 mt-0.5">
                          {piece === 'kick' ? 'B / LEER' : meta.key}
                        </span>
                        {piece === 'snare' && <span className="relative text-[9px] sm:text-[10px] font-semibold text-[#571407]">Rand = Rimshot</span>}
                        {piece === 'ride' && <span className="relative text-[9px] sm:text-[10px] font-semibold text-[#571407]">Mitte = Bell (T)</span>}
                      </span>
                    </button>
                  );
                })}
              </div>
              <p className="mt-2 text-xs text-[var(--muted)] flex items-center gap-1.5 flex-wrap">
                <Volume2 size={13} /> Mitte = laut &amp; tief, Rand = leiser &amp; heller · Multi-Touch + Tastatur gleichzeitig · Snare-Rand = Rimshot, Ride-Mitte = Bell, HH offen = eigene Zone, Pedal = Chick.
              </p>
            </section>

            {/* ===== Mixer + Tuning ===== */}
            <section className={`${panel} mt-4 p-3 sm:p-4`} aria-label="Drum-Mixer und Tuning">
              <div className="flex items-center gap-2 mb-3 flex-wrap">
                <SlidersHorizontal size={18} className="text-[var(--orange)]" />
                <h2 className="font-bold">Mixer &amp; Tuning</h2>
                <span className="text-xs text-[var(--muted)]">Master = Volume-Regler oben · Room = Reverb-Regler oben</span>
                <button className={`${btn} ml-auto bg-[var(--panel2)] border border-[var(--line)]`}
                  onClick={() => { setMixer({ Kick: 90, Snare: 88, HiHat: 80, Toms: 85, Becken: 76, Percussion: 80 }); setTuning({ kick: 0, snare: 0, toms: 0 }); }}>
                  <RotateCcw size={14} /> Zurücksetzen
                </button>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-x-5 gap-y-3">
                {MIXER_GROUPS.map((g) => (
                  <label key={g} className="text-sm">
                    <span className="flex justify-between font-semibold">
                      <span>{g}</span><span className="mono text-[var(--amber)]">{mixer[g]}</span>
                    </span>
                    <input type="range" min={0} max={120} value={mixer[g]} className="w-full"
                      aria-label={`Lautstärke ${g}`}
                      onChange={(e) => setMixer({ ...mixer, [g]: parseInt(e.target.value, 10) })} />
                  </label>
                ))}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-x-5 gap-y-3 mt-4">
                {([['kick', 'Kick-Tuning'], ['snare', 'Snare-Tuning'], ['toms', 'Tom-Tuning']] as const).map(([k, label]) => (
                  <label key={k} className="text-sm">
                    <span className="flex justify-between font-semibold">
                      <span>{label}</span>
                      <span className="mono text-[var(--amber)]">{tuning[k] > 0 ? `+${tuning[k]}` : tuning[k]} HT</span>
                    </span>
                    <input type="range" min={-6} max={6} step={1} value={tuning[k]} className="w-full"
                      aria-label={label}
                      onChange={(e) => setTuning({ ...tuning, [k]: parseInt(e.target.value, 10) })} />
                  </label>
                ))}
              </div>
            </section>

            {/* ===== HEAVY BASS: 24 Buttons, 2 s halten = Drum Machine ===== */}
            {heavyBassSection}

            {/* ===== Drum Machine prominent + Pads ===== */}
            <div className="grid lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] gap-4 mt-4">
              {seqSection}
              {padsSection}
            </div>
          </>
        ) : view === 'violin' ? (
          violinSection
        ) : view === 'sax' ? (
          saxSection
        ) : view === 'tongue' ? (
          tongueSection
        ) : view === 'guitar' ? (
          guitarSection
        ) : view === 'bass' ? null : view === 'tubes' ? null : view === 'flute' ? null : view === 'trumpet' ? null : view === 'harp' ? null : view === 'xylo' ? null : (
          blechSection
        )}

        {view === 'trumpet' && (
          <TrumpetMode
            active={view === 'trumpet'}
            ensureCtx={ensureCtx}
            getDest={() => masterRef.current!.input}
            bpm={bpm}
            setBpm={setBpm}
            clearNonce={trumpetClearNonce}
            externalLoad={externalLoads.trumpet}
            padsSection={padsSection}
            seqSection={seqSection}
            onLive={(notes) => { trumpetLiveRef.current = notes; }}
            onHead={(title, sub) => setTrumpetHead((h) => (h.title === title && h.sub === sub ? h : { title, sub }))}
            onRecord={(ev) => {
              setLastNote(noteName(ev.midi));
              if (recordingRef.current && ctxRef.current) {
                const rec: RecEvent = {
                  t: Math.max(0, ctxRef.current.currentTime - recStartRef.current), type: 'trumpet',
                  midi: ev.midi, dur: 0.5, vel: ev.vel, technique: ev.tech,
                  trumpetType: ev.typeId, mute: ev.mute, valves: ev.valves,
                };
                eventsRef.current.push(rec);
                setEventCount(eventsRef.current.length);
                return rec;
              }
              return undefined;
            }}
          />
        )}

        <div className={view === 'bass' ? '' : 'hidden'}>
          <BassMode
            active={view === 'bass'}
            ensureCtx={ensureCtx}
            getDest={() => masterRef.current!.input}
            bpm={bpm}
            setBpm={setBpm}
            clearNonce={bassClearNonce}
            externalLoad={externalLoads.bass}
            padsSection={padsSection}
            seqSection={seqSection}
            onLive={(notes) => { bassLiveRef.current = notes; }}
            onHead={(title, sub) => setBassHead((h) => (h.title === title && h.sub === sub ? h : { title, sub }))}
            onRecord={(ev) => {
              setLastNote(noteName(ev.midi));
              if (recordingRef.current && ctxRef.current) {
                eventsRef.current.push({
                  t: Math.max(0, ctxRef.current.currentTime - recStartRef.current), type: 'bass',
                  midi: ev.midi, gString: ev.s, gFret: ev.fret, dur: 0.5, vel: ev.vel,
                  technique: ev.tech, bassType: ev.typeId,
                });
                setEventCount(eventsRef.current.length);
              }
            }}
          />
        </div>

        <div className={view === 'tubes' ? '' : 'hidden'}>
          <TubesMode
            active={view === 'tubes'}
            ensureCtx={ensureCtx}
            getDest={() => masterRef.current!.input}
            bpm={bpm}
            setBpm={setBpm}
            clearNonce={tubesClearNonce}
            externalLoad={externalLoads.tubes}
            loaded={tubesLoaded}
            padsSection={padsSection}
            seqSection={seqSection}
            onLive={() => {}}
            onHead={(title, sub) => setTubesHead((h) => (h.title === title && h.sub === sub ? h : { title, sub }))}
            onRecord={(ev) => {
              setLastNote(noteName(ev.midi));
              if (recordingRef.current && ctxRef.current) {
                eventsRef.current.push({
                  t: Math.max(0, ctxRef.current.currentTime - recStartRef.current), type: 'note',
                  midi: ev.midi, dur: 0.5, vel: ev.vel, technique: ev.tech, instrument: 'Plastikrohre',
                });
                setEventCount(eventsRef.current.length);
              }
            }}
          />
        </div>

        <div className={view === 'flute' ? '' : 'hidden'}>
          <FluteMode
            active={view === 'flute'}
            ensureCtx={ensureCtx}
            getDest={() => masterRef.current!.input}
            bpm={bpm}
            setBpm={setBpm}
            clearNonce={fluteClearNonce}
            externalLoad={externalLoads.flute}
            padsSection={padsSection}
            seqSection={seqSection}
            onLive={(notes) => { fluteLiveRef.current = notes; }}
            onHead={(title, sub) => setFluteHead((h) => (h.title === title && h.sub === sub ? h : { title, sub }))}
            onRecord={(ev) => {
              setLastNote(noteName(ev.midi));
              if (recordingRef.current && ctxRef.current) {
                eventsRef.current.push({
                  t: Math.max(0, ctxRef.current.currentTime - recStartRef.current), type: 'flute',
                  midi: ev.midi, dur: 0.5, vel: ev.vel, technique: ev.technique, fluteType: ev.typeId,
                });
                setEventCount(eventsRef.current.length);
              }
            }}
          />
        </div>

        <div className={view === 'harp' ? '' : 'hidden'}>
          <HarpXyloMode
            kind="harp"
            active={view === 'harp'}
            ensureCtx={ensureCtx}
            getDest={() => masterRef.current!.input}
            bpm={bpm}
            setBpm={setBpm}
            clearNonce={harpClearNonce}
            externalLoad={externalLoads.harp}
            padsSection={padsSection}
            seqSection={seqSection}
            onHead={(title, sub) => setHarpHead((h) => (h.title === title && h.sub === sub ? h : { title, sub }))}
            onRecord={(ev) => {
              setLastNote(noteName(ev.midi));
              if (recordingRef.current && ctxRef.current) {
                eventsRef.current.push({
                  t: Math.max(0, ctxRef.current.currentTime - recStartRef.current), type: 'harp',
                  midi: ev.midi, dur: 1.2, vel: ev.vel, variant: ev.variant,
                });
                setEventCount(eventsRef.current.length);
              }
            }}
          />
        </div>

        <div className={view === 'xylo' ? '' : 'hidden'}>
          <HarpXyloMode
            kind="xylo"
            active={view === 'xylo'}
            ensureCtx={ensureCtx}
            getDest={() => masterRef.current!.input}
            bpm={bpm}
            setBpm={setBpm}
            clearNonce={xyloClearNonce}
            externalLoad={externalLoads.xylo}
            padsSection={padsSection}
            seqSection={seqSection}
            onHead={(title, sub) => setXyloHead((h) => (h.title === title && h.sub === sub ? h : { title, sub }))}
            onRecord={(ev) => {
              setLastNote(noteName(ev.midi));
              if (recordingRef.current && ctxRef.current) {
                eventsRef.current.push({
                  t: Math.max(0, ctxRef.current.currentTime - recStartRef.current), type: 'xylo',
                  midi: ev.midi, dur: 0.6, vel: ev.vel, variant: ev.variant,
                });
                setEventCount(eventsRef.current.length);
              }
            }}
          />
        </div>

        <KaraokePanel currentTitle={karaokeTitle} ensureCtx={ensureCtx}
          getDest={() => masterRef.current!.input} />
        <TrackLibrary onLoad={loadTrack} />

        {savedSection}

        <footer className="mt-5 text-center text-xs text-[var(--muted)]">
          Alle Sounds werden live mit der Web Audio API synthetisiert – keine Samples nötig.
        </footer>
      </div>

      {/* ===== Grifftabelle-Overlay ===== */}
      {showFingering && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/80 pt-[max(1rem,var(--safe-area-inset-top))] pb-6 px-3"
          role="dialog" aria-modal="true" aria-label="Saxophon-Grifftabelle">
          <div className="min-h-full flex items-center justify-center">
            <div className="w-full max-w-2xl rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-5">
              <div className="flex items-center justify-between mb-2 gap-2">
                <h2 className="text-xl font-bold">Grifftabelle <span className="text-sm text-[var(--muted)] font-semibold">gegriffen Bb3–Fis6 · {saxType} klingt {saxTranspose} Halbtöne tiefer</span></h2>
                <button className={`${btn} bg-[var(--panel2)] border border-[var(--line)] shrink-0`} onClick={() => setShowFingering(false)} aria-label="Grifftabelle schließen">
                  <X size={16} />
                </button>
              </div>
              <p className="text-sm text-[var(--muted)] mb-3">Ton antippen: Griff wird gezeigt und kurz angeblasen.</p>
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5 max-h-[58dvh] overflow-y-auto pr-1">
                {Array.from({ length: 33 }, (_, i) => 58 + i).map((midi) => {
                  const fing = saxFingering(midi);
                  const active = saxWritten === midi;
                  return (
                    <button key={midi}
                      onClick={() => {
                        ensureCtx();
                        saxNoteOn(midi);
                        window.setTimeout(() => saxNoteOff(), 750);
                      }}
                      className={`text-left rounded-xl border p-2.5 transition active:scale-95 ${active
                        ? 'border-[var(--amber)] bg-[#2a1c05]' : 'border-[var(--line)] bg-[var(--panel2)]'}`}>
                      <span className="font-bold">{noteName(midi)}</span>
                      <span className="text-[11px] text-[var(--muted)]"> → {noteName(midi + saxTranspose)}</span>
                      <span className="flex gap-1 mt-1.5" aria-hidden>
                        {(['L1', 'L2', 'L3', 'R1', 'R2', 'R3'] as SaxKeyId[]).map((k) => (
                          <span key={k} className="w-3.5 h-3.5 rounded-full border"
                            style={{
                              background: fing.includes(k) ? 'var(--amber)' : 'transparent',
                              borderColor: fing.includes(k) ? 'var(--amber)' : '#6a6a74',
                            }} />
                        ))}
                      </span>
                      <span className="block text-[10px] text-[var(--muted)] mt-1 leading-snug [overflow-wrap:anywhere]">
                        {fing.length ? fing.map((k) => SAX_KEY_LABELS[k]).join(' · ') : 'offen (keine Klappe)'}
                      </span>
                    </button>
                  );
                })}
              </div>
              <button className={`${btn} bg-[var(--amber)] text-black w-full justify-center mt-4`} onClick={() => setShowFingering(false)}>
                Schließen &amp; spielen
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===== Hilfe-Overlay ===== */}
      {showHelp && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/80 pt-[max(1rem,var(--safe-area-inset-top))] pb-6 px-3"
          role="dialog" aria-modal="true" aria-label="Hilfe und Tastaturbelegung">
          <div className="min-h-full flex items-center justify-center">
            <div className="w-full max-w-lg rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-5">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-xl font-bold">Hilfe &amp; Tastaturbelegung</h2>
                <button className={`${btn} bg-[var(--panel2)] border border-[var(--line)]`} onClick={() => setShowHelp(false)} aria-label="Hilfe schließen">
                  <X size={16} />
                </button>
              </div>
              <h3 className="font-bold text-[var(--orange)] flex items-center gap-1.5"><Zap size={16} /> E-Gitarre</h3>
              <ul className="space-y-2 text-sm leading-relaxed mt-1.5">
                <li><b>Griffbrett:</b> Bund 0–22 auf allen Saiten antippen (Note + Intervall im LCD), über Saiten ziehen = Strumming/Arpeggio, schnelles Ziehen = Pick-Slide, auf der Saite ziehen = Slide, Zelle nach oben ziehen = Bend (Halb-/Ganzton-Anzeige), wackeln = Vibrato, Doppelklick = Tapping. Hammer-on/Pull-off wird bei schnellen Griffen auf derselben Saite automatisch erkannt.</li>
                <li><b>Strummen:</b> Akkord aus der Bibliothek greifen (offen, Barré, Powerchords, 7er – Diagramm darunter), dann in der Strum-Zone über den Tonabnehmern rauf/runter ziehen. Geschwindigkeit = Härte. <b className="mono text-[var(--amber)]">↓/↑</b> oder <b className="mono text-[var(--amber)]">Leertaste</b> strummt auch.</li>
                <li><b className="mono text-[var(--amber)]">A W S E D F …</b> chromatisch für Soli · <b className="mono text-[var(--amber)]">1–0</b> Akkorde 1–10 · <b className="mono text-[var(--amber)]">M</b> halten = Palm Mute · <b className="mono text-[var(--amber)]">V</b> halten = Vibrato · <b className="mono text-[var(--amber)]">H</b> = Pinch Harmonic.</li>
                <li><b>Gitarre:</b> Strat/Les Paul/Tele/SG/Flying V/Semi-Hollow/7-Saiter/Bass, 5 Farben, Stimmungen Standard/Drop D/Eb/DADGAD/Open G/7-Saiter, Pickup-Schalter (Strat 5 Wege), Volume/Tone-Potis und Whammy-Bar (ziehen = Dive, loslassen federt zurück) direkt an der Gitarre. Stimmgerät spielt jede Saite vor.</li>
                <li><b>Amp &amp; Effekte:</b> Clean/Crunch/Lead/Metal/Jazz/Funk mit Gain/Bass/Mid/Treble/Presence/Master, dazu Distortion, Chorus, Delay mit Tap Tempo, Reverb, Wah-Pedal ziehen (oder Maus in der Strum-Zone), Phaser/Flanger, Kompressor und 7 Presets. Röhren glühen mit dem Gain.</li>
                <li><b>Riffs &amp; Üben:</b> 10 Klassiker von Smoke on the Water bis Eruption als Tab + Notation, „Anhören“ markiert Bund und Tab, „Nachspielen“ wartet auf den richtigen Griff mit Punkten/Combo/Fortschritt, Tempo 50–120 %, Loop. Backing-Tracks (Rock/Blues/Metal/Funk/Ballade) in wählbarer Tonart, Pentatonik + Blue Notes + Akkordtöne auf dem Griffbrett, Looper-Pedal 1/2/4 Takte mit Overdub, Aufnahme/Export wie überall.</li>
              </ul>
              <h3 className="font-bold text-[#5eead4] flex items-center gap-1.5 mt-4"><Leaf size={16} /> Steel Tongue Drum</h3>
              <ul className="space-y-2 text-sm leading-relaxed mt-1.5">
                <li><b className="mono text-[var(--amber)]">1–9, 0, Q W E R T</b> Zungen 1–15 (je nach Skala 10–15 Zungen) · <b className="mono text-[var(--amber)]">Leertaste</b> Bass-Mitte/Ding · <b className="mono text-[var(--amber)]">B</b> Gu-Percussion · <b className="mono text-[var(--amber)]">N</b> Körper klopfen · <b className="mono text-[var(--amber)]">X</b> alle Zungen dämpfen.</li>
                <li><b>Touch/Maus:</b> Zwei Daumen wie auf einer echten Tongue Drum, Multi-Touch = Akkorde, über die Zungen ziehen = Glissando. Zungenspitze klingt lauter/heller als die Basis, Klickstärke zählt auch. Mitte = Bass, Rand/Körper antippen = Klopfen.</li>
                <li><b>Skalen:</b> Dur-Pentatonik (meditativ, alles passt), Kurd/Moll (Handpan-artig, melancholisch), Ake Bono (japanisch, Sakura), Pygmy (erdig), Hijaz (orientalisch mit übermäßiger Sekunde), Dur, Moll, Blues und Chromatisch – Grundton C, D, E, F, G oder A. Die Zungen beschriften und stimmen sich sofort neu.</li>
                <li><b>Varianten &amp; Techniken:</b> Standard, Hank Drum, Handpan/Hang, RAV Vast-artig, Holz-Slit-Drum, Kristall/Glas in Kupfer, Türkis oder Schwarz. Schlägel, Finger, Fingernägel, Dämpfen, Harmonics und Tremolo, dazu Sustain-, Helligkeits- und Schlägel-Härte-Regler und Räume trocken/Zimmer/Natur/Tempel.</li>
                <li><b>Meditation:</b> Auto-Arpeggio/Klangteppich mit Atem-Kreis (einatmen/ausatmen) und Timer, Drone-Grundton, Shaker, Holzblock-Metronom (40–160 BPM) und Naturgeräusche Regen/Wald/Bach/Wind.</li>
                <li><b>Stücke:</b> 10 Stücke von Klangreise bis Virtuoso-Solo, Stimmung wird automatisch eingestellt. Notation oder Tabulatur umschaltbar, „Anhören“ mit Schlägel-Animation, „Nachspielen“ markiert die nächste Zunge und bewertet sanft mit Punkten, Combo und Fortschritt. Aufnahme/Overdub/Loop/Export wie überall.</li>
              </ul>
              <h3 className="font-bold text-[var(--red)] flex items-center gap-1.5 mt-4"><AudioLines size={16} /> E-Bass</h3>
              <ul className="space-y-2 text-sm leading-relaxed mt-1.5">
                <li><b>Griffbrett:</b> Bund 0–24 auf allen Saiten (E-A-D-G, 5-/6-Saiter mehr) antippen = Anschlag, ziehen = Arpeggio/Rake, Multi-Touch geht. Anschlag-Zone über den Pickups spielt den gewählten Bund je Saite.</li>
                <li><b>Slap &amp; Pop:</b> <b className="mono text-[var(--amber)]">Slap (S)</b> = Daumen schlägt die Saite perkussiv gegen die Bünde (tiefe Saiten), <b className="mono text-[var(--amber)]">Pop (P)</b> = Saite mit dem Zeigefinger reißen, sie knallt zurück (hohe Saiten, oft Oktave). Dazu Ghost Notes <b className="mono text-[var(--amber)]">x</b> dazwischen = Funk-Groove. Technik-Buttons oder Tasten <b className="mono text-[var(--amber)]">1</b> Slap · <b className="mono text-[var(--amber)]">2</b> Pop · <b className="mono text-[var(--amber)]">3</b> Ghost · <b className="mono text-[var(--amber)]">4</b> Fingerstyle.</li>
                <li><b className="mono text-[var(--amber)]">A W S E D F …</b> chromatisch Basslinie · <b className="mono text-[var(--amber)]">Leertaste</b> leere E-Saite · <b className="mono text-[var(--amber)]">↑↓</b> Oktave. Techniken: Fingerstyle (Zeige/Mittel im Wechsel), Plektrum, Daumen, Hammer-on/Pull-off/Slide (gleitet auf derselben Saite), Bend-Slider, Vibrato, Harmonics über 5./7./12. Bund, Tapping, Dead Notes, Oktav-Doppelgriff.</li>
                <li><b>Typen &amp; Amp:</b> Precision, Jazz (Pickup-Balance), Stingray, Rickenbacker, Höfner Violin, Fretless (Mwah), 5-/6-Saiter; Amps Clean DI bis Reggae Dub, Effekte Overdrive/Fuzz, Chorus, Octaver, Envelope Filter/Auto-Wah, Delay/Reverb, Presets Motown bis Fretless Jazz. Stimmungen Standard/Drop D/Eb/5-Saiter + Stimmgerät.</li>
                <li><b>Grooves &amp; Üben:</b> 10 Klassiker von Smoke on the Water bis Portrait of Tracy (Jaco-Harmonics). „Anhören“ markiert Tab + Griffbrett, „Nachspielen“ bewertet Ton + Timing mit Punkten/Combo/Fortschritt, Tempo 50–120 %, Loop. Tab (S/P/h/p/x) oder Bassschlüssel umschaltbar, Quantisierung aus/1/8/1/16/Swing/Funk.</li>
                <li><b>Backing &amp; Impro:</b> Drums Rock/Funk/Reggae/Disco + Akkorde (Tonart, I–IV–V oder II–V–I), Grundton/Oktave/Quinte/Pentatonik/Walking-Töne auf dem Griffbrett markiert. Groove-Trainer zeigt das Kick-Muster – Bass genau auf die Kick spielen. Looper/Overdub, Aufnahme/Playback/Export wie überall.</li>
              </ul>
              <h3 className="font-bold text-white flex items-center gap-1.5 mt-4"><Disc3 size={16} className="text-[var(--red)]" /> Blechtrommel</h3>
              <ul className="space-y-2 text-sm leading-relaxed mt-1.5">
                <li><b className="mono text-[var(--amber)]">F / J</b> Fell Mitte links/rechts · <b className="mono text-[var(--amber)]">D / K</b> Fell Rand · <b className="mono text-[var(--amber)]">G / H</b> Fell gedämpft</li>
                <li><b className="mono text-[var(--amber)]">S / L</b> Rimshot · <b className="mono text-[var(--amber)]">R / U</b> Reifen-Klick · <b className="mono text-[var(--amber)]">A / Ö</b> Blechkörper · <b className="mono text-[var(--amber)]">E / I</b> Kratzen</li>
                <li><b className="mono text-[var(--amber)]">W</b> Boden · <b className="mono text-[var(--amber)]">Q</b> Schrauben · <b className="mono text-[var(--amber)]">O</b> Deckel · <b className="mono text-[var(--amber)]">P</b> Löffel · <b className="mono text-[var(--amber)]">Y</b> Bürste · <b className="mono text-[var(--amber)]">X</b> Klatsch</li>
                <li><b className="mono text-[var(--amber)]">C / M</b> Schütteln · <b className="mono text-[var(--amber)]">Leertaste</b> Wirbel · <b className="mono text-[var(--amber)]">V</b> Flam · <b className="mono text-[var(--amber)]">B</b> Drag/Ruff · <b className="mono text-[var(--amber)]">1–0</b> Drum-Pads</li>
                <li><b>Touch/Maus:</b> Zwei Daumen links/rechts wie auf einer echten Trommel, Multi-Touch und schnelle Wirbel gehen. Über Fell oder Körper ziehen = Kratzen/Bürsten-Wischen, Schütteln-Button hin/her ziehen = Inhalt scheppert (Erbsen, Münzen, Schrauben, Murmeln wählbar), Kippen lässt den Inhalt rollen.</li>
                <li><b>Typen:</b> Kindertrommel, klassisch rot-weiß, Marschtrommel, Ölfass/Steel-Drum mit gestimmten Tonfeldern (Dur oder chromatisch), Konservendose, Keksdose, Eimer. Dazu Stick-Typen, Schepper-, Fell-Spannungs- und Dämpfungs-Regler, Räume Zimmer/Hof/Halle/Straße.</li>
                <li><b>Stücke:</b> „Anhören“ markiert Blatt + Zone und animiert die Stöcke, „Nachspielen“ bewertet Perfect/Good/Miss mit Punkten, Combo und Fortschritt. Tempo 50–120 %, Loop, Marsch- oder Straßenmusik-Backing, Aufnahme/Overdub/Export wie überall.</li>
              </ul>
              <h3 className="font-bold text-[var(--amber)] flex items-center gap-1.5 mt-4"><Wind size={16} /> Saxophon</h3>
              <ul className="space-y-2 text-sm leading-relaxed mt-1.5">
                <li><b>Greifen + Anblasen:</b> Klappen im Griffsystem antippen (links 1-2-3, rechts 1-2-3, Oktav, Gis, Palm Keys, Seiten- und Tief-Klappen), dann ANBLASEN-Button oder <b className="mono text-[var(--amber)]">Leertaste</b> halten. Ziehen ↑↓ / Mausrad auf dem Button = Anblasstärke. Griffwechsel beim Blasen = Legato.</li>
                <li><b>Einfach-Modus:</b> Ton auf der Notenleiste halten – die Klappen werden automatisch gezeigt. Tastatur <b className="mono text-[var(--amber)]">A W S E D F …</b> chromatisch ab C4.</li>
                <li><b className="mono text-[var(--amber)]">T</b> Zungenstoß · <b className="mono text-[var(--amber)]">G</b> halten = Growl · <b className="mono text-[var(--amber)]">V</b> halten = Vibrato. Techniken: Normal, Legato, Staccato, Subtone, Growl, Altissimo, Multiphonic, dazu Fall/Doit und Bend-Slider.</li>
                <li><b>Transposition:</b> Sopran/Tenor in Bb, Alt/Bariton in Eb. LCD und Notenblatt zeigen gegriffene und klingende Note, Blatt umschaltbar. Grifftabelle über den Button im Griffsystem.</li>
                <li><b>Klassiker &amp; Backing:</b> „Anhören“ mit Griff-Anzeige, „Nachspielen“ markiert die Klappen des nächsten Tons. Jazz-Backing (II–V–I), Blues (12 Takte), Drone, Impro-Skala auf der Notenleiste.</li>
              </ul>
              <h3 className="font-bold text-[var(--orange)] flex items-center gap-1.5 mt-4"><Music4 size={16} /> Geige</h3>
              <ul className="space-y-2 text-sm leading-relaxed mt-1.5">
                <li><b>Bogen:</b> Maus/Touch über eine Saite der großen Geige ziehen = streichen. Ziegeschwindigkeit = Lautstärke/Klangfarbe, Richtungswechsel = neuer Bogenstrich, Loslassen = Ausklang. Klicken bei Pizzicato = zupfen.</li>
                <li><b>Griffbrett:</b> Positionen 0 (leer) bis 12 auf G/D/A/E antippen, Ton + Finger (0–4) stehen in jeder Zelle. Zellenmitte = sauber, Rand = zu hoch/tief (Cent-Anzeige im Stimmgerät). Ziehen = Glissando, Wackeln = Vibrato, zwei Saiten = Doppelgriff.</li>
                <li><b className="mono text-[var(--amber)]">A W S E D F T G Y H U J K…</b> chromatisch ab G3 (wie Klavier) oder <b className="mono text-[var(--amber)]">Q W E R</b> = Saiten G/D/A/E wählen + <b className="mono text-[var(--amber)]">1–9, 0, -, ß</b> = Position 1–12. Umschalter steht über dem Griffbrett.</li>
                <li><b className="mono text-[var(--amber)]">V</b> halten = Vibrato verstärken. Techniken Arco/Pizzicato/Staccato/Legato/Tremolo/Harmonics, Dynamik pp–ff + Crescendo, Varianten Solo/Bratsche/Cello/Streichorchester/Fiddle.</li>
                <li><b>Klassiker:</b> „Anhören“ mit Bogen-Animation, „Nachspielen“ wartet auf die richtige Tonhöhe mit Feedback zu hoch/tief/richtig. Tempo 50–120 %, Loop üben, Taktart 4/4 oder 3/4.</li>
                <li><b>Begleitung:</b> Drone (Grundton), Klavier-Akkorde, Metronom, Drum-Machine/Pads und Aufnahme/Overdub funktionieren auch im Geigen-Modus.</li>
              </ul>
              <h3 className="font-bold text-[var(--orange)] flex items-center gap-1.5 mt-4"><Drum size={16} /> Schlagzeug</h3>
              <ul className="space-y-2 text-sm leading-relaxed mt-1.5">
                <li><b className="mono text-[var(--amber)]">Leertaste / B</b> Kick · <b className="mono text-[var(--amber)]">V</b> Snare · <b className="mono text-[var(--amber)]">N</b> Rimshot</li>
                <li><b className="mono text-[var(--amber)]">H</b> Hi-Hat zu · <b className="mono text-[var(--amber)]">J</b> Hi-Hat offen · <b className="mono text-[var(--amber)]">A</b> HH-Pedal (Chick)</li>
                <li><b className="mono text-[var(--amber)]">F</b> Tom 1 · <b className="mono text-[var(--amber)]">G</b> Tom 2 · <b className="mono text-[var(--amber)]">M</b> Floor Tom</li>
                <li><b className="mono text-[var(--amber)]">E</b> Crash 1 · <b className="mono text-[var(--amber)]">U</b> Crash 2 · <b className="mono text-[var(--amber)]">Q</b> Splash · <b className="mono text-[var(--amber)]">O</b> China</li>
                <li><b className="mono text-[var(--amber)]">R</b> Ride · <b className="mono text-[var(--amber)]">T</b> Ride Bell · <b className="mono text-[var(--amber)]">K</b> Cowbell · <b className="mono text-[var(--amber)]">X</b> Tambourine · <b className="mono text-[var(--amber)]">C</b> Shaker</li>
                <li><b>Anschlag:</b> Mitte der Trommel = laut/tief, Rand = leiser/heller. Snare am Rand = Rimshot, Ride in der Mitte = Bell. Multi-Touch und schnelle Rolls gehen.</li>
                <li><b>Grooves:</b> „Anhören“ führt vor, „Nachspielen“ markiert den nächsten Schlag auf Kit + Blatt und bewertet Perfect/Good/Miss. Tempo 50–120 %, Loop üben möglich.</li>
                <li><b>Freemode:</b> Die Drum-Notation füllt sich live (Quantisierung aus, 1/8 oder 1/16). Drum-Machine-Pattern lässt sich ins Notenblatt übernehmen.</li>
              </ul>
              <h3 className="font-bold text-[var(--orange)] flex items-center gap-1.5 mt-4"><Piano size={16} /> Klavier</h3>
              <ul className="space-y-2.5 text-sm leading-relaxed mt-1.5">
                <li><b className="mono text-[var(--amber)]">A W S E D F T G Y H U J K O L P</b><br />
                  Klavier ab C4: A-Reihe = weiße Tasten, obere Reihe (W E T Y U O P) = schwarze Tasten. Die Buchstaben stehen auch auf den Tasten.</li>
                <li><b className="mono text-[var(--amber)]">Leertaste</b> – Sustain-Pedal (halten, nur im Klavier-Modus)</li>
                <li><b className="mono text-[var(--amber)]">1–0</b> – Drum-Pads 1 bis 10 triggern (beide Modi)</li>
                <li><b>Maus / Touch:</b> Tasten klicken und ziehen für Glissando. Weiter unten auf der Taste klicken = lauterer Anschlag (Velocity).</li>
                <li><b>Drehregler:</b> Volume, Reverb, Filter und BPM per Ziehen nach oben/unten drehen.</li>
                <li><b>Aufnehmen:</b> Roten Button drücken, spielen (Klavier, Schlagzeug + Pads), stoppen, dann Abspielen. Overdub spielt ab und nimmt gleichzeitig neue Schläge darüber auf. Count-in zählt 1 Takt ein.</li>
                <li><b>Klassiker:</b> Song wählen, „Anhören“ zum Vorführen, „Nachspielen“ zum Lernen – die nächste Note leuchtet auf Blatt und Taste.</li>
              </ul>
              <h3 className="font-bold text-[#d8d8de] flex items-center gap-1.5 mt-4"><Wind size={16} /> Querflöte</h3>
              <ul className="space-y-2 text-sm leading-relaxed mt-1.5">
                <li><b>Greifen + Anblasen:</b> Klappen auf der großen Silberflöte antippen (links 1-2-3, rechts 1-2-3, Gis, Dis, Cis, Triller, Fuß C/H), dann <b>ANBLASEN</b> halten oder <b className="mono text-[var(--amber)]">Leertaste</b>. Ziehen auf dem Button = Luftstärke – ab ca. 38 % springt die 2. Oktave, ab 72 % die 3. (Überblasen).</li>
                <li><b>Einfach-Modus:</b> Note auf der Notenleiste halten – Klappen zeigen automatisch den Griff. Tastatur <b className="mono text-[var(--amber)]">A W S E D F G Y H U J K …</b> chromatisch ab C4, <b className="mono text-[var(--amber)]">T</b> Zungenstoß, <b className="mono text-[var(--amber)]">V</b> halten = Vibrato, <b className="mono text-[var(--amber)]">↑↓</b> = Luftstärke.</li>
                <li><b>Techniken:</b> Normal, Legato, Staccato, Doppelzunge, Flutterzunge, Glissando, dazu Whistle Tones, Bend-Slider und Beatbox-Flöte (Pads + Flöte gleichzeitig).</li>
                <li><b>Typen:</b> Silber, Gold, Barock-Holz, Piccolo, Altflöte in G (LCD zeigt gegriffen → klingend), Bassflöte, Blockflöte als Vergleich, Tin Whistle Irish und Panflöte mit Anblas-Rohren (ziehen = Glissando).</li>
                <li><b>Klassiker &amp; Backing:</b> 10 Stücke von Ode bis Caprice 24, „Anhören“ mit Klappen-Leuchten, „Nachspielen“ mit Punkten/Combo. Backing: Klassik, Irish Folk Reel, Jazz, Filmmusik-Streicherpad, dazu Metronom. Aufnahme/Overdub/Loop/Export oben nehmen die Flöte mit auf.</li>
              </ul>
              <h3 className="font-bold text-[var(--amber)] flex items-center gap-1.5 mt-4"><Music size={16} /> Harfe</h3>
              <ul className="space-y-2 text-sm leading-relaxed mt-1.5">
                <li><b>Zupfen &amp; Glissando:</b> Goldene Harfe mit 22 Saiten (C rot, F blau) antippen oder darüber ziehen = Glissando. Pedale stellen C-Dur, D-Dur (Fis/Cis), G-Dur oder a-Moll (Gis) ein. Akkord- und Arpeggio-Buttons, <b className="mono text-[var(--amber)]">Leertaste</b> = Arpeggio C-Dur, Tastatur <b className="mono text-[var(--amber)]">A W S E D F …</b> wie Klavier.</li>
                <li><b>Stücke:</b> Von den blauen Bergen (mit Karaoke-Text), Ode, Twinkle, Greensleeves, Canon in D. „Anhören“ lässt die Saiten leuchten, „Nachspielen“ wartet auf die richtige Saite. Freemode füllt das Notenblatt live, Aufnahme/Abspielen/Loop im eigenen Panel und oben.</li>
              </ul>
              <h3 className="font-bold text-[#f0b45e] flex items-center gap-1.5 mt-4"><ListMusic size={16} /> Xylophon</h3>
              <ul className="space-y-2 text-sm leading-relaxed mt-1.5">
                <li><b>Stäbe schlagen:</b> XXL-Stäbe, 2 Oktaven chromatisch, helle/dunkle Stäbe wie Klavier, zwei Schlägel wechseln sich ab. Darüber ziehen = Lauf, Wirbel-Button oder „Wirbel halten“ + Stab gedrückt halten, <b className="mono text-[var(--amber)]">Leertaste</b> = Wirbel, Tastatur wie Klavier.</li>
                <li><b>Varianten:</b> Xylophon Holz, Marimba tief/warm, Vibraphon Metall mit Pedal/Sustain, Glockenspiel hell. Stücke: Von den blauen Bergen (mit Text), Alle meine Entchen, Ode, Twinkle, Carmen + virtuoser Lauf – Anhören/Nachspielen mit leuchtenden Stäben, Freemode-Notenblatt und Aufnahme/Loop wie bei der Harfe.</li>
              </ul>
              <button className={`${btn} bg-[var(--red)] text-white w-full justify-center mt-4`} onClick={() => setShowHelp(false)}>
                Los geht&apos;s
              </button>
            </div>
          </div>
        </div>
      )}
      <footer className="mt-8 pb-2 text-center mono text-[11px] text-[var(--muted)]">mazztah/djs7</footer>
    </div>
  );
}
