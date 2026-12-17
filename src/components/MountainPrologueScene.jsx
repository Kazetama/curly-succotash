import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

function SceneMat({ simple, roughness = 0.9, ...props }) {
  if (simple) return <meshLambertMaterial {...props} />;
  return <meshStandardMaterial roughness={roughness} {...props} />;
}

// Shared ultra-low-poly geometries for fast Intel HD rendering
const TREE_TRUNK = new THREE.CylinderGeometry(0.11, 0.16, 1.3, 5);
const TREE_CONE_LOW = new THREE.ConeGeometry(1.15, 2.7, 5);
const TREE_CONE_HIGH = new THREE.ConeGeometry(0.82, 2.3, 5);
const PEAK_GEO = new THREE.ConeGeometry(1, 1, 5);
const ROCK_GEO = new THREE.DodecahedronGeometry(0.45, 0);

const PINE_TREES = [
  [-3.8, -1.2, 1.05],
  [3.9, -1.6, 1.1],
  [-4.6, -4.5, 1.25],
  [4.4, -4.9, 1.15],
  [-2.9, -6.2, 0.95],
  [3.1, -6.6, 1.2],
  [-4.9, -8.5, 1.3],
  [4.7, -8.8, 1.25],
  [-2.2, -9.8, 1.05],
  [2.3, -10.1, 1.1],
  [-3.4, -12.4, 1.35],
  [3.6, -12.0, 1.28],
  [-1.8, -13.2, 0.98],
  [2.0, -13.5, 1.05],
  [-6.8, -6.8, 1.4],
  [6.6, -7.2, 1.45],
  [-6.2, -2.5, 1.2],
  [6.0, -2.9, 1.18],
];

const MIST_PLANES = [
  { x: -1.5, y: 0.9, z: -2.2, w: 9.5, h: 2.2, speed: 0.18, opacity: 0.14 },
  { x: 2.2, y: 1.5, z: -6.4, w: 12.0, h: 2.8, speed: -0.14, opacity: 0.16 },
  { x: -0.8, y: 1.1, z: -8.9, w: 10.5, h: 2.5, speed: 0.12, opacity: 0.18 },
  { x: 1.4, y: 2.6, z: -12.5, w: 16.0, h: 3.8, speed: -0.1, opacity: 0.15 },
  { x: -2.5, y: 4.2, z: -17.0, w: 22.0, h: 4.8, speed: 0.08, opacity: 0.14 },
  { x: 0.4, y: 0.7, z: -4.8, w: 8.5, h: 1.8, speed: 0.15, opacity: 0.13 },
];

function createSignTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#3b2c20';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#1f1610';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 248, 120);

  // Subtle grime
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fillRect(0, 92, 256, 36);

  ctx.fillStyle = '#e8dcc8';
  ctx.font = 'bold 34px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('POS 3', 128, 52);

  ctx.fillStyle = '#c97268';
  ctx.font = 'bold 18px monospace';
  ctx.fillText('WATU LINTANG', 128, 84);

  ctx.fillStyle = '#9ca8ad';
  ctx.font = '13px monospace';
  ctx.fillText('JALUR TIMUR • 2.410 MDPL', 128, 108);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createMistTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(64, 32, 6, 64, 32, 62);
  grad.addColorStop(0, 'rgba(180, 210, 224, 0.9)');
  grad.addColorStop(0.55, 'rgba(130, 165, 182, 0.35)');
  grad.addColorStop(1, 'rgba(10, 18, 24, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function SilhouetteHiker({ position, scale = 1, rotationY = 0, color = '#0a1014', shiver = false }) {
  const ref = useRef();
  useFrame(({ clock }) => {
    if (!shiver || !ref.current) return;
    const t = clock.getElapsedTime();
    ref.current.rotation.z = Math.sin(t * 22) * 0.018;
    ref.current.position.y = position[1] + Math.sin(t * 3.1) * 0.015;
  });

  return (
    <group ref={ref} position={position} rotation={[0, rotationY, 0]} scale={scale}>
      {/* Legs */}
      <mesh position={[-0.11, 0.36, 0]}>
        <boxGeometry args={[0.14, 0.72, 0.16]} />
        <meshBasicMaterial color={color} />
      </mesh>
      <mesh position={[0.11, 0.36, 0]}>
        <boxGeometry args={[0.14, 0.72, 0.16]} />
        <meshBasicMaterial color={color} />
      </mesh>
      {/* Torso + Backpack */}
      <mesh position={[0, 1.0, 0]}>
        <boxGeometry args={[0.42, 0.58, 0.24]} />
        <meshBasicMaterial color={color} />
      </mesh>
      <mesh position={[0, 1.08, -0.2]}>
        <boxGeometry args={[0.34, 0.54, 0.2]} />
        <meshBasicMaterial color={color} />
      </mesh>
      {/* Head */}
      <mesh position={[0, 1.48, 0]}>
        <boxGeometry args={[0.3, 0.3, 0.3]} />
        <meshBasicMaterial color={color} />
      </mesh>
    </group>
  );
}

