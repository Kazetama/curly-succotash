import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { audio } from '../audio';

function lerpAngle(current, target, factor) {
  let diff = target - current;
  while (diff < -Math.PI) diff += Math.PI * 2;
  while (diff > Math.PI) diff -= Math.PI * 2;
  return current + diff * factor;
}

// Shared geometries across all character instances to minimize GPU buffers
const GEO = {
  shoe: new THREE.BoxGeometry(0.16, 0.12, 0.26),
  leg: new THREE.BoxGeometry(0.16, 0.62, 0.18),
  thigh: new THREE.BoxGeometry(0.16, 0.42, 0.17),
  shin: new THREE.BoxGeometry(0.15, 0.36, 0.16),
  sitShoe: new THREE.BoxGeometry(0.16, 0.11, 0.24),
  torso: new THREE.BoxGeometry(0.46, 0.58, 0.24),
  arm: new THREE.BoxGeometry(0.14, 0.54, 0.15),
  hand: new THREE.BoxGeometry(0.12, 0.12, 0.12),
  neck: new THREE.BoxGeometry(0.14, 0.1, 0.14),
  head: new THREE.BoxGeometry(0.34, 0.34, 0.34),
  hairTop: new THREE.BoxGeometry(0.365, 0.14, 0.37),
  hairBack: new THREE.BoxGeometry(0.36, 0.24, 0.06),
  eye: new THREE.BoxGeometry(0.045, 0.045, 0.01),
};

// Cached 3D Sprite textures for nameplates (zero per-frame DOM reflow)
const nameplateCache = new Map();

