import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { createProceduralTextures } from '../textures';

export default function SecretariatRoom({ horrorMode, archiveReady, activeTargetId }) {
  const textures = useMemo(() => createProceduralTextures(), []);
  const ceilingLightRef = useRef();
  const archiveGlowRef = useRef();

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (ceilingLightRef.current) {
      if (horrorMode) {
        // Subtle eerie fluorescent flicker in horror flashback mode
        const flick = Math.sin(t * 23) * Math.sin(t * 7.3) > 0.72 ? 0.55 : 0.12;
        ceilingLightRef.current.intensity = flick;
      } else {
        ceilingLightRef.current.intensity = 1.65;
      }
    }
    if (archiveGlowRef.current) {
      archiveGlowRef.current.intensity = archiveReady || horrorMode
        ? 0.9 + Math.sin(t * 3.5) * 0.35
        : 0;
    }
  });

  const roomW = 11.4;
  const roomD = 9.4;
  const roomH = 3.6;

  return (
    <group>
      {/* Dynamic Atmospheric Fog */}
      {horrorMode ? (
        <fogExp2 attach="fog" args={['#091218', 0.19]} />
      ) : (
        <fog attach="fog" args={['#2b211a', 8.5, 22]} />
      )}

      {/* Ambient & Hemisphere Base Lighting */}
      <hemisphereLight
        args={horrorMode ? ['#1f3e4f', '#070b0f', 0.25] : ['#ffe7c2', '#4c382a', 0.72]}
      />

      {/* Warm Late-Afternoon Sunlight Streaming Through Left Window */}
      <directionalLight
        position={[-9.5, 5.2, -1.2]}
        intensity={horrorMode ? 0.15 : 2.35}
        color={horrorMode ? '#4a7b94' : '#ffbf78'}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-near={1}
        shadow-camera-far={24}
        shadow-camera-left={-7}
        shadow-camera-right={7}
        shadow-camera-top={6}
        shadow-camera-bottom={-6}
        shadow-bias={-0.0004}
      />

      {/* Main Overhead Secretariat Ceiling Lamp */}
      <pointLight
        ref={ceilingLightRef}
        position={[0, 3.25, -0.3]}
        intensity={horrorMode ? 0.2 : 1.65}
        distance={13}
        decay={1.6}
        color={horrorMode ? '#7db8cc' : '#ffdfb3'}
        castShadow
      />

      {/* Warm Corner Lamp near Sofa */}
      <pointLight
        position={[4.2, 2.2, 2.8]}
        intensity={horrorMode ? 0.08 : 0.75}
        distance={7}
        decay={2}
        color={horrorMode ? '#487085' : '#ffbe73'}
      />

      {/* Eerie Glow on Archive Shelf 1998 when active */}
      <pointLight
        ref={archiveGlowRef}
        position={[4.5, 1.5, -3.5]}
        intensity={0}
        distance={4.5}
        color="#d94f4f"
      />

      {/* FLOOR */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[roomW, roomD]} />
        <meshStandardMaterial
          map={textures.floorMap}
          bumpMap={textures.floorBump}
          bumpScale={0.025}
          roughness={0.76}
          metalness={0.04}
        />
      </mesh>

      {/* CEILING */}
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, roomH, 0]}>
        <planeGeometry args={[roomW, roomD]} />
        <meshStandardMaterial map={textures.ceilingMap} roughness={0.92} />
      </mesh>

      {/* Ceiling Fluorescent Fixture */}
      <group position={[0, roomH - 0.06, -0.3]}>
        <mesh>
          <boxGeometry args={[1.6, 0.08, 0.42]} />
          <meshStandardMaterial color="#3b3835" roughness={0.6} />
        </mesh>
        <mesh position={[0, -0.045, 0]}>
          <boxGeometry args={[1.46, 0.02, 0.3]} />
          <meshStandardMaterial
            color={horrorMode ? '#6ba3b8' : '#fff5e0'}
            emissive={horrorMode ? '#3a6c80' : '#ffdfad'}
            emissiveIntensity={horrorMode ? 0.5 : 1.8}
          />
        </mesh>
      </group>

      {/* BACK WALL (-Z) */}
      <mesh position={[0, roomH / 2, -roomD / 2]} receiveShadow>
        <boxGeometry args={[roomW, roomH, 0.2]} />
        <meshStandardMaterial
          map={textures.wallMap}
          bumpMap={textures.wallBump}
          bumpScale={0.018}
          roughness={0.88}
        />
      </mesh>

      {/* FRONT WALL (+Z, with Entrance Door) */}
      <mesh position={[0, roomH / 2, roomD / 2]} receiveShadow>
        <boxGeometry args={[roomW, roomH, 0.2]} />
        <meshStandardMaterial
          map={textures.wallMap}
          bumpMap={textures.wallBump}
          bumpScale={0.018}
          roughness={0.88}
        />
      </mesh>

      {/* Wooden Entrance Door on +Z Wall */}
      <group position={[0.2, 1.15, roomD / 2 - 0.11]}>
        <mesh receiveShadow castShadow>
          <boxGeometry args={[1.15, 2.3, 0.08]} />
          <meshStandardMaterial map={textures.tableWoodTex} roughness={0.7} />
        </mesh>
        {/* Door Handle */}
        <mesh position={[0.42, -0.05, -0.07]}>
          <sphereGeometry args={[0.045, 12, 12]} />
          <meshStandardMaterial color="#c8a86b" metalness={0.7} roughness={0.3} />
        </mesh>
      </group>

      {/* RIGHT WALL (+X) */}
      <mesh position={[roomW / 2, roomH / 2, 0]} rotation={[0, -Math.PI / 2, 0]} receiveShadow>
        <boxGeometry args={[roomD, roomH, 0.2]} />
        <meshStandardMaterial
          map={textures.wallMap}
          bumpMap={textures.wallBump}
          bumpScale={0.018}
          roughness={0.88}
        />
      </mesh>

      {/* LEFT WALL (-X) WITH CAMPUS WINDOW */}
      <group position={[-roomW / 2, 0, 0]}>
        {/* Lower wall under window */}
        <mesh position={[0, 0.55, 0]} receiveShadow>
          <boxGeometry args={[0.2, 1.1, roomD]} />
          <meshStandardMaterial map={textures.wallMap} roughness={0.88} />
        </mesh>
        {/* Upper wall above window */}
        <mesh position={[0, 3.1, 0]} receiveShadow>
          <boxGeometry args={[0.2, 1.0, roomD]} />
          <meshStandardMaterial map={textures.wallMap} roughness={0.88} />
        </mesh>
        {/* Left pillar */}
        <mesh position={[0, 1.85, -3.35]} receiveShadow>
          <boxGeometry args={[0.2, 1.55, 2.7]} />
          <meshStandardMaterial map={textures.wallMap} roughness={0.88} />
        </mesh>
        {/* Right pillar */}
        <mesh position={[0, 1.85, 2.85]} receiveShadow>
          <boxGeometry args={[0.2, 1.55, 3.7]} />
          <meshStandardMaterial map={textures.wallMap} roughness={0.88} />
        </mesh>
        {/* Window Frame & Mullions */}
        <mesh position={[0.04, 1.85, -0.5]}>
          <boxGeometry args={[0.14, 0.07, 3.0]} />
          <meshStandardMaterial color="#3b2b20" roughness={0.65} />
        </mesh>
        <mesh position={[0.04, 1.85, -0.5]}>
          <boxGeometry args={[0.14, 1.5, 0.07]} />
          <meshStandardMaterial color="#3b2b20" roughness={0.65} />
        </mesh>
        {/* Glowing Sky Backdrop Outside Window */}
        <mesh position={[-0.35, 1.85, -0.5]} rotation={[0, Math.PI / 2, 0]}>
          <planeGeometry args={[3.4, 1.8]} />
          <meshStandardMaterial
            color={horrorMode ? '#0d1b26' : '#f2a866'}
            emissive={horrorMode ? '#142938' : '#e8954d'}
            emissiveIntensity={horrorMode ? 0.35 : 1.1}
          />
        </mesh>
      </group>

      {/* WOVEN CARPET UNDER TABLE */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.008, -0.15]} receiveShadow>
        <planeGeometry args={[4.4, 3.2]} />
        <meshStandardMaterial color="#6e3b2e" roughness={0.95} />
      </mesh>

      {/* CENTER MEETING TABLE + TOPOGRAPHIC MAP */}
      <group position={[0, 0, -0.15]}>
        {/* Tabletop */}
        <mesh position={[0, 0.76, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.5, 0.09, 1.35]} />
          <meshStandardMaterial map={textures.tableWoodTex} roughness={0.62} />
        </mesh>
        {/* Table Legs */}
        {[
          [-1.1, 0.38, -0.55],
          [1.1, 0.38, -0.55],
          [-1.1, 0.38, 0.55],
          [1.1, 0.38, 0.55],
        ].map((pos, idx) => (
          <mesh key={idx} position={pos} castShadow receiveShadow>
            <boxGeometry args={[0.09, 0.76, 0.09]} />
            <meshStandardMaterial color="#2f1e13" roughness={0.7} />
          </mesh>
        ))}

        {/* Topographic Map on Table */}
        <mesh rotation={[-Math.PI / 2, 0, 0.06]} position={[-0.1, 0.812, 0.05]} receiveShadow>
          <planeGeometry args={[1.15, 0.76]} />
          <meshStandardMaterial map={textures.mapTex} roughness={0.85} />
        </mesh>

        {/* Compass + Coffee Mug + Flashlight prop on Table */}
        <mesh position={[0.68, 0.83, -0.25]} castShadow>
          <cylinderGeometry args={[0.06, 0.055, 0.11, 14]} />
          <meshStandardMaterial color="#d8d2c7" roughness={0.4} />
        </mesh>
        <mesh position={[-0.85, 0.835, 0.32]} castShadow>
          <boxGeometry args={[0.24, 0.06, 0.18]} />
          <meshStandardMaterial color="#2d6346" roughness={0.6} />
        </mesh>
      </group>

      {/* INTERACTABLE: PAPAN MADING (BULLETIN BOARD) on Back Wall */}
      <group position={[-0.15, 1.85, -roomD / 2 + 0.14]} userData={{ interactId: 'mading' }}>
        {/* Wood Frame */}
        <mesh castShadow receiveShadow>
          <boxGeometry args={[2.15, 1.32, 0.07]} />
          <meshStandardMaterial color="#4a311e" roughness={0.7} />
        </mesh>
        {/* Cork & Papers */}
        <mesh position={[0, 0, 0.042]}>
          <planeGeometry args={[1.98, 1.16]} />
          <meshStandardMaterial
            map={textures.madingTex}
            roughness={0.88}
            emissive={activeTargetId === 'mading' ? '#7a5226' : '#000000'}
            emissiveIntensity={activeTargetId === 'mading' ? 0.35 : 0}
          />
        </mesh>
      </group>

      {/* INTERACTABLE: RAK ARSIP 1998 (ARCHIVE SHELF) — Back Right Corner */}
      <group position={[4.55, 0, -3.85]} userData={{ interactId: 'arsip1998' }}>
        {/* Metal Shelf Frame */}
        <mesh position={[0, 1.15, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.65, 2.3, 0.62]} />
          <meshStandardMaterial color="#383c42" metalness={0.45} roughness={0.6} />
        </mesh>
        {/* Shelf Dividers & Dusty Folders */}
        {[0.45, 1.0, 1.55, 2.05].map((y, i) => (
          <group key={i} position={[0, y, 0.05]}>
            <mesh>
              <boxGeometry args={[1.55, 0.05, 0.58]} />
              <meshStandardMaterial color="#25282c" metalness={0.5} roughness={0.5} />
            </mesh>
            {/* Assorted Archive Boxes */}
            <mesh position={[-0.45, 0.18, 0.02]} castShadow>
              <boxGeometry args={[0.42, 0.3, 0.4]} />
              <meshStandardMaterial color={i === 1 ? '#6e322e' : '#7a6855'} roughness={0.9} />
            </mesh>
            <mesh position={[0.25, 0.16, 0.04]} castShadow>
              <boxGeometry args={[0.52, 0.26, 0.36]} />
              <meshStandardMaterial color="#585046" roughness={0.9} />
            </mesh>
          </group>
        ))}
        {/* Highlighted 1998 Sealed Black-Tape Folder */}
        <mesh position={[0.15, 1.24, 0.28]} castShadow>
          <boxGeometry args={[0.38, 0.09, 0.28]} />
          <meshStandardMaterial
            color="#291d19"
            emissive={archiveReady || activeTargetId === 'arsip1998' ? '#b83232' : '#000000'}
            emissiveIntensity={archiveReady || activeTargetId === 'arsip1998' ? 0.65 : 0}
            roughness={0.85}
          />
        </mesh>
      </group>

      {/* SOFA & SMALL COFFEE TABLE (Right Front Corner) */}
      <group position={[4.55, 0, 2.65]} rotation={[0, -Math.PI / 2, 0]}>
        <mesh position={[0, 0.28, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.15, 0.45, 0.85]} />
          <meshStandardMaterial color="#4a3843" roughness={0.9} />
        </mesh>
        <mesh position={[0, 0.72, -0.34]} castShadow receiveShadow>
          <boxGeometry args={[2.15, 0.55, 0.2]} />
          <meshStandardMaterial color="#3d2d37" roughness={0.9} />
        </mesh>
        <mesh position={[-1.0, 0.5, 0]} castShadow>
          <boxGeometry args={[0.18, 0.5, 0.85]} />
          <meshStandardMaterial color="#3d2d37" roughness={0.9} />
        </mesh>
        <mesh position={[1.0, 0.5, 0]} castShadow>
          <boxGeometry args={[0.18, 0.5, 0.85]} />
          <meshStandardMaterial color="#3d2d37" roughness={0.9} />
        </mesh>
      </group>

      {/* SNACK TABLE & ACOUSTIC GUITAR CORNER (Left Front Corner) */}
      <group position={[-4.35, 0, 2.85]}>
        <mesh position={[0, 0.28, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.15, 0.54, 0.72]} />
          <meshStandardMaterial map={textures.tableWoodTex} roughness={0.7} />
        </mesh>
        {/* Gorengan Plate */}
        <mesh position={[0.1, 0.57, 0]} castShadow>
          <cylinderGeometry args={[0.18, 0.15, 0.04, 16]} />
          <meshStandardMaterial color="#e6dfd3" roughness={0.4} />
        </mesh>
        {/* Carrier Backpacks stacked against left wall */}
        <mesh position={[-0.75, 0.42, -0.85]} rotation={[0, 0.3, 0.08]} castShadow>
          <boxGeometry args={[0.42, 0.82, 0.32]} />
          <meshStandardMaterial color="#2f4f41" roughness={0.88} />
        </mesh>
        <mesh position={[-0.78, 0.38, -1.32]} rotation={[0, 0.15, -0.05]} castShadow>
          <boxGeometry args={[0.4, 0.76, 0.3]} />
          <meshStandardMaterial color="#6e362b" roughness={0.88} />
        </mesh>
      </group>

      {/* FLOOR STANDING WARM LAMP (Back Left Corner) */}
      <group position={[-4.8, 0, -3.8]}>
        <mesh position={[0, 0.9, 0]} castShadow>
          <cylinderGeometry args={[0.03, 0.04, 1.8, 10]} />
          <meshStandardMaterial color="#2c2724" metalness={0.5} roughness={0.5} />
        </mesh>
        <mesh position={[0, 1.85, 0]}>
          <cylinderGeometry args={[0.18, 0.28, 0.34, 14, 1, true]} />
          <meshStandardMaterial
            color="#e3cba4"
            emissive={horrorMode ? '#1e3845' : '#ffbd70'}
            emissiveIntensity={horrorMode ? 0.15 : 0.7}
            side={2}
          />
        </mesh>
      </group>
    </group>
  );
}
