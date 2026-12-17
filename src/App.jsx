import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import SecretariatRoom from './components/SecretariatRoom';
import MountainPrologueScene from './components/MountainPrologueScene';
import DepartureTruckScene from './components/DepartureTruckScene';
import Chapter2BasecampScene from './components/Chapter2BasecampScene';
import BlockyCharacter from './components/BlockyCharacter';
import FirstPersonController from './components/FirstPersonController';
import MobileControls from './components/MobileControls';
import DialogueBox from './components/DialogueBox';
import GateLockQTE from './components/GateLockQTE';
import {
  CAMERA_SHOTS,
  CHARACTERS,
  DIMAS_CHARACTER,
  STORY_ITEMS,
} from './storyData';
import {
  CH2_BOUNDS,
  CH2_CHARACTER_LAYOUT,
  CH2_ITEMS,
  CH2_NPC_DIALOGUES,
  CH2_OBSTACLES,
  CH2_SHOTS,
  CH2_SPAWN,
  PAK_MAMAN,
} from './chapter2Data';
import { audio } from './audio';
import {
  GRAPHICS_PRESETS,
  loadInitialQualityPreset,
  saveQualityPreset,
} from './graphicsConfig';

const ALL_SHOTS = { ...CAMERA_SHOTS, ...CH2_SHOTS };
const REQUIRED_TALKS_FOR_DIMAS = 3;

function detectTouchDevice() {
  if (typeof window === 'undefined') return false;
  return (
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0 ||
    window.innerWidth <= 860
  );
}

