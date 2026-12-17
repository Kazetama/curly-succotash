import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

function BaseMat({ simple, roughness = 0.88, metalness = 0.05, ...props }) {
  if (simple) return <meshLambertMaterial {...props} />;
  return <meshStandardMaterial roughness={roughness} metalness={metalness} {...props} />;
}

// Shared ultra-low-poly geometries (fast on Intel HD)
const TRUNK = new THREE.CylinderGeometry(0.11, 0.17, 1.4, 5);
const CONE_L = new THREE.ConeGeometry(1.25, 3.0, 5);
const CONE_H = new THREE.ConeGeometry(0.86, 2.4, 5);
const ROCK = new THREE.DodecahedronGeometry(0.42, 0);

const BORDER_TREES = [
  [-6.8, 10.5, 1.2], [-7.4, 6.8, 1.3], [-7.2, -3.5, 1.25], [-6.6, -7.2, 1.35],
  [-4.6, -10.8, 1.25], [-2.8, -11.4, 1.1], [2.9, -11.2, 1.15], [4.8, -10.6, 1.3],
  [6.4, -7.5, 1.3], [6.8, -4.0, 1.2], [6.5, -0.5, 1.25], [6.9, 3.2, 1.35],
  [6.6, 6.8, 1.2], [6.9, 10.4, 1.28], [-3.8, -15.5, 1.4], [3.6, -15.8, 1.45],
  [-1.9, -18.5, 1.3], [2.1, -18.2, 1.35],
];

const MIST_LIST = [
  { x: 0.0, y: 1.0, z: -12.8, w: 12, h: 2.8, s: 0.16, o: 0.22 },
  { x: -1.8, y: 1.1, z: -6.2, w: 10, h: 2.3, s: -0.14, o: 0.15 },
  { x: 2.0, y: 0.9, z: 3.5, w: 10, h: 2.1, s: 0.12, o: 0.14 },
  { x: -0.5, y: 1.0, z: 10.8, w: 11, h: 2.4, s: -0.1, o: 0.16 },
  { x: 1.2, y: 1.6, z: -16.5, w: 15, h: 3.4, s: 0.11, o: 0.2 },
  { x: 0.2, y: 0.8, z: -1.5, w: 9, h: 1.9, s: 0.15, o: 0.13 },
];

function createBoardTexture(title, line1, line2, accent = '#e09a5c') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#2e2319';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#17110c';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 248, 120);
  ctx.fillStyle = accent;
  ctx.font = 'bold 26px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(title, 128, 44);
  ctx.fillStyle = '#eae1d3';
  ctx.font = 'bold 17px monospace';
  ctx.fillText(line1, 128, 76);
  ctx.fillStyle = '#9eaab0';
  ctx.font = '13px monospace';
  ctx.fillText(line2, 128, 102);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createMistTex() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 32, 6, 64, 32, 62);
  g.addColorStop(0, 'rgba(170, 200, 215, 0.85)');
  g.addColorStop(0.55, 'rgba(110, 145, 165, 0.3)');
  g.addColorStop(1, 'rgba(6, 12, 16, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function DarkEntity({ position, eyes = false, scale = 1, jitter = false, entityRef }) {
  const localRef = useRef();
  const ref = entityRef || localRef;
  useFrame(({ clock }) => {
    if (!jitter || !ref.current) return;
    const t = clock.getElapsedTime();
    ref.current.rotation.z = Math.sin(t * 48) * 0.045;
    ref.current.position.x = position[0] + Math.sin(t * 62) * 0.03;
  });

  return (
    <group ref={ref} position={position} scale={scale}>
      <mesh position={[-0.12, 0.42, 0]}>
        <boxGeometry args={[0.14, 0.84, 0.16]} />
        <meshBasicMaterial color="#030507" />
      </mesh>
      <mesh position={[0.12, 0.42, 0]}>
        <boxGeometry args={[0.14, 0.84, 0.16]} />
        <meshBasicMaterial color="#030507" />
      </mesh>
      <mesh position={[0, 1.12, 0]}>
        <boxGeometry args={[0.44, 0.64, 0.24]} />
        <meshBasicMaterial color="#030507" />
      </mesh>
      <mesh position={[0, 1.62, 0]}>
        <boxGeometry args={[0.32, 0.34, 0.32]} />
        <meshBasicMaterial color="#030507" />
      </mesh>
      {eyes && (
        <>
          <mesh position={[-0.075, 1.64, -0.17]}>
            <boxGeometry args={[0.045, 0.024, 0.01]} />
            <meshBasicMaterial color="#e8f6ff" />
          </mesh>
          <mesh position={[0.075, 1.64, -0.17]}>
            <boxGeometry args={[0.045, 0.024, 0.01]} />
            <meshBasicMaterial color="#e8f6ff" />
          </mesh>
          {/* Also visible from +Z if rotated */}
          <mesh position={[-0.075, 1.64, 0.17]}>
            <boxGeometry args={[0.045, 0.024, 0.01]} />
            <meshBasicMaterial color="#e8f6ff" />
          </mesh>
          <mesh position={[0.075, 1.64, 0.17]}>
            <boxGeometry args={[0.045, 0.024, 0.01]} />
            <meshBasicMaterial color="#e8f6ff" />
          </mesh>
        </>
      )}
    </group>
  );
}