/**
 * Lightweight 3D opening flashback diorama: Gunung Watu Lintang — Pos 3 (14 Nov 1998).
 * Designed with ultra-low-poly shared geometry & no shadow maps for smooth Intel HD performance.
 */
export default function MountainPrologueScene({ shotKey, quality }) {
  const simple = quality?.simpleMaterials ?? true;
  const isLow = quality?.id === 'low';

  const signTex = useMemo(() => createSignTexture(), []);
  const mistTex = useMemo(() => createMistTexture(), []);

  useEffect(() => {
    return () => {
      signTex.dispose();
      mistTex.dispose();
    };
  }, [signTex, mistTex]);

  const lanternRef = useRef();
  const droppedLightRef = useRef();
  const mistRefs = useRef([]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();

    // Flickering tent lantern
    if (lanternRef.current) {
      lanternRef.current.intensity = 2.6 + Math.sin(t * 11) * 0.45 + Math.sin(t * 27) * 0.25;
    }

    // Dying flickering flashlight near Bagas's silhouette
    if (droppedLightRef.current) {
      const flick = Math.sin(t * 19) * Math.sin(t * 6.3) > 0.65 ? 0.35 : 2.1;
      droppedLightRef.current.intensity = flick;
    }

    // Slow drifting mist ribbons
    for (let i = 0; i < mistRefs.current.length; i++) {
      const m = mistRefs.current[i];
      const cfg = MIST_PLANES[i];
      if (m && cfg) {
        m.position.x = cfg.x + Math.sin(t * cfg.speed + i) * 2.2;
      }
    }
  });

  const lastShotRef = useRef(shotKey || 'prologue_peak');
  if (shotKey) lastShotRef.current = shotKey;
  const activeShot = lastShotRef.current;

  const isSilhouetteShot = activeShot === 'prologue_silhouette';
  const isPeakShot = activeShot === 'prologue_peak';

  return (
    <group>
      {/* Dense eerie mountain mist (slightly lighter during wide peak shot so silhouette shines) */}
      <fogExp2 attach="fog" args={['#081219', isPeakShot ? 0.042 : isSilhouetteShot ? 0.145 : 0.105]} />

      {/* Cold moonlight & subtle shadow fill (no castShadow) */}
      <hemisphereLight args={['#5c87a3', '#070c10', simple ? 0.72 : 0.58]} />
      <directionalLight position={[6, 12, -16]} intensity={simple ? 0.9 : 1.15} color="#8ab9d6" />

      {/* Flickering warm tent lantern */}
      <pointLight
        ref={lanternRef}
        position={[0.45, 0.55, -3.45]}
        intensity={2.6}
        distance={6.5}
        decay={1.8}
        color="#ff9c4a"
      />

      {/* Dying pale flashlight on ground near lone 4th silhouette */}
      <pointLight
        ref={droppedLightRef}
        position={[0.35, 0.3, -9.1]}
        intensity={1.8}
        distance={4.8}
        decay={1.8}
        color="#c9e9f5"
      />

      {/* Pale Moon & Halo */}
      <group position={[5.8, 12.2, -31]}>
        <mesh>
          <circleGeometry args={[1.45, 16]} />
          <meshBasicMaterial color="#d8ebf5" fog={false} />
        </mesh>
        <mesh position={[0, 0, -0.05]}>
          <circleGeometry args={[3.2, 16]} />
          <meshBasicMaterial color="#4e7891" transparent opacity={0.18} fog={false} />
        </mesh>
      </group>

      {/* Mountain Ground & Muddy Trail */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -10]}>
        <planeGeometry args={[48, 44]} />
        <SceneMat simple={simple} color="#121a1e" />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, -6.5]}>
        <planeGeometry args={[1.95, 20]} />
        <SceneMat simple={simple} color="#1c2224" />
      </mesh>

      {/* Layered Jagged Peaks of Gunung Watu Lintang */}
      <mesh geometry={PEAK_GEO} position={[0, 7.2, -26]} scale={[13.5, 16.5, 11]} rotation={[0, 0.4, 0]}>
        <SceneMat simple={simple} color="#11202b" />
      </mesh>
      <mesh geometry={PEAK_GEO} position={[-12, 4.8, -23]} scale={[11.5, 11.8, 10]} rotation={[0, 1.1, 0]}>
        <SceneMat simple={simple} color="#0d1922" />
      </mesh>
      <mesh geometry={PEAK_GEO} position={[12.5, 5.4, -24]} scale={[12.5, 13.0, 10.5]} rotation={[0, 2.0, 0]}>
        <SceneMat simple={simple} color="#0f1c26" />
      </mesh>
      <mesh geometry={PEAK_GEO} position={[-8.8, 2.6, -15]} scale={[7.2, 6.2, 7.0]} rotation={[0, 0.7, 0]}>
        <SceneMat simple={simple} color="#0b141b" />
      </mesh>
      <mesh geometry={PEAK_GEO} position={[9.2, 2.9, -16]} scale={[7.8, 6.8, 7.0]} rotation={[0, 1.7, 0]}>
        <SceneMat simple={simple} color="#0b141b" />
      </mesh>

      {/* Scattered Low-Poly Boulders */}
      <mesh geometry={ROCK_GEO} position={[-1.4, 0.16, -4.4]} scale={[1.2, 0.7, 1.0]}>
        <SceneMat simple={simple} color="#232d33" />
      </mesh>
      <mesh geometry={ROCK_GEO} position={[1.9, 0.14, -2.5]} scale={[0.9, 0.6, 0.85]}>
        <SceneMat simple={simple} color="#20292e" />
      </mesh>
      <mesh geometry={ROCK_GEO} position={[-1.15, 0.12, -8.3]} scale={[1.0, 0.55, 0.9]}>
        <SceneMat simple={simple} color="#1e272c" />
      </mesh>

      {/* Pine Forest Silhouettes (shared geometry) */}
      {PINE_TREES.map(([x, z, s], idx) => (
        <group key={idx} position={[x, 0, z]} scale={s}>
          <mesh geometry={TREE_TRUNK} position={[0, 0.65, 0]}>
            <SceneMat simple={simple} color="#1a1410" />
          </mesh>
          <mesh geometry={TREE_CONE_LOW} position={[0, 2.05, 0]} rotation={[0, idx * 0.7, 0]}>
            <SceneMat simple={simple} color="#0c1c1e" />
          </mesh>
          <mesh geometry={TREE_CONE_HIGH} position={[0, 3.45, 0]} rotation={[0, idx * 1.1, 0]}>
            <SceneMat simple={simple} color="#102426" />
          </mesh>
        </group>
      ))}

      {/* Pos 3 Weathered Wooden Trail Sign */}
      <group position={[-1.45, 0, -2.85]} rotation={[0, 0.36, -0.05]}>
        <mesh position={[0, 0.82, 0]}>
          <boxGeometry args={[0.1, 1.65, 0.1]} />
          <SceneMat simple={simple} color="#2b2017" />
        </mesh>
        <mesh position={[0, 1.32, 0.06]}>
          <boxGeometry args={[0.96, 0.48, 0.05]} />
          <SceneMat simple={simple} color="#3b2c20" />
        </mesh>
        <mesh position={[0, 1.32, 0.088]}>
          <planeGeometry args={[0.9, 0.44]} />
          <SceneMat simple={simple} map={signTex} />
        </mesh>
      </group>

      {/* Pos 3 Triangular Mountain Tent & Glowing Lantern */}
      <group position={[1.15, 0, -4.0]} rotation={[0, -0.52, 0]}>
        <mesh position={[0, 0.44, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.88, 0.88, 1.95, 3]} />
          <SceneMat simple={simple} color="#6b3426" />
        </mesh>
        {/* Warm glowing tent entrance slit (triangular/tall opening) */}
        <mesh position={[0, 0.36, 0.985]}>
          <planeGeometry args={[0.52, 0.68]} />
          <meshBasicMaterial color="#e0893d" />
        </mesh>
      </group>
      {/* Small camping lantern */}
      <group position={[0.25, 0, -3.15]}>
        <mesh position={[0, 0.1, 0]}>
          <cylinderGeometry args={[0.08, 0.09, 0.18, 6]} />
          <meshBasicMaterial color="#ffbe6b" />
        </mesh>
      </group>

      {/* 3 Retreating Hiker Silhouettes (visible in camp shot) */}
      {!isSilhouetteShot && (
        <group>
          <SilhouetteHiker position={[-0.25, 0, -7.2]} rotationY={Math.PI + 0.1} scale={0.88} color="#101a21" />
          <SilhouetteHiker position={[0.45, 0, -7.8]} rotationY={Math.PI - 0.12} scale={0.86} color="#0d161c" />
          <SilhouetteHiker position={[-0.78, 0, -8.1]} rotationY={Math.PI + 0.05} scale={0.85} color="#0b1318" />
        </group>
      )}

      {/* Lone 4th Silhouette (Bagas) left behind in the mist — trembling & staring */}
      <SilhouetteHiker
        position={[0.0, 0, -9.9]}
        rotationY={0}
        scale={0.96}
        color="#05090c"
        shiver={isSilhouetteShot}
      />
      {/* Dropped faint flashlight on ground beside Bagas */}
      <mesh position={[0.38, 0.05, -9.15]} rotation={[0, -0.4, Math.PI / 2]}>
        <cylinderGeometry args={[0.03, 0.03, 0.2, 6]} />
        <meshBasicMaterial color="#b9e3f2" />
      </mesh>

      {/* Drifting Translucent Mist Ribbons (reduced count on Low preset) */}
      {(isLow ? MIST_PLANES.slice(0, 4) : MIST_PLANES).map((m, i) => (
        <mesh
          key={i}
          ref={(el) => { mistRefs.current[i] = el; }}
          position={[m.x, m.y, m.z]}
        >
          <planeGeometry args={[m.w, m.h]} />
          <meshBasicMaterial
            map={mistTex}
            transparent
            opacity={m.opacity}
            depthWrite={false}
          />
        </mesh>
      ))}
    </group>
  );
}
