import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import SecretariatRoom from './components/SecretariatRoom';
import BlockyCharacter from './components/BlockyCharacter';
import FirstPersonController from './components/FirstPersonController';
import MobileControls from './components/MobileControls';
import { CHARACTERS, DIMAS_CHARACTER, PACKING_ITEMS } from './storyData';
import { audio } from './audio';

function detectTouchDevice() {
  if (typeof window === 'undefined') return false;
  return (
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0 ||
    window.innerWidth <= 860
  );
}

export default function App() {
  // Phases: 'title' | 'explore' | 'meeting' | 'packing' | 'seek_archive' | 'flashback_modal' | 'outro'
  const [phase, setPhase] = useState('title');
  const [isLocked, setIsLocked] = useState(false);
  const [isMobileMode, setIsMobileMode] = useState(() => detectTouchDevice());
  const [flashlightOn, setFlashlightOn] = useState(false);
  const [audioOn, setAudioOn] = useState(true);
  const [horrorMode, setHorrorMode] = useState(false);

  const [talkedTo, setTalkedTo] = useState([]);
  const [dimasPresent, setDimasPresent] = useState(false);
  const [targetObj, setTargetObj] = useState(null);
  const [interactingCharId, setInteractingCharId] = useState(null);

  // Mobile analog + touch-look shared ref (zero re-render per frame)
  const mobileInputRef = useRef({
    moveX: 0,
    moveY: 0,
    lookDeltaX: 0,
    lookDeltaY: 0,
  });

  // Dialogue queue state
  const [dialogueQueue, setDialogueQueue] = useState([]);
  const [dialogueCallback, setDialogueCallback] = useState(null);

  // Moral choice & journal
  const [moralChoice, setMoralChoice] = useState(null);
  const [moralLabel, setMoralLabel] = useState('');
  const [journal, setJournal] = useState([]);
  const [journalOpen, setJournalOpen] = useState(false);

  // Packing mini-game
  const [selectedItems, setSelectedItems] = useState([]);
  const [eduFeedback, setEduFeedback] = useState({
    type: 'neutral',
    text: 'Catatan Bang Regi: Klik barang di atas untuk memasukkan atau mengeluarkan dari ranselmu (pilih tepat 6 perlengkapan).',
  });
  const [readinessScore, setReadinessScore] = useState(0);

  // 1998 Flashback clues
  const [cluesInspected, setCluesInspected] = useState([]);
  const [clueDetail, setClueDetail] = useState('');

  const activeDialogue = dialogueQueue.length > 0 ? dialogueQueue[0] : null;
  const activeSpeakerId = activeDialogue
    ? activeDialogue.speaker.toLowerCase()
    : null;

  const fpsEnabled =
    (phase === 'explore' || phase === 'seek_archive') &&
    !activeDialogue &&
    !journalOpen;

  // Auto-detect resize for mobile layout
  useEffect(() => {
    const onResize = () => {
      if (window.innerWidth <= 860) setIsMobileMode(true);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const addJournal = useCallback((text, isHorror = false) => {
    setJournal((prev) => {
      if (prev.some((j) => j.text === text)) return prev;
      return [...prev, { text, isHorror }];
    });
  }, []);

  const startDialogue = useCallback((lines, onComplete = null) => {
    setDialogueQueue(lines);
    setDialogueCallback(() => onComplete);
    audio.playDialogueTick();
  }, []);

  const advanceDialogue = useCallback(() => {
    setDialogueQueue((prev) => {
      const next = prev.slice(1);
      if (next.length === 0) {
        setInteractingCharId(null);
        setTimeout(() => {
          setDialogueCallback((cb) => {
            if (cb) cb();
            return null;
          });
        }, 0);
      } else {
        audio.playDialogueTick();
      }
      return next;
    });
  }, []);

  // Build interactables list for First-Person crosshair look-at detection
  const interactables = useMemo(() => {
    const list = [];
    if (phase === 'explore') {
      CHARACTERS.forEach((c) => {
        list.push({
          id: c.id,
          label: `Ngobrol dengan ${c.name}`,
          lookPos: [c.position[0], c.activity === 'tea_sit' ? 1.2 : 1.4, c.position[2]],
          maxDist: 3.25,
          type: 'npc',
          data: c,
        });
      });
      list.push({
        id: 'mading',
        label: 'Periksa Papan Mading',
        lookPos: [-0.15, 1.8, -4.55],
        maxDist: 3.3,
        type: 'mading',
      });
    }
    if (phase === 'seek_archive') {
      list.push({
        id: 'arsip1998',
        label: 'Periksa Map Segel Hitam (Arsip 1998)',
        lookPos: [4.55, 1.3, -3.65],
        maxDist: 3.5,
        type: 'archive',
      });
    }
    return list;
  }, [phase]);

  // Trigger Dimas arrival & expedition debate
  const triggerDimasArrival = useCallback(() => {
    setPhase('meeting');
    setDimasPresent(true);
    setTargetObj(null);
    setInteractingCharId('dimas');
    audio.playWarning();

    startDialogue(
      [
        {
          speaker: 'Dimas',
          role: 'Ambisius • Baru Masuk Pintu',
          color: '#e06655',
          text: 'Woy semuanya! Kumpul bentar ke meja tengah! Gue baru bawa ide gila buat ekspedisi akhir pekan ini!',
        },
        {
          speaker: 'Pepe',
          role: 'Pencair Suasana',
          color: '#f2b149',
          text: 'Waduh, kalau Dimas udah bilang "ide gila", biasanya dompet sama lutut kita yang jadi korban nih.',
        },
        {
          speaker: 'Dimas',
          role: 'Ambisius',
          color: '#e06655',
          text: 'Serius! Gue baru nemu info soal Gunung Watu Lintang. Jalurnya sepi, jarang ada yang berani naik karena katanya angker banget. Kalau organisasi kita sukses ke sana, nama angkatan kita langsung naik!',
        },
        {
          speaker: 'Salsa',
          role: 'Divisi Media Sosial',
          color: '#c97ce0',
          text: 'Eh jujur... kalau kita dokumentasiin pendakian gunung berkabut yang jarang dijamah gitu, kontennya pasti rame banget sih!',
        },
        {
          speaker: 'Nadia',
          role: 'Wakil Ketua',
          color: '#d96f8f',
          text: 'Tunggu dulu, Dim. Setahu gue jalur Watu Lintang itu izinnya lagi abu-abu, dan warga lokal sana nggak sembarangan ngasih masuk.',
        },
        {
          speaker: 'Maya',
          role: 'Divisi P3K',
          color: '#6bc48c',
          text: 'Bener kata Nadia. Cuaca bulan ini juga ekstrem, kabut bisa turun tiba-tiba. Kita nggak boleh asal nekat cuma buat konten atau gengsi.',
        },
        {
          speaker: 'Ririn',
          role: 'Anggota',
          color: '#e69b86',
          text: 'Iya... aku kok ngerasa kurang enak ya dengernya. Emang harus banget ke gunung yang terkenal angker itu?',
        },
        {
          speaker: 'Regi',
          role: 'Senior Ekspedisi',
          color: '#4f9d8c',
          text: 'Tenang dulu semuanya. Gue pernah denger soal Watu Lintang. Medannya memang tricky, tapi selama gue yang pimpin jalur dan SEMUA ikut aturan ketat tanpa ada yang sok jagoan, kita masih bisa atur.',
        },
        {
          speaker: 'Dimas',
          role: 'Ambisius',
          color: '#e06655',
          text: 'Nah tuh, Bang Regi aja siap megang komando! Gimana menurut lo, Tam? Lo kan anggota baru yang pengin nunjukin kontribusi—gas nggak nih?',
          choices: [
            {
              label: '1. "Gas lah! Kapan lagi bikin ekspedisi besar biar organisasi makin dikenal."',
              onSelect: () => {
                setMoralChoice('ambisi');
                setMoralLabel('Ambisius (Terbawa dorongan Dimas & gengsi)');
                addJournal('Pilihan Tama: Mendukung penuh usul Dimas demi pembuktian diri. Nadia dan Maya terlihat cemas.');
              },
              followUp: [
                { speaker: 'Dimas', role: 'Ambisius', color: '#e06655', text: 'Nah gitu dong, Tam! Mental anak lapangan tuh harus berani kayak gini!' },
                { speaker: 'Nadia', role: 'Wakil Ketua', color: '#d96f8f', text: 'Hati-hati Tam, jangan sampai kita nyesel gara-gara keburu gengsi...' },
              ],
            },
            {
              label: '2. "Aku ikut, asal bener-bener nurut aturan keselamatan Bang Regi dan Maya."',
              onSelect: () => {
                setMoralChoice('seimbang');
                setMoralLabel('Tegas & Rasional (Mengutamakan keselamatan tim)');
                addJournal('Pilihan Tama: Setuju berangkat dengan syarat ketat mengikuti prosedur keselamatan Bang Regi.');
              },
              followUp: [
                { speaker: 'Regi', role: 'Senior Ekspedisi', color: '#4f9d8c', text: 'Bagus, Tam. Prinsip kayak gini yang gue butuhin di tim.' },
                { speaker: 'Maya', role: 'Divisi P3K', color: '#6bc48c', text: 'Oke, kalau semuanya sepakat patuh sama SOP, gue bantu siapkan medisnya.' },
              ],
            },
            {
              label: '3. "Jujur aku ragu kalau izinnya belum jelas. Sebaiknya kita cek info warga dulu."',
              onSelect: () => {
                setMoralChoice('waspada');
                setMoralLabel('Waspada & Kritis (Mempertanyakan izin dan risiko)');
                addJournal('Pilihan Tama: Mengingatkan risiko izin dan cuaca. Ririn merasa didukung, meski Dimas menyindir.');
              },
              followUp: [
                { speaker: 'Ririn', role: 'Anggota', color: '#e69b86', text: 'Makasih Tam, akhirnya ada yang sependapat sama aku...' },
                { speaker: 'Dimas', role: 'Ambisius', color: '#e06655', text: 'Santai aja kali Tam, nanti di basecamp kita izin langsung ke sesepuh desa. Jangan penakut gitu lah.' },
              ],
            },
          ],
        },
        {
          speaker: 'Regi',
          role: 'Senior Ekspedisi',
          color: '#4f9d8c',
          text: 'Oke, keputusan final: kita berangkat malam ini jam 22.30 naik mobil Elf. Sekarang semua siapin carrier masing-masing. Tama, gue cek langsung isi tas lo!',
        },
      ],
      () => {
        setPhase('packing');
      }
    );
  }, [addJournal, startDialogue]);

  // Handle First-Person interaction (E key or Mobile Interact Button)
  const handleInteract = useCallback(
    (item) => {
      if (!item) return;
      audio.playClick();

      if (item.type === 'npc') {
        const c = item.data;
        // Now the character stops their activity and turns to face Tama!
        setInteractingCharId(c.id);
        startDialogue(c.dialogues, () => {
          if (c.journalNote) addJournal(c.journalNote);
          setTalkedTo((prev) => {
            if (prev.includes(c.id)) return prev;
            const updated = [...prev, c.id];
            if (updated.length === CHARACTERS.length) {
              setTimeout(() => triggerDimasArrival(), 300);
            }
            return updated;
          });
        });
      } else if (item.type === 'mading') {
        startDialogue(
          [
            {
              speaker: 'Papan Mading',
              role: 'Informasi Sekretariat',
              color: '#d6a460',
              text: 'Tertempel jadwal piket, foto ekspedisi lama, dan satu kliping koran menguning: "Jalur Pendakian Gunung Watu Lintang Sering Ditutup Akibat Kabut Pekat (1998)."',
            },
          ],
          () => {
            addJournal('Kliping Mading: Gunung Watu Lintang sering diselimuti kabut pekat dan beberapa kali ditutup sejak 1998.');
          }
        );
      } else if (item.type === 'archive') {
        setHorrorMode(true);
        setFlashlightOn(true);
        audio.playHorrorSting();
        setTimeout(() => audio.startHorrorAmbience(), 350);

        startDialogue(
          [
            {
              speaker: 'Tama',
              role: 'Batin',
              color: '#6da3b8',
              text: '(Begitu jemariku menyentuh map berlakban hitam bertuliskan "1998", lampu sekretariat tiba-tiba meredup dan berkedip... hawa dingin serta kabut seolah merembes masuk ke ruangan...)',
            },
          ],
          () => {
            setPhase('flashback_modal');
          }
        );
      }
    },
    [addJournal, startDialogue, triggerDimasArrival]
  );

  // Global keyboard shortcuts (F flashlight, J journal, Space/Enter dialogue)
  useEffect(() => {
    const onKeyDown = (e) => {
      const k = e.key.toLowerCase();

      if (activeDialogue && !activeDialogue.choices) {
        if (k === ' ' || k === 'enter') {
          e.preventDefault();
          advanceDialogue();
        }
        return;
      }

      if (phase === 'explore' || phase === 'seek_archive') {
        if (k === 'f' && !journalOpen) {
          audio.init();
          audio.playFlashlightClick();
          setFlashlightOn((v) => !v);
        } else if (k === 'j') {
          audio.playClick();
          setJournalOpen((v) => !v);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeDialogue, advanceDialogue, journalOpen, phase]);

  // Packing item click
  const togglePackingItem = (item) => {
    setSelectedItems((prev) => {
      let next;
      if (prev.includes(item.id)) {
        next = prev.filter((id) => id !== item.id);
        audio.playClick();
        setEduFeedback({
          type: 'neutral',
          text: `Dikeluarkan: ${item.name}. Silakan pilih perlengkapan pengganti.`,
        });
      } else {
        if (prev.length >= 6) {
          audio.playWarning();
          setEduFeedback({
            type: 'bad',
            text: 'Ransel Penuh! Keluarkan salah satu barang terlebih dahulu sebelum menambah barang lain.',
          });
          return prev;
        }
        next = [...prev, item.id];
        if (item.good) {
          audio.playSuccess();
          setEduFeedback({ type: 'good', text: `${item.name}: ${item.edu}` });
        } else {
          audio.playWarning();
          setEduFeedback({ type: 'bad', text: `${item.name}: ${item.edu}` });
        }
      }

      const goodCount = next.filter((id) => PACKING_ITEMS.find((p) => p.id === id)?.good).length;
      setReadinessScore(Math.round((goodCount / 6) * 100));
      return next;
    });
  };

  const finishPacking = () => {
    audio.playSuccess();
    const evalMsg =
      readinessScore === 100
        ? 'Sempurna! Semua alat keselamatan utama masuk ke ranselmu.'
        : readinessScore >= 67
          ? 'Cukup siap, tapi masih ada barang kurang tepat yang bisa menghambat di gunung.'
          : 'Berbahaya! Banyak alat survival penting yang tertinggal demi barang yang tidak perlu.';

    addJournal(`Persiapan Packing: Kesiapan ${readinessScore}%. ${evalMsg}`);

    setPhase('seek_archive');
    startDialogue([
      {
        speaker: 'Regi',
        role: 'Senior Ekspedisi',
        color: '#4f9d8c',
        text: `Kesiapan ransel lo ${readinessScore}%. ${evalMsg}`,
      },
      {
        speaker: 'Aldi',
        role: 'Tim Arsip & Kamera',
        color: '#6e8fc7',
        text: 'Tam, mumpung mobil Elf masih setengah jam lagi, tolong samperin Rak Arsip di pojok kanan belakang dong! Map tahun 1998 yang disegel lakban hitam tadi jatuh kebuka sendiri...',
      },
    ]);
  };

  const inspectClue = (clueKey) => {
    setCluesInspected((prev) => (prev.includes(clueKey) ? prev : [...prev, clueKey]));
    if (clueKey === 'photo') {
      audio.playHorrorSting();
      setClueDetail(
        'SUDUT FOTO BURAM (1998): Di antara pepohonan berkabut di kanan belakang, ada siluet sosok keempat berdiri membelakangi kamera—padahal di catatan tertulis hanya 3 orang yang tersisa di Pos 3...'
      );
      addJournal('Arsip 1998 (Foto): Terlihat siluet misterius keempat di tengah kabut Pos 3 Gunung Watu Lintang.', true);
    } else {
      audio.playHeartbeat();
      setClueDetail(
        'BALIK KERTAS CATATAN: Coretan tangan gemetar: "Kami tidak tersesat karena setan... kami meninggalkan Bagas di belakang karena dia kelelahan dan ketua tidak mau turun. Lalu malamnya, seseorang terus mengetuk tenda kami sambil memanggil nama kami satu per satu..."'
      );
      addJournal('Arsip 1998 (Tragedi Nyata): Tim 1998 meninggalkan rekan yang kelelahan akibat ego senioritas. Sejak itu muncul suara panggilan di kabut.', true);
    }
  };

  const finishFlashback = () => {
    audio.playHorrorSting();
    setPhase('seek_archive');
    startDialogue(
      [
        {
          speaker: 'Bisikan di Telinga',
          role: '???',
          color: '#c84b4b',
          text: '"...Tama... jangan pisah dari mereka saat kabut turun..."',
        },
        {
          speaker: 'Aldi',
          role: 'Tim Arsip & Kamera',
          color: '#6e8fc7',
          text: 'TAM! Woy, Tama! Lo kok mematung sambil megang map itu, muka lo pucat banget?! Mobil Elf udah sampai di gerbang kampus, ayo!',
        },
        {
          speaker: 'Tama',
          role: 'Karakter Utama',
          color: '#e59a4c',
          text: 'Eh—iya Di, nggak apa-apa... cuma mendadak dingin banget. Ayo nyusul yang lain.',
        },
      ],
      () => {
        setPhase('outro');
      }
    );
  };

  const handleStartGame = () => {
    audio.init();
    audio.playClick();
    audio.startCampusAmbience();
    setPhase('explore');
    startDialogue([
      {
        speaker: 'Tama',
        role: 'Karakter Utama (Sudut Pandang Pertama)',
        color: '#e59a4c',
        text: 'Sore yang santai di Ruang Sekretariat. Teman-teman lagi sibuk sama aktivitas masing-masing—Pepe lagi gitaran, Bang Regi cek peta, Salsa ngevlog, Nadia ngecek mading... coba aku samperin mereka satu-satu.',
      },
    ]);
  };

  const handleChoiceSelect = (choice) => {
    audio.playClick();
    if (choice.onSelect) choice.onSelect();
    setDialogueQueue((prev) => {
      const rest = prev.slice(1);
      return [...(choice.followUp || []), ...rest];
    });
  };

  const toggleFlashlight = useCallback(() => {
    audio.init();
    audio.playFlashlightClick();
    setFlashlightOn((v) => !v);
  }, []);

  const objectiveText =
    phase === 'explore'
      ? talkedTo.length >= 3
        ? `Teman disapa: ${talkedTo.length}/7 — Bisa lanjut atau sapa sisanya`
        : `Sapa minimal 3 teman (${talkedTo.length}/7) atau periksa Mading`
      : phase === 'meeting'
        ? 'Adegan: Dimas membawa ide ekspedisi Gunung Watu Lintang'
        : phase === 'packing'
          ? 'Edukasi Survival: Pilih 6 perlengkapan carrier Tama'
          : phase === 'seek_archive'
            ? 'Hampiri Rak Arsip pojok kanan belakang & periksa Map 1998'
            : phase === 'flashback_modal'
              ? 'Kilas Masa Lalu 1998: Periksa 2 petunjuk arsip'
              : 'Bab 1 Selesai';

  return (
    <div className={`app-shell ${horrorMode ? 'mode-horror' : ''}`}>
      {/* 3D First-Person Viewport */}
      <div id="fps-lock-surface" className="viewport-3d">
        <Canvas
          shadows="percentage"
          dpr={[1, 2]}
          camera={{ fov: 65, near: 0.1, far: 45 }}
          gl={{
            antialias: true,
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: horrorMode ? 0.72 : 1.05,
          }}
        >
          <color attach="background" args={[horrorMode ? '#081016' : '#241c16']} />

          <SecretariatRoom
            horrorMode={horrorMode}
            archiveReady={phase === 'seek_archive'}
            activeTargetId={targetObj?.id}
          />

          {CHARACTERS.map((c) => (
            <BlockyCharacter
              key={c.id}
              character={c}
              talked={talkedTo.includes(c.id)}
              isTarget={targetObj?.id === c.id}
              isInteracting={interactingCharId === c.id}
              isSpeaking={activeSpeakerId === c.id}
              horrorMode={horrorMode}
            />
          ))}

          {dimasPresent && (
            <BlockyCharacter
              character={DIMAS_CHARACTER}
              talked={false}
              isTarget={false}
              isInteracting={interactingCharId === 'dimas'}
              isSpeaking={activeSpeakerId === 'dimas'}
              horrorMode={horrorMode}
            />
          )}

          <FirstPersonController
            enabled={fpsEnabled}
            isMobileMode={isMobileMode}
            mobileInputRef={mobileInputRef}
            horrorMode={horrorMode}
            flashlightOn={flashlightOn}
            interactables={interactables}
            onTargetChange={setTargetObj}
            onLockChange={setIsLocked}
            onInteract={handleInteract}
          />
        </Canvas>
      </div>

      {/* Atmospheric Film Vignette */}
      <div className="vignette" />

      {/* Top HUD */}
      {phase !== 'title' && (
        <header className="hud">
          <div className="hud-left">
            <span className="badge">BAB 1 • 3D</span>
            <span className="loc">
              {horrorMode ? 'ARSIP 1998' : 'Ruang Sekretariat'}
            </span>
          </div>
          <div className="hud-center">{objectiveText}</div>
          <div className="hud-right">
            {phase === 'explore' && talkedTo.length >= 3 && !activeDialogue && (
              <button className="hud-btn accent" onClick={triggerDimasArrival}>
                Lanjut: Dimas Datang →
              </button>
            )}
            <button
              className="hud-btn"
              title="Toggle Kontrol Sentuh Mobile (Analog)"
              onClick={() => {
                audio.playClick();
                setIsMobileMode((v) => !v);
              }}
            >
              {isMobileMode ? '📱 Analog: ON' : '🖥️ PC Mode'}
            </button>
            {!isMobileMode && (
              <>
                <button className="hud-btn" onClick={toggleFlashlight}>
                  🔦 [F]: {flashlightOn ? 'ON' : 'OFF'}
                </button>
                <button
                  className="hud-btn"
                  onClick={() => {
                    audio.playClick();
                    setJournalOpen(true);
                  }}
                >
                  📓 Jurnal ({journal.length})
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

      {/* Center First-Person Crosshair & Interact Prompt */}
      {fpsEnabled && (
        <>
          <div className={`crosshair ${targetObj ? 'active' : ''}`} />
          {targetObj && (
            <div className="interact-banner">
              {isMobileMode ? (
                <>Tekan tombol <strong>Interaksi</strong> — {targetObj.label}</>
              ) : (
                <>Tekan <strong>[E]</strong> — {targetObj.label}</>
              )}
            </div>
          )}

          {!isMobileMode && !isLocked && (
            <div className="lock-banner">
              <strong>Klik area 3D</strong> untuk melihat sekeliling •{' '}
              <strong>WASD</strong> Jalan • <strong>E</strong> Interaksi • <strong>F</strong> Senter •{' '}
              <strong>ESC</strong> Bebaskan Kursor
            </div>
          )}

          {/* Mobile Touch Controls (Analog + Swipe Look + Action Buttons) */}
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
            <p className="eyebrow">PROTOTIPE 3D FIRST-PERSON • REACT + THREE.JS</p>
            <h1>KABUT DI PUNCAK SELATAN</h1>
            <p className="subtitle">Bab 1: Rencana di Ruang Sekretariat</p>
            <p className="desc">
              Rasakan langsung dari sudut pandang mata pertama <strong>Tama</strong>. Jalan keliling
              Ruang Sekretariat kampus yang hidup—lihat teman-teman dengan aktivitas masing-masing,
              samperin untuk ngobrol, siapkan carrier, dan ungkap arsip misterius tahun 1998.
            </p>
            <div className="controls-box">
              {isMobileMode ? (
                <>
                  <span><strong>Analog Kiri</strong> Berjalan</span>
                  <span><strong>Geser Kanan</strong> Lihat Sekeliling</span>
                  <span><strong>Tombol 💬</strong> Interaksi</span>
                  <span><strong>🔦</strong> Senter</span>
                </>
              ) : (
                <>
                  <span><strong>Mouse</strong> Lihat Sekeliling</span>
                  <span><strong>WASD</strong> Berjalan</span>
                  <span><strong>E</strong> Interaksi</span>
                  <span><strong>F</strong> Senter</span>
                  <span><strong>ESC</strong> Kursor UI</span>
                </>
              )}
            </div>
            <button className="btn-primary" onClick={handleStartGame}>
              Masuk ke Ruang Sekretariat 3D
            </button>
          </div>
        </div>
      )}

      {/* DIALOGUE OVERLAY */}
      {activeDialogue && (
        <div className="dialogue-box">
          <div className="dlg-avatar" style={{ background: activeDialogue.color || '#e59a4c' }}>
            {activeDialogue.speaker.slice(0, 2).toUpperCase()}
          </div>
          <div className="dlg-body">
            <div className="dlg-top">
              <span className="dlg-speaker">{activeDialogue.speaker}</span>
              <span className="dlg-role">{activeDialogue.role}</span>
            </div>
            <p className="dlg-text">{activeDialogue.text}</p>

            {activeDialogue.choices ? (
              <div className="dlg-choices">
                {activeDialogue.choices.map((ch, idx) => (
                  <button
                    key={idx}
                    className="choice-btn"
                    onClick={() => handleChoiceSelect(ch)}
                  >
                    {ch.label}
                  </button>
                ))}
              </div>
            ) : (
              <div className="dlg-footer">
                <span className="dlg-hint">
                  {isMobileMode ? 'Ketuk Lanjut' : <>Tekan <strong>Spasi / Enter</strong> atau klik Lanjut</>}
                </span>
                <button className="btn-small" onClick={advanceDialogue}>
                  Lanjut ▸
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* PACKING MINI-GAME OVERLAY */}
      {phase === 'packing' && (
        <div className="overlay-center">
          <div className="card panel-card">
            <div className="panel-header">
              <div>
                <p className="eyebrow">PERSIAPAN EKSPEDISI • EDUKASI SURVIVAL</p>
                <h2>Packing Carrier Tama</h2>
                <p className="desc-sm">
                  Pilih tepat <strong>6 perlengkapan</strong> paling penting untuk mendaki Gunung Watu Lintang.
                </p>
              </div>
              <div className="stats-row">
                <div className="stat-pill">
                  <small>Slot</small>
                  <strong>{selectedItems.length} / 6</strong>
                </div>
                <div className="stat-pill">
                  <small>Kesiapan</small>
                  <strong>{readinessScore}%</strong>
                </div>
              </div>
            </div>

            <div className="packing-grid">
              {PACKING_ITEMS.map((item) => {
                const isSel = selectedItems.includes(item.id);
                return (
                  <button
                    key={item.id}
                    className={`pack-item ${isSel ? (item.good ? 'sel-good' : 'sel-bad') : ''}`}
                    onClick={() => togglePackingItem(item)}
                  >
                    <span className="pack-icon">{item.icon}</span>
                    <span className="pack-name">{item.name}</span>
                    <span className="pack-tag">{item.tag}</span>
                  </button>
                );
              })}
            </div>

            <div className={`edu-box ${eduFeedback.type}`}>{eduFeedback.text}</div>

            <div className="panel-actions">
              <button
                className="btn-primary"
                disabled={selectedItems.length !== 6}
                onClick={finishPacking}
              >
                {selectedItems.length === 6
                  ? 'Selesai Packing & Lanjut'
                  : `Pilih ${6 - selectedItems.length} barang lagi`}
              </button>
            </div>
          </div>
        </div>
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
                  melarang kami naik lewat jalur timur, tapi ketua rombongan bersikeras demi nama besar angkatan..."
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
                  ? 'Periksa Kedua Petunjuk Dulu...'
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
            <h2>Menuju Basecamp Gunung Watu Lintang</h2>
            <p className="desc">
              Sembilan mahasiswa—<strong>Tama, Regi, Pepe, Dimas, Aldi, Nadia, Salsa, Ririn, dan Maya</strong>—meninggalkan
              hangatnya kampus menuju kaki <strong>Gunung Watu Lintang</strong>. Candaan Pepe perlahan meredup saat
              lampu jalan menghilang, sinyal HP lenyap, dan kabut dingin mulai turun menyelimuti kaca mobil Elf.
            </p>
            <p className="warning-quote" style={{ marginBottom: 18 }}>
              Lampu sorot mobil menyorot papan kayu tua berlumut: "BATAS DESA — GUNUNG WATU LINTANG. TAMU WAJIB LAPOR."
            </p>

            <div className="summary-grid">
              <div className="summary-item">
                <h4>Sikap Sosial Tama</h4>
                <p>{moralLabel || 'Netral'}</p>
              </div>
              <div className="summary-item">
                <h4>Kesiapan Survival</h4>
                <p><strong>{readinessScore}%</strong></p>
              </div>
              <div className="summary-item">
                <h4>Arsip 1998</h4>
                <p>Tragedi Bagas di Pos 3 akibat ego senioritas &amp; peringatan kabut.</p>
              </div>
            </div>

            <div className="panel-actions" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}>
              <span className="next-ch">Bersambung ke <strong>Bab 2: Basecamp Warga &amp; Hutan 3D</strong></span>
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
              <h3>📓 Jurnal Lapangan Tama</h3>
              <button className="btn-small" onClick={() => setJournalOpen(false)}>
                Tutup ✕
              </button>
            </div>
            <div className="journal-list">
              {journal.length === 0 ? (
                <p className="desc-sm">Belum ada catatan. Ajak ngobrol teman-teman di Ruang Sekretariat.</p>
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