/**
 * Bab 2: Basecamp Pak Maman, Batas Desa, & Gapura Bambu Jalur Timur.
 * Optimized for low-end GPUs with shared low-poly geometry & minimal lights.
 */
export default function Chapter2BasecampScene({
  tensionLevel = 0,
  searchActive = false,
  collectedItems = [],
  lanternOff = false,
  lanternDimmed = false,
  windowLightOff = false,
  windowShadow = false,
  forestScareActive = false,
  lookBackScare = false,
  gateReady = false,
  gateUnlocked = false,
  tenthShadow = false,
  truckLeaving = false,
  activeTargetId,
  flickerPulse = 0,
  quality,
}) {
  const simple = quality?.simpleMaterials ?? true;
  const isLow = quality?.id === 'low';

  const borderTex = useMemo(
    () => createBoardTexture('BATAS DESA', 'GUNUNG WATU LINTANG', 'TAMU WAJIB LAPOR'),
    []
  );
  const gateTex = useMemo(
    () => createBoardTexture('JALUR TIMUR', 'DILARANG NAIK MALAM', 'POS 1 → POS 3', '#d9534f'),
    []
  );
  const mistTex = useMemo(() => createMistTex(), []);

  useEffect(() => {
    return () => {
      borderTex.dispose();
      gateTex.dispose();
      mistTex.dispose();
    };
  }, [borderTex, gateTex, mistTex]);

  const lanternLightRef = useRef();
  const lanternBulbRef = useRef();
  const glintRefs = useRef([]);
  const mistRefs = useRef([]);
  const dartRef = useRef();
  const tenthRef = useRef();
  const truckTailRef = useRef();
  const flickerEndRef = useRef(0);

  useEffect(() => {
    if (flickerPulse > 0) {
      flickerEndRef.current = performance.now() + 700;
    }
  }, [flickerPulse]);

  useEffect(() => {
    if (forestScareActive && dartRef.current) {
      dartRef.current.position.set(3.8, 0, -1.5);
    }
  }, [forestScareActive]);

  useEffect(() => {
    if (tenthShadow && tenthRef.current) {
      tenthRef.current.position.set(0.1, 0, -9.8);
    }
  }, [tenthShadow]);

  const has = (id) => collectedItems.includes(id);
  const fogDensity = 0.095 + Math.min(4, tensionLevel) * 0.015 + (lanternOff ? 0.035 : 0);

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = clock.getElapsedTime();

    // Swinging / flickering veranda lantern
    if (lanternLightRef.current) {
      const inPulse = performance.now() < flickerEndRef.current;
      let val = lanternOff ? 0 : lanternDimmed ? 1.45 : 3.2;
      if (!lanternOff) {
        val += Math.sin(t * 9.5) * 0.35 + Math.sin(t * 21) * 0.15;
        if (inPulse) val = Math.sin(t * 60) > 0.2 ? 3.5 : 0.1;
      }
      lanternLightRef.current.intensity = Math.max(0, val);
      if (lanternBulbRef.current) {
        lanternBulbRef.current.color.set(val < 0.25 ? '#261e16' : '#ffbf69');
      }
    }

    // Pulsing discovery glints on 4 items
    if (searchActive) {
      const p = 0.85 + Math.sin(t * 4.4) * 0.22;
      for (let i = 0; i < glintRefs.current.length; i++) {
        if (glintRefs.current[i]) glintRefs.current[i].scale.set(p, p, 1);
      }
    }

    // Drifting fog ribbons
    for (let i = 0; i < mistRefs.current.length; i++) {
      const m = mistRefs.current[i];
      const cfg = MIST_LIST[i];
      if (m && cfg) m.position.x = cfg.x + Math.sin(t * cfg.s + i) * 1.9;
    }

    // Forest silhouette darting rapidly behind right trees
    if (forestScareActive && dartRef.current) {
      dartRef.current.position.x += dt * 4.8;
    }

    // 10th shadow slowly walking into the dark forest beyond gate
    if (tenthShadow && tenthRef.current) {
      tenthRef.current.position.z -= dt * 1.1;
    }

    // Retreating red truck taillights fading southward
    if (truckLeaving && truckTailRef.current) {
      truckTailRef.current.position.z += dt * 4.2;
    }
  });

  return (
    <group>
      <fogExp2 attach="fog" args={['#060d12', fogDensity]} />

      {/* Cold eerie moonlight (no shadow maps) */}
      <hemisphereLight args={['#385c73', '#05080b', simple ? (lanternOff ? 0.25 : 0.48) : (lanternOff ? 0.2 : 0.38)]} />
      <directionalLight position={[6, 12, -14]} intensity={lanternOff ? 0.25 : 0.55} color="#7aa8c4" />

      {/* Hanging Veranda Lantern Light */}
      <pointLight
        ref={lanternLightRef}
        position={[-2.5, 2.25, 1.15]}
        intensity={lanternOff ? 0 : 3.2}
        distance={9.5}
        decay={1.65}
        color="#ff9f45"
      />

      {/* Gate subtle red warning glow when all 4 items found */}
      {gateReady && !gateUnlocked && (
        <pointLight position={[0, 1.5, -9.8]} intensity={1.6} distance={4.8} color="#d94b4b" />
      )}

      {/* Pale Moon */}
      <group position={[6.5, 14.5, -34]}>
        <mesh>
          <circleGeometry args={[1.5, 14]} />
          <meshBasicMaterial color="#d2e7f2" fog={false} />
        </mesh>
      </group>

      {/* Ground & Muddy Forest Trail */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -2]}>
        <planeGeometry args={[48, 56]} />
        <BaseMat simple={simple} color="#0f1719" />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, -2]}>
        <planeGeometry args={[3.4, 46]} />
        <BaseMat simple={simple} color="#1b1c19" />
      </mesh>

      {/* Retreating Truck Taillights (on Bab 2 arrival) */}
      {truckLeaving && (
        <group ref={truckTailRef} position={[0, 0.9, 14.8]}>
          <mesh position={[-0.85, 0, 0]}>
            <boxGeometry args={[0.3, 0.14, 0.05]} />
            <meshBasicMaterial color="#e0312b" />
          </mesh>
          <mesh position={[0.85, 0, 0]}>
            <boxGeometry args={[0.3, 0.14, 0.05]} />
            <meshBasicMaterial color="#e0312b" />
          </mesh>
        </group>
      )}

      {/* ==================== ZONE A: BATAS DESA & CRATE ==================== */}
      <group position={[-2.1, 0, 9.0]} rotation={[0, 0.25, -0.04]}>
        <mesh position={[0, 0.95, 0]}>
          <boxGeometry args={[0.12, 1.9, 0.12]} />
          <BaseMat simple={simple} color="#2a1f16" />
        </mesh>
        <mesh position={[0, 1.52, 0.06]}>
          <boxGeometry args={[1.38, 0.68, 0.06]} />
          <BaseMat simple={simple} color="#36281d" />
        </mesh>
        <mesh position={[0, 1.52, 0.095]}>
          <planeGeometry args={[1.3, 0.6]} />
          <BaseMat simple={simple} map={borderTex} />
        </mesh>
      </group>

      {/* Supply crate near border (holds Item 3: Tali Penanda Merah) */}
      <mesh position={[2.65, 0.18, 8.6]} rotation={[0, -0.18, 0]}>
        <boxGeometry args={[0.62, 0.36, 0.54]} />
        <BaseMat simple={simple} color="#4d3724" />
      </mesh>

      {/* ==================== ZONE B: PONDOK KAYU PAK MAMAN ==================== */}
      <group>
        {/* Raised Wooden Veranda */}
        <mesh position={[-4.2, 0.14, 1.1]}>
          <boxGeometry args={[3.3, 0.28, 5.8]} />
          <BaseMat simple={simple} color="#332317" />
        </mesh>
        {/* Cabin Body */}
        <mesh position={[-4.5, 1.55, 0.9]}>
          <boxGeometry args={[2.7, 2.55, 5.2]} />
          <BaseMat simple={simple} color="#2b1e14" />
        </mesh>
        {/* Slanted Corrugated Roof */}
        <mesh position={[-4.1, 2.98, 1.1]} rotation={[0, 0, -0.16]}>
          <boxGeometry args={[4.15, 0.12, 6.4]} />
          <BaseMat simple={simple} color="#22272c" />
        </mesh>
        {/* Veranda Front Support Posts */}
        {[-1.6, 1.15, 3.8].map((z, i) => (
          <mesh key={i} position={[-2.68, 1.48, z]}>
            <boxGeometry args={[0.12, 2.45, 0.12]} />
            <BaseMat simple={simple} color="#24180f" />
          </mesh>
        ))}
        {/* Wooden Door */}
        <mesh position={[-3.13, 1.32, -0.05]}>
          <boxGeometry args={[0.08, 2.05, 0.98]} />
          <BaseMat simple={simple} color="#1f140c" />
        </mesh>
        {/* Glowing / Dark Cabin Window */}
        <mesh position={[-3.13, 1.62, 1.15]} rotation={[0, Math.PI / 2, 0]}>
          <planeGeometry args={[0.92, 0.84]} />
          <meshBasicMaterial color={windowLightOff ? '#080e13' : '#b86d2c'} />
        </mesh>
        {/* Eerie Silhouette Inside Window */}
        {windowShadow && (
          <mesh position={[-3.1, 1.52, 1.15]} rotation={[0, Math.PI / 2, 0]}>
            <planeGeometry args={[0.36, 0.62]} />
            <meshBasicMaterial color="#040608" />
          </mesh>
        )}
        {/* Hanging Lantern Fixture */}
        <mesh position={[-2.52, 2.38, 1.15]}>
          <cylinderGeometry args={[0.09, 0.11, 0.24, 6]} />
          <meshBasicMaterial ref={lanternBulbRef} color="#ffbf69" />
        </mesh>
        {/* Wooden Veranda Bench (holds Item 1: Buku Tamu 1998) */}
        <mesh position={[-2.28, 0.24, 2.55]}>
          <boxGeometry args={[0.52, 0.48, 1.35]} />
          <BaseMat simple={simple} color="#3d2a1b" />
        </mesh>
        {/* Small key hook post beside door (holds Item 4: Kunci Gapura) */}
        <mesh position={[-2.62, 1.08, -0.65]}>
          <boxGeometry args={[0.14, 0.14, 0.14]} />
          <BaseMat simple={simple} color="#1d140d" />
        </mesh>
      </group>

      {/* East Side: Bamboo Kentongan Post (holds Item 2: Pita B.98) */}
      <group position={[3.08, 0, 2.2]}>
        <mesh position={[0, 1.05, -0.25]}>
          <boxGeometry args={[0.1, 2.1, 0.1]} />
          <BaseMat simple={simple} color="#2d2015" />
        </mesh>
        <mesh position={[0, 1.05, 0.25]}>
          <boxGeometry args={[0.1, 2.1, 0.1]} />
          <BaseMat simple={simple} color="#2d2015" />
        </mesh>
        <mesh position={[0, 2.08, 0]}>
          <boxGeometry args={[0.14, 0.1, 0.72]} />
          <BaseMat simple={simple} color="#241910" />
        </mesh>
        {/* Hanging bamboo kentongan */}
        <mesh position={[0, 1.45, 0]}>
          <cylinderGeometry args={[0.09, 0.09, 0.78, 7]} />
          <BaseMat simple={simple} color="#6b5636" />
        </mesh>
      </group>

      {/* ==================== ZONE C: GAPURA BAMBU & GERBANG HUTAN ==================== */}
      <group position={[0, 0, -10.5]}>
        <mesh position={[-1.65, 1.55, 0]}>
          <cylinderGeometry args={[0.12, 0.15, 3.1, 6]} />
          <BaseMat simple={simple} color="#3a2f20" />
        </mesh>
        <mesh position={[1.65, 1.55, 0]}>
          <cylinderGeometry args={[0.12, 0.15, 3.1, 6]} />
          <BaseMat simple={simple} color="#3a2f20" />
        </mesh>
        <mesh position={[0, 2.95, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.11, 0.11, 3.9, 6]} />
          <BaseMat simple={simple} color="#342a1c" />
        </mesh>
        {/* Warning Sign on Arch */}
        <mesh position={[0, 2.95, 0.14]}>
          <boxGeometry args={[1.65, 0.72, 0.06]} />
          <BaseMat simple={simple} color="#2b2016" />
        </mesh>
        <mesh position={[0, 2.95, 0.175]}>
          <planeGeometry args={[1.55, 0.64]} />
          <BaseMat simple={simple} map={gateTex} />
        </mesh>

        {/* Locked Chain & Wooden Barrier Bar (removed once unlocked!) */}
        {!gateUnlocked && (
          <group position={[0, 1.18, 0.05]}>
            <mesh>
              <boxGeometry args={[3.35, 0.11, 0.1]} />
              <BaseMat simple={simple} color="#403121" />
            </mesh>
            {/* Iron Padlock */}
            <mesh position={[0, 0, 0.12]}>
              <boxGeometry args={[0.18, 0.22, 0.09]} />
              <BaseMat
                simple={simple}
                color="#b88e3d"
                emissive={gateReady || activeTargetId === 'gate_east' ? '#c93c36' : '#000000'}
                emissiveIntensity={gateReady || activeTargetId === 'gate_east' ? 0.7 : 0}
              />
            </mesh>
          </group>
        )}
      </group>

      {/* Pine Forest Corridor (shared low-poly geometry) */}
      {BORDER_TREES.map(([x, z, s], i) => (
        <group key={i} position={[x, 0, z]} scale={s}>
          <mesh geometry={TRUNK} position={[0, 0.7, 0]}>
            <BaseMat simple={simple} color="#17110d" />
          </mesh>
          <mesh geometry={CONE_L} position={[0, 2.15, 0]} rotation={[0, i * 0.6, 0]}>
            <BaseMat simple={simple} color="#0a181a" />
          </mesh>
          <mesh geometry={CONE_H} position={[0, 3.6, 0]} rotation={[0, i * 1.1, 0]}>
            <BaseMat simple={simple} color="#0e2123" />
          </mesh>
        </group>
      ))}

      {/* Scattered Rocks */}
      <mesh geometry={ROCK} position={[-2.9, 0.16, -6.2]} scale={[1.3, 0.7, 1.1]}>
        <BaseMat simple={simple} color="#1d2429" />
      </mesh>
      <mesh geometry={ROCK} position={[3.2, 0.15, -4.5]} scale={[1.1, 0.65, 1.0]}>
        <BaseMat simple={simple} color="#1b2226" />
      </mesh>

      {/* ==================== 4 COLLECTIBLE 3D ITEMS ==================== */}
      {/* 1. Buku Tamu 1998 (on veranda bench) */}
      {!has('guestbook') && (
        <group position={[-2.28, 0.51, 2.55]} rotation={[0, 0.3, 0]}>
          <mesh>
            <boxGeometry args={[0.26, 0.055, 0.34]} />
            <BaseMat simple={simple} color="#5e2a24" />
          </mesh>
          <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.22, 0.28]} />
            <BaseMat simple={simple} color="#e3d5b8" />
          </mesh>
          {searchActive && (
            <mesh ref={(el) => { glintRefs.current[0] = el; }} position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.18, 0.23, 14]} />
              <meshBasicMaterial color={activeTargetId === 'guestbook' ? '#fff' : '#f2b149'} transparent opacity={0.8} />
            </mesh>
          )}
        </group>
      )}

      {/* 2. Pita Kain "B.98" (on kentongan post) */}
      {!has('ribbon') && (
        <group position={[2.98, 1.15, 2.2]}>
          <mesh rotation={[0, 0.2, 0.35]}>
            <boxGeometry args={[0.22, 0.05, 0.025]} />
            <meshBasicMaterial color="#c9362e" />
          </mesh>
          {searchActive && (
            <mesh ref={(el) => { glintRefs.current[1] = el; }} position={[-0.08, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
              <ringGeometry args={[0.14, 0.19, 14]} />
              <meshBasicMaterial color={activeTargetId === 'ribbon' ? '#fff' : '#ff6b57'} transparent opacity={0.85} side={2} />
            </mesh>
          )}
        </group>
      )}

      {/* 3. Tali Penanda Merah (on border supply crate) */}
      {!has('rope') && (
        <group position={[2.62, 0.4, 8.6]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.11, 0.038, 6, 12]} />
            <BaseMat simple={simple} color="#b8352a" />
          </mesh>
          {searchActive && (
            <mesh ref={(el) => { glintRefs.current[2] = el; }} position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.17, 0.22, 14]} />
              <meshBasicMaterial color={activeTargetId === 'rope' ? '#fff' : '#f2b149'} transparent opacity={0.8} />
            </mesh>
          )}
        </group>
      )}

      {/* 4. Kunci Rantai Gapura (beside hut door) */}
      {!has('gate_key') && (
        <group position={[-2.5, 1.08, -0.65]} rotation={[0, 0, 0.15]}>
          <mesh>
            <boxGeometry args={[0.025, 0.18, 0.025]} />
            <meshBasicMaterial color="#e0b24c" />
          </mesh>
          <mesh position={[0, 0.1, 0]}>
            <ringGeometry args={[0.02, 0.042, 10]} />
            <meshBasicMaterial color="#e0b24c" side={2} />
          </mesh>
          {searchActive && (
            <mesh ref={(el) => { glintRefs.current[3] = el; }} position={[0.06, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
              <ringGeometry args={[0.15, 0.2, 14]} />
              <meshBasicMaterial color={activeTargetId === 'gate_key' ? '#fff' : '#ffaa44'} transparent opacity={0.9} side={2} />
            </mesh>
          )}
        </group>
      )}

      {/* ==================== HORROR SCARE ENTITIES ==================== */}
      {/* 1. Forest darting silhouette */}
      {forestScareActive && (
        <DarkEntity entityRef={dartRef} position={[3.8, 0, -1.5]} scale={1.08} />
      )}

      {/* 2. Jumpscare entity right behind Tama when choosing MENOLEH */}
      {lookBackScare && (
        <group>
          <DarkEntity position={[0, 0, -5.2]} eyes scale={1.18} jitter />
          <pointLight position={[0, 1.55, -6.1]} intensity={5.2} distance={4.5} color="#c2e9ff" />
        </group>
      )}

      {/* 3. 10th shadow stepping through the gate at the end */}
      {tenthShadow && (
        <DarkEntity entityRef={tenthRef} position={[0.1, 0, -9.8]} eyes scale={1.05} />
      )}

      {/* Drifting Mist Ribbons */}
      {(isLow ? MIST_LIST.slice(0, 4) : MIST_LIST).map((m, i) => (
        <mesh key={i} ref={(el) => { mistRefs.current[i] = el; }} position={[m.x, m.y, m.z]}>
          <planeGeometry args={[m.w, m.h]} />
          <meshBasicMaterial map={mistTex} transparent opacity={m.o} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}