function getNameplateTexture(name, talked, isTarget, showBadge) {
  const key = `${name}_${talked ? 1 : 0}_${isTarget ? 1 : 0}_${showBadge ? 1 : 0}`;
  const cached = nameplateCache.get(key);
  if (cached) return cached;

  const w = 256;
  const h = 64;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  ctx.clearRect(0, 0, w, h);

  ctx.font = 'bold 26px "Segoe UI", system-ui, sans-serif';
  const textWidth = ctx.measureText(name).width;
  const badgeExtra = showBadge ? 42 : 0;
  const pillW = Math.min(w - 8, Math.max(104, textWidth + 36 + badgeExtra));
  const pillH = 46;
  const x = (w - pillW) / 2;
  const y = (h - pillH) / 2;
  const r = 12;

  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + pillW - r, y);
  ctx.quadraticCurveTo(x + pillW, y, x + pillW, y + r);
  ctx.lineTo(x + pillW, y + pillH - r);
  ctx.quadraticCurveTo(x + pillW, y + pillH, x + pillW - r, y + pillH);
  ctx.lineTo(x + r, y + pillH);
  ctx.quadraticCurveTo(x, y + pillH, x, y + pillH - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();

  ctx.fillStyle = isTarget ? 'rgba(38, 26, 16, 0.94)' : 'rgba(16, 12, 10, 0.8)';
  ctx.fill();
  ctx.lineWidth = isTarget ? 3 : 2;
  ctx.strokeStyle = isTarget ? '#f2b149' : 'rgba(255, 255, 255, 0.28)';
  ctx.stroke();

  ctx.fillStyle = '#f6efe7';
  ctx.textBaseline = 'middle';
  ctx.textAlign = showBadge ? 'left' : 'center';
  const textX = showBadge ? x + 16 : w / 2;
  ctx.fillText(name, textX, h / 2 + 1);

  if (showBadge) {
    const bx = x + pillW - 22;
    const by = h / 2;
    ctx.beginPath();
    ctx.arc(bx, by, 13, 0, Math.PI * 2);
    ctx.fillStyle = talked ? '#5ea873' : '#e59a4c';
    ctx.fill();

    ctx.fillStyle = talked ? '#0e1e13' : '#1c1209';
    ctx.font = 'bold 19px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(talked ? '✓' : '!', bx, by + 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  nameplateCache.set(key, tex);
  return tex;
}

function CharMat({ simple, roughness, metalness, ...props }) {
  if (simple) {
    return <meshLambertMaterial {...props} />;
  }
  return <meshStandardMaterial roughness={roughness} metalness={metalness} {...props} />;
}

const BlockyCharacter = React.memo(function BlockyCharacter({
  character,
  talked,
  isTarget,
  isFocused,
  isSpeaking,
  isCinematic,
  horrorMode,
  walkTarget,
  livePosRef,
  quality,
}) {
  const simple = quality?.simpleMaterials ?? true;
  const enableShadows = Boolean(quality?.shadows);

  const groupRef = useRef();
  const torsoRef = useRef();
  const headRef = useRef();
  const leftArmRef = useRef();
  const rightArmRef = useRef();
  const leftLegRef = useRef();
  const rightLegRef = useRef();
  const worldPosRef = useRef(new THREE.Vector3());
  const walkCycleRef = useRef(0);

  const phaseOffset = useRef(Math.random() * Math.PI * 2);
  const isSitting = character.activity === 'tea_sit';

  // Preserve live position if Canvas remounts mid-game (e.g. quality switch)
  useEffect(() => {
    if (!groupRef.current) return;
    if (livePosRef?.current && livePosRef.current.lengthSq() > 0) {
      groupRef.current.position.copy(livePosRef.current);
    }
  }, [livePosRef]);

  const nameplateTex = useMemo(() => {
    if (horrorMode || isCinematic) return null;
    return getNameplateTexture(
      character.name,
      talked,
      isTarget,
      character.id !== 'dimas'
    );
  }, [character.name, character.id, talked, isTarget, horrorMode, isCinematic]);

  useFrame(({ clock, camera }, delta) => {
    if (!groupRef.current) return;
    const dt = Math.min(delta, 0.05);
    const t = clock.getElapsedTime() + phaseOffset.current;

    // 0. Optional scripted walk-in (used when Dimas strides through the doorway)
    let isWalking = false;
    if (walkTarget && !isSitting) {
      const dx = walkTarget[0] - groupRef.current.position.x;
      const dz = walkTarget[2] - groupRef.current.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.04) {
        isWalking = true;
        const speed = 2.05;
        const step = Math.min(dist, speed * dt);
        groupRef.current.position.x += (dx / dist) * step;
        groupRef.current.position.z += (dz / dist) * step;
        walkCycleRef.current += dt * 9.5;
        audio.playFootstep(false);
      } else {
        groupRef.current.position.x = walkTarget[0];
        groupRef.current.position.z = walkTarget[2];
      }
    }

    if (livePosRef?.current) {
      livePosRef.current.copy(groupRef.current.position);
    }

    // Leg swing animation during walk-in (or smooth settle)
    if (!isSitting && leftLegRef.current && rightLegRef.current) {
      if (isWalking) {
        const swing = Math.sin(walkCycleRef.current) * 0.48;
        leftLegRef.current.rotation.x = swing;
        rightLegRef.current.rotation.x = -swing;
      } else {
        const settle = 1 - Math.exp(-10 * dt);
        leftLegRef.current.rotation.x *= 1 - settle;
        rightLegRef.current.rotation.x *= 1 - settle;
      }
    }

    const baseTorsoY = isSitting ? 0.82 : 1.02;

    if (isWalking) {
      if (walkTarget) {
        const walkAngle = Math.atan2(
          walkTarget[0] - groupRef.current.position.x,
          walkTarget[2] - groupRef.current.position.z
        );
        if (Math.hypot(walkTarget[0] - groupRef.current.position.x, walkTarget[2] - groupRef.current.position.z) > 0.08) {
          groupRef.current.rotation.y = lerpAngle(groupRef.current.rotation.y, walkAngle, 0.16);
        }
      }
      if (torsoRef.current) {
        torsoRef.current.position.y = baseTorsoY + Math.abs(Math.sin(walkCycleRef.current)) * 0.04;
        torsoRef.current.rotation.x = 0.08;
        torsoRef.current.rotation.z = Math.sin(walkCycleRef.current) * 0.03;
      }
      if (headRef.current) {
        headRef.current.rotation.x = 0;
        headRef.current.rotation.y = 0;
      }
      if (leftArmRef.current && rightArmRef.current) {
        const swing = Math.sin(walkCycleRef.current) * 0.42;
        leftArmRef.current.rotation.x = -swing;
        leftArmRef.current.rotation.z = 0.1;
        rightArmRef.current.rotation.x = -0.35 + swing * 0.5;
        rightArmRef.current.rotation.z = -0.1;
      }
      return;
    }

    // 1. Body rotation: turn toward camera/player when focused or speaking
    groupRef.current.getWorldPosition(worldPosRef.current);
    const angleToPlayer = Math.atan2(
      camera.position.x - worldPosRef.current.x,
      camera.position.z - worldPosRef.current.z
    );

    if (isFocused || isSpeaking) {
      if (!isSitting) {
        groupRef.current.rotation.y = lerpAngle(groupRef.current.rotation.y, angleToPlayer, 1 - Math.exp(-7 * dt));
      }
      if (headRef.current) {
        const relAngle = isSitting
          ? Math.max(
              -1.05,
              Math.min(
                1.05,
                Math.atan2(
                  Math.sin(angleToPlayer - character.rotationY),
                  Math.cos(angleToPlayer - character.rotationY)
                )
              )
            )
          : 0;
        headRef.current.rotation.y = THREE.MathUtils.lerp(headRef.current.rotation.y, relAngle, 0.15);
        headRef.current.rotation.x = THREE.MathUtils.lerp(
          headRef.current.rotation.x,
          isSpeaking ? Math.sin(t * 10.5) * 0.065 : Math.sin(t * 2.0) * 0.015,
          0.16
        );
      }
    } else {
      groupRef.current.rotation.y = lerpAngle(groupRef.current.rotation.y, character.rotationY, 0.06);
    }

    // 2. Active Animations (Speaking vs Listening/Focused)
    if (isFocused || isSpeaking) {
      if (torsoRef.current) {
        torsoRef.current.position.y = baseTorsoY + Math.sin(t * (isSpeaking ? 4.8 : 2.1)) * (isSpeaking ? 0.018 : 0.01);
        torsoRef.current.rotation.x = THREE.MathUtils.lerp(torsoRef.current.rotation.x, isSpeaking ? 0.03 : 0, 0.12);
        torsoRef.current.rotation.z = THREE.MathUtils.lerp(
          torsoRef.current.rotation.z,
          isSpeaking ? Math.sin(t * 4.2) * 0.042 : 0,
          0.12
        );
      }
      if (leftArmRef.current && rightArmRef.current) {
        const speakWave = isSpeaking ? Math.sin(t * 8.2) * 0.34 : 0;
        const restLeft = isSpeaking ? -0.35 : -0.14;
        const restRight = isSpeaking ? -0.45 : -0.18;
        leftArmRef.current.rotation.x = THREE.MathUtils.lerp(leftArmRef.current.rotation.x, restLeft + speakWave, 0.14);
        leftArmRef.current.rotation.z = THREE.MathUtils.lerp(leftArmRef.current.rotation.z, 0.12, 0.12);
        rightArmRef.current.rotation.x = THREE.MathUtils.lerp(rightArmRef.current.rotation.x, restRight - speakWave, 0.14);
        rightArmRef.current.rotation.z = THREE.MathUtils.lerp(rightArmRef.current.rotation.z, -0.12, 0.12);
      }
      return;
    }

    // 3. Autonomous Activities
    switch (character.activity) {
      case 'guitar': {
        if (torsoRef.current) {
          torsoRef.current.position.y = baseTorsoY + Math.sin(t * 3.8) * 0.02;
          torsoRef.current.rotation.z = Math.sin(t * 1.9) * 0.05;
          torsoRef.current.rotation.x = 0.05;
        }
        if (headRef.current) {
          headRef.current.rotation.x = 0.12 + Math.sin(t * 3.8) * 0.07;
          headRef.current.rotation.y = Math.sin(t * 1.2) * 0.2;
        }
        if (leftArmRef.current && rightArmRef.current) {
          leftArmRef.current.rotation.x = -0.78;
          leftArmRef.current.rotation.z = -0.35;
          rightArmRef.current.rotation.x = -0.68 + Math.sin(t * 8.2) * 0.2;
          rightArmRef.current.rotation.z = 0.28;
        }
        break;
      }

      case 'map': {
        if (torsoRef.current) {
          torsoRef.current.position.y = baseTorsoY - 0.03 + Math.sin(t * 1.8) * 0.012;
          torsoRef.current.rotation.x = 0.22;
          torsoRef.current.rotation.z = Math.sin(t * 0.9) * 0.03;
        }
        if (headRef.current) {
          headRef.current.rotation.x = 0.32;
          headRef.current.rotation.y = Math.sin(t * 1.1) * 0.3;
        }
        if (leftArmRef.current && rightArmRef.current) {
          leftArmRef.current.rotation.x = -0.65;
          leftArmRef.current.rotation.z = 0.08;
          rightArmRef.current.rotation.x = -0.95 + Math.sin(t * 2.4) * 0.12;
          rightArmRef.current.rotation.z = -0.15 + Math.cos(t * 1.5) * 0.14;
        }
        break;
      }

      case 'camera': {
        if (torsoRef.current) {
          torsoRef.current.position.y = baseTorsoY + Math.sin(t * 2.1) * 0.014;
          torsoRef.current.rotation.x = 0.06;
          torsoRef.current.rotation.z = 0;
        }
        if (headRef.current) {
          headRef.current.rotation.x = -0.06 + Math.sin(t * 1.2) * 0.15;
          headRef.current.rotation.y = Math.sin(t * 0.85) * 0.32;
        }
        if (leftArmRef.current && rightArmRef.current) {
          leftArmRef.current.rotation.x = -0.88;
          leftArmRef.current.rotation.z = -0.22;
          rightArmRef.current.rotation.x = -0.92 + Math.sin(t * 2.0) * 0.08;
          rightArmRef.current.rotation.z = 0.22;
        }
        break;
      }

      case 'clipboard': {
        if (torsoRef.current) {
          torsoRef.current.position.y = baseTorsoY + Math.sin(t * 2.2) * 0.012;
          torsoRef.current.rotation.x = 0.05;
          torsoRef.current.rotation.z = 0;
        }
        if (headRef.current) {
          headRef.current.rotation.x = Math.sin(t * 1.1) > 0 ? -0.18 : 0.24;
          headRef.current.rotation.y = Math.sin(t * 0.9) * 0.22;
        }
        if (leftArmRef.current && rightArmRef.current) {
          leftArmRef.current.rotation.x = -0.85;
          leftArmRef.current.rotation.z = -0.24;
          rightArmRef.current.rotation.x = -0.78 + Math.sin(t * 9.0) * 0.07;
          rightArmRef.current.rotation.z = 0.25 + Math.cos(t * 6.5) * 0.05;
        }
        break;
      }

      case 'vlog': {
        if (torsoRef.current) {
          torsoRef.current.position.y = baseTorsoY + Math.sin(t * 2.8) * 0.016;
          torsoRef.current.rotation.z = Math.sin(t * 1.4) * 0.04;
          torsoRef.current.rotation.x = 0;
        }
        if (headRef.current) {
          headRef.current.rotation.x = -0.06 + Math.sin(t * 2.2) * 0.05;
          headRef.current.rotation.y = Math.sin(t * 1.3) * 0.24;
        }
        if (leftArmRef.current && rightArmRef.current) {
          rightArmRef.current.rotation.x = -1.3 + Math.sin(t * 1.6) * 0.06;
          rightArmRef.current.rotation.z = -0.1;
          leftArmRef.current.rotation.x = -0.45;
          leftArmRef.current.rotation.z = 0.14;
        }
        break;
      }

      case 'medkit': {
        if (torsoRef.current) {
          torsoRef.current.position.y = baseTorsoY + Math.sin(t * 2.0) * 0.012;
          torsoRef.current.rotation.x = 0.14;
          torsoRef.current.rotation.z = 0;
        }
        if (headRef.current) {
          headRef.current.rotation.x = 0.26;
          headRef.current.rotation.y = Math.sin(t * 1.2) * 0.18;
        }
        if (leftArmRef.current && rightArmRef.current) {
          leftArmRef.current.rotation.x = -0.82;
          leftArmRef.current.rotation.z = -0.22;
          rightArmRef.current.rotation.x = -0.88 + Math.sin(t * 3.0) * 0.14;
          rightArmRef.current.rotation.z = 0.18;
        }
        break;
      }

      case 'tea_sit': {
        if (torsoRef.current) {
          torsoRef.current.position.y = baseTorsoY + Math.sin(t * 1.9) * 0.01;
          torsoRef.current.rotation.x = 0.06;
          torsoRef.current.rotation.z = 0;
        }
        if (headRef.current) {
          headRef.current.rotation.x = 0.1;
          headRef.current.rotation.y = Math.sin(t * 0.65) * 0.45;
        }
        if (leftArmRef.current && rightArmRef.current) {
          const sip = Math.max(0, Math.sin(t * 0.85)) * 0.36;
          rightArmRef.current.rotation.x = -0.75 - sip;
          rightArmRef.current.rotation.z = 0.18;
          leftArmRef.current.rotation.x = -0.45;
          leftArmRef.current.rotation.z = -0.1;
        }
        break;
      }

      case 'brochure': {
        if (torsoRef.current) {
          torsoRef.current.position.y = baseTorsoY + Math.sin(t * 3.1) * 0.016;
          torsoRef.current.rotation.x = 0.03;
          torsoRef.current.rotation.z = Math.sin(t * 2.0) * 0.03;
        }
        if (headRef.current) {
          headRef.current.rotation.y = Math.sin(t * 1.7) * 0.22;
          headRef.current.rotation.x = 0;
        }
        if (leftArmRef.current && rightArmRef.current) {
          rightArmRef.current.rotation.x = -0.92 + Math.sin(t * 3.8) * 0.14;
          rightArmRef.current.rotation.z = -0.1;
          leftArmRef.current.rotation.x = -0.3 + Math.cos(t * 3.2) * 0.1;
          leftArmRef.current.rotation.z = 0.15;
        }
        break;
      }

      default: {
        if (torsoRef.current) {
          torsoRef.current.position.y = baseTorsoY + Math.sin(t * 2.0) * 0.012;
          torsoRef.current.rotation.x = 0;
          torsoRef.current.rotation.z = Math.sin(t * 0.9) * 0.015;
        }
        if (headRef.current) {
          headRef.current.rotation.y = Math.sin(t * 0.7) * 0.14;
          headRef.current.rotation.x = Math.sin(t * 1.1) * 0.03;
        }
        break;
      }
    }
  });

  return (
    <group
      ref={groupRef}
      position={character.position}
      rotation={[0, character.rotationY, 0]}
    >
      {/* Subtle floor highlight ring when targeted */}
      {isTarget && !isCinematic && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
          <ringGeometry args={[0.42, 0.52, 20]} />
          <meshBasicMaterial color={horrorMode ? '#7bc4de' : '#f2b149'} transparent opacity={0.85} />
        </mesh>
      )}

      {/* Legs & Shoes (Sitting vs Standing) */}
      {isSitting ? (
        <group position={[0, 0.34, 0.18]}>
          <mesh geometry={GEO.thigh} position={[-0.12, 0.14, 0.05]} rotation={[Math.PI / 2, 0, 0]} castShadow={enableShadows}>
            <CharMat simple={simple} color={character.pantsColor} roughness={0.85} />
          </mesh>
          <mesh geometry={GEO.thigh} position={[0.12, 0.14, 0.05]} rotation={[Math.PI / 2, 0, 0]} castShadow={enableShadows}>
            <CharMat simple={simple} color={character.pantsColor} roughness={0.85} />
          </mesh>
          <mesh geometry={GEO.shin} position={[-0.12, -0.08, 0.24]} castShadow={enableShadows}>
            <CharMat simple={simple} color={character.pantsColor} roughness={0.85} />
          </mesh>
          <mesh geometry={GEO.shin} position={[0.12, -0.08, 0.24]} castShadow={enableShadows}>
            <CharMat simple={simple} color={character.pantsColor} roughness={0.85} />
          </mesh>
          <mesh geometry={GEO.sitShoe} position={[-0.12, -0.27, 0.28]} castShadow={enableShadows}>
            <CharMat simple={simple} color="#1c1917" roughness={0.85} />
          </mesh>
          <mesh geometry={GEO.sitShoe} position={[0.12, -0.27, 0.28]} castShadow={enableShadows}>
            <CharMat simple={simple} color="#1c1917" roughness={0.85} />
          </mesh>
        </group>
      ) : (
        <group>
          <group ref={leftLegRef} position={[-0.12, 0.72, 0]}>
            <mesh geometry={GEO.leg} position={[0, -0.3, 0]} castShadow={enableShadows} receiveShadow={enableShadows}>
              <CharMat simple={simple} color={character.pantsColor} roughness={0.85} />
            </mesh>
            <mesh geometry={GEO.shoe} position={[0, -0.66, 0.03]} castShadow={enableShadows} receiveShadow={enableShadows}>
              <CharMat simple={simple} color="#1c1917" roughness={0.85} />
            </mesh>
          </group>
          <group ref={rightLegRef} position={[0.12, 0.72, 0]}>
            <mesh geometry={GEO.leg} position={[0, -0.3, 0]} castShadow={enableShadows} receiveShadow={enableShadows}>
              <CharMat simple={simple} color={character.pantsColor} roughness={0.85} />
            </mesh>
            <mesh geometry={GEO.shoe} position={[0, -0.66, 0.03]} castShadow={enableShadows} receiveShadow={enableShadows}>
              <CharMat simple={simple} color="#1c1917" roughness={0.85} />
            </mesh>
          </group>
        </group>
      )}

      {/* Upper Body Group */}
      <group ref={torsoRef} position={[0, isSitting ? 0.82 : 1.02, 0]}>
        <mesh geometry={GEO.torso} castShadow={enableShadows} receiveShadow={enableShadows}>
          <CharMat
            simple={simple}
            color={character.shirtColor}
            roughness={0.82}
            emissive={isTarget && !isCinematic ? character.shirtColor : '#000000'}
            emissiveIntensity={isTarget && !isCinematic ? 0.18 : 0}
          />
        </mesh>

        {/* Pepe's Acoustic Guitar Prop */}
        {character.activity === 'guitar' && !isFocused && (
          <group position={[0.02, -0.06, 0.22]} rotation={[0.1, 0, -0.35]}>
            <mesh castShadow={enableShadows}>
              <boxGeometry args={[0.36, 0.28, 0.11]} />
              <CharMat simple={simple} color="#b86b35" roughness={0.55} />
            </mesh>
            <mesh position={[0.02, 0, 0.06]}>
              <cylinderGeometry args={[0.055, 0.055, 0.02, 8]} />
              <CharMat simple={simple} color="#2b190d" />
            </mesh>
            <mesh position={[-0.36, 0.04, 0]} castShadow={enableShadows}>
              <boxGeometry args={[0.42, 0.06, 0.04]} />
              <CharMat simple={simple} color="#4a2c16" roughness={0.65} />
            </mesh>
          </group>
        )}

        {/* Left Arm */}
        <group ref={leftArmRef} position={[-0.31, 0.18, 0]}>
          <mesh geometry={GEO.arm} position={[0, -0.22, 0]} castShadow={enableShadows}>
            <CharMat simple={simple} color={character.shirtColor} roughness={0.82} />
          </mesh>
          <mesh geometry={GEO.hand} position={[0, -0.52, 0]} castShadow={enableShadows}>
            <CharMat simple={simple} color={character.skinColor} roughness={0.75} />
          </mesh>

          {character.activity === 'clipboard' && (
            <mesh position={[0.04, -0.54, 0.14]} rotation={[0.45, 0, 0]} castShadow={enableShadows}>
              <boxGeometry args={[0.24, 0.3, 0.025]} />
              <CharMat simple={simple} color="#6e4a2e" roughness={0.75} />
            </mesh>
          )}

          {character.activity === 'medkit' && (
            <group position={[0.14, -0.52, 0.15]}>
              <mesh castShadow={enableShadows}>
                <boxGeometry args={[0.28, 0.2, 0.16]} />
                <CharMat simple={simple} color="#ebeae6" roughness={0.5} />
              </mesh>
              <mesh position={[0, 0, 0.085]}>
                <boxGeometry args={[0.1, 0.03, 0.01]} />
                <CharMat simple={simple} color="#c93636" />
              </mesh>
              <mesh position={[0, 0, 0.085]}>
                <boxGeometry args={[0.03, 0.1, 0.01]} />
                <CharMat simple={simple} color="#c93636" />
              </mesh>
            </group>
          )}
        </group>

        {/* Right Arm */}
        <group ref={rightArmRef} position={[0.31, 0.18, 0]}>
          <mesh geometry={GEO.arm} position={[0, -0.22, 0]} castShadow={enableShadows}>
            <CharMat simple={simple} color={character.shirtColor} roughness={0.82} />
          </mesh>
          <mesh geometry={GEO.hand} position={[0, -0.52, 0]} castShadow={enableShadows}>
            <CharMat simple={simple} color={character.skinColor} roughness={0.75} />
          </mesh>

          {character.activity === 'vlog' && (
            <group position={[0, -0.56, 0.1]} rotation={[0.3, 0, 0]}>
              <mesh castShadow={enableShadows}>
                <boxGeometry args={[0.09, 0.17, 0.018]} />
                <CharMat simple={simple} color="#1f2329" roughness={0.3} />
              </mesh>
              <mesh position={[0, 0, -0.011]}>
                <planeGeometry args={[0.075, 0.145]} />
                <meshBasicMaterial color="#9ad5f5" />
              </mesh>
            </group>
          )}

          {character.activity === 'camera' && (
            <group position={[-0.14, -0.52, 0.14]}>
              <mesh castShadow={enableShadows}>
                <boxGeometry args={[0.2, 0.13, 0.12]} />
                <CharMat simple={simple} color="#212429" roughness={0.45} />
              </mesh>
              <mesh position={[0, 0, 0.08]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.045, 0.045, 0.07, 8]} />
                <CharMat simple={simple} color="#111317" metalness={0.6} roughness={0.3} />
              </mesh>
            </group>
          )}

          {character.activity === 'tea_sit' && (
            <mesh position={[0, -0.52, 0.1]} castShadow={enableShadows}>
              <cylinderGeometry args={[0.055, 0.05, 0.11, 8]} />
              <CharMat simple={simple} color="#e8dec8" roughness={0.4} />
            </mesh>
          )}

          {character.activity === 'brochure' && (
            <mesh position={[0, -0.55, 0.12]} rotation={[0.2, 0, 0.1]} castShadow={enableShadows}>
              <boxGeometry args={[0.22, 0.28, 0.015]} />
              <CharMat simple={simple} color="#f0d9b5" roughness={0.8} />
            </mesh>
          )}
        </group>

        {/* Neck */}
        <mesh geometry={GEO.neck} position={[0, 0.33, 0]} castShadow={enableShadows}>
          <CharMat simple={simple} color={character.skinColor} roughness={0.75} />
        </mesh>

        {/* Head Group */}
        <group ref={headRef} position={[0, 0.53, 0]}>
          <mesh geometry={GEO.head} castShadow={enableShadows} receiveShadow={enableShadows}>
            <CharMat simple={simple} color={character.skinColor} roughness={0.72} />
          </mesh>
          <mesh geometry={GEO.hairTop} position={[0, 0.12, -0.02]} castShadow={enableShadows}>
            <CharMat simple={simple} color={character.hairColor} roughness={0.9} />
          </mesh>
          <mesh geometry={GEO.hairBack} position={[0, 0.02, -0.16]} castShadow={enableShadows}>
            <CharMat simple={simple} color={character.hairColor} roughness={0.9} />
          </mesh>
          <mesh geometry={GEO.eye} position={[-0.075, 0.01, 0.174]}>
            <meshBasicMaterial color="#161414" />
          </mesh>
          <mesh geometry={GEO.eye} position={[0.075, 0.01, 0.174]}>
            <meshBasicMaterial color="#161414" />
          </mesh>
        </group>
      </group>

      {/* Lightweight 3D Sprite Nameplate (hidden during cutscenes & horror mode) */}
      {!horrorMode && !isCinematic && nameplateTex && (
        <sprite position={[0, isSitting ? 1.85 : 2.04, 0]} scale={[0.92, 0.23, 1]}>
          <spriteMaterial map={nameplateTex} transparent depthWrite={false} />
        </sprite>
      )}
    </group>
  );
});

export default BlockyCharacter;
