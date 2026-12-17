import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import SecretariatRoom from './components/SecretariatRoom';
import MountainPrologueScene from './components/MountainPrologueScene';
import BlockyCharacter from './components/BlockyCharacter';
import FirstPersonController from './components/FirstPersonController';
import MobileControls from './components/MobileControls';
import DialogueBox from './components/DialogueBox';
import {
  CAMERA_SHOTS,
  CHARACTERS,
  DIMAS_CHARACTER,
  STORY_ITEMS,
} from './storyData';
import { audio } from './audio';
import {
  GRAPHICS_PRESETS,
  loadInitialQualityPreset,
  saveQualityPreset,
} from './graphicsConfig';

function detectTouchDevice() {
  if (typeof window === 'undefined') return false;
  return (
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0 ||
    window.innerWidth <= 860
  );
}

const REQUIRED_TALKS_FOR_DIMAS = 3;

export default function App() {
  // Phases: 'title' | 'prologue' | 'intro' | 'explore' | 'meeting' | 'search_items' | 'seek_archive' | 'flashback_modal' | 'outro_cutscene' | 'outro'
  const [phase, setPhase] = useState('title');
  const [isLocked, setIsLocked] = useState(false);
  const [isMobileMode, setIsMobileMode] = useState(() => detectTouchDevice());
  const [flashlightOn, setFlashlightOn] = useState(false);
  const [audioOn, setAudioOn] = useState(true);
  const [horrorMode, setHorrorMode] = useState(false);

  // World & story state
  const [doorOpen, setDoorOpen] = useState(false);
  const [dimasPresent, setDimasPresent] = useState(false);
  const [dimasWalking, setDimasWalking] = useState(false);
  const [talkedTo, setTalkedTo] = useState([]);
  const [collectedItems, setCollectedItems] = useState([]);
  const [archiveUnlocked, setArchiveUnlocked] = useState(false);
  const [targetObj, setTargetObj] = useState(null);
  const [interactingCharId, setInteractingCharId] = useState(null);
  const [isDialogueTyping, setIsDialogueTyping] = useState(false);

  // Cinematic effects
  const [overrideShot, setOverrideShot] = useState(null);
  const [shakeEvent, setShakeEvent] = useState({ id: 0, intensity: 0 });
  const [flickerPulse, setFlickerPulse] = useState(0);
  const [fadeBlack, setFadeBlack] = useState(false);
  const [chapterCard, setChapterCard] = useState(null);
  const [toastMsg, setToastMsg] = useState('');
  const toastTimerRef = useRef(null);
  const cutsceneTimersRef = useRef([]);
  const chapterStartedRef = useRef(false);

  // Shared live refs (zero re-render per frame)
  const dimasPosRef = useRef(new THREE.Vector3(...DIMAS_CHARACTER.position));
  const cameraStateRef = useRef(null);
  const mobileInputRef = useRef({
    moveX: 0,
    moveY: 0,
    lookDeltaX: 0,
    lookDeltaY: 0,
  });

  // Graphics preset & FPS state for low-end friendliness
  const [hwProfile] = useState(() => loadInitialQualityPreset());
  const [qualityId, setQualityId] = useState(() => hwProfile.preset);
  const [fps, setFps] = useState(null);
  const quality = GRAPHICS_PRESETS[qualityId] || GRAPHICS_PRESETS.low;

  // Dialogue queue state (callback & queue mirrored in refs to stay StrictMode-safe)
  const [dialogueQueue, setDialogueQueue] = useState([]);
  const dialogueQueueRef = useRef([]);
  const dialogueCallbackRef = useRef(null);
  const dimasTriggeredRef = useRef(false);

  // Story choice & journal
  const [moralLabel, setMoralLabel] = useState('');
  const [journal, setJournal] = useState([]);
  const [journalOpen, setJournalOpen] = useState(false);

  // 1998 Flashback clues
  const [cluesInspected, setCluesInspected] = useState([]);
  const [clueDetail, setClueDetail] = useState('');

  const hasFlashlight = collectedItems.includes('flashlight');
  const hasArchiveKey = collectedItems.includes('archive_key');
  const allItemsFound = collectedItems.length === STORY_ITEMS.length;

  const tensionLevel =
    phase === 'explore' || phase === 'intro' || phase === 'title'
      ? Math.min(1, talkedTo.length >= 2 ? 1 : 0)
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
      phase === 'outro_cutscene'
  );

  const fpsEnabled =
    (phase === 'explore' || phase === 'search_items' || phase === 'seek_archive') &&
    !isCinematic &&
    !journalOpen;

  // Pause continuous 3D loop when full-screen overlays cover the canvas
  const isScenePaused =
    phase === 'title' ||
    phase === 'flashback_modal' ||
    phase === 'outro' ||
    journalOpen;

  // Resolve current cinematic camera shot
  const cameraShot = useMemo(() => {
    if (overrideShot) return overrideShot;
    if (activeDialogue?.shot && CAMERA_SHOTS[activeDialogue.shot]) {
      return {
        ...CAMERA_SHOTS[activeDialogue.shot],
        key: activeDialogue.shot,
        uid: activeDialogue.shotUid || activeDialogue.shot,
        skipSaveFps: activeDialogue.skipSaveFps || false,
      };
    }
    return null;
  }, [overrideShot, activeDialogue]);

  // Helper utilities for cutscene timers, shake, flicker, toast
  const schedule = useCallback((fn, ms) => {
    const id = setTimeout(fn, ms);
    cutsceneTimersRef.current.push(id);
    return id;
  }, []);

  useEffect(() => {
    return () => {
      cutsceneTimersRef.current.forEach(clearTimeout);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const triggerShake = useCallback((intensity = 0.14) => {
    setShakeEvent((prev) => ({ id: prev.id + 1, intensity }));
  }, []);

  const triggerFlicker = useCallback(() => {
    setFlickerPulse((n) => n + 1);
  }, []);

  const showToast = useCallback((msg, duration = 2600) => {
    setToastMsg(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMsg(''), duration);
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

  // Auto-detect resize for mobile layout
  useEffect(() => {
    const onResize = () => {
      if (window.innerWidth <= 860) setIsMobileMode(true);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Trigger dramatic per-line audio/shake/flicker cues when dialogue advances
  useEffect(() => {
    if (!activeDialogue) return;
    if (activeDialogue.shake) triggerShake(activeDialogue.shake);
    if (activeDialogue.flicker) triggerFlicker();
    if (activeDialogue.sfx === 'sting') audio.playHorrorSting();
    if (activeDialogue.sfx === 'whisper') audio.playWhisperWind();
    if (activeDialogue.sfx === 'heartbeat') audio.playHeartbeat();
    if (activeDialogue.sfx === 'warning') audio.playWarning();
  }, [activeDialogue, triggerShake, triggerFlicker]);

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

  // Build interactables list for First-Person crosshair look-at detection
  const interactables = useMemo(() => {
    const list = [];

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
          lookPos: [
            DIMAS_CHARACTER.targetPosition[0],
            1.42,
            DIMAS_CHARACTER.targetPosition[2],
          ],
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
        label: hasArchiveKey
          ? 'Periksa Gembok Rak Arsip 1998'
          : 'Periksa Rak Arsip (Terkunci)',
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

    return list;
  }, [phase, dimasPresent, collectedItems, hasArchiveKey]);

  // ==================== DRAMATIC CUTSCENE: DIMAS ENTERS THE DOOR ====================
  const triggerDimasArrival = useCallback(() => {
    setPhase('meeting');
    setTargetObj(null);
    setInteractingCharId('dimas');
    setJournalOpen(false);

    // 1. Cut camera straight onto the entrance door as Dimas slams it open!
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

    // 2. Let Dimas stride out of the dark corridor before speaking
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
            text: 'Mobil Elf datang jam 22.30. Tapi ruangan ini gelap dan beberapa barang kita tercecer. Tama, tolong cari 4 barang yang hilang: Senter Tua, Kompas Kuningan, Sobekan Peta Jalur, dan Kunci Gembok Lemari Arsip.',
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

  // ==================== FIRST-PERSON INTERACTION HANDLER ====================
  const handleInteract = useCallback(
    (item) => {
      if (!item || isCinematic) return;
      audio.playClick();
      setTargetObj(null);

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
            text: allItemsFound
              ? 'Sudah ketemu semua kan? Cepat buka rak arsip itu, jangan buang waktu!'
              : 'Cepat cari barang-barangnya, Tam. Sebentar lagi mobil Elf sampai di gerbang!',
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
        const projectedItemsCount = collectedItems.length + (alreadyHave ? 0 : 1);

        // Keep the 3D item visible during the close-up inspection shot, then collect it on close
        startDialogue(storyItem.dialogues, () => {
          if (!alreadyHave) {
            setCollectedItems((prev) =>
              prev.includes(storyItem.id) ? prev : [...prev, storyItem.id]
            );
            showToast(`${storyItem.icon} Didapat: ${storyItem.name}`, 2500);
          }
          if (storyItem.journalNote) addJournal(storyItem.journalNote, storyItem.id === 'torn_note');
          if (projectedItemsCount === STORY_ITEMS.length) {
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
          () => {
            setPhase('flashback_modal');
          }
        );
      }
    },
    [
      addJournal,
      allItemsFound,
      collectedItems,
      hasArchiveKey,
      isCinematic,
      phase,
      schedule,
      showToast,
      startDialogue,
      talkedTo,
      triggerDimasArrival,
      triggerFlicker,
      triggerShake,
    ]
  );

  // Flashlight toggle (requires finding Senter Tua first!)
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
      if (isCinematic || phase === 'title' || phase === 'flashback_modal' || phase === 'outro') return;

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

  // Inspect 1998 archive clues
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

  // Close 1998 folder -> dramatic whisper cutaway toward open doorway -> Aldi snaps Tama back!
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
          text: 'Nggak ada siapa-siapa di luar. Yang lain sudah turun ke bawah, mobil Elf sudah nunggu di gerbang. Ayo cepat, kita berangkat sekarang.',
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

  const clearScheduled = useCallback(() => {
    cutsceneTimersRef.current.forEach(clearTimeout);
    cutsceneTimersRef.current = [];
  }, []);

  // Transition from 1998 mountain flashback prologue -> Bab 1 Ruang Sekretariat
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

      // Swap 3D scene behind the black fade curtain
      schedule(() => {
        audio.startCampusAmbience();
        setPhase('intro');
      }, skipped ? 220 : 480);

      // Reveal Secretariat room & Tama's waking monologue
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
          () => {
            setPhase('explore');
          }
        );
      }, skipped ? 1450 : 2300);
    },
    [clearScheduled, schedule, startDialogue, triggerShake]
  );

  // Start Game -> 1998 Gunung Watu Lintang flashback opening prologue!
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
      : phase === 'meeting'
        ? 'Adegan: Kedatangan Dimas'
        : phase === 'search_items'
          ? `Cari barang yang tercecer di ruangan (${collectedItems.length}/${STORY_ITEMS.length})`
          : phase === 'seek_archive'
            ? 'Buka Rak Arsip 1998 di pojok kanan belakang'
            : phase === 'flashback_modal'
              ? 'Arsip 1998: Periksa kedua bukti'
              : phase === 'outro_cutscene'
                ? 'Menuju gerbang kampus...'
                : phase === 'intro'
                  ? 'Bab 1: Menjelang Malam'
                  : 'Bab 1 Selesai';

  return (
    <div
      className={`app-shell ${horrorMode || phase === 'prologue' ? 'mode-horror' : ''} ${quality.noBackdropBlur ? 'low-perf' : ''} ${isCinematic ? 'mode-cinema' : ''} ${!isLocked || !fpsEnabled ? 'cursor-free' : ''}`}
    >
      {/* 3D First-Person Viewport */}
      <div id="fps-lock-surface" className="viewport-3d">
        <Canvas
          key={quality.id}
          frameloop={isScenePaused ? 'demand' : 'always'}
          shadows={quality.shadows}
          dpr={quality.dpr}
          camera={{ fov: 63, near: 0.1, far: 58 }}
          gl={{
            antialias: quality.antialias,
            powerPreference: 'high-performance',
            toneMapping: quality.toneMapping,
            toneMappingExposure: horrorMode ? 0.72 : quality.toneMappingExposure,
          }}
        >
          <color
            attach="background"
            args={[phase === 'prologue' ? '#081219' : horrorMode ? '#060c11' : '#18120f']}
          />

          {phase === 'prologue' ? (
            <MountainPrologueScene shotKey={activeDialogue?.shot} quality={quality} />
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

              {CHARACTERS.map((c) => (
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

              {dimasPresent && (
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
            dimasPosRef={dimasPosRef}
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

      {/* Atmospheric Film Vignette */}
      <div className="vignette" />

      {/* Cinematic Letterbox Bars (pure CSS transform, zero blur cost) */}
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

      {/* Top HUD (hidden during full cinematic bars for film immersion, kept during gameplay) */}
      {phase !== 'title' && !isCinematic && (
        <header className="hud">
          <div className="hud-left">
            <span className="badge">BAB 1</span>
            <span className="loc">
              {horrorMode ? 'ARSIP 1998' : 'Ruang Sekretariat'}
            </span>
          </div>
          <div className="hud-center">{objectiveText}</div>
          <div className="hud-right">
            <button
              className="hud-btn"
              title={`Ganti kualitas grafis (${quality.description})`}
              onClick={cycleQuality}
            >
              {quality.icon} {quality.label}{fps !== null && !isScenePaused ? ` • ${fps} FPS` : ''}
            </button>
            <button
              className="hud-btn"
              title="Toggle Kontrol Sentuh Mobile (Analog)"
              onClick={() => {
                audio.playClick();
                setIsMobileMode((v) => !v);
              }}
            >
              {isMobileMode ? '📱 Analog' : '🖥️ PC'}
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
                  🖱️ [C]: {isLocked ? 'Terkunci' : 'Bebas'}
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
                  📓 Catatan ({journal.length})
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

      {/* Minimal 3D Item Inventory Checklist Strip (during search_items / seek_archive) */}
      {(phase === 'search_items' || phase === 'seek_archive') && !isCinematic && !journalOpen && (
        <aside className="inventory-strip">
          <div className="inv-title">BARANG DICARI</div>
          {STORY_ITEMS.map((item) => {
            const found = collectedItems.includes(item.id);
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
              <strong>F</strong> Senter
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
            <p className="subtitle">Bab 1: Menjelang Malam di Sekretariat</p>
            <p className="desc">
              Matahari nyaris tenggelam di balik jendela kampus. Suhu ruangan mendadak dingin,
              beberapa barang penting berpindah tempat, dan Dimas belum juga kembali.
              Dengarkan teman-temanmu, temukan barang yang hilang, dan buka rahasia arsip 1998.
            </p>
            <div className="controls-box">
              {isMobileMode ? (
                <>
                  <span><strong>Analog Kiri</strong> Berjalan</span>
                  <span><strong>Geser Kanan</strong> Lihat Sekeliling</span>
                  <span><strong>Tombol 💬</strong> Interaksi / Ambil</span>
                  <span><strong>🔦</strong> Senter</span>
                </>
              ) : (
                <>
                  <span><strong>Mouse</strong> Lihat Sekeliling</span>
                  <span><strong>WASD</strong> Berjalan</span>
                  <span><strong>E</strong> Interaksi / Ambil</span>
                  <span><strong>F</strong> Senter</span>
                  <span><strong>C</strong> Tampil / Sembunyi Kursor</span>
                </>
              )}
            </div>
            <div className="quality-picker">
              <div className="quality-header">
                <span>Mode Grafis</span>
                {hwProfile.autoDetectedLow && !hwProfile.isSaved && (
                  <span className="quality-auto-badge">Otomatis disesuaikan untuk perangkat hemat daya</span>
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
              <p className="quality-desc">{quality.description}</p>
            </div>
            <button className="btn-primary" onClick={handleStartGame}>
              Mulai Cerita
            </button>
          </div>
        </div>
      )}

      {/* ISOLATED TYPEWRITER DIALOGUE OVERLAY */}
      {activeDialogue && (
        <DialogueBox
          dialogue={activeDialogue}
          isMobileMode={isMobileMode}
          onAdvance={advanceDialogue}
          onChoiceSelect={handleChoiceSelect}
          onTypingChange={setIsDialogueTyping}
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
                <span className="photo-cap">Ekspedisi '98 — 4 berangkat, 3 kembali</span>
              </div>

              <div className="note-box">
                <h3>Catatan Lapangan Robek</h3>
                <p>
                  "Jam 16.10 kabut turun mendadak. Kompas berputar aneh. Warga desa sebenarnya sudah
                  melarang kami naik lewat jalur timur, tapi ketua rombongan bersikeras terus melangkah..."
                </p>
                <p className="warning-quote">
                  "JANGAN PERNAH PISAH DARI ROMBONGAN SAAT KABUT TURUN. JANGAN MENOLEH KALAU ADA YANG MEMANGGIL NAMAMU DARI BELAKANG."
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

      {/* OUTRO SUMMARY */}
      {phase === 'outro' && (
        <div className="overlay-center">
          <div className="card horror-card">
            <p className="eyebrow">MALAM KEBERANGKATAN • 22:30 WIB</p>
            <h2>Menuju Gunung Watu Lintang</h2>
            <p className="desc">
              Sembilan mahasiswa—<strong>Tama, Regi, Pepe, Dimas, Aldi, Nadia, Salsa, Ririn, dan Maya</strong>—meninggalkan
              gedung kampus menuju kaki <strong>Gunung Watu Lintang</strong>. Candaan Pepe perlahan mati saat
              lampu jalan menghilang, sinyal HP lenyap, dan kabut dingin mulai menempel di kaca mobil Elf.
            </p>
            <p className="warning-quote" style={{ marginBottom: 18 }}>
              Lampu sorot mobil menyinari papan kayu tua berlumut: "BATAS DESA — GUNUNG WATU LINTANG."
            </p>

            <div className="summary-grid">
              <div className="summary-item">
                <h4>Sikap Tama</h4>
                <p>{moralLabel || 'Tenang'}</p>
              </div>
              <div className="summary-item">
                <h4>Barang Terkumpul</h4>
                <p><strong>{collectedItems.length} / {STORY_ITEMS.length}</strong> — Senter, Kompas, Kunci &apos;98, Sobekan Peta</p>
              </div>
              <div className="summary-item">
                <h4>Misteri 1998</h4>
                <p>Bagas ditinggalkan di Pos 3. Jangan menoleh jika ada yang memanggil dari dalam kabut.</p>
              </div>
            </div>

            <div className="panel-actions" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}>
              <span className="next-ch">Bersambung ke <strong>Bab 2: Basecamp Warga &amp; Hutan Kabut</strong></span>
              <button className="btn-primary" onClick={() => window.location.reload()}>
                Main Ulang Bab 1
              </button>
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
                <p className="desc-sm">Belum ada catatan. Jelajahi ruangan dan bicara dengan teman-temanmu.</p>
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
