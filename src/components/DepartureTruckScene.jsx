import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

function TruckMat({ simple, roughness = 0.8, metalness = 0.1, ...props }) {
  if (simple) return <meshLambertMaterial {...props} />;
  return <meshStandardMaterial roughness={roughness} metalness={metalness} {...props} />;
}

const TREE_TRUNK = new THREE.CylinderGeometry(0.11, 0.16, 1.3, 5);
const TREE_LOW = new THREE.ConeGeometry(1.2, 2.9, 5);
const TREE_HIGH = new THREE.ConeGeometry(0.84, 2.4, 5);
const WHEEL_GEO = new THREE.CylinderGeometry(0.44, 0.44, 0.3, 10);

const PASSENGERS = [
  { x: -0.72, z: -0.35, shirt: '#2f6f62', skin: '#cf9b74', hair: '#1b1816' }, // Regi
  { x: -0.72, z: 0.55, shirt: '#d98a2b', skin: '#e0b08a', hair: '#1f1a17' },  // Pepe
  { x: -0.72, z: 1.45, shirt: '#b34d6c', skin: '#e7bda0', hair: '#241815' },  // Nadia
  { x: -0.72, z: 2.25, shirt: '#c46c5c', skin: '#e8c1a6', hair: '#211816' },  // Ririn
  { x: 0.72, z: -0.35, shirt: '#b83c32', skin: '#d4a37c', hair: '#171413' },  // Dimas
  { x: 0.72, z: 0.55, shirt: '#8d52a8', skin: '#e5b89a', hair: '#2b1c17' },   // Salsa
  { x: 0.72, z: 1.45, shirt: '#438a62', skin: '#deb290', hair: '#1f1814' },   // Maya
  { x: 0.72, z: 2.25, shirt: '#415f94', skin: '#ddb08c', hair: '#1c1b1a' },   // Aldi
];

const SCROLL_TREES = Array.from({ length: 16 }, (_, i) => ({
  side: i % 2 === 0 ? -1 : 1,
  x: (i % 2 === 0 ? -1 : 1) * (3.9 + ((i * 1.37) % 3.2)),
  z: -24 + i * 2.6,
  scale: 0.95 + ((i * 0.29) % 0.55),
}));

const ROAD_DASHES = [-22, -16, -10, -4, 2, 8, 14];

function makeSignTex(title, line1, line2, bg = '#2e241b', accent = '#d98a5b') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#18130e';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 248, 120);
  ctx.fillStyle = accent;
  ctx.font = 'bold 26px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(title, 128, 44);
  ctx.fillStyle = '#e8dfd1';
  ctx.font = 'bold 18px monospace';
  ctx.fillText(line1, 128, 76);
  ctx.fillStyle = '#a6b2b8';
  ctx.font = '13px monospace';
  ctx.fillText(line2, 128, 102);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Lightweight 3D departure sequence:
 * - mode 'gate': campus gate at night, idling open-bed truck
 * - mode 'ride': bumpy truck ride rushing through dark foggy mountain road
 * - mode 'stop': truck abruptly halted at "BATAS DESA — GUNUNG WATU LINTANG"
 */