export default function App() {
  // Bab 1: 'title' | 'prologue' | 'intro' | 'explore' | 'meeting' | 'search_items' | 'seek_archive' | 'flashback_modal' | 'outro_cutscene' | 'outro'
  // Bab 2: 'ch2_depart_room' | 'ch2_truck' | 'ch2_arrive' | 'ch2_approach' | 'ch2_meeting' | 'ch2_search' | 'ch2_seek_gate' | 'ch2_gate_event' | 'ch2_qte' | 'ch2_ending' | 'ch2_outro'
  const [phase, setPhase] = useState('title');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isLocked, setIsLocked] = useState(false);
  const [isMobileMode, setIsMobileMode] = useState(() => detectTouchDevice());
  const [flashlightOn, setFlashlightOn] = useState(false);
  const [audioOn, setAudioOn] = useState(true);
  const [horrorMode, setHorrorMode] = useState(false);

  // Bab 1 world & story state
  const [doorOpen, setDoorOpen] = useState(false);
  const [dimasPresent, setDimasPresent] = useState(false);
  const [dimasWalking, setDimasWalking] = useState(false);
  const [talkedTo, setTalkedTo] = useState([]);
  const [collectedItems, setCollectedItems] = useState([]);
  const [archiveUnlocked, setArchiveUnlocked] = useState(false);
  const [cluesInspected, setCluesInspected] = useState([]);
  const [clueDetail, setClueDetail] = useState('');

  // Bab 2 world & horror-event state
  const [truckMode, setTruckMode] = useState('gate'); // 'gate' | 'ride' | 'stop'
  const [ch2Items, setCh2Items] = useState([]);
  const [ch2Talked, setCh2Talked] = useState([]);
  const [ch2MamanPresent, setCh2MamanPresent] = useState(true);
  const [ch2LanternOff, setCh2LanternOff] = useState(false);
  const [ch2LanternDimmed, setCh2LanternDimmed] = useState(false);
  const [ch2WindowOff, setCh2WindowOff] = useState(false);
  const [ch2WindowShadow, setCh2WindowShadow] = useState(false);
  const [ch2ForestScare, setCh2ForestScare] = useState(false);
  const [ch2LookBackScare, setCh2LookBackScare] = useState(false);
  const [ch2GateUnlocked, setCh2GateUnlocked] = useState(false);
  const [ch2TenthShadow, setCh2TenthShadow] = useState(false);
  const [ch2TruckLeaving, setCh2TruckLeaving] = useState(false);
  const [ch2TurnedBack, setCh2TurnedBack] = useState(null);
  const [ch2QteOutcome, setCh2QteOutcome] = useState(null);
  const [spawnPose, setSpawnPose] = useState(null);

  // Shared interaction & cinematic state
  const [targetObj, setTargetObj] = useState(null);
  const [interactingCharId, setInteractingCharId] = useState(null);
  const [isDialogueTyping, setIsDialogueTyping] = useState(false);
  const [overrideShot, setOverrideShot] = useState(null);
  const [shakeEvent, setShakeEvent] = useState({ id: 0, intensity: 0 });
  const [flickerPulse, setFlickerPulse] = useState(0);
  const [fadeBlack, setFadeBlack] = useState(false);
  const [screenFlash, setScreenFlash] = useState(null); // null | 'white' | 'red' | 'dark'
  const [panicPulse, setPanicPulse] = useState(false);
  const [chapterCard, setChapterCard] = useState(null);
  const [toastMsg, setToastMsg] = useState('');

  // Shared story choice & journal
  const [moralLabel, setMoralLabel] = useState('');
  const [journal, setJournal] = useState([]);
  const [journalOpen, setJournalOpen] = useState(false);

  // Graphics preset & FPS state
  const [hwProfile] = useState(() => loadInitialQualityPreset());
  const [qualityId, setQualityId] = useState(() => hwProfile.preset);
  const [fps, setFps] = useState(null);
  const quality = GRAPHICS_PRESETS[qualityId] || GRAPHICS_PRESETS.low;

  // Refs
  const toastTimerRef = useRef(null);
  const flashTimerRef = useRef(null);
  const cutsceneTimersRef = useRef([]);
  const chapterStartedRef = useRef(false);
  const ch2ArrivedRef = useRef(false);
  const dimasTriggeredRef = useRef(false);
  const dimasPosRef = useRef(new THREE.Vector3(...DIMAS_CHARACTER.position));
  const cameraStateRef = useRef(null);
  const mobileInputRef = useRef({ moveX: 0, moveY: 0, lookDeltaX: 0, lookDeltaY: 0 });

  // StrictMode-safe dialogue queue
  const [dialogueQueue, setDialogueQueue] = useState([]);
  const dialogueQueueRef = useRef([]);
  const dialogueCallbackRef = useRef(null);

  const isBab2 = phase.startsWith('ch2_');
  const isBab2Basecamp =
    isBab2 && phase !== 'ch2_depart_room' && phase !== 'ch2_truck';

  const hasFlashlight = isBab2 || collectedItems.includes('flashlight');
  const hasArchiveKey = collectedItems.includes('archive_key');
  const allBab1ItemsFound = collectedItems.length === STORY_ITEMS.length;
  const hasGateKey = ch2Items.includes('gate_key');

  const tensionLevel = isBab2Basecamp
    ? Math.min(4, ch2Items.length)
    : phase === 'explore' || phase === 'intro' || phase === 'title'
      ? talkedTo.length >= 2 ? 1 : 0
      : phase === 'meeting'
        ? 1
        : Math.min(4, 1 + Math.ceil((collectedItems.length / STORY_ITEMS.length) * 3));

  const activeDialogue = dialogueQueue.length > 0 ? dialogueQueue[0] : null;
  const activeSpeakerId = activeDialogue?.speakerId || null;

  const isCinematic = Boolean(
    overrideShot ||
      activeDialogue ||
      chapterCard ||
      phase === 'prologue' ||
      phase === 'intro' ||
      phase === 'meeting' ||
      phase === 'outro_cutscene' ||
      phase === 'ch2_depart_room' ||
      phase === 'ch2_truck' ||
      phase === 'ch2_arrive' ||
      phase === 'ch2_meeting' ||
      phase === 'ch2_gate_event' ||
      phase === 'ch2_qte' ||
      phase === 'ch2_ending'
  );

  const fpsEnabled =
    (phase === 'explore' ||
      phase === 'search_items' ||
      phase === 'seek_archive' ||
      phase === 'ch2_approach' ||
      phase === 'ch2_search' ||
      phase === 'ch2_seek_gate') &&
    !isCinematic &&
    !journalOpen;

  const isScenePaused =
    phase === 'title' ||
    phase === 'flashback_modal' ||
    phase === 'outro' ||
    phase === 'ch2_outro' ||
    journalOpen;

  // Build Bab 2 friend character objects (Regi & Dimas gather near the gate once all 4 items are found)
  const gatherAtGate =
    phase === 'ch2_seek_gate' ||
    phase === 'ch2_gate_event' ||
    phase === 'ch2_qte' ||
    phase === 'ch2_ending';

  const ch2Friends = useMemo(() => {
    const all = [...CHARACTERS, DIMAS_CHARACTER];
    return all
      .filter((c) => CH2_CHARACTER_LAYOUT[c.id])
      .map((c) => {
        const lay = CH2_CHARACTER_LAYOUT[c.id];
        let position = lay.position;
        let rotationY = lay.rotationY;
        if (gatherAtGate && c.id === 'regi') {
          position = [-0.95, 0, -8.65];
          rotationY = 0.45;
        } else if (gatherAtGate && c.id === 'dimas') {
          position = [1.05, 0, -8.55];
          rotationY = -0.45;
        }
        return {
          ...c,
          position,
          rotationY,
          activity: lay.activity,
        };
      });
  }, [gatherAtGate]);

  // Resolve current cinematic camera shot
  const cameraShot = useMemo(() => {
    if (overrideShot) return overrideShot;
    if (phase === 'ch2_qte') {
      return { ...CH2_SHOTS.ch2_qte_lock, key: 'ch2_qte_lock', uid: 'ch2_qte_lock' };
    }
    if (activeDialogue?.shot && ALL_SHOTS[activeDialogue.shot]) {
      return {
        ...ALL_SHOTS[activeDialogue.shot],
        key: activeDialogue.shot,
        uid: activeDialogue.shotUid || activeDialogue.shot,
        skipSaveFps:
          activeDialogue.skipSaveFps ?? ALL_SHOTS[activeDialogue.shot].skipSaveFps ?? false,
      };
    }
    return null;
  }, [overrideShot, phase, activeDialogue]);

  // Helper utilities
  const schedule = useCallback((fn, ms) => {
    const id = setTimeout(fn, ms);
    cutsceneTimersRef.current.push(id);
    return id;
  }, []);

  const clearScheduled = useCallback(() => {
    cutsceneTimersRef.current.forEach(clearTimeout);
    cutsceneTimersRef.current = [];
  }, []);

  useEffect(() => {
    return () => {
      cutsceneTimersRef.current.forEach(clearTimeout);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    };
  }, []);

  const triggerShake = useCallback((intensity = 0.14) => {
    setShakeEvent((prev) => ({ id: prev.id + 1, intensity }));
  }, []);

  const triggerFlicker = useCallback(() => {
    setFlickerPulse((n) => n + 1);
  }, []);

  const triggerFlash = useCallback((kind = 'white', ms = 160) => {
    setScreenFlash(kind);
    if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    flashTimerRef.current = setTimeout(() => setScreenFlash(null), ms);
  }, []);

  const showToast = useCallback((msg, duration = 2600) => {
    setToastMsg(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMsg(''), duration);
  }, []);

  // Fullscreen tracking & toggle
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = useCallback(() => {
    audio.playClick();
    if (!document.fullscreenElement) {
      try {
        const p = document.documentElement.requestFullscreen?.();
        if (p?.catch) p.catch(() => {});
      } catch {
        // ignore unsupported browser
      }
    } else {
      try {
        const p = document.exitFullscreen?.();
        if (p?.catch) p.catch(() => {});
      } catch {
        // ignore
      }
    }
  }, []);

  const handleSelectQuality = useCallback((id) => {
    audio.playClick();
    setQualityId(id);
    saveQualityPreset(id);
  }, []);

  const cycleQuality = useCallback(() => {
    const order = ['low', 'medium', 'high'];
    const next = order[(order.indexOf(qualityId) + 1) % order.length];
    handleSelectQuality(next);
  }, [qualityId, handleSelectQuality]);

  useEffect(() => {
    const onResize = () => {
      if (window.innerWidth <= 860) setIsMobileMode(true);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Per-line dramatic audio/visual cues
  useEffect(() => {
    if (!activeDialogue) return;
    if (activeDialogue.shake) triggerShake(activeDialogue.shake);
    if (activeDialogue.flicker) triggerFlicker();
    if (activeDialogue.flash) triggerFlash(activeDialogue.flash, activeDialogue.flashMs || 180);
    if (activeDialogue.sfx === 'sting') audio.playHorrorSting();
    if (activeDialogue.sfx === 'whisper') audio.playWhisperWind();
    if (activeDialogue.sfx === 'heartbeat') audio.playHeartbeat();
    if (activeDialogue.sfx === 'warning') audio.playWarning();
    if (activeDialogue.sfx === 'jumpscare') audio.playJumpscare();
    if (activeDialogue.sfx === 'brake') {
      audio.playBrakeScreech();
      audio.startEngineRumble(false);
    }
    if (activeDialogue.sfx === 'twig_scare') {
      audio.playTwigSnap();
      audio.playHorrorSting();
      setCh2ForestScare(true);
      schedule(() => setCh2ForestScare(false), 1150);
    }
    if (activeDialogue.truckMode) {
      setTruckMode(activeDialogue.truckMode);
      if (activeDialogue.truckMode === 'ride') audio.startEngineRumble(true);
      if (activeDialogue.truckMode === 'stop') audio.startEngineRumble(false);
    }
    if (activeDialogue.triggerLookBack) {
      setCh2LookBackScare(true);
      schedule(() => {
        triggerFlash('dark', 160);
        setCh2LookBackScare(false);
      }, 1350);
    }
    if (activeDialogue.showMamanWindow) {
      setCh2WindowOff(false);
      setCh2WindowShadow(true);
    }
    if (activeDialogue.showTenth) {
      setCh2TenthShadow(true);
    }
  }, [activeDialogue, schedule, triggerFlash, triggerFlicker, triggerShake]);

  const addJournal = useCallback((text, isHorror = false) => {
    setJournal((prev) => {
      if (prev.some((j) => j.text === text)) return prev;
      return [...prev, { text, isHorror }];
    });
  }, []);

  const startDialogue = useCallback((lines, onComplete = null) => {
    dialogueCallbackRef.current = onComplete;
    dialogueQueueRef.current = lines;
    setIsDialogueTyping(true);
    setDialogueQueue(lines);
  }, []);

  const advanceDialogue = useCallback(() => {
    const next = dialogueQueueRef.current.slice(1);
    dialogueQueueRef.current = next;
    setDialogueQueue(next);
    if (next.length === 0) {
      setInteractingCharId(null);
      setIsDialogueTyping(false);
      const cb = dialogueCallbackRef.current;
      dialogueCallbackRef.current = null;
      if (cb) setTimeout(cb, 0);
    }
  }, []);

  const handleChoiceSelect = useCallback((choice) => {
    audio.playClick();
    if (choice.onSelect) choice.onSelect();
    const rest = dialogueQueueRef.current.slice(1);
    const next = [...(choice.followUp || []), ...rest];
    dialogueQueueRef.current = next;
    setDialogueQueue(next);
  }, []);

  // ==================== BAB 2: ARRIVAL AT BASECAMP ====================
  const enterBasecampScene = useCallback(
    (skipped = false) => {
      if (ch2ArrivedRef.current) return;
      ch2ArrivedRef.current = true;
      clearScheduled();
      dialogueCallbackRef.current = null;
      dialogueQueueRef.current = [];
      setDialogueQueue([]);
      setIsDialogueTyping(false);
      setOverrideShot(null);

      if (skipped) {
        audio.stopEngineRumble();
        audio.playClick();
      } else {
        audio.playEngineLeave();
      }

      setFadeBlack(true);
      setChapterCard({
        eyebrow: '23.40 WIB',
        title: 'BATAS DESA — WATU LINTANG',
        sub: 'Truk meninggalkan mereka di tengah kabut...',
      });

      schedule(() => {
        setSpawnPose({ id: Date.now(), ...CH2_SPAWN });
        setPhase('ch2_arrive');
        setHorrorMode(true);
        setFlashlightOn(true);
        setCh2TruckLeaving(true);
        audio.startHorrorAmbience();
      }, skipped ? 220 : 520);

      schedule(() => {
        setChapterCard(null);
        setFadeBlack(false);
        startDialogue(
          [
            {
              speaker: 'Tama',
              speakerId: 'narration',
              role: '23.40 WIB • Batas Desa',
              color: '#8ec5db',
              shot: 'ch2_arrive',
              shotUid: 'ch2_arrive_pan',
              skipSaveFps: true,
              speed: 'slow',
              text: 'Deru truk perlahan lenyap ditelan gelap dan kabut. Kini hanya tinggal kami bersembilan di perbatasan desa... dan sebuah lentera oranye redup di teras pondok kayu di depan sana.',
            },
            {
              speaker: 'Regi',
              speakerId: 'regi',
              role: 'Senior Ekspedisi',
              color: '#4f9d8c',
              shot: 'ch2_regi',
              skipSaveFps: true,
              text: 'Pastikan senter kalian tetap menyala. Di teras pondok kayu itu ada penjaga basecamp—ayo kita temui dan lapor dulu, Tam.',
            },
          ],
          () => {
            setCh2TruckLeaving(false);
            setPhase('ch2_approach');
            addJournal('Bab 2: Sopir truk menolak masuk lebih dalam dan menurunkan rombongan di Batas Desa Gunung Watu Lintang.');
            showToast('🔦 Jalan menuju pondok kayu bercahaya lentera & temui Pak Maman', 3600);
          }
        );
      }, skipped ? 1400 : 2300);
    },
    [addJournal, clearScheduled, schedule, showToast, startDialogue]
  );

  // ==================== BAB 2: FULL DEPARTURE & TRUCK RIDE ====================
  const startChapterTwo = useCallback(() => {
    audio.init();
    audio.playClick();
    clearScheduled();
    dialogueCallbackRef.current = null;
    dialogueQueueRef.current = [];
    setDialogueQueue([]);
    setIsDialogueTyping(false);
    setOverrideShot(null);
    setJournalOpen(false);
    setTargetObj(null);
    ch2ArrivedRef.current = false;

    // Reset Bab 2 flags
    setCh2Items([]);
    setCh2Talked([]);
    setCh2MamanPresent(true);
    setCh2LanternOff(false);
    setCh2LanternDimmed(false);
    setCh2WindowOff(false);
    setCh2WindowShadow(false);
    setCh2ForestScare(false);
    setCh2LookBackScare(false);
    setCh2GateUnlocked(false);
    setCh2TenthShadow(false);
    setCh2TruckLeaving(false);
    setCh2TurnedBack(null);
    setCh2QteOutcome(null);
    setPanicPulse(false);
    setTruckMode('gate');

    // Step 1: Brief departure shot leaving the open Secretariat room
    setDoorOpen(true);
    setDimasPresent(true);
    setDimasWalking(false);
    setHorrorMode(true);
    setFlashlightOn(false);
    setFadeBlack(true);
    setChapterCard({
      eyebrow: 'BAB 2',
      title: 'MENUJU WATU LINTANG',
      sub: '22.30 WIB — Meninggalkan Kampus',
    });

    schedule(() => {
      setPhase('ch2_depart_room');
      audio.startCampusAmbience();
    }, 300);

    schedule(() => {
      setChapterCard(null);
      setFadeBlack(false);
      startDialogue(
        [
          {
            speaker: 'Tama',
            speakerId: 'narration',
            role: '22.30 WIB • Ruang Sekretariat',
            color: '#d9a46c',
            shot: 'depart_room',
            skipSaveFps: true,
            speed: 'slow',
            text: 'Lampu sekretariat dimatikan satu per satu. Kami melangkah keluar melewati pintu koridor yang gelap menuju gerbang belakang kampus...',
          },
        ],
        () => {
          // Step 2: Campus gate & boarding open-bed truck -> moving ride -> sudden brake at Batas Desa
          setFadeBlack(true);
          schedule(() => {
            setPhase('ch2_truck');
            setTruckMode('gate');
            audio.stopAmbience();
            audio.startEngineRumble(false);
            setFadeBlack(false);

            startDialogue(
              [
                {
                  speaker: 'Dimas',
                  speakerId: 'dimas',
                  role: 'Gerbang Kampus',
                  color: '#e06655',
                  shot: 'depart_gate',
                  shotUid: 'dep_gate',
                  text: 'Tuh truknya sudah nunggu! Ayo cepat naik ke bak belakang, biar sampai kaki gunung sebelum tengah malam!',
                },
                {
                  speaker: 'Bang Darman',
                  speakerId: 'sopir',
                  role: 'Sopir Truk',
                  color: '#c9a46b',
                  shot: 'depart_gate',
                  shotUid: 'dep_gate',
                  text: 'Ingat ya, Dek... jalan ke arah Watu Lintang malam ini kabutnya tebal banget. Kalau di depan udah nggak aman, jangan paksa saya terus.',
                },
                {
                  speaker: 'Tama',
                  speakerId: 'narration',
                  role: '23.05 WIB • Di Atas Bak Truk',
                  color: '#8ec5db',
                  shot: 'truck_ride',
                  shotUid: 'ride_1',
                  truckMode: 'ride',
                  flash: 'dark',
                  flashMs: 260,
                  text: 'Truk bak terbuka itu menderu menanjak meninggalkan lampu kota. Angin malam menusuk tulang, dan pohon-pohon pinus melesat gelap di sisi jalan...',
                },
                {
                  speaker: 'Pepe',
                  speakerId: 'pepe',
                  role: 'Teman Dekat',
                  color: '#f2b149',
                  shot: 'truck_ride',
                  shotUid: 'ride_1',
                  text: 'Aduh, goncangannya parah banget! Lampu jalan juga udah habis dari tadi—gelap amat sih ini!',
                },
                {
                  speaker: 'Salsa',
                  speakerId: 'salsa',
                  role: 'Media & Konten',
                  color: '#c97ce0',
                  shot: 'truck_ride',
                  shotUid: 'ride_1',
                  text: 'Eh... sinyal HP gue baru aja hilang total. Dan lihat ke depan deh, kabutnya turun tebel banget!',
                },
                {
                  speaker: 'Tama',
                  speakerId: 'narration',
                  role: '23.38 WIB • Tanjakan Hutan',
                  color: '#8ec5db',
                  shot: 'truck_ride_front',
                  shotUid: 'ride_front',
                  sfx: 'whisper',
                  speed: 'slow',
                  text: 'Tembok kabut putih tiba-tiba menelan seluruh jalan di depan sorot lampu. Mesin truk mulai batuk-batuk dan tersendat—',
                },
                {
                  speaker: 'Tama',
                  speakerId: 'narration',
                  role: 'REM MENDADAK!',
                  color: '#e06655',
                  shot: 'truck_stop_sign',
                  shotUid: 'stop_sign',
                  truckMode: 'stop',
                  sfx: 'brake',
                  shake: 0.34,
                  flash: 'white',
                  flashMs: 130,
                  text: 'CKIIIIIT!! Truk mengerem keras tepat di depan sebuah papan kayu tua berlumut yang disinari lampu sorot berkedip!',
                },
                {
                  speaker: 'Bang Darman',
                  speakerId: 'sopir',
                  role: 'Sopir Truk',
                  color: '#c9a46b',
                  shot: 'truck_driver',
                  shotUid: 'drv_1',
                  text: 'Woy! Turun semua di sini! Lampu truk udah nggak tembus kabut, mesin juga brebet. Gue nggak berani masuk lebih dalam lagi!',
                },
                {
                  speaker: 'Dimas',
                  speakerId: 'dimas',
                  role: 'Ambisius',
                  color: '#e06655',
                  shot: 'truck_stop_sign',
                  shotUid: 'stop_sign_2',
                  text: 'Lho, Bang! Tanggung banget! Dikit lagi sampai atas—masa kita diturunin di perbatasan desa?!',
                },
                {
                  speaker: 'Bang Darman',
                  speakerId: 'sopir',
                  role: 'Sopir Truk',
                  color: '#c9a46b',
                  shot: 'truck_driver',
                  shotUid: 'drv_2',
                  sfx: 'warning',
                  shake: 0.08,
                  text: 'Kalian bayar dua kali lipat juga gue nggak mau! Tahun \'98 teman gue yang nganter rombongan lewat papan ini, pulangnya nggak pernah sama lagi. Cepat turun!',
                },
              ],
              () => enterBasecampScene(false)
            );
          }, 340);
        }
      );
    }, 1450);
  }, [clearScheduled, enterBasecampScene, schedule, startDialogue]);

  // ==================== BAB 2: PAK MAMAN CONFRONTATION ====================
  const triggerMamanMeeting = useCallback(() => {
    setPhase('ch2_meeting');
    setInteractingCharId('maman');
    setCh2Talked((prev) => (prev.includes('maman') ? prev : [...prev, 'maman']));

    const stanceLine = moralLabel.includes('Berani')
      ? 'Anak muda yang matanya penuh rasa penasaran biasanya yang paling cepat tersesat di sini...'
      : moralLabel.includes('Teliti')
        ? 'Kalian bahkan sudah mengaduk-aduk kertas lama tahun \'98, ya? Tetap saja, kalian tidak tahu apa yang sebenarnya menunggu di Pos 3.'
        : 'Kau ikut hanya karena tidak ingin meninggalkan teman-temanmu... hati-hati, kabut ini paling suka memanfaatkan suara orang terdekatmu.';

    startDialogue(
      [
        {
          speaker: 'Pak Maman',
          speakerId: 'maman',
          role: 'Juru Kunci Basecamp',
          color: '#d4a373',
          shot: 'ch2_maman',
          speed: 'slow',
          text: 'Tengah malam... sembilan orang... dan berjalan kaki dari batas desa. Sopir truk kalian pintar—dia tahu di mana harus berhenti.',
        },
        {
          speaker: 'Regi',
          speakerId: 'regi',
          role: 'Senior Ekspedisi',
          color: '#4f9d8c',
          shot: 'ch2_regi',
          text: 'Permisi, Pak. Kami mau melapor untuk masuk lewat Jalur Timur menuju Gunung Watu Lintang.',
        },
        {
          speaker: 'Pak Maman',
          speakerId: 'maman',
          role: 'Juru Kunci Basecamp',
          color: '#d4a373',
          shot: 'ch2_maman_intense',
          sfx: 'heartbeat',
          shake: 0.08,
          text: 'Jalur Timur? Angkatan kalian yang tahun 1998 juga bilang cuma mau naik sebentar... sampai malam ini, satu dari mereka masih memanggil dari balik kabut.',
        },
        {
          speaker: 'Pak Maman',
          speakerId: 'maman',
          role: 'Juru Kunci Basecamp',
          color: '#d4a373',
          shot: 'ch2_maman_intense',
          speed: 'slow',
          text: stanceLine,
        },
        {
          speaker: 'Dimas',
          speakerId: 'dimas',
          role: 'Ambisius',
          color: '#e06655',
          shot: 'ch2_dimas',
          text: 'Kami sudah jauh-jauh ke sini, Pak! Buka saja rantai gapuranya, kami tanggung jawab sendiri!',
        },
        {
          speaker: 'Pak Maman',
          speakerId: 'maman',
          role: 'Juru Kunci Basecamp',
          color: '#d4a373',
          shot: 'ch2_maman',
          flicker: true,
          text: 'Saya tidak akan membukanya dengan tangan saya sendiri. Kalau tetap nekat, cari sendiri Buku Tamu \'98, Pita penanda, Tali, dan Kunci Rantai Gapura yang tercecer di sekitar sini.',
        },
        {
          speaker: 'Pak Maman',
          speakerId: 'maman',
          role: 'Juru Kunci Basecamp',
          color: '#c84b4b',
          shot: 'ch2_maman_intense',
          speed: 'slow',
          sfx: 'whisper',
          text: 'Satu pesan terakhir... kalau ada yang memanggil namamu dari belakang saat kabut turun—jangan pernah menoleh.',
        },
      ],
      () => {
        audio.playDoorSlam();
        triggerShake(0.2);
        triggerFlicker();
        setCh2MamanPresent(false);
        setCh2WindowShadow(true);
        schedule(() => setCh2WindowShadow(false), 1800);
        setPhase('ch2_search');
        addJournal('Pak Maman memperingatkan: jangan pernah menoleh jika dipanggil dari belakang. Ia masuk ke pondok dan meninggalkan kunci gapura.');
        showToast('🔍 Cari 4 barang di sekitar basecamp (tetap waspada!)', 3600);
      }
    );
  }, [addJournal, moralLabel, schedule, showToast, startDialogue, triggerFlicker, triggerShake]);

  // ==================== BAB 2: ENDING CUTSCENE ====================
  const triggerChapter2Ending = useCallback(
    (wasCaught) => {
      setPhase('ch2_ending');
      setPanicPulse(false);
      setCh2GateUnlocked(true);
      setCh2LanternOff(true);

      startDialogue(
        [
          {
            speaker: 'Dimas',
            speakerId: 'dimas',
            role: 'Panik!',
            color: '#e06655',
            shot: 'ch2_enter_forest',
            shake: 0.2,
            text: wasCaught
              ? 'TARIK TAMA!! Gemboknya udah patah—SEMUANYA LARI MASUK KE DALAM HUTAN SEKARANG!!'
              : 'KENA!! Rantainya putus! Jangan lihat ke belakang—LARI MASUK LEWATI GAPURA!!',
          },
          {
            speaker: 'Tama',
            speakerId: 'narration',
            role: '00.12 WIB • Pondok Basecamp',
            color: '#8ec5db',
            shot: 'ch2_maman_watch',
            sfx: 'heartbeat',
            showMamanWindow: true,
            speed: 'slow',
            text: 'Dari balik jendela pondok kayu yang redup, Pak Maman hanya berdiri diam menyaksikan sembilan cahaya senter menghilang ditelan pekatnya hutan...',
          },
          {
            speaker: 'Tama',
            speakerId: 'narration',
            role: 'Gerbang Jalur Timur',
            color: '#c84b4b',
            shot: 'ch2_tenth_shadow',
            sfx: 'sting',
            shake: 0.18,
            showTenth: true,
            speed: 'slow',
            text: '...dan beberapa detik kemudian, sesosok bayangan kesepuluh melangkah pelan melewati gapura bambu—mengikuti tepat di belakang mereka.',
          },
        ],
        () => {
          setFadeBlack(true);
          schedule(() => {
            setCh2TenthShadow(false);
            setPhase('ch2_outro');
            setFadeBlack(false);
          }, 600);
        }
      );
    },
    [schedule, startDialogue]
  );

  // ==================== BAB 2: TIMED "JANGAN MENOLEH!" + PADLOCK QTE ====================
  const triggerGateEvent = useCallback(() => {
    setPhase('ch2_gate_event');
    setCh2LanternOff(true);
    setPanicPulse(true);
    setFlashlightOn(true);
    audio.playBulbPop();
    triggerShake(0.16);

    startDialogue(
      [
        {
          speaker: 'Tama',
          speakerId: 'narration',
          role: '00.08 WIB • Gapura Bambu',
          color: '#8ec5db',
          shot: 'ch2_dont_turn',
          shotUid: 'dont_turn_1',
          speed: 'slow',
          text: 'Begitu tanganku menyentuh rantai besi dingin di gapura... lentera pondok di belakang mendadak padam. Suara angin berhenti total.',
        },
        {
          speaker: '???',
          speakerId: 'whisper',
          role: 'Tepat di Belakangmu',
          color: '#c84b4b',
          shot: 'ch2_dont_turn',
          shotUid: 'dont_turn_1',
          sfx: 'whisper',
          speed: 'slow',
          timerSec: 6.5,
          timeoutChoiceIndex: 0,
          text: '"...Tam... balik badan sebentar... ada yang ketinggalan..."',
          choices: [
            {
              label: '1. MENOLEH KE BELAKANG!',
              onSelect: () => {
                setCh2TurnedBack(true);
                addJournal('Di depan Gapura: Tama tidak tahan dan menoleh ke belakang—sosok bermata pucat berdiri tepat di belakangnya sebelum lenyap.', true);
              },
              followUp: [
                {
                  speaker: 'Tama',
                  speakerId: 'tama',
                  role: 'TERKEJUT!',
                  color: '#e06655',
                  shot: 'ch2_look_back',
                  sfx: 'jumpscare',
                  shake: 0.4,
                  flash: 'red',
                  flashMs: 220,
                  triggerLookBack: true,
                  text: 'AAAAGH!! APA ITU—?!',
                },
                {
                  speaker: 'Regi',
                  speakerId: 'regi',
                  role: 'Panik!',
                  color: '#4f9d8c',
                  shot: 'ch2_regi_snap',
                  text: 'TAM! WOY, LO KENAPA?! Nggak ada siapa-siapa di belakang! Cepat buka gemboknya—ada langkah berat datang dari dalam kabut!!',
                },
              ],
            },
            {
              label: '2. TAHAN DIRI — JANGAN MENOLEH!',
              onSelect: () => {
                setCh2TurnedBack(false);
                addJournal('Di depan Gapura: Tama mematuhi peringatan 1998 dan menahan diri untuk tidak menoleh.', true);
              },
              followUp: [
                {
                  speaker: 'Tama',
                  speakerId: 'narration',
                  role: 'Batin',
                  color: '#6da3b8',
                  shot: 'ch2_dont_turn',
                  shotUid: 'dont_turn_1',
                  sfx: 'whisper',
                  shake: 0.16,
                  speed: 'slow',
                  text: '(Aku memejamkan mata rapat-rapat... embusan napas sedingin es terasa tepat di belakang tengkukku, tapi aku menolak menoleh.)',
                },
                {
                  speaker: 'Regi',
                  speakerId: 'regi',
                  role: 'Senior Ekspedisi',
                  color: '#4f9d8c',
                  shot: 'ch2_regi_snap',
                  text: 'TAM! Bagus, jangan noleh! Sekarang cepat patahkan gemboknya—sesuatu berlari mendekat dari arah pondok!!',
                },
              ],
            },
          ],
        },
      ],
      () => {
        setPhase('ch2_qte');
        audio.playHeavyThud();
        triggerShake(0.18);
      }
    );
  }, [addJournal, startDialogue, triggerShake]);

  // ==================== BAB 1: DRAMATIC DIMAS ENTRANCE ====================
  const triggerDimasArrival = useCallback(() => {
    setPhase('meeting');
    setTargetObj(null);
    setInteractingCharId('dimas');
    setJournalOpen(false);

    setOverrideShot({
      ...CAMERA_SHOTS.dimas_door,
      key: 'dimas_door',
      uid: 'dimas_door_slam',
    });
    setDoorOpen(true);
    setDimasPresent(true);
    setDimasWalking(true);
    audio.playDoorSlam();
    triggerShake(0.26);
    triggerFlicker();

    schedule(() => {
      setOverrideShot(null);
      startDialogue(
        [
          {
            speaker: 'Dimas',
            speakerId: 'dimas',
            role: 'Baru Masuk Pintu',
            color: '#e06655',
            shot: 'dimas_door',
            shotUid: 'dimas_door_slam',
            text: 'Woy! Semuanya berhenti dulu—gue baru dapat sesuatu! Kita berangkat malam ini!',
          },
          {
            speaker: 'Pepe',
            speakerId: 'pepe',
            role: 'Teman Dekat',
            color: '#f2b149',
            shot: 'pepe',
            text: 'Astaga, Dim! Bisa nggak sih buka pintu pelan-pelan? Jantung gue hampir copot!',
          },
          {
            speaker: 'Dimas',
            speakerId: 'dimas',
            role: 'Ambisius',
            color: '#e06655',
            shot: 'dimas',
            text: 'Dengerin gue dulu. Gue baru ketemu orang tua di warung bawah yang tahu jalan masuk lama Gunung Watu Lintang. Jalurnya kosong, nggak ada satu pun yang berani naik ke sana sejak 1998.',
          },
          {
            speaker: 'Nadia',
            speakerId: 'nadia',
            role: 'Wakil Ketua',
            color: '#d96f8f',
            shot: 'nadia',
            sfx: 'warning',
            text: 'Dimas, lo gila ya? Gunung itu ditutup bukan tanpa alasan! Lo bahkan nggak punya izin dari siapa pun!',
          },
          {
            speaker: 'Salsa',
            speakerId: 'salsa',
            role: 'Media & Konten',
            color: '#c97ce0',
            shot: 'salsa',
            text: 'Tunggu... tapi kalau kita beneran naik dan ngerekam sampai Pos 3... bayangin, nggak ada angkatan lain yang pernah punya bukti itu.',
          },
          {
            speaker: 'Ririn',
            speakerId: 'ririn',
            role: 'Anggota',
            color: '#e69b86',
            shot: 'ririn',
            speed: 'slow',
            text: 'Jangan, Dim... tolong. Dari tadi perasaanku nggak enak banget. Rasanya... tempat itu memang nggak mau didatangi.',
          },
          {
            speaker: 'Maya',
            speakerId: 'maya',
            role: 'Anggota',
            color: '#6bc48c',
            shot: 'maya',
            text: 'Gue setuju sama Nadia dan Ririn. Malam ini juga suasananya aneh banget. Lihat tuh, kabut di luar sudah mulai turun.',
          },
          {
            speaker: 'Regi',
            speakerId: 'regi',
            role: 'Senior Ekspedisi',
            color: '#4f9d8c',
            shot: 'regi',
            text: 'Cukup. Gue sudah lihat petanya tadi... dan gue kenal seseorang yang dulu hilang di sana tahun 1998. Kalau kita nggak buka kebenarannya malam ini, gue tahu Dimas tetap bakal nekat pergi sendirian.',
          },
          {
            speaker: 'Dimas',
            speakerId: 'dimas',
            role: 'Ambisius',
            color: '#e06655',
            shot: 'dimas_intense',
            sfx: 'heartbeat',
            shake: 0.08,
            text: 'Tuh, Bang Regi aja ikut! Sekarang tinggal lo, Tam. Lo mau terus diam di sini... atau ikut kita masuk ke Watu Lintang malam ini?',
            choices: [
              {
                label: '1. "Ayo berangkat. Aku juga penasaran apa yang sebenarnya terjadi di sana."',
                onSelect: () => {
                  setMoralLabel('Berani & Penasaran (Mendorong ekspedisi bersama Dimas)');
                  addJournal('Pilihan Tama: Setuju berangkat demi mengungkap misteri Watu Lintang.');
                },
                followUp: [
                  {
                    speaker: 'Dimas',
                    speakerId: 'dimas',
                    role: 'Ambisius',
                    color: '#e06655',
                    shot: 'dimas',
                    text: 'Nah! Itu baru jawaban yang gue tunggu. Malam ini kita buktikan semuanya.',
                  },
                  {
                    speaker: 'Nadia',
                    speakerId: 'nadia',
                    role: 'Wakil Ketua',
                    color: '#d96f8f',
                    shot: 'nadia',
                    text: 'Semoga kita nggak menyesal sudah mengiyakan ini, Tam...',
                  },
                ],
              },
              {
                label: '2. "Aku ikut, tapi kita harus cari tahu dulu isi map 1998 sebelum pergi."',
                onSelect: () => {
                  setMoralLabel('Teliti & Hati-hati (Mencari petunjuk sebelum melangkah)');
                  addJournal('Pilihan Tama: Bersedia ikut asal rahasia arsip 1998 dibuka lebih dulu.');
                },
                followUp: [
                  {
                    speaker: 'Regi',
                    speakerId: 'regi',
                    role: 'Senior Ekspedisi',
                    color: '#4f9d8c',
                    shot: 'regi',
                    text: 'Keputusan bagus. Kita nggak boleh melangkah buta.',
                  },
                  {
                    speaker: 'Aldi',
                    speakerId: 'aldi',
                    role: 'Dokumentasi & Arsip',
                    color: '#6e8fc7',
                    shot: 'aldi',
                    text: 'Berarti kita benar-benar harus nemuin kunci lemari arsip itu sekarang.',
                  },
                ],
              },
              {
                label: '3. "Jujur aku ragu... tapi aku nggak mungkin membiarkan kalian pergi sendiri."',
                onSelect: () => {
                  setMoralLabel('Setia Kawan & Waspada (Ikut demi menjaga teman-teman)');
                  addJournal('Pilihan Tama: Merasa ragu, namun memilih ikut agar tidak meninggalkan teman-temannya.');
                },
                followUp: [
                  {
                    speaker: 'Ririn',
                    speakerId: 'ririn',
                    role: 'Anggota',
                    color: '#e69b86',
                    shot: 'ririn',
                    text: 'Makasih, Tam... setidaknya aku nggak merasa sendirian malam ini.',
                  },
                  {
                    speaker: 'Dimas',
                    speakerId: 'dimas',
                    role: 'Ambisius',
                    color: '#e06655',
                    shot: 'dimas',
                    text: 'Terserah alasan lo apa, yang penting kita jalan bareng.',
                  },
                ],
              },
            ],
          },
          {
            speaker: 'Regi',
            speakerId: 'regi',
            role: 'Senior Ekspedisi',
            color: '#4f9d8c',
            shot: 'regi',
            flicker: true,
            text: 'Truk sewaan datang jam 22.30 di gerbang belakang. Tapi beberapa barang kita tercecer. Tama, tolong cari 4 barang: Senter Tua, Kompas Kuningan, Sobekan Peta Jalur, dan Kunci Gembok Lemari Arsip.',
          },
          {
            speaker: 'Aldi',
            speakerId: 'aldi',
            role: 'Dokumentasi & Arsip',
            color: '#6e8fc7',
            shot: 'aldi',
            text: 'Begitu kuncinya ketemu, langsung buka rak arsip di belakang gue. Kita harus lihat isi map hitam 1998 sebelum berangkat.',
          },
        ],
        () => {
          setPhase('search_items');
          triggerFlicker();
          addJournal('Dimas memaksa berangkat ke Gunung Watu Lintang malam ini. Cari 4 barang yang tercecer di sekretariat.');
          showToast('🔍 Cari 4 barang penting di dalam ruangan', 3200);
        }
      );
    }, 1080);
  }, [addJournal, schedule, showToast, startDialogue, triggerFlicker, triggerShake]);

  // ==================== INTERACTABLES LIST ====================
  const interactables = useMemo(() => {
    const list = [];

    // Bab 1 interactables
    if (phase === 'explore' || phase === 'search_items' || phase === 'seek_archive') {
      CHARACTERS.forEach((c) => {
        list.push({
          id: c.id,
          label: `Ajak bicara ${c.name}`,
          lookPos: [c.position[0], c.activity === 'tea_sit' ? 1.2 : 1.4, c.position[2]],
          maxDist: 3.15,
          type: 'npc',
          data: c,
        });
      });
      if (dimasPresent) {
        list.push({
          id: 'dimas',
          label: 'Bicara dengan Dimas',
          lookPos: [DIMAS_CHARACTER.targetPosition[0], 1.42, DIMAS_CHARACTER.targetPosition[2]],
          maxDist: 3.0,
          type: 'dimas_npc',
        });
      }
      list.push({
        id: 'mading',
        label: 'Periksa Papan Mading',
        lookPos: [-0.15, 1.8, -4.55],
        maxDist: 3.2,
        type: 'mading',
      });
    }

    if (phase === 'search_items') {
      STORY_ITEMS.forEach((item) => {
        if (!collectedItems.includes(item.id)) {
          list.push({
            id: item.id,
            label: `Ambil ${item.name}`,
            lookPos: item.lookPos,
            maxDist: item.maxDist,
            type: 'item',
            data: item,
          });
        }
      });
      list.push({
        id: 'arsip1998',
        label: hasArchiveKey ? 'Periksa Gembok Rak Arsip 1998' : 'Periksa Rak Arsip (Terkunci)',
        lookPos: [4.55, 1.3, -3.55],
        maxDist: 3.2,
        type: 'archive_locked_check',
      });
    }

    if (phase === 'seek_archive') {
      list.push({
        id: 'arsip1998',
        label: 'Buka Rak Arsip 1998 dengan Kunci',
        lookPos: [4.55, 1.3, -3.55],
        maxDist: 3.4,
        type: 'archive',
      });
    }

    // Bab 2 interactables
    if (phase === 'ch2_approach' && ch2MamanPresent) {
      list.push({
        id: 'maman',
        label: 'Temui & Lapor ke Pak Maman',
        lookPos: [-2.85, 1.62, 1.15],
        maxDist: 3.8,
        type: 'ch2_maman',
      });
    }

    if (phase === 'ch2_approach' || phase === 'ch2_search' || phase === 'ch2_seek_gate') {
      ch2Friends.forEach((c) => {
        list.push({
          id: c.id,
          label: `Bicara dengan ${c.name}`,
          lookPos: [c.position[0], 1.4, c.position[2]],
          maxDist: 3.1,
          type: 'ch2_npc',
          data: c,
        });
      });
    }

    if (phase === 'ch2_search') {
      CH2_ITEMS.forEach((item) => {
        if (!ch2Items.includes(item.id)) {
          list.push({
            id: item.id,
            label: `Ambil ${item.name}`,
            lookPos: item.lookPos,
            maxDist: item.maxDist,
            type: 'ch2_item',
            data: item,
          });
        }
      });
      list.push({
        id: 'gate_east',
        label: hasGateKey ? 'Periksa Gembok Gapura' : 'Periksa Gapura Bambu (Terkunci)',
        lookPos: [0.0, 1.2, -10.35],
        maxDist: 3.4,
        type: 'ch2_gate_locked',
      });
    }

    if (phase === 'ch2_seek_gate') {
      list.push({
        id: 'gate_east',
        label: 'Buka Rantai Gapura Jalur Timur',
        lookPos: [0.0, 1.2, -10.35],
        maxDist: 3.6,
        type: 'ch2_gate_open',
      });
    }

    return list;
  }, [
    phase,
    dimasPresent,
    collectedItems,
    hasArchiveKey,
    ch2MamanPresent,
    ch2Friends,
    ch2Items,
    hasGateKey,
  ]);

  // ==================== FIRST-PERSON INTERACTION HANDLER ====================
  const handleInteract = useCallback(
    (item) => {
      if (!item || isCinematic) return;
      audio.playClick();
      setTargetObj(null);

      // Bab 1 handlers
      if (item.type === 'npc') {
        const c = item.data;
        const shouldCountTalk = phase === 'explore' && !talkedTo.includes(c.id);
        const projectedCount = talkedTo.length + (shouldCountTalk ? 1 : 0);
        setInteractingCharId(c.id);
        startDialogue(c.dialogues, () => {
          if (c.journalNote) addJournal(c.journalNote);
          if (shouldCountTalk) {
            setTalkedTo((prev) => (prev.includes(c.id) ? prev : [...prev, c.id]));
            if (projectedCount >= REQUIRED_TALKS_FOR_DIMAS && !dimasTriggeredRef.current) {
              dimasTriggeredRef.current = true;
              showToast('Tunggu... ada suara langkah tergesa di luar pintu...', 1400);
              schedule(() => audio.playHeartbeat(), 550);
              schedule(() => triggerDimasArrival(), 1300);
            }
          }
        });
      } else if (item.type === 'dimas_npc') {
        setInteractingCharId('dimas');
        startDialogue([
          {
            speaker: 'Dimas',
            speakerId: 'dimas',
            role: 'Ambisius',
            color: '#e06655',
            shot: 'dimas',
            text: allBab1ItemsFound
              ? 'Sudah ketemu semua kan? Cepat buka rak arsip itu, jangan buang waktu!'
              : 'Cepat cari barang-barangnya, Tam. Sebentar lagi truk sampai di gerbang!',
          },
        ]);
      } else if (item.type === 'mading') {
        startDialogue(
          [
            {
              speaker: 'Papan Mading',
              speakerId: 'narration',
              role: 'Kliping Koran 1998',
              color: '#d6a460',
              shot: 'mading',
              text: 'Tertempel potongan koran yang sudah menguning: "JALUR GUNUNG WATU LINTANG DITUTUP — SATU MAHASISWA HILANG DI POS 3 SAAT KABUT PEKAT (NOVEMBER 1998)."',
            },
            {
              speaker: 'Tama',
              speakerId: 'tama',
              role: 'Batin',
              color: '#6da3b8',
              shot: 'mading',
              speed: 'slow',
              text: '(Nama korban di bagian bawah kliping sengaja disobek... atau dicoret dengan spidol hitam.)',
            },
          ],
          () => {
            addJournal('Kliping Mading: Satu mahasiswa hilang di Pos 3 Gunung Watu Lintang pada November 1998. Namanya dihapus.');
          }
        );
      } else if (item.type === 'item') {
        const storyItem = item.data;
        audio.playItemPickup();
        if (storyItem.eerieEvent === 'window_chill') {
          audio.playWhisperWind();
          triggerShake(0.15);
          triggerFlicker();
        }
        const alreadyHave = collectedItems.includes(storyItem.id);
        const projectedCount = collectedItems.length + (alreadyHave ? 0 : 1);
        startDialogue(storyItem.dialogues, () => {
          if (!alreadyHave) {
            setCollectedItems((prev) => (prev.includes(storyItem.id) ? prev : [...prev, storyItem.id]));
            showToast(`${storyItem.icon} Didapat: ${storyItem.name}`, 2500);
          }
          if (storyItem.journalNote) addJournal(storyItem.journalNote, storyItem.id === 'torn_note');
          if (projectedCount === STORY_ITEMS.length) {
            setPhase('seek_archive');
            triggerFlicker();
            audio.playHeartbeat();
            triggerShake(0.08);
            showToast('🗝️ Semua barang terkumpul! Buka Rak Arsip 1998', 3500);
          }
        });
      } else if (item.type === 'archive_locked_check') {
        audio.playLockedRattle();
        startDialogue([
          {
            speaker: 'Tama',
            speakerId: 'tama',
            role: 'Batin',
            color: '#c7b8a8',
            shot: 'archive_locked',
            text: hasArchiveKey
              ? '(Kuncinya sudah ada di tanganku, tapi sebaiknya aku kumpulkan dulu sisa barang yang diminta Bang Regi sebelum membukanya.)'
              : '(Gembok besi ini berkarat dan terkunci rapat. Aku harus menemukan kuncinya dulu di ruangan ini.)',
          },
        ]);
      } else if (item.type === 'archive') {
        audio.playLockOpen();
        setArchiveUnlocked(true);
        setHorrorMode(true);
        setFlashlightOn(true);
        triggerShake(0.18);
        triggerFlicker();
        schedule(() => audio.playHorrorSting(), 180);
        schedule(() => audio.startHorrorAmbience(), 420);
        startDialogue(
          [
            {
              speaker: 'Tama',
              speakerId: 'tama',
              role: 'Batin',
              color: '#6da3b8',
              shot: 'archive_open',
              speed: 'slow',
              text: '(KLIK... gembok terbuka. Seketika lampu ruangan meredup dan berkedip liar... bau tanah basah dan kabut dingin seolah menyeruak keluar dari dalam rak besi.)',
            },
            {
              speaker: 'Tama',
              speakerId: 'tama',
              role: 'Batin',
              color: '#c84b4b',
              shot: 'archive_open',
              speed: 'slow',
              text: '(Di hadapanku tergeletak map hitam berlakban yang mulai terkelupas: "WATU LINTANG — 14 NOV 1998".)',
            },
          ],
          () => setPhase('flashback_modal')
        );
      }

      // Bab 2 handlers
      else if (item.type === 'ch2_maman') {
        triggerMamanMeeting();
      } else if (item.type === 'ch2_npc') {
        const c = item.data;
        setInteractingCharId(c.id);
        setCh2Talked((prev) => (prev.includes(c.id) ? prev : [...prev, c.id]));
        const lines = CH2_NPC_DIALOGUES[c.id] || [
          { speaker: c.name, speakerId: c.id, role: c.role, color: '#e59a4c', shot: CH2_CHARACTER_LAYOUT[c.id]?.shot, text: 'Cepat selesaikan, Tam. Tempat ini bikin merinding.' },
        ];
        startDialogue(lines);
      } else if (item.type === 'ch2_item') {
        const storyItem = item.data;
        audio.playItemPickup();

        if (storyItem.scareType === 'bulb_pop') {
          audio.playBulbPop();
          triggerFlicker();
          triggerFlash('dark', 220);
          setCh2LanternDimmed(true);
        } else if (storyItem.scareType === 'kentongan') {
          audio.playKentongan();
          setCh2WindowOff(true);
          triggerShake(0.14);
          triggerFlicker();
        } else if (storyItem.scareType === 'window_shadow') {
          audio.playWhisperWind();
          setCh2WindowOff(false);
          setCh2WindowShadow(true);
          triggerShake(0.16);
          schedule(() => {
            triggerFlash('dark', 180);
            setCh2WindowOff(true);
            setCh2WindowShadow(false);
          }, 950);
        }

        const alreadyHave = ch2Items.includes(storyItem.id);
        const projectedCount = ch2Items.length + (alreadyHave ? 0 : 1);
        startDialogue(storyItem.dialogues, () => {
          if (!alreadyHave) {
            setCh2Items((prev) => (prev.includes(storyItem.id) ? prev : [...prev, storyItem.id]));
            showToast(`${storyItem.icon} Didapat: ${storyItem.name}`, 2500);
          }
          if (storyItem.journalNote) addJournal(storyItem.journalNote, true);
          if (projectedCount === CH2_ITEMS.length) {
            setPhase('ch2_seek_gate');
            triggerFlicker();
            audio.playHeartbeat();
            triggerShake(0.1);
            showToast('⚠️ Semua barang terkumpul! Segera menuju Gapura Bambu!', 3600);
          }
        });
      } else if (item.type === 'ch2_gate_locked') {
        audio.playLockedRattle();
        startDialogue([
          {
            speaker: 'Tama',
            speakerId: 'tama',
            role: 'Batin',
            color: '#c7b8a8',
            shot: 'ch2_gate_locked',
            text: hasGateKey
              ? '(Kuncinya sudah ada, tapi sebaiknya aku ambil dulu sisa barang yang tercecer sebelum membuka gapura ini.)'
              : '(Gapura bambu ini dirantai dan digembok rapat. Aku harus menemukan kuncinya di sekitar basecamp.)',
          },
        ]);
      } else if (item.type === 'ch2_gate_open') {
        triggerGateEvent();
      }
    },
    [
      addJournal,
      allBab1ItemsFound,
      ch2Items,
      collectedItems,
      hasArchiveKey,
      hasGateKey,
      isCinematic,
      phase,
      schedule,
      showToast,
      startDialogue,
      talkedTo,
      triggerDimasArrival,
      triggerFlash,
      triggerFlicker,
      triggerGateEvent,
      triggerMamanMeeting,
      triggerShake,
    ]
  );

  // Flashlight toggle
  const toggleFlashlight = useCallback(() => {
    audio.init();
    if (!hasFlashlight && !horrorMode) {
      audio.playLockedRattle();
      showToast('🔦 Kamu belum menemukan senter!', 2000);
      return;
    }
    audio.playFlashlightClick();
    setFlashlightOn((v) => !v);
  }, [hasFlashlight, horrorMode, showToast]);

  // Global keyboard shortcuts (F flashlight, J journal)
  useEffect(() => {
    const onKeyDown = (e) => {
      const k = e.key.toLowerCase();
      if (isCinematic || phase === 'title' || phase === 'flashback_modal' || phase === 'outro' || phase === 'ch2_outro') {
        return;
      }
      if (k === 'f' && !journalOpen) {
        toggleFlashlight();
      } else if (k === 'j') {
        audio.playClick();
        setJournalOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isCinematic, journalOpen, phase, toggleFlashlight]);

  // Bab 1 flashback inspection
  const inspectClue = (clueKey) => {
    setCluesInspected((prev) => (prev.includes(clueKey) ? prev : [...prev, clueKey]));
    if (clueKey === 'photo') {
      audio.playHorrorSting();
      setClueDetail(
        'SUDUT FOTO BURAM (1998): Di antara pepohonan berkabut di kanan belakang, ada siluet sosok keempat berdiri membelakangi kamera—padahal di catatan tertulis hanya 3 orang yang tersisa di Pos 3...'
      );
      addJournal('Arsip 1998 (Foto): Siluet sosok keempat terlihat samar di tengah kabut Pos 3.', true);
    } else {
      audio.playHeartbeat();
      setClueDetail(
        'BALIK KERTAS CATATAN: Coretan tangan gemetar: "Kami tidak tersesat karena kabut... kami meninggalkan Bagas di belakang karena dia kelelahan dan ketua tidak mau turun. Lalu malamnya, sesuatu terus mengetuk tenda sambil memanggil nama kami satu per satu..."'
      );
      addJournal('Arsip 1998 (Catatan): Tim 1998 meninggalkan Bagas. Malamnya muncul suara panggilan dari luar tenda.', true);
    }
  };

  const finishFlashback = () => {
    setPhase('outro_cutscene');
    setInteractingCharId(null);
    audio.playWhisperWind();
    triggerShake(0.14);
    triggerFlicker();
    startDialogue(
      [
        {
          speaker: 'Bisikan',
          speakerId: 'whisper',
          role: '???',
          color: '#c84b4b',
          shot: 'whisper_door',
          speed: 'slow',
          sfx: 'heartbeat',
          text: '"...Tama... jangan pisah dari mereka... saat kabut turun..."',
        },
        {
          speaker: 'Aldi',
          speakerId: 'aldi',
          role: 'Dokumentasi & Arsip',
          color: '#6e8fc7',
          shot: 'aldi',
          shake: 0.1,
          text: 'TAM! Woy, Tama! Lo kok mematung sambil melotot ke arah pintu?! Muka lo pucat banget!',
        },
        {
          speaker: 'Tama',
          speakerId: 'tama',
          role: 'Kamu',
          color: '#e59a4c',
          shot: 'aldi',
          text: 'Eh—iya, Di... nggak apa-apa. Barusan gue kayak denger seseorang manggil dari koridor.',
        },
        {
          speaker: 'Aldi',
          speakerId: 'aldi',
          role: 'Dokumentasi & Arsip',
          color: '#6e8fc7',
          shot: 'aldi',
          text: 'Nggak ada siapa-siapa di luar. Yang lain sudah turun ke bawah, truk sudah nunggu di gerbang belakang. Ayo cepat, kita berangkat sekarang.',
        },
      ],
      () => {
        setFadeBlack(true);
        schedule(() => {
          setPhase('outro');
          setFadeBlack(false);
        }, 550);
      }
    );
  };

  // Bab 1 prologue -> Secretariat transition
  const beginChapterOne = useCallback(
    (skipped = false) => {
      if (chapterStartedRef.current) return;
      chapterStartedRef.current = true;
      clearScheduled();
      dialogueCallbackRef.current = null;
      dialogueQueueRef.current = [];
      setDialogueQueue([]);
      setIsDialogueTyping(false);

      if (!skipped) {
        audio.playHorrorSting();
        triggerShake(0.22);
      } else {
        audio.playClick();
      }

      setFadeBlack(true);
      setChapterCard({
        eyebrow: 'BEBERAPA TAHUN KEMUDIAN',
        title: 'BAB 1: RUANG SEKRETARIAT',
        sub: '19.45 WIB — Menjelang Malam',
      });

      schedule(() => {
        audio.startCampusAmbience();
        setPhase('intro');
      }, skipped ? 220 : 480);

      schedule(() => {
        setChapterCard(null);
        setFadeBlack(false);
        startDialogue(
          [
            {
              speaker: 'Tama',
              speakerId: 'narration',
              role: '19.45 WIB • Ruang Sekretariat',
              color: '#d9a46c',
              shot: 'intro',
              skipSaveFps: true,
              speed: 'slow',
              text: 'Mimpi aneh itu lagi... kabut pekat dan suara orang memanggil dari balik gelapnya gunung. Padahal aku baru saja memejamkan mata sebentar.',
            },
            {
              speaker: 'Tama',
              speakerId: 'tama',
              role: 'Kamu',
              color: '#e59a4c',
              shot: 'intro',
              skipSaveFps: true,
              text: 'Langit di luar jendela sudah nyaris gelap dan Dimas belum juga kembali. Sebaiknya aku samperin teman-teman dulu.',
            },
          ],
          () => setPhase('explore')
        );
      }, skipped ? 1450 : 2300);
    },
    [clearScheduled, schedule, startDialogue, triggerShake]
  );

  // Start Game (always begins from Bab 1 with 1998 Prologue; Bab 2 unlocks upon finishing Bab 1)
  const handleStartGame = () => {
    audio.init();
    audio.playClick();
    audio.playWhisperWind();
    audio.startHorrorAmbience();
    chapterStartedRef.current = false;

    setFadeBlack(true);
    setPhase('prologue');
    schedule(() => setFadeBlack(false), 260);

    startDialogue(
      [
        {
          speaker: 'Kilas Balik',
          speakerId: 'narration',
          role: '14 November 1998 • Gunung Watu Lintang',
          color: '#8ec5db',
          shot: 'prologue_peak',
          shotUid: 'p_peak',
          skipSaveFps: true,
          speed: 'slow',
          text: '14 November 1998. Gunung Watu Lintang — Jalur Timur.',
        },
        {
          speaker: 'Kilas Balik',
          speakerId: 'narration',
          role: '14 November 1998 • Gunung Watu Lintang',
          color: '#8ec5db',
          shot: 'prologue_peak',
          shotUid: 'p_peak',
          skipSaveFps: true,
          text: 'Empat pendaki terus melangkah menembus kabut sore itu, mengabaikan larangan warga desa di kaki gunung...',
        },
        {
          speaker: 'Kilas Balik',
          speakerId: 'narration',
          role: 'Pos 3 • 2.410 MDPL',
          color: '#8ec5db',
          shot: 'prologue_camp',
          shotUid: 'p_camp',
          skipSaveFps: true,
          sfx: 'whisper',
          text: 'Menjelang gelap, kabut turun semakin pekat di Pos 3. Kompas berhenti menunjuk utara... dan satu di antara mereka tertinggal di belakang.',
        },
        {
          speaker: '???',
          speakerId: 'whisper',
          role: 'Pos 3 • Dalam Kabut',
          color: '#c84b4b',
          shot: 'prologue_silhouette',
          shotUid: 'p_sil',
          skipSaveFps: true,
          speed: 'slow',
          sfx: 'heartbeat',
          shake: 0.14,
          text: '"...Tunggu... jangan tinggalin gue di sini... jangan tinggalin gue..."',
        },
      ],
      () => beginChapterOne(false)
    );
  };

  const objectiveText =
    phase === 'explore'
      ? `Ajak bicara teman-teman sambil menunggu Dimas (${talkedTo.length}/${REQUIRED_TALKS_FOR_DIMAS})`
      : phase === 'search_items'
        ? `Cari barang yang tercecer di ruangan (${collectedItems.length}/${STORY_ITEMS.length})`
        : phase === 'seek_archive'
          ? 'Buka Rak Arsip 1998 di pojok kanan belakang'
          : phase === 'ch2_approach'
            ? 'Hampiri pondok kayu bercahaya lentera & temui Pak Maman'
            : phase === 'ch2_search'
              ? `Cari barang & kunci di sekitar basecamp (${ch2Items.length}/${CH2_ITEMS.length})`
              : phase === 'ch2_seek_gate'
                ? 'Menuju Gapura Bambu Jalur Timur & buka rantai!'
                : isBab2
                  ? 'Bab 2: Basecamp & Hutan Kabut'
                  : 'Bab 1: Ruang Sekretariat';

  const bgHex =
    phase === 'prologue' || phase === 'ch2_truck'
      ? '#070f15'
      : isBab2Basecamp
        ? '#060d12'
        : horrorMode
          ? '#060c11'
          : '#18120f';

  const showBab1Inventory = phase === 'search_items' || phase === 'seek_archive';
  const showBab2Inventory = phase === 'ch2_search' || phase === 'ch2_seek_gate';
  const activeInvList = showBab2Inventory ? CH2_ITEMS : STORY_ITEMS;
  const activeInvCollected = showBab2Inventory ? ch2Items : collectedItems;

  return (
    <div
      className={`app-shell ${horrorMode || phase === 'prologue' || isBab2 ? 'mode-horror' : ''} ${quality.noBackdropBlur ? 'low-perf' : ''} ${isCinematic ? 'mode-cinema' : ''} ${!isLocked || !fpsEnabled ? 'cursor-free' : ''}`}
    >
      {/* 3D First-Person Viewport */}
      <div id="fps-lock-surface" className="viewport-3d">
        <Canvas
          key={quality.id}
          frameloop={isScenePaused ? 'demand' : 'always'}
          shadows={quality.shadows}
          dpr={quality.dpr}
          camera={{ fov: 63, near: 0.1, far: 62 }}
          gl={{
            antialias: quality.antialias,
            powerPreference: 'high-performance',
            toneMapping: quality.toneMapping,
            toneMappingExposure: horrorMode ? 0.78 : quality.toneMappingExposure,
          }}
        >
          <color attach="background" args={[bgHex]} />

          {phase === 'prologue' ? (
            <MountainPrologueScene shotKey={activeDialogue?.shot} quality={quality} />
          ) : phase === 'ch2_truck' ? (
            <DepartureTruckScene mode={truckMode} quality={quality} />
          ) : isBab2Basecamp ? (
            <>
              <Chapter2BasecampScene
                tensionLevel={tensionLevel}
                searchActive={phase === 'ch2_search'}
                collectedItems={ch2Items}
                lanternOff={ch2LanternOff}
                lanternDimmed={ch2LanternDimmed}
                windowLightOff={ch2WindowOff}
                windowShadow={ch2WindowShadow}
                forestScareActive={ch2ForestScare}
                lookBackScare={ch2LookBackScare}
                gateReady={phase === 'ch2_seek_gate'}
                gateUnlocked={ch2GateUnlocked}
                tenthShadow={ch2TenthShadow}
                truckLeaving={ch2TruckLeaving}
                activeTargetId={targetObj?.id}
                flickerPulse={flickerPulse}
                quality={quality}
              />
              {ch2MamanPresent && (
                <BlockyCharacter
                  character={PAK_MAMAN}
                  talked={ch2Talked.includes('maman')}
                  isTarget={targetObj?.id === 'maman'}
                  isFocused={interactingCharId === 'maman' || activeSpeakerId === 'maman'}
                  isSpeaking={activeSpeakerId === 'maman' && isDialogueTyping}
                  isCinematic={isCinematic}
                  horrorMode={false}
                  quality={quality}
                />
              )}
              {ch2Friends.map((c) => (
                <BlockyCharacter
                  key={c.id}
                  character={c}
                  talked={ch2Talked.includes(c.id)}
                  isTarget={targetObj?.id === c.id}
                  isFocused={interactingCharId === c.id || activeSpeakerId === c.id}
                  isSpeaking={activeSpeakerId === c.id && isDialogueTyping}
                  isCinematic={isCinematic}
                  horrorMode={phase === 'ch2_gate_event' || phase === 'ch2_ending'}
                  quality={quality}
                />
              ))}
            </>
          ) : (
            <>
              <SecretariatRoom
                horrorMode={horrorMode}
                tensionLevel={tensionLevel}
                doorOpen={doorOpen}
                searchActive={phase === 'search_items'}
                collectedItems={collectedItems}
                archiveReady={phase === 'seek_archive'}
                archiveUnlocked={archiveUnlocked}
                activeTargetId={targetObj?.id}
                flickerPulse={flickerPulse}
                quality={quality}
              />
              {phase !== 'ch2_depart_room' &&
                CHARACTERS.map((c) => (
                  <BlockyCharacter
                    key={c.id}
                    character={c}
                    talked={talkedTo.includes(c.id)}
                    isTarget={targetObj?.id === c.id}
                    isFocused={interactingCharId === c.id || activeSpeakerId === c.id}
                    isSpeaking={activeSpeakerId === c.id && isDialogueTyping}
                    isCinematic={isCinematic}
                    horrorMode={horrorMode}
                    quality={quality}
                  />
                ))}
              {dimasPresent && phase !== 'ch2_depart_room' && (
                <BlockyCharacter
                  character={DIMAS_CHARACTER}
                  talked={false}
                  isTarget={targetObj?.id === 'dimas'}
                  isFocused={interactingCharId === 'dimas' || activeSpeakerId === 'dimas' || phase === 'meeting'}
                  isSpeaking={activeSpeakerId === 'dimas' && isDialogueTyping}
                  isCinematic={isCinematic}
                  horrorMode={horrorMode}
                  walkTarget={dimasWalking ? DIMAS_CHARACTER.targetPosition : null}
                  livePosRef={dimasPosRef}
                  quality={quality}
                />
              )}
            </>
          )}

          <FirstPersonController
            enabled={fpsEnabled}
            isMobileMode={isMobileMode}
            mobileInputRef={mobileInputRef}
            cameraStateRef={cameraStateRef}
            cameraShot={cameraShot}
            dimasPosRef={isBab2 ? null : dimasPosRef}
            obstacles={isBab2Basecamp ? CH2_OBSTACLES : undefined}
            bounds={isBab2Basecamp ? CH2_BOUNDS : undefined}
            spawnPose={spawnPose}
            shakeEvent={shakeEvent}
            horrorMode={horrorMode}
            tensionLevel={tensionLevel}
            flashlightOn={flashlightOn}
            flashlightShadow={quality.flashlightShadow}
            interactables={interactables}
            onTargetChange={setTargetObj}
            onLockChange={setIsLocked}
            onInteract={handleInteract}
            onFpsUpdate={setFps}
          />
        </Canvas>
      </div>

      {/* Atmospheric Film Vignette & Panic Edge Pulse */}
      <div className="vignette" />
      {panicPulse && <div className="panic-vignette" />}
      {screenFlash && <div className={`screen-flash ${screenFlash}`} />}

      {/* Cinematic Letterbox Bars */}
      <div className={`cinema-bar top ${isCinematic && phase !== 'title' ? 'open' : ''}`}>
        {phase === 'prologue' && !chapterCard && (
          <div className="prologue-bar-inner">
            <span className="prologue-rec">
              <span className="rec-dot" />
              KILAS BALIK • 14 NOV 1998 — GUNUNG WATU LINTANG
            </span>
            <button className="skip-btn" onClick={() => beginChapterOne(true)}>
              Lewati Intro ⏭
            </button>
          </div>
        )}
        {(phase === 'ch2_depart_room' || phase === 'ch2_truck') && !chapterCard && (
          <div className="prologue-bar-inner">
            <span className="prologue-rec">
              <span className="rec-dot" />
              BAB 2 • PERJALANAN KE WATU LINTANG
            </span>
            <button className="skip-btn" onClick={() => enterBasecampScene(true)}>
              Lewati ⏭
            </button>
          </div>
        )}
      </div>
      <div className={`cinema-bar bottom ${isCinematic && phase !== 'title' ? 'open' : ''}`} />

      {/* Transparent shield during cutscenes/dialogues so stray clicks never lock the cursor */}
      {isCinematic && phase !== 'title' && <div className="cinema-input-shield" />}

      {/* Smooth Scene Transition Fade + Optional Chapter Title Card */}
      <div className={`screen-fade ${fadeBlack || chapterCard ? 'visible' : ''}`}>
        {chapterCard && (
          <div className="chapter-card">
            <p className="chapter-eyebrow">{chapterCard.eyebrow}</p>
            <h2>{chapterCard.title}</h2>
            <p className="chapter-sub">{chapterCard.sub}</p>
          </div>
        )}
      </div>

      {/* Top HUD */}
      {phase !== 'title' && !isCinematic && (
        <header className="hud">
          <div className="hud-left">
            <span className="badge">{isBab2 ? 'BAB 2' : 'BAB 1'}</span>
            <span className="loc">
              {isBab2Basecamp
                ? 'Basecamp Watu Lintang'
                : horrorMode
                  ? 'ARSIP 1998'
                  : 'Ruang Sekretariat'}
            </span>
          </div>
          <div className="hud-center">{objectiveText}</div>
          <div className="hud-right">
            <button
              className="hud-btn"
              title={`Ganti kualitas grafis (${quality.description})`}
              onClick={cycleQuality}
            >
              {quality.icon} {quality.label}{fps !== null && !isScenePaused ? ` • ${fps}` : ''}
            </button>
            <button
              className="hud-btn"
              title="Layar Penuh (atau tekan F11)"
              onClick={toggleFullscreen}
            >
              {isFullscreen ? '🗗' : '⛶'}
            </button>
            <button
              className="hud-btn"
              title="Toggle Kontrol Sentuh Mobile (Analog)"
              onClick={() => {
                audio.playClick();
                setIsMobileMode((v) => !v);
              }}
            >
              {isMobileMode ? '📱' : '🖥️'}
            </button>
            {!isMobileMode && (
              <>
                <button
                  className="hud-btn"
                  title="Tekan tombol C untuk memunculkan / menyembunyikan kursor"
                  onClick={() => {
                    const canvas = document.querySelector('#fps-lock-surface canvas');
                    if (document.pointerLockElement) {
                      try { document.exitPointerLock(); } catch {}
                    } else if (fpsEnabled && canvas?.requestPointerLock) {
                      try {
                        const p = canvas.requestPointerLock();
                        if (p?.catch) p.catch(() => {});
                      } catch {}
                    }
                  }}
                >
                  🖱️ [C]: {isLocked ? 'Kunci' : 'Bebas'}
                </button>
                <button
                  className={`hud-btn ${!hasFlashlight && !horrorMode ? 'locked' : ''}`}
                  onClick={toggleFlashlight}
                >
                  🔦 [F]: {hasFlashlight || horrorMode ? (flashlightOn ? 'ON' : 'OFF') : '—'}
                </button>
                <button
                  className="hud-btn"
                  onClick={() => {
                    audio.playClick();
                    setJournalOpen(true);
                  }}
                >
                  📓 ({journal.length})
                </button>
              </>
            )}
            <button
              className="hud-btn"
              onClick={() => {
                const on = audio.toggle();
                setAudioOn(on);
              }}
            >
              {audioOn ? '🔊' : '🔇'}
            </button>
          </div>
        </header>
      )}

      {/* Subtle Floating Toast Notification */}
      {toastMsg && !isCinematic && <div className="toast-pill">{toastMsg}</div>}

      {/* 3D Item Inventory Checklist Strip */}
      {(showBab1Inventory || showBab2Inventory) && !isCinematic && !journalOpen && (
        <aside className="inventory-strip">
          <div className="inv-title">BARANG DICARI</div>
          {activeInvList.map((item) => {
            const found = activeInvCollected.includes(item.id);
            return (
              <div key={item.id} className={`inv-slot ${found ? 'found' : ''}`}>
                <span className="inv-icon">{item.icon}</span>
                <span className="inv-name">{item.shortName}</span>
                <span className="inv-check">{found ? '✓' : '○'}</span>
              </div>
            );
          })}
        </aside>
      )}

      {/* Center First-Person Crosshair & Interact Prompt */}
      {fpsEnabled && (
        <>
          <div className={`crosshair ${targetObj ? 'active' : ''}`} />
          {targetObj && (
            <div className="interact-banner">
              {isMobileMode ? (
                <>Ketuk <strong>Interaksi</strong> — {targetObj.label}</>
              ) : (
                <>Tekan <strong>[E]</strong> — {targetObj.label}</>
              )}
            </div>
          )}

          {!isMobileMode && !isLocked && (
            <div className="lock-banner">
              <strong>Klik area 3D</strong> atau tekan <strong>[C]</strong> untuk kunci/buka kursor •{' '}
              <strong>WASD</strong> Jalan • <strong>E</strong> Interaksi / Ambil •{' '}
              <strong>F</strong> Senter • <strong>F11</strong> Layar Penuh
            </div>
          )}

          {isMobileMode && (
            <MobileControls
              mobileInputRef={mobileInputRef}
              targetObj={targetObj}
              flashlightOn={flashlightOn}
              onInteract={handleInteract}
              onToggleFlashlight={toggleFlashlight}
              onOpenJournal={() => {
                audio.playClick();
                setJournalOpen(true);
              }}
            />
          )}
        </>
      )}

      {/* TITLE OVERLAY */}
      {phase === 'title' && (
        <div className="overlay-center">
          <div className="card title-card">
            <p className="eyebrow">MISTERI &amp; CERITA 3D • FIRST-PERSON</p>
            <h1>KABUT DI PUNCAK SELATAN</h1>
            <p className="subtitle">Gunung Watu Lintang — 1998</p>
            <p className="desc">
              Empat pendaki masuk ke Jalur Timur tahun 1998. Hanya tiga yang pulang.
              Jelajahi kisah 3D penuh ketegangan, temukan petunjuk &amp; barang yang hilang,
              dan hadapi apa yang menunggu di balik kabut.
            </p>

            {/* Fullscreen Recommendation + Button */}
            <div className="fullscreen-tip">
              <span>
                💡 <strong>Saran:</strong> Gunakan layar penuh agar lebih seru (tekan <strong>F11</strong> atau klik tombol)
              </span>
              <button type="button" className="fs-btn" onClick={toggleFullscreen}>
                {isFullscreen ? '🗗 Keluar Layar Penuh' : '⛶ Layar Penuh'}
              </button>
            </div>

            <div className="controls-box">
              {isMobileMode ? (
                <>
                  <span><strong>Analog</strong> Jalan</span>
                  <span><strong>Geser</strong> Kamera</span>
                  <span><strong>💬</strong> Interaksi</span>
                  <span><strong>🔦</strong> Senter</span>
                </>
              ) : (
                <>
                  <span><strong>Mouse</strong> Kamera</span>
                  <span><strong>WASD</strong> Jalan</span>
                  <span><strong>E</strong> Interaksi</span>
                  <span><strong>F</strong> Senter</span>
                  <span><strong>C</strong> Kursor</span>
                  <span><strong>F11</strong> Layar Penuh</span>
                </>
              )}
            </div>

            <div className="quality-picker">
              <div className="quality-header">
                <span>Mode Grafis</span>
                {hwProfile.autoDetectedLow && !hwProfile.isSaved && (
                  <span className="quality-auto-badge">Otomatis: perangkat hemat daya</span>
                )}
              </div>
              <div className="quality-pills">
                {Object.values(GRAPHICS_PRESETS).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className={`quality-pill ${qualityId === p.id ? 'active' : ''}`}
                    onClick={() => handleSelectQuality(p.id)}
                  >
                    {p.icon} {p.label}
                  </button>
                ))}
              </div>
            </div>

            <button className="btn-primary" onClick={handleStartGame}>
              Mulai Cerita (Bab 1)
            </button>
          </div>
        </div>
      )}

      {/* ISOLATED TYPEWRITER DIALOGUE OVERLAY */}
      {activeDialogue && phase !== 'ch2_qte' && (
        <DialogueBox
          dialogue={activeDialogue}
          isMobileMode={isMobileMode}
          onAdvance={advanceDialogue}
          onChoiceSelect={handleChoiceSelect}
          onTypingChange={setIsDialogueTyping}
        />
      )}

      {/* BAB 2: RAPID-TAP PADLOCK QTE */}
      {phase === 'ch2_qte' && (
        <GateLockQTE
          isMobileMode={isMobileMode}
          onHit={triggerShake}
          onSuccess={() => {
            setCh2QteOutcome('berhasil');
            triggerFlash('white', 120);
            triggerChapter2Ending(false);
          }}
          onCaught={() => {
            setCh2QteOutcome('nyaris');
            audio.playJumpscare();
            triggerFlash('red', 280);
            triggerShake(0.42);
            triggerChapter2Ending(true);
          }}
        />
      )}

      {/* 1998 ARCHIVE FLASHBACK INSPECTION MODAL */}
      {phase === 'flashback_modal' && (
        <div className="overlay-center">
          <div className="card horror-card">
            <div className="rec-bar">
              <span className="rec-dot" />
              <span>ARSIP SEGEL HITAM • 14 NOVEMBER 1998 — POS 3 WATU LINTANG</span>
            </div>

            <div className="archive-grid">
              <div className={`photo-box ${cluesInspected.includes('photo') ? 'revealed' : ''}`}>
                <div className="fog-layer" />
                <div className="sil-figure f1" />
                <div className="sil-figure f2" />
                <div className="sil-figure f3" />
                <div className="sil-figure f4" />
                <span className="photo-cap">Ekspedisi &apos;98 — 4 berangkat, 3 kembali</span>
              </div>

              <div className="note-box">
                <h3>Catatan Lapangan Robek</h3>
                <p>
                  &quot;Jam 16.10 kabut turun mendadak. Kompas berputar aneh. Warga desa sebenarnya sudah
                  melarang kami naik lewat jalur timur, tapi ketua rombongan bersikeras terus melangkah...&quot;
                </p>
                <p className="warning-quote">
                  &quot;JANGAN PERNAH PISAH DARI ROMBONGAN SAAT KABUT TURUN. JANGAN MENOLEH KALAU ADA YANG MEMANGGIL NAMAMU DARI BELAKANG.&quot;
                </p>
                <div className="clue-row">
                  <button
                    className={`btn-clue ${cluesInspected.includes('photo') ? 'done' : ''}`}
                    onClick={() => inspectClue('photo')}
                  >
                    Periksa Sudut Foto Buram
                  </button>
                  <button
                    className={`btn-clue ${cluesInspected.includes('back') ? 'done' : ''}`}
                    onClick={() => inspectClue('back')}
                  >
                    Balik Kertas Catatan
                  </button>
                </div>
                {clueDetail && <div className="clue-detail">{clueDetail}</div>}
              </div>
            </div>

            <div className="panel-actions">
              <button
                className="btn-danger"
                disabled={cluesInspected.length < 2}
                onClick={finishFlashback}
              >
                {cluesInspected.length < 2
                  ? 'Periksa Kedua Bukti Dulu...'
                  : 'Tutup Map 1998...'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* BAB 1 OUTRO -> CONTINUE TO BAB 2 */}
      {phase === 'outro' && (
        <div className="overlay-center">
          <div className="card horror-card">
            <p className="eyebrow">BAB 1 SELESAI • 22:30 WIB</p>
            <h2>Meninggalkan Ruang Sekretariat</h2>
            <p className="desc">
              Sembilan mahasiswa—<strong>Tama, Regi, Pepe, Dimas, Aldi, Nadia, Salsa, Ririn, dan Maya</strong>—bergegas
              menuju gerbang belakang kampus tempat <strong>truk sewaan</strong> sudah menunggu.
              Di dalam tas Tama tersimpan <strong>Senter Tua, Kompas Kuningan, dan Sobekan Peta 1998</strong>.
            </p>
            <div className="summary-grid">
              <div className="summary-item">
                <h4>Sikap Tama</h4>
                <p>{moralLabel || 'Tenang'}</p>
              </div>
              <div className="summary-item">
                <h4>Barang Dibawa</h4>
                <p><strong>{collectedItems.length} / {STORY_ITEMS.length}</strong> — Senter, Kompas, Kunci &apos;98, Sobekan Peta</p>
              </div>
              <div className="summary-item">
                <h4>Misteri 1998</h4>
                <p>Bagas ditinggalkan di Pos 3. Jangan menoleh jika dipanggil dari dalam kabut.</p>
              </div>
            </div>

            <div className="panel-actions" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}>
              <button className="btn-small" onClick={() => window.location.reload()}>
                Main Ulang Bab 1
              </button>
              <button className="btn-primary" onClick={startChapterTwo}>
                Lanjut ke Bab 2: Truk &amp; Basecamp →
              </button>
            </div>
          </div>
        </div>
      )}

      {/* BAB 2 OUTRO SUMMARY */}
      {phase === 'ch2_outro' && (
        <div className="overlay-center">
          <div className="card horror-card">
            <p className="eyebrow">BAB 2 SELESAI • 00:15 WIB</p>
            <h2>Masuk ke Hutan Kabut Watu Lintang</h2>
            <p className="desc">
              Truk sudah pergi meninggalkan perbatasan desa, dan gembok Gapura Jalur Timur kini terbuka di belakang mereka.
              Sembilan mahasiswa melangkah masuk ke dalam gelapnya hutan Gunung Watu Lintang...
              tanpa sadar ada <strong>sosok kesepuluh</strong> yang ikut berjalan di ujung barisan.
            </p>
            <p className="warning-quote" style={{ marginBottom: 18 }}>
              BUKU TAMU BASECAMP: &quot;TAMU BARU — 9 + 1&quot;
            </p>

            <div className="summary-grid">
              <div className="summary-item">
                <h4>Saat Dipanggil dari Belakang</h4>
                <p>
                  {ch2TurnedBack
                    ? 'Menoleh — melihat sosok bermata pucat tepat di belakangmu!'
                    : 'Menahan diri — mematuhi peringatan 1998 untuk tidak menoleh.'}
                </p>
              </div>
              <div className="summary-item">
                <h4>Gembok Gapura</h4>
                <p>
                  {ch2QteOutcome === 'berhasil'
                    ? 'Berhasil mematahkan gembok tepat waktu!'
                    : 'Nyaris tertangkap — ditarik paksa oleh Regi & Dimas ke dalam hutan!'}
                </p>
              </div>
              <div className="summary-item">
                <h4>Bukti Basecamp</h4>
                <p><strong>{ch2Items.length} / {CH2_ITEMS.length}</strong> — Buku Tamu, Pita B.98, Tali, Kunci Gapura</p>
              </div>
            </div>

            <div className="panel-actions" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}>
              <span className="next-ch">Bersambung ke <strong>Bab 3: Jalur Hutan &amp; Pos 1–3</strong></span>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <button className="btn-small" onClick={() => window.location.reload()}>
                  Menu Utama
                </button>
                <button className="btn-primary" onClick={startChapterTwo}>
                  Main Ulang Bab 2
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* JOURNAL MODAL */}
      {journalOpen && (
        <div className="overlay-center" onClick={() => setJournalOpen(false)}>
          <div className="card journal-card" onClick={(e) => e.stopPropagation()}>
            <div className="panel-header" style={{ marginBottom: 14 }}>
              <h3>📓 Catatan Tama</h3>
              <button className="btn-small" onClick={() => setJournalOpen(false)}>
                Tutup ✕
              </button>
            </div>
            <div className="journal-list">
              {journal.length === 0 ? (
                <p className="desc-sm">Belum ada catatan. Jelajahi sekitar dan bicara dengan teman-temanmu.</p>
              ) : (
                journal.map((j, i) => (
                  <div key={i} className={`journal-entry ${j.isHorror ? 'horror' : ''}`}>
                    {j.text}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
