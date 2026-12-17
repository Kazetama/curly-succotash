import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { createProceduralTextures, disposeProceduralTextures } from '../textures';

function RoomMat({ simple, bumpMap, bumpScale, roughness, metalness, ...props }) {
  if (simple) {
    return <meshLambertMaterial {...props} />;
  }
  return (
    <meshStandardMaterial
      bumpMap={bumpMap}
      bumpScale={bumpScale}
      roughness={roughness}
      metalness={metalness}
      {...props}
    />
  );
}

const DUSK_SKY = ['#c96f3b', '#9e5334', '#5c424d', '#242e3d', '#0f1b26'];
const SUN_COLORS = ['#ff9e59', '#e37e49', '#9c6c68', '#526f87', '#35566e'];

export default function SecretariatRoom({
  horrorMode,
  tensionLevel = 0,
  doorOpen = false,
  searchActive = false,
  collectedItems = [],
  archiveReady = false,
  archiveUnlocked = false,
  activeTargetId,
  flickerPulse = 0,
  quality,
}) {
  const {
    shadows = false,
    directionalShadowSize = 512,
    simpleMaterials = true,
    useBumpMaps = false,
    lowResTextures = true,
    anisotropy = 1,
    extraLights = false,
  } = quality || {};

  const enableShadows = Boolean(shadows);
  const tIdx = Math.max(0, Math.min(4, tensionLevel));
  const tensionFactor = tIdx / 4;

  const textures = useMemo(
    () =>
      createProceduralTextures({
        lowRes: lowResTextures,
        anisotropy,
        includeBump: useBumpMaps && !simpleMaterials,
      }),
    [lowResTextures, anisotropy, useBumpMaps, simpleMaterials]
  );

  useEffect(() => {
    return () => {
      disposeProceduralTextures(textures);
    };
  }, [textures]);

  const ceilingLightRef = useRef();
  const ceilingTubeRef = useRef();
  const archiveGlowRef = useRef();
  const doorPivotRef = useRef();
  const flickerEndRef = useRef(0);
  const glintRefs = useRef([]);

  // Trigger a short tense ceiling-light flicker pulse
  useEffect(() => {
    if (flickerPulse > 0) {
      flickerEndRef.current = performance.now() + 650;
    }
  }, [flickerPulse]);

  const baseCeilingIntensity = horrorMode
    ? 0.14
    : (simpleMaterials ? 1.15 : 1.4) * (1 - tensionFactor * 0.42);

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = clock.getElapsedTime();

    // 1. Smoothly swing entrance door (fast slam when opening)
    if (doorPivotRef.current) {
      const targetRot = doorOpen ? 1.82 : 0;
      const diff = targetRot - doorPivotRef.current.rotation.y;
      if (Math.abs(diff) > 0.002) {
        const speed = doorOpen ? 11.5 : 4.5;
        doorPivotRef.current.rotation.y += diff * (1 - Math.exp(-speed * dt));
      } else {
        doorPivotRef.current.rotation.y = targetRot;
      }
    }

    // 2. Ceiling lamp flicker (horror mode or brief pulse)
    if (ceilingLightRef.current) {
      const now = performance.now();
      const inPulse = now < flickerEndRef.current;
      let intensity = baseCeilingIntensity;

      if (horrorMode) {
        const flick = Math.sin(t * 25) * Math.sin(t * 7.9) > 0.72 ? 0.52 : 0.1;
        intensity = flick;
      } else if (inPulse) {
        intensity = Math.sin(now * 0.09) > 0.25 ? baseCeilingIntensity * 1.15 : 0.08;
      }
      ceilingLightRef.current.intensity = intensity;

      if (ceilingTubeRef.current) {
        const dim = intensity < 0.22;
        ceilingTubeRef.current.color.set(
          horrorMode
            ? dim ? '#203b47' : '#85c4db'
            : dim ? '#4d463c' : '#ffe8c2'
        );
      }
    }

    // 3. Eerie pulsing glow on 1998 archive shelf
    if (archiveGlowRef.current) {
      archiveGlowRef.current.intensity = 0.85 + Math.sin(t * 3.8) * 0.35;
    }

    // 4. Subtle pulsing discovery rings on uncollected items
    if (searchActive) {
      const pulse = 0.85 + Math.sin(t * 4.2) * 0.2;
      for (let i = 0; i < glintRefs.current.length; i++) {
        const mesh = glintRefs.current[i];
        if (mesh) {
          mesh.scale.set(pulse, pulse, 1);
        }
      }
    }
  });

  const roomW = 11.4;
  const roomD = 9.4;
  const roomH = 3.6;
  const has = (id) => collectedItems.includes(id);

  const fogColor = horrorMode ? '#060c11' : tIdx >= 3 ? '#10151c' : '#1b1512';
  const fogNear = horrorMode ? 2.5 : 6.2 - tensionFactor * 1.8;
  const fogFar = horrorMode ? 11 : 17.5 - tensionFactor * 4.5;

  return (
    <group>
      {/* Dynamic Atmospheric Fog */}
      {horrorMode ? (
        <fogExp2 attach="fog" args={['#060d12', 0.22]} />
      ) : (
        <fog attach="fog" args={[fogColor, fogNear, fogFar]} />
      )}

      {/* Ambient & Hemisphere Base Lighting (moodier dusk -> cold night) */}
      <hemisphereLight
        args={
          horrorMode
            ? ['#1a3647', '#05080b', simpleMaterials ? 0.28 : 0.2]
            : [
                tIdx >= 3 ? '#8ca9bf' : '#e8be92',
                '#291f1a',
                (simpleMaterials ? 0.68 : 0.56) * (1 - tensionFactor * 0.32),
              ]
        }
      />

      {/* Late-Dusk Sunlight Streaming Through Left Window */}
      <directionalLight
        position={[-9.5, 4.6, -1.2]}
        intensity={
          horrorMode
            ? 0.14
            : (simpleMaterials ? 1.45 : 1.85) * (1 - tensionFactor * 0.52)
        }
        color={horrorMode ? '#3b6780' : SUN_COLORS[tIdx]}
        castShadow={enableShadows}
        shadow-mapSize-width={directionalShadowSize}
        shadow-mapSize-height={directionalShadowSize}
        shadow-camera-near={1}
        shadow-camera-far={24}
        shadow-camera-left={-7}
        shadow-camera-right={7}
        shadow-camera-top={6}
        shadow-camera-bottom={-6}
        shadow-bias={-0.0004}
      />

      {/* Main Overhead Secretariat Ceiling Lamp (no cubemap shadow for performance) */}
      <pointLight
        ref={ceilingLightRef}
        position={[0, 3.25, -0.3]}
        intensity={baseCeilingIntensity}
        distance={13}
        decay={1.65}
        color={horrorMode ? '#76b4c9' : '#ffd5a1'}
      />

      {/* Warm Corner Lamp near Sofa (only on Medium/High) */}
      {extraLights && (
        <pointLight
          position={[4.2, 2.2, 2.8]}
          intensity={horrorMode ? 0.06 : 0.55 * (1 - tensionFactor * 0.4)}
          distance={6.5}
          decay={2}
          color={horrorMode ? '#3c6175' : '#ffad5e'}
        />
      )}

      {/* Eerie Glow on Archive Shelf 1998 (mounted only when ready or horror) */}
      {(archiveReady || horrorMode) && (
        <pointLight
          ref={archiveGlowRef}
          position={[4.5, 1.5, -3.45]}
          intensity={0.9}
          distance={4.5}
          color="#d94f4f"
        />
      )}

      {/* FLOOR */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow={enableShadows}>
        <planeGeometry args={[roomW, roomD]} />
        <RoomMat
          simple={simpleMaterials}
          map={textures.floorMap}
          bumpMap={useBumpMaps ? textures.floorBump : null}
          bumpScale={0.025}
          roughness={0.78}
          metalness={0.04}
        />
      </mesh>

      {/* CEILING */}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, roomH, 0]}>
        <planeGeometry args={[roomW, roomD]} />
        <RoomMat simple={simpleMaterials} map={textures.ceilingMap} roughness={0.92} />
      </mesh>

      {/* Ceiling Fluorescent Fixture */}
      <group position={[0, roomH - 0.06, -0.3]}>
        <mesh>
          <boxGeometry args={[1.6, 0.08, 0.42]} />
          <RoomMat simple={simpleMaterials} color="#33302d" roughness={0.6} />
        </mesh>
        <mesh position={[0, -0.045, 0]}>
          <boxGeometry args={[1.46, 0.02, 0.3]} />
          <meshBasicMaterial ref={ceilingTubeRef} color={horrorMode ? '#6ba3b8' : '#ffe8c2'} />
        </mesh>
      </group>

      {/* BACK WALL (-Z) */}
      <mesh position={[0, roomH / 2, -roomD / 2]} receiveShadow={enableShadows}>
        <boxGeometry args={[roomW, roomH, 0.2]} />
        <RoomMat
          simple={simpleMaterials}
          map={textures.wallMap}
          bumpMap={useBumpMaps ? textures.wallBump : null}
          bumpScale={0.018}
          roughness={0.88}
        />
      </mesh>

      {/* FRONT WALL (+Z) WITH REAL DOORWAY OPENING (centered x=0.2, w=1.2, h=2.35) */}
      <group position={[0, 0, roomD / 2]}>
        {/* Left side wall (X: -5.7 to -0.4) */}
        <mesh position={[-3.05, roomH / 2, 0]} receiveShadow={enableShadows}>
          <boxGeometry args={[5.3, roomH, 0.2]} />
          <RoomMat simple={simpleMaterials} map={textures.wallMap} roughness={0.88} />
        </mesh>
        {/* Right side wall (X: 0.8 to 5.7) */}
        <mesh position={[3.25, roomH / 2, 0]} receiveShadow={enableShadows}>
          <boxGeometry args={[4.9, roomH, 0.2]} />
          <RoomMat simple={simpleMaterials} map={textures.wallMap} roughness={0.88} />
        </mesh>
        {/* Top lintel above doorway (X: -0.4 to 0.8, Y: 2.35 to 3.6) */}
        <mesh position={[0.2, 2.975, 0]} receiveShadow={enableShadows}>
          <boxGeometry args={[1.2, 1.25, 0.2]} />
          <RoomMat simple={simpleMaterials} color="#594a3f" roughness={0.9} />
        </mesh>

        {/* Wooden Door Frame */}
        <mesh position={[-0.4, 1.175, -0.02]}>
          <boxGeometry args={[0.08, 2.38, 0.24]} />
          <RoomMat simple={simpleMaterials} color="#2b1c12" roughness={0.75} />
        </mesh>
        <mesh position={[0.8, 1.175, -0.02]}>
          <boxGeometry args={[0.08, 2.38, 0.24]} />
          <RoomMat simple={simpleMaterials} color="#2b1c12" roughness={0.75} />
        </mesh>
        <mesh position={[0.2, 2.35, -0.02]}>
          <boxGeometry args={[1.28, 0.08, 0.24]} />
          <RoomMat simple={simpleMaterials} color="#2b1c12" roughness={0.75} />
        </mesh>

        {/* Dark Campus Corridor Backdrop Behind Doorway */}
        <group position={[0.2, 0, 0.85]}>
          <mesh position={[0, 1.25, 0.75]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[2.8, 2.7]} />
            <meshBasicMaterial color="#070a0e" />
          </mesh>
          <mesh position={[-1.2, 1.25, 0]} rotation={[0, Math.PI / 2, 0]}>
            <planeGeometry args={[1.6, 2.7]} />
            <meshBasicMaterial color="#0c1117" />
          </mesh>
          <mesh position={[1.2, 1.25, 0]} rotation={[0, -Math.PI / 2, 0]}>
            <planeGeometry args={[1.6, 2.7]} />
            <meshBasicMaterial color="#0c1117" />
          </mesh>
          <mesh position={[0, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[2.6, 1.6]} />
            <meshBasicMaterial color="#11161d" />
          </mesh>
          {/* Faint eerie cold corridor glow line far inside */}
          <mesh position={[0, 2.45, 0.35]} rotation={[Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.7, 0.14]} />
            <meshBasicMaterial color={horrorMode ? '#142936' : '#2a3d4d'} />
          </mesh>
        </group>

        {/* Hinged Wooden Entrance Door (swings inward on +Y rotation) */}
        <group ref={doorPivotRef} position={[-0.36, 1.16, -0.06]}>
          <mesh position={[0.56, 0, 0]} receiveShadow={enableShadows} castShadow={enableShadows}>
            <boxGeometry args={[1.12, 2.32, 0.07]} />
            <RoomMat simple={simpleMaterials} map={textures.tableWoodTex} roughness={0.7} />
          </mesh>
          {/* Brass Handle */}
          <mesh position={[0.96, -0.05, -0.065]}>
            <sphereGeometry args={[0.045, lowResTextures ? 6 : 10, lowResTextures ? 6 : 10]} />
            <RoomMat simple={simpleMaterials} color="#c8a86b" metalness={0.7} roughness={0.3} />
          </mesh>
        </group>
      </group>

      {/* RIGHT WALL (+X) */}
      <mesh position={[roomW / 2, roomH / 2, 0]} rotation={[0, -Math.PI / 2, 0]} receiveShadow={enableShadows}>
        <boxGeometry args={[roomD, roomH, 0.2]} />
        <RoomMat
          simple={simpleMaterials}
          map={textures.wallMap}
          bumpMap={useBumpMaps ? textures.wallBump : null}
          bumpScale={0.018}
          roughness={0.88}
        />
      </mesh>

      {/* LEFT WALL (-X) WITH CAMPUS WINDOW & SILL */}
      <group position={[-roomW / 2, 0, 0]}>
        <mesh position={[0, 0.55, 0]} receiveShadow={enableShadows}>
          <boxGeometry args={[0.2, 1.1, roomD]} />
          <RoomMat simple={simpleMaterials} map={textures.wallMap} roughness={0.88} />
        </mesh>
        <mesh position={[0, 3.1, 0]} receiveShadow={enableShadows}>
          <boxGeometry args={[0.2, 1.0, roomD]} />
          <RoomMat simple={simpleMaterials} map={textures.wallMap} roughness={0.88} />
        </mesh>
        <mesh position={[0, 1.85, -3.35]} receiveShadow={enableShadows}>
          <boxGeometry args={[0.2, 1.55, 2.7]} />
          <RoomMat simple={simpleMaterials} map={textures.wallMap} roughness={0.88} />
        </mesh>
        <mesh position={[0, 1.85, 2.85]} receiveShadow={enableShadows}>
          <boxGeometry args={[0.2, 1.55, 3.7]} />
          <RoomMat simple={simpleMaterials} map={textures.wallMap} roughness={0.88} />
        </mesh>
        {/* Inner Wooden Windowsill (holds archive key) */}
        <mesh position={[0.14, 1.095, -0.5]} receiveShadow={enableShadows}>
          <boxGeometry args={[0.28, 0.05, 3.15]} />
          <RoomMat simple={simpleMaterials} color="#3b281c" roughness={0.7} />
        </mesh>
        {/* Window Frame & Mullions */}
        <mesh position={[0.04, 1.85, -0.5]}>
          <boxGeometry args={[0.14, 0.07, 3.0]} />
          <RoomMat simple={simpleMaterials} color="#2e2017" roughness={0.65} />
        </mesh>
        <mesh position={[0.04, 1.85, -0.5]}>
          <boxGeometry args={[0.14, 1.5, 0.07]} />
          <RoomMat simple={simpleMaterials} color="#2e2017" roughness={0.65} />
        </mesh>
        {/* Moody Dusk/Night Sky Backdrop Outside Window */}
        <mesh position={[-0.35, 1.85, -0.5]} rotation={[0, Math.PI / 2, 0]}>
          <planeGeometry args={[3.4, 1.8]} />
          <meshBasicMaterial color={horrorMode ? '#09141c' : DUSK_SKY[tIdx]} />
        </mesh>
      </group>

      {/* WOVEN CARPET UNDER TABLE */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.008, -0.15]} receiveShadow={enableShadows}>
        <planeGeometry args={[4.4, 3.2]} />
        <RoomMat simple={simpleMaterials} color="#5e3126" roughness={0.95} />
      </mesh>

      {/* CENTER MEETING TABLE + TOPOGRAPHIC MAP */}
      <group position={[0, 0, -0.15]}>
        <mesh position={[0, 0.76, 0]} castShadow={enableShadows} receiveShadow={enableShadows}>
          <boxGeometry args={[2.5, 0.09, 1.35]} />
          <RoomMat simple={simpleMaterials} map={textures.tableWoodTex} roughness={0.62} />
        </mesh>
        {[
          [-1.1, 0.38, -0.55],
          [1.1, 0.38, -0.55],
          [-1.1, 0.38, 0.55],
          [1.1, 0.38, 0.55],
        ].map((pos, idx) => (
          <mesh key={idx} position={pos} castShadow={enableShadows} receiveShadow={enableShadows}>
            <boxGeometry args={[0.09, 0.76, 0.09]} />
            <RoomMat simple={simpleMaterials} color="#2b1b11" roughness={0.7} />
          </mesh>
        ))}

        {/* Topographic Map on Table */}
        <mesh rotation={[-Math.PI / 2, 0, 0.06]} position={[-0.1, 0.812, 0.05]} receiveShadow={enableShadows}>
          <planeGeometry args={[1.15, 0.76]} />
          <RoomMat simple={simpleMaterials} map={textures.mapTex} roughness={0.85} />
        </mesh>

        {/* Coffee Mug + Notebook prop */}
        <mesh position={[0.68, 0.855, -0.28]} castShadow={enableShadows}>
          <cylinderGeometry args={[0.06, 0.055, 0.11, lowResTextures ? 8 : 12]} />
          <RoomMat simple={simpleMaterials} color="#d8d2c7" roughness={0.4} />
        </mesh>
        <mesh position={[-0.85, 0.835, 0.32]} castShadow={enableShadows}>
          <boxGeometry args={[0.24, 0.06, 0.18]} />
          <RoomMat simple={simpleMaterials} color="#2a573f" roughness={0.6} />
        </mesh>
      </group>

      {/* INTERACTABLE: PAPAN MADING (BULLETIN BOARD) on Back Wall */}
      <group position={[-0.15, 1.85, -roomD / 2 + 0.14]}>
        <mesh castShadow={enableShadows} receiveShadow={enableShadows}>
          <boxGeometry args={[2.15, 1.32, 0.07]} />
          <RoomMat simple={simpleMaterials} color="#422b1a" roughness={0.7} />
        </mesh>
        <mesh position={[0, 0, 0.042]}>
          <planeGeometry args={[1.98, 1.16]} />
          <RoomMat
            simple={simpleMaterials}
            map={textures.madingTex}
            roughness={0.88}
            emissive={activeTargetId === 'mading' ? '#7a5226' : '#000000'}
            emissiveIntensity={activeTargetId === 'mading' ? 0.35 : 0}
          />
        </mesh>
      </group>

      {/* INTERACTABLE: RAK ARSIP 1998 (ARCHIVE SHELF) — Back Right Corner */}
      <group position={[4.55, 0, -3.85]}>
        <mesh position={[0, 1.15, 0]} castShadow={enableShadows} receiveShadow={enableShadows}>
          <boxGeometry args={[1.65, 2.3, 0.62]} />
          <RoomMat simple={simpleMaterials} color="#34383e" metalness={0.45} roughness={0.6} />
        </mesh>
        {[0.45, 1.0, 1.55, 2.05].map((y, i) => (
          <group key={i} position={[0, y, 0.05]}>
            <mesh>
              <boxGeometry args={[1.55, 0.05, 0.58]} />
              <RoomMat simple={simpleMaterials} color="#222529" metalness={0.5} roughness={0.5} />
            </mesh>
            <mesh position={[-0.45, 0.18, 0.02]} castShadow={enableShadows}>
              <boxGeometry args={[0.42, 0.3, 0.4]} />
              <RoomMat simple={simpleMaterials} color={i === 1 ? '#692d29' : '#6e5e4d'} roughness={0.9} />
            </mesh>
            <mesh position={[0.25, 0.16, 0.04]} castShadow={enableShadows}>
              <boxGeometry args={[0.52, 0.26, 0.36]} />
              <RoomMat simple={simpleMaterials} color="#524a41" roughness={0.9} />
            </mesh>
          </group>
        ))}

        {/* Highlighted 1998 Sealed Black-Tape Folder */}
        <mesh position={[0.15, 1.24, 0.28]} castShadow={enableShadows}>
          <boxGeometry args={[0.38, 0.09, 0.28]} />
          <RoomMat
            simple={simpleMaterials}
            color="#291d19"
            emissive={archiveReady || activeTargetId === 'arsip1998' ? '#b83232' : '#000000'}
            emissiveIntensity={archiveReady || activeTargetId === 'arsip1998' ? 0.65 : 0}
            roughness={0.85}
          />
        </mesh>

        {/* Brass Padlock (visible until unlocked) */}
        {!archiveUnlocked && (
          <group position={[0.15, 1.26, 0.45]}>
            <mesh>
              <boxGeometry args={[0.09, 0.1, 0.045]} />
              <RoomMat simple={simpleMaterials} color="#b88e3d" metalness={0.7} roughness={0.35} />
            </mesh>
            <mesh position={[0, 0.06, 0]}>
              <boxGeometry args={[0.06, 0.04, 0.02]} />
              <RoomMat simple={simpleMaterials} color="#787c82" metalness={0.8} roughness={0.3} />
            </mesh>
          </group>
        )}
      </group>

      {/* SOFA (Right Front Corner) */}
      <group position={[4.55, 0, 2.65]} rotation={[0, -Math.PI / 2, 0]}>
        <mesh position={[0, 0.28, 0]} castShadow={enableShadows} receiveShadow={enableShadows}>
          <boxGeometry args={[2.15, 0.45, 0.85]} />
          <RoomMat simple={simpleMaterials} color="#45343e" roughness={0.9} />
        </mesh>
        <mesh position={[0, 0.72, -0.34]} castShadow={enableShadows} receiveShadow={enableShadows}>
          <boxGeometry args={[2.15, 0.55, 0.2]} />
          <RoomMat simple={simpleMaterials} color="#382932" roughness={0.9} />
        </mesh>
        <mesh position={[-1.0, 0.5, 0]} castShadow={enableShadows}>
          <boxGeometry args={[0.18, 0.5, 0.85]} />
          <RoomMat simple={simpleMaterials} color="#382932" roughness={0.9} />
        </mesh>
        <mesh position={[1.0, 0.5, 0]} castShadow={enableShadows}>
          <boxGeometry args={[0.18, 0.5, 0.85]} />
          <RoomMat simple={simpleMaterials} color="#382932" roughness={0.9} />
        </mesh>
      </group>

      {/* SNACK TABLE & BACKPACK CORNER (Left Front Corner) */}
      <group position={[-4.35, 0, 2.85]}>
        <mesh position={[0, 0.28, 0]} castShadow={enableShadows} receiveShadow={enableShadows}>
          <boxGeometry args={[1.15, 0.54, 0.72]} />
          <RoomMat simple={simpleMaterials} map={textures.tableWoodTex} roughness={0.7} />
        </mesh>
        <mesh position={[0.25, 0.57, 0.08]} castShadow={enableShadows}>
          <cylinderGeometry args={[0.16, 0.13, 0.04, lowResTextures ? 8 : 12]} />
          <RoomMat simple={simpleMaterials} color="#ded7cb" roughness={0.4} />
        </mesh>
        <mesh position={[-0.75, 0.42, -0.85]} rotation={[0, 0.3, 0.08]} castShadow={enableShadows}>
          <boxGeometry args={[0.42, 0.82, 0.32]} />
          <RoomMat simple={simpleMaterials} color="#2c473b" roughness={0.88} />
        </mesh>
        <mesh position={[-0.78, 0.38, -1.32]} rotation={[0, 0.15, -0.05]} castShadow={enableShadows}>
          <boxGeometry args={[0.4, 0.76, 0.3]} />
          <RoomMat simple={simpleMaterials} color="#633026" roughness={0.88} />
        </mesh>
      </group>

      {/* FLOOR STANDING LAMP & OLD CRATE (Back Left Corner) */}
      <group position={[-4.8, 0, -3.8]}>
        <mesh position={[0, 0.9, 0]} castShadow={enableShadows}>
          <cylinderGeometry args={[0.03, 0.04, 1.8, lowResTextures ? 6 : 10]} />
          <RoomMat simple={simpleMaterials} color="#2c2724" metalness={0.5} roughness={0.5} />
        </mesh>
        <mesh position={[0, 1.85, 0]}>
          <cylinderGeometry args={[0.18, 0.28, 0.34, lowResTextures ? 8 : 12, 1, true]} />
          <meshBasicMaterial color={horrorMode ? '#182f3b' : '#e09a4e'} side={2} />
        </mesh>
      </group>
      {/* Cardboard crate holding torn note */}
      <mesh position={[-3.95, 0.17, -3.75]} rotation={[0, 0.2, 0]} castShadow={enableShadows} receiveShadow={enableShadows}>
        <boxGeometry args={[0.48, 0.34, 0.42]} />
        <RoomMat simple={simpleMaterials} color="#694f35" roughness={0.92} />
      </mesh>

      {/* ==================== 4 COLLECTIBLE 3D STORY ITEMS ==================== */}

      {/* 1. Senter Tua (on snack table) */}
      {!has('flashlight') && (
        <group position={[-4.25, 0.58, 2.68]} rotation={[0, 0.65, Math.PI / 2]}>
          <mesh>
            <cylinderGeometry args={[0.028, 0.026, 0.22, 8]} />
            <RoomMat simple={simpleMaterials} color="#26292e" metalness={0.6} roughness={0.4} />
          </mesh>
          <mesh position={[0, 0.12, 0]}>
            <cylinderGeometry args={[0.044, 0.03, 0.055, 8]} />
            <RoomMat simple={simpleMaterials} color="#40454d" metalness={0.6} roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.15, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.038, 8]} />
            <meshBasicMaterial color="#ffe2a3" />
          </mesh>
          {searchActive && (
            <mesh
              ref={(el) => { glintRefs.current[0] = el; }}
              position={[-0.025, 0.02, 0]}
              rotation={[0, -Math.PI / 2, 0]}
            >
              <ringGeometry args={[0.14, 0.18, 16]} />
              <meshBasicMaterial
                color={activeTargetId === 'flashlight' ? '#ffffff' : '#f2b149'}
                transparent
                opacity={activeTargetId === 'flashlight' ? 0.95 : 0.72}
                side={2}
              />
            </mesh>
          )}
        </group>
      )}

      {/* 2. Kompas Kuningan (on center table corner) */}
      {!has('compass') && (
        <group position={[0.88, 0.825, 0.35]}>
          <mesh>
            <cylinderGeometry args={[0.075, 0.075, 0.03, 10]} />
            <RoomMat simple={simpleMaterials} color="#c99b40" metalness={0.75} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0.017, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.06, 10]} />
            <meshBasicMaterial color="#1a2229" />
          </mesh>
          <mesh position={[0, 0.02, 0]} rotation={[0, 0.8, 0]}>
            <boxGeometry args={[0.014, 0.005, 0.09]} />
            <meshBasicMaterial color="#e0483e" />
          </mesh>
          {searchActive && (
            <mesh
              ref={(el) => { glintRefs.current[1] = el; }}
              position={[0, -0.008, 0]}
              rotation={[-Math.PI / 2, 0, 0]}
            >
              <ringGeometry args={[0.11, 0.145, 16]} />
              <meshBasicMaterial
                color={activeTargetId === 'compass' ? '#ffffff' : '#f2b149'}
                transparent
                opacity={activeTargetId === 'compass' ? 0.95 : 0.72}
              />
            </mesh>
          )}
        </group>
      )}

      {/* 3. Kunci Gembok '98 (on left windowsill) */}
      {!has('archive_key') && (
        <group position={[-5.48, 1.132, -0.35]} rotation={[0, 0.4, 0]}>
          <mesh position={[0, 0, 0]}>
            <boxGeometry args={[0.02, 0.012, 0.13]} />
            <RoomMat simple={simpleMaterials} color="#d4a64a" metalness={0.8} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0, -0.075]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.016, 0.032, 10]} />
            <meshBasicMaterial color="#d4a64a" side={2} />
          </mesh>
          <mesh position={[0.018, 0, 0.045]}>
            <boxGeometry args={[0.024, 0.012, 0.026]} />
            <RoomMat simple={simpleMaterials} color="#d4a64a" metalness={0.8} roughness={0.3} />
          </mesh>
          {searchActive && (
            <mesh
              ref={(el) => { glintRefs.current[2] = el; }}
              position={[0, 0.002, 0]}
              rotation={[-Math.PI / 2, 0, 0]}
            >
              <ringGeometry args={[0.095, 0.13, 16]} />
              <meshBasicMaterial
                color={activeTargetId === 'archive_key' ? '#ffffff' : '#ff9f43'}
                transparent
                opacity={activeTargetId === 'archive_key' ? 0.95 : 0.78}
              />
            </mesh>
          )}
        </group>
      )}

      {/* 4. Sobekan Peta Jalur (on cardboard crate near back-left lamp) */}
      {!has('torn_note') && (
        <group position={[-3.95, 0.355, -3.75]} rotation={[0, 0.55, 0]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.24, 0.18]} />
            <RoomMat simple={simpleMaterials} color="#e6d6b5" roughness={0.9} side={2} />
          </mesh>
          <mesh position={[0.02, 0.004, 0.01]} rotation={[-Math.PI / 2, 0, 0.4]}>
            <planeGeometry args={[0.14, 0.018]} />
            <meshBasicMaterial color="#b02c25" />
          </mesh>
          {searchActive && (
            <mesh
              ref={(el) => { glintRefs.current[3] = el; }}
              position={[0, 0.005, 0]}
              rotation={[-Math.PI / 2, 0, 0]}
            >
              <ringGeometry args={[0.16, 0.2, 16]} />
              <meshBasicMaterial
                color={activeTargetId === 'torn_note' ? '#ffffff' : '#f2b149'}
                transparent
                opacity={activeTargetId === 'torn_note' ? 0.95 : 0.72}
              />
            </mesh>
          )}
        </group>
      )}
    </group>
  );
}