export default function DepartureTruckScene({ mode = 'gate', quality }) {
  const simple = quality?.simpleMaterials ?? true;
  const truckBodyRef = useRef();
  const wheelRefs = useRef([]);
  const treeRefs = useRef([]);
  const dashRefs = useRef([]);
  const headBeamL = useRef();
  const headBeamR = useRef();

  const borderSignTex = useMemo(
    () => makeSignTex('BATAS DESA', 'GUNUNG WATU LINTANG', 'TAMU WAJIB LAPOR'),
    []
  );
  const gateSignTex = useMemo(
    () => makeSignTex('GERBANG KAMPUS', 'JALUR KELUAR TIMUR', '22.30 WIB', '#1e262e', '#f2b149'),
    []
  );

  useEffect(() => {
    return () => {
      borderSignTex.dispose();
      gateSignTex.dispose();
    };
  }, [borderSignTex, gateSignTex]);

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = clock.getElapsedTime();
    const isMoving = mode === 'ride';

    // Engine idle rumble / bumpy road suspension bounce
    if (truckBodyRef.current) {
      if (isMoving) {
        truckBodyRef.current.position.y = Math.sin(t * 17) * 0.032 + Math.sin(t * 7.5) * 0.022;
        truckBodyRef.current.rotation.z = Math.sin(t * 5.2) * 0.018;
      } else if (mode === 'stop') {
        truckBodyRef.current.position.y = Math.sin(t * 28) * 0.008;
        truckBodyRef.current.rotation.x = 0.025; // slight braked nose-down
        truckBodyRef.current.rotation.z = 0;
      } else {
        truckBodyRef.current.position.y = Math.sin(t * 24) * 0.007;
        truckBodyRef.current.rotation.x = 0;
        truckBodyRef.current.rotation.z = 0;
      }
    }

    // Spin wheels while moving
    if (isMoving) {
      for (let i = 0; i < wheelRefs.current.length; i++) {
        if (wheelRefs.current[i]) wheelRefs.current[i].rotation.x -= dt * 15;
      }
      // Scroll pine trees rapidly past the truck
      for (let i = 0; i < treeRefs.current.length; i++) {
        const g = treeRefs.current[i];
        if (g) {
          g.position.z += dt * 14.5;
          if (g.position.z > 16) g.position.z -= 41;
        }
      }
      // Scroll road markings
      for (let i = 0; i < dashRefs.current.length; i++) {
        const d = dashRefs.current[i];
        if (d) {
          d.position.z += dt * 14.5;
          if (d.position.z > 16) d.position.z -= 42;
        }
      }
    }

    // Subtle tense headlight flicker in heavy fog
    const flick =
      mode === 'stop' && Math.sin(t * 23) * Math.sin(t * 6.7) > 0.78 ? 0.04 : 0.14;
    if (headBeamL.current) headBeamL.current.opacity = flick;
    if (headBeamR.current) headBeamR.current.opacity = flick;
  });

  const fogColor = mode === 'gate' ? '#0d1218' : mode === 'ride' ? '#070e14' : '#08131a';
  const fogDensity = mode === 'gate' ? 0.048 : mode === 'ride' ? 0.088 : 0.11;

  return (
    <group>
      <fogExp2 attach="fog" args={[fogColor, fogDensity]} />

      <hemisphereLight
        args={[mode === 'gate' ? '#5e738c' : '#3d637a', '#070a0d', simple ? 0.65 : 0.5]}
      />
      <directionalLight position={[4, 10, 6]} intensity={mode === 'gate' ? 0.9 : 0.55} color="#8db6cf" />

      {/* Warm streetlamp at campus gate OR headlights illumination pool */}
      {mode === 'gate' ? (
        <pointLight position={[3.6, 4.4, -1.2]} intensity={4.5} distance={14} decay={1.6} color="#ffbe73" />
      ) : (
        <pointLight position={[0, 1.5, -8.5]} intensity={mode === 'stop' ? 4.8 : 3.2} distance={12} decay={1.6} color="#fff0cc" />
      )}

      {/* Faint warm interior lamp inside open truck bed so friends are readable */}
      <pointLight position={[0, 2.2, 0.8]} intensity={1.35} distance={5.5} decay={2} color="#ffd099" />

      {/* Ground & Road */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -4]}>
        <planeGeometry args={[50, 60]} />
        <TruckMat simple={simple} color={mode === 'gate' ? '#14171a' : '#0f1619'} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, -4]}>
        <planeGeometry args={[5.2, 56]} />
        <TruckMat simple={simple} color={mode === 'gate' ? '#1f2328' : '#1b1d1c'} />
      </mesh>

      {/* Road center dashed lines */}
      {mode !== 'stop' &&
        ROAD_DASHES.map((z, i) => (
          <mesh
            key={i}
            ref={(el) => { dashRefs.current[i] = el; }}
            rotation={[-Math.PI / 2, 0, 0]}
            position={[0, 0.024, z]}
          >
            <planeGeometry args={[0.14, 1.8]} />
            <meshBasicMaterial color={mode === 'gate' ? '#b8a974' : '#5e5a4a'} />
          </mesh>
        ))}

      {/* CAMPUS GATE PROPS (mode === 'gate') */}
      {mode === 'gate' && (
        <group>
          <mesh position={[-3.3, 2.2, -5.8]}>
            <boxGeometry args={[0.7, 4.4, 0.7]} />
            <TruckMat simple={simple} color="#2e3136" />
          </mesh>
          <mesh position={[3.3, 2.2, -5.8]}>
            <boxGeometry args={[0.7, 4.4, 0.7]} />
            <TruckMat simple={simple} color="#2e3136" />
          </mesh>
          <mesh position={[0, 4.2, -5.8]}>
            <boxGeometry args={[7.4, 0.65, 0.55]} />
            <TruckMat simple={simple} color="#23262b" />
          </mesh>
          <mesh position={[0, 4.2, -5.5]}>
            <planeGeometry args={[2.4, 0.55]} />
            <meshBasicMaterial map={gateSignTex} />
          </mesh>
          {/* Streetlamp pole */}
          <mesh position={[3.8, 2.4, -1.2]}>
            <cylinderGeometry args={[0.06, 0.09, 4.8, 6]} />
            <TruckMat simple={simple} color="#1f2226" />
          </mesh>
          <mesh position={[3.5, 4.7, -1.2]}>
            <boxGeometry args={[0.6, 0.14, 0.25]} />
            <meshBasicMaterial color="#ffe0a8" />
          </mesh>
          {/* Distant dark campus building */}
          <mesh position={[-8.5, 3.8, 2.5]}>
            <boxGeometry args={[5.5, 7.6, 12]} />
            <TruckMat simple={simple} color="#181c21" />
          </mesh>
        </group>
      )}

      {/* FOREST PINES (scrolling in 'ride', static in 'stop') */}
      {mode !== 'gate' &&
        SCROLL_TREES.map((tr, i) => (
          <group
            key={i}
            ref={(el) => { treeRefs.current[i] = el; }}
            position={[tr.x, 0, tr.z]}
            scale={tr.scale}
          >
            <mesh geometry={TREE_TRUNK} position={[0, 0.65, 0]}>
              <TruckMat simple={simple} color="#18120e" />
            </mesh>
            <mesh geometry={TREE_LOW} position={[0, 2.1, 0]}>
              <TruckMat simple={simple} color="#0b1a1c" />
            </mesh>
            <mesh geometry={TREE_HIGH} position={[0, 3.5, 0]}>
              <TruckMat simple={simple} color="#0f2325" />
            </mesh>
          </group>
        ))}

      {/* MOSSY "BATAS DESA" SIGNBOARD AHEAD (mode === 'stop') */}
      {mode === 'stop' && (
        <group position={[-0.6, 0, -10.8]} rotation={[0, 0.18, -0.04]}>
          <mesh position={[0, 0.95, 0]}>
            <boxGeometry args={[0.12, 1.9, 0.12]} />
            <TruckMat simple={simple} color="#2a1f16" />
          </mesh>
          <mesh position={[0, 1.52, 0.06]}>
            <boxGeometry args={[1.45, 0.72, 0.06]} />
            <TruckMat simple={simple} color="#36281d" />
          </mesh>
          <mesh position={[0, 1.52, 0.095]}>
            <planeGeometry args={[1.36, 0.64]} />
            <TruckMat simple={simple} map={borderSignTex} />
          </mesh>
        </group>
      )}

      {/* ==================== OPEN-BED MOUNTAIN TRUCK (centered at 0,0,0 facing -Z) ==================== */}
      <group>
        {/* 4 Wheels */}
        {[
          [-1.08, 0.44, -2.0],
          [1.08, 0.44, -2.0],
          [-1.08, 0.44, 1.85],
          [1.08, 0.44, 1.85],
        ].map((pos, i) => (
          <mesh
            key={i}
            ref={(el) => { wheelRefs.current[i] = el; }}
            geometry={WHEEL_GEO}
            position={pos}
            rotation={[0, 0, Math.PI / 2]}
          >
            <TruckMat simple={simple} color="#151618" />
          </mesh>
        ))}

        {/* Suspended Truck Body */}
        <group ref={truckBodyRef}>
          {/* Chassis */}
          <mesh position={[0, 0.58, 0]}>
            <boxGeometry args={[1.85, 0.24, 6.2]} />
            <TruckMat simple={simple} color="#1b1c1e" />
          </mesh>

          {/* Front Cab */}
          <mesh position={[0, 1.55, -2.2]}>
            <boxGeometry args={[2.16, 1.72, 1.9]} />
            <TruckMat simple={simple} color="#2f4a37" roughness={0.65} />
          </mesh>
          {/* Windshield */}
          <mesh position={[0, 1.82, -3.16]}>
            <planeGeometry args={[1.84, 0.72]} />
            <meshBasicMaterial color="#0e171f" />
          </mesh>
          {/* Driver Side Window & Driver Silhouette (Bang Darman) */}
          <mesh position={[-1.09, 1.82, -2.28]} rotation={[0, -Math.PI / 2, 0]}>
            <planeGeometry args={[0.92, 0.64]} />
            <meshBasicMaterial color="#0d141a" />
          </mesh>
          <group position={[-0.78, 1.66, -2.35]}>
            <mesh>
              <boxGeometry args={[0.3, 0.3, 0.3]} />
              <TruckMat simple={simple} color="#a87c5a" />
            </mesh>
            <mesh position={[0, 0.14, 0]}>
              <boxGeometry args={[0.32, 0.1, 0.34]} />
              <TruckMat simple={simple} color="#1d2226" />
            </mesh>
          </group>

          {/* Headlights & Fake Volumetric Fog Cones (zero shadow cost!) */}
          <mesh position={[-0.78, 0.92, -3.17]}>
            <boxGeometry args={[0.34, 0.2, 0.04]} />
            <meshBasicMaterial color="#fff3cf" />
          </mesh>
          <mesh position={[0.78, 0.92, -3.17]}>
            <boxGeometry args={[0.34, 0.2, 0.04]} />
            <meshBasicMaterial color="#fff3cf" />
          </mesh>
          <mesh position={[-0.78, 0.85, -7.2]} rotation={[Math.PI / 2, 0, 0]}>
            <coneGeometry args={[1.35, 8.2, 10, 1, true]} />
            <meshBasicMaterial ref={headBeamL} color="#ffe9b3" transparent opacity={0.14} depthWrite={false} side={2} />
          </mesh>
          <mesh position={[0.78, 0.85, -7.2]} rotation={[Math.PI / 2, 0, 0]}>
            <coneGeometry args={[1.35, 8.2, 10, 1, true]} />
            <meshBasicMaterial ref={headBeamR} color="#ffe9b3" transparent opacity={0.14} depthWrite={false} side={2} />
          </mesh>

          {/* Wooden Open Cargo Bed */}
          <mesh position={[0, 0.78, 0.95]}>
            <boxGeometry args={[2.22, 0.14, 4.05]} />
            <TruckMat simple={simple} color="#452f1e" />
          </mesh>
          {/* Left & Right wooden rails */}
          <mesh position={[-1.08, 1.32, 0.95]}>
            <boxGeometry args={[0.1, 0.96, 4.05]} />
            <TruckMat simple={simple} color="#523722" />
          </mesh>
          <mesh position={[1.08, 1.32, 0.95]}>
            <boxGeometry args={[0.1, 0.96, 4.05]} />
            <TruckMat simple={simple} color="#523722" />
          </mesh>
          {/* Rear tailgate & red taillights */}
          <mesh position={[0, 1.24, 2.94]}>
            <boxGeometry args={[2.22, 0.8, 0.1]} />
            <TruckMat simple={simple} color="#4a311e" />
          </mesh>
          <mesh position={[-0.85, 0.82, 3.01]}>
            <boxGeometry args={[0.28, 0.14, 0.04]} />
            <meshBasicMaterial color="#d9322b" />
          </mesh>
          <mesh position={[0.85, 0.82, 3.01]}>
            <boxGeometry args={[0.28, 0.14, 0.04]} />
            <meshBasicMaterial color="#d9322b" />
          </mesh>

          {/* Wooden side benches */}
          <mesh position={[-0.8, 1.04, 0.95]}>
            <boxGeometry args={[0.42, 0.08, 3.6]} />
            <TruckMat simple={simple} color="#3b2616" />
          </mesh>
          <mesh position={[0.8, 1.04, 0.95]}>
            <boxGeometry args={[0.42, 0.08, 3.6]} />
            <TruckMat simple={simple} color="#3b2616" />
          </mesh>

          {/* 8 Seated Friends Inside the Open Truck Bed */}
          {PASSENGERS.map((p, i) => (
            <group key={i} position={[p.x, 1.32, p.z]} rotation={[0, p.x < 0 ? Math.PI / 2 : -Math.PI / 2, 0]}>
              <mesh position={[0, 0.05, 0]}>
                <boxGeometry args={[0.4, 0.52, 0.22]} />
                <TruckMat simple={simple} color={p.shirt} />
              </mesh>
              <mesh position={[0, 0.48, 0]}>
                <boxGeometry args={[0.28, 0.28, 0.28]} />
                <TruckMat simple={simple} color={p.skin} />
              </mesh>
              <mesh position={[0, 0.58, -0.02]}>
                <boxGeometry args={[0.3, 0.12, 0.31]} />
                <TruckMat simple={simple} color={p.hair} />
              </mesh>
            </group>
          ))}
        </group>
      </group>
    </group>
  );
}
