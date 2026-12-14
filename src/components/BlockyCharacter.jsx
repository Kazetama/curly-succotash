import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';

function lerpAngle(current, target, factor) {
  let diff = target - current;
  while (diff < -Math.PI) diff += Math.PI * 2;
  while (diff > Math.PI) diff -= Math.PI * 2;
  return current + diff * factor;
}

export default function BlockyCharacter({
  character,
  talked,
  isTarget,
  isInteracting,
  isSpeaking,
  horrorMode,
}) {
  const groupRef = useRef();
  const torsoRef = useRef();
  const headRef = useRef();
  const leftArmRef = useRef();
  const rightArmRef = useRef();
  const leftLegRef = useRef();
  const rightLegRef = useRef();

  const phaseOffset = useRef(Math.random() * Math.PI * 2);
  const isSitting = character.activity === 'tea_sit';

  useFrame(({ clock, camera }) => {
    const t = clock.getElapsedTime() + phaseOffset.current;
    if (!groupRef.current) return;

    // 1. Body rotation: ONLY turn toward Tama when interacting / speaking!
    // Otherwise stay oriented toward their activity!
    const worldPos = new THREE.Vector3();
    groupRef.current.getWorldPosition(worldPos);
    const angleToPlayer = Math.atan2(
      camera.position.x - worldPos.x,
      camera.position.z - worldPos.z
    );

    if (isInteracting || isSpeaking) {
      if (!isSitting) {
        groupRef.current.rotation.y = lerpAngle(groupRef.current.rotation.y, angleToPlayer, 0.1);
      }
      if (headRef.current) {
        const relAngle = isSitting
          ? Math.max(-1.05, Math.min(1.05, Math.atan2(Math.sin(angleToPlayer - character.rotationY), Math.cos(angleToPlayer - character.rotationY))))
          : 0;
        headRef.current.rotation.y = THREE.MathUtils.lerp(headRef.current.rotation.y, relAngle, 0.14);
        headRef.current.rotation.x = THREE.MathUtils.lerp(
          headRef.current.rotation.x,
          isSpeaking ? Math.sin(t * 9) * 0.06 : 0,
          0.15
        );
      }
    } else {
      // Return smoothly to default activity orientation
      groupRef.current.rotation.y = lerpAngle(groupRef.current.rotation.y, character.rotationY, 0.06);
    }

    // 2. Active Animations (Speaking vs Activity)
    const baseTorsoY = isSitting ? 0.82 : 1.02;

    if (isInteracting || isSpeaking) {
      // Lively talking gesture!
      if (torsoRef.current) {
        torsoRef.current.position.y = baseTorsoY + Math.sin(t * 4.5) * 0.018;
        torsoRef.current.rotation.x = THREE.MathUtils.lerp(torsoRef.current.rotation.x, 0, 0.12);
        torsoRef.current.rotation.z = THREE.MathUtils.lerp(
          torsoRef.current.rotation.z,
          isSpeaking ? Math.sin(t * 3.8) * 0.04 : 0,
          0.12
        );
      }
      if (leftArmRef.current && rightArmRef.current) {
        const speakWave = isSpeaking ? Math.sin(t * 7.5) * 0.35 : 0;
        leftArmRef.current.rotation.x = THREE.MathUtils.lerp(leftArmRef.current.rotation.x, -0.35 + speakWave, 0.14);
        leftArmRef.current.rotation.z = THREE.MathUtils.lerp(leftArmRef.current.rotation.z, 0.14, 0.12);
        rightArmRef.current.rotation.x = THREE.MathUtils.lerp(rightArmRef.current.rotation.x, -0.45 - speakWave, 0.14);
        rightArmRef.current.rotation.z = THREE.MathUtils.lerp(rightArmRef.current.rotation.z, -0.14, 0.12);
      }
      return;
    }

    // 3. Unique Autonomous Activities (not staring at player!)
    switch (character.activity) {
      case 'guitar': {
        // Pepe strumming guitar & vibing to rhythm
        if (torsoRef.current) {
          torsoRef.current.position.y = baseTorsoY + Math.sin(t * 4.8) * 0.025;
          torsoRef.current.rotation.z = Math.sin(t * 2.4) * 0.065;
          torsoRef.current.rotation.x = 0.05;
        }
        if (headRef.current) {
          headRef.current.rotation.x = 0.12 + Math.sin(t * 4.8) * 0.09;
          headRef.current.rotation.y = Math.sin(t * 1.4) * 0.22;
        }
        if (leftArmRef.current && rightArmRef.current) {
          leftArmRef.current.rotation.x = -0.78;
          leftArmRef.current.rotation.z = -0.35;
          rightArmRef.current.rotation.x = -0.68 + Math.sin(t * 10.5) * 0.24;
          rightArmRef.current.rotation.z = 0.28;
        }
        break;
      }

      case 'map': {
        // Regi leaning forward examining & pointing across mountain contour map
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
          rightArmRef.current.rotation.x = -0.95 + Math.sin(t * 2.6) * 0.14;
          rightArmRef.current.rotation.z = -0.15 + Math.cos(t * 1.6) * 0.16;
        }
        break;
      }

      case 'camera': {
        // Aldi inspecting archive shelf & adjusting camera
        if (torsoRef.current) {
          torsoRef.current.position.y = baseTorsoY + Math.sin(t * 2.1) * 0.015;
          torsoRef.current.rotation.x = 0.06;
          torsoRef.current.rotation.z = 0;
        }
        if (headRef.current) {
          headRef.current.rotation.x = -0.06 + Math.sin(t * 1.2) * 0.16;
          headRef.current.rotation.y = Math.sin(t * 0.85) * 0.35;
        }
        if (leftArmRef.current && rightArmRef.current) {
          leftArmRef.current.rotation.x = -0.88;
          leftArmRef.current.rotation.z = -0.22;
          rightArmRef.current.rotation.x = -0.92 + Math.sin(t * 2.2) * 0.08;
          rightArmRef.current.rotation.z = 0.22;
        }
        break;
      }

      case 'clipboard': {
        // Nadia writing notes on clipboard while scanning the mading
        if (torsoRef.current) {
          torsoRef.current.position.y = baseTorsoY + Math.sin(t * 2.2) * 0.012;
          torsoRef.current.rotation.x = 0.05;
          torsoRef.current.rotation.z = 0;
        }
        if (headRef.current) {
          // Alternating looking up at mading & down at clipboard
          headRef.current.rotation.x = Math.sin(t * 1.1) > 0 ? -0.18 : 0.25;
          headRef.current.rotation.y = Math.sin(t * 0.9) * 0.25;
        }
        if (leftArmRef.current && rightArmRef.current) {
          leftArmRef.current.rotation.x = -0.85;
          leftArmRef.current.rotation.z = -0.24;
          rightArmRef.current.rotation.x = -0.78 + Math.sin(t * 9.5) * 0.08;
          rightArmRef.current.rotation.z = 0.25 + Math.cos(t * 7.0) * 0.06;
        }
        break;
      }

      case 'vlog': {
        // Salsa holding up phone & filming vlog near window
        if (torsoRef.current) {
          torsoRef.current.position.y = baseTorsoY + Math.sin(t * 3.4) * 0.02;
          torsoRef.current.rotation.z = Math.sin(t * 1.7) * 0.05;
          torsoRef.current.rotation.x = 0;
        }
        if (headRef.current) {
          headRef.current.rotation.x = -0.08 + Math.sin(t * 3.0) * 0.06;
          headRef.current.rotation.y = Math.sin(t * 1.5) * 0.22;
        }
        if (leftArmRef.current && rightArmRef.current) {
          // Right hand holds smartphone up; left hand waves!
          rightArmRef.current.rotation.x = -1.35 + Math.sin(t * 1.8) * 0.07;
          rightArmRef.current.rotation.z = -0.1;
          leftArmRef.current.rotation.x = -1.15;
          leftArmRef.current.rotation.z = 0.35 + Math.sin(t * 7.2) * 0.22;
        }
        break;
      }

      case 'medkit': {
        // Maya organizing first-aid supplies
        if (torsoRef.current) {
          torsoRef.current.position.y = baseTorsoY + Math.sin(t * 2.0) * 0.012;
          torsoRef.current.rotation.x = 0.14;
          torsoRef.current.rotation.z = 0;
        }
        if (headRef.current) {
          headRef.current.rotation.x = 0.28;
          headRef.current.rotation.y = Math.sin(t * 1.3) * 0.18;
        }
        if (leftArmRef.current && rightArmRef.current) {
          leftArmRef.current.rotation.x = -0.82;
          leftArmRef.current.rotation.z = -0.22;
          rightArmRef.current.rotation.x = -0.88 + Math.sin(t * 3.5) * 0.16;
          rightArmRef.current.rotation.z = 0.18;
        }
        break;
      }

      case 'tea_sit': {
        // Ririn sitting on sofa sipping warm tea & glancing nervously toward window
        if (torsoRef.current) {
          torsoRef.current.position.y = baseTorsoY + Math.sin(t * 1.9) * 0.01;
          torsoRef.current.rotation.x = 0.04;
          torsoRef.current.rotation.z = 0;
        }
        if (headRef.current) {
          headRef.current.rotation.x = 0.08;
          headRef.current.rotation.y = Math.sin(t * 0.65) * 0.45;
        }
        if (leftArmRef.current && rightArmRef.current) {
          const sip = Math.max(0, Math.sin(t * 0.9)) * 0.42;
          rightArmRef.current.rotation.x = -0.75 - sip;
          rightArmRef.current.rotation.z = 0.18;
          leftArmRef.current.rotation.x = -0.45;
          leftArmRef.current.rotation.z = -0.1;
        }
        break;
      }

      case 'brochure': {
        // Dimas enthusiastically gesturing with expedition brochure
        if (torsoRef.current) {
          torsoRef.current.position.y = baseTorsoY + Math.sin(t * 3.5) * 0.018;
          torsoRef.current.rotation.x = 0;
          torsoRef.current.rotation.z = Math.sin(t * 2.2) * 0.04;
        }
        if (headRef.current) {
          headRef.current.rotation.y = Math.sin(t * 2.0) * 0.25;
          headRef.current.rotation.x = 0;
        }
        if (leftArmRef.current && rightArmRef.current) {
          rightArmRef.current.rotation.x = -1.05 + Math.sin(t * 4.5) * 0.18;
          rightArmRef.current.rotation.z = -0.1;
          leftArmRef.current.rotation.x = -0.45 + Math.cos(t * 3.8) * 0.15;
          leftArmRef.current.rotation.z = 0.15;
        }
        break;
      }

      default:
        break;
    }
  });

  return (
    <group
      ref={groupRef}
      position={character.position}
      rotation={[0, character.rotationY, 0]}
    >
      {/* Subtle floor highlight ring when targeted */}
      {isTarget && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
          <ringGeometry args={[0.42, 0.52, 28]} />
          <meshBasicMaterial color={horrorMode ? '#7bc4de' : '#f2b149'} transparent opacity={0.85} />
        </mesh>
      )}

      {/* Legs & Shoes (Sitting vs Standing) */}
      {isSitting ? (
        <group position={[0, 0.34, 0.18]}>
          {/* Thighs forward */}
          <mesh position={[-0.12, 0.14, 0.05]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <boxGeometry args={[0.16, 0.42, 0.17]} />
            <meshStandardMaterial color={character.pantsColor} roughness={0.85} />
          </mesh>
          <mesh position={[0.12, 0.14, 0.05]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <boxGeometry args={[0.16, 0.42, 0.17]} />
            <meshStandardMaterial color={character.pantsColor} roughness={0.85} />
          </mesh>
          {/* Lower legs down */}
          <mesh position={[-0.12, -0.08, 0.24]} castShadow>
            <boxGeometry args={[0.15, 0.36, 0.16]} />
            <meshStandardMaterial color={character.pantsColor} roughness={0.85} />
          </mesh>
          <mesh position={[0.12, -0.08, 0.24]} castShadow>
            <boxGeometry args={[0.15, 0.36, 0.16]} />
            <meshStandardMaterial color={character.pantsColor} roughness={0.85} />
          </mesh>
          {/* Shoes */}
          <mesh position={[-0.12, -0.27, 0.28]} castShadow>
            <boxGeometry args={[0.16, 0.11, 0.24]} />
            <meshStandardMaterial color="#1c1917" roughness={0.85} />
          </mesh>
          <mesh position={[0.12, -0.27, 0.28]} castShadow>
            <boxGeometry args={[0.16, 0.11, 0.24]} />
            <meshStandardMaterial color="#1c1917" roughness={0.85} />
          </mesh>
        </group>
      ) : (
        <group>
          <mesh position={[-0.12, 0.06, 0.03]} castShadow receiveShadow>
            <boxGeometry args={[0.16, 0.12, 0.26]} />
            <meshStandardMaterial color="#1c1917" roughness={0.85} />
          </mesh>
          <mesh position={[0.12, 0.06, 0.03]} castShadow receiveShadow>
            <boxGeometry args={[0.16, 0.12, 0.26]} />
            <meshStandardMaterial color="#1c1917" roughness={0.85} />
          </mesh>
          <mesh ref={leftLegRef} position={[-0.12, 0.42, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.16, 0.62, 0.18]} />
            <meshStandardMaterial color={character.pantsColor} roughness={0.85} />
          </mesh>
          <mesh ref={rightLegRef} position={[0.12, 0.42, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.16, 0.62, 0.18]} />
            <meshStandardMaterial color={character.pantsColor} roughness={0.85} />
          </mesh>
        </group>
      )}

      {/* Upper Body Group */}
      <group ref={torsoRef} position={[0, isSitting ? 0.82 : 1.02, 0]}>
        {/* Torso */}
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.46, 0.58, 0.24]} />
          <meshStandardMaterial
            color={character.shirtColor}
            roughness={0.82}
            emissive={isTarget ? character.shirtColor : '#000000'}
            emissiveIntensity={isTarget ? 0.18 : 0}
          />
        </mesh>

        {/* Pepe's Acoustic Guitar Prop */}
        {character.activity === 'guitar' && !isInteracting && (
          <group position={[0.02, -0.06, 0.22]} rotation={[0.1, 0, -0.35]}>
            <mesh castShadow>
              <boxGeometry args={[0.36, 0.28, 0.11]} />
              <meshStandardMaterial color="#b86b35" roughness={0.55} />
            </mesh>
            <mesh position={[0.02, 0, 0.06]}>
              <cylinderGeometry args={[0.055, 0.055, 0.02, 12]} />
              <meshStandardMaterial color="#2b190d" />
            </mesh>
            <mesh position={[-0.36, 0.04, 0]} castShadow>
              <boxGeometry args={[0.42, 0.06, 0.04]} />
              <meshStandardMaterial color="#4a2c16" roughness={0.65} />
            </mesh>
          </group>
        )}

        {/* Left Arm */}
        <group ref={leftArmRef} position={[-0.31, 0.18, 0]}>
          <mesh position={[0, -0.22, 0]} castShadow>
            <boxGeometry args={[0.14, 0.54, 0.15]} />
            <meshStandardMaterial color={character.shirtColor} roughness={0.82} />
          </mesh>
          <mesh position={[0, -0.52, 0]} castShadow>
            <boxGeometry args={[0.12, 0.12, 0.12]} />
            <meshStandardMaterial color={character.skinColor} roughness={0.75} />
          </mesh>

          {/* Nadia's Clipboard in Left Hand */}
          {character.activity === 'clipboard' && (
            <mesh position={[0.04, -0.54, 0.14]} rotation={[0.45, 0, 0]} castShadow>
              <boxGeometry args={[0.24, 0.3, 0.025]} />
              <meshStandardMaterial color="#6e4a2e" roughness={0.75} />
            </mesh>
          )}

          {/* Maya's First-Aid Kit in Left Hand */}
          {character.activity === 'medkit' && (
            <group position={[0.14, -0.52, 0.15]}>
              <mesh castShadow>
                <boxGeometry args={[0.28, 0.2, 0.16]} />
                <meshStandardMaterial color="#ebeae6" roughness={0.5} />
              </mesh>
              <mesh position={[0, 0, 0.085]}>
                <boxGeometry args={[0.1, 0.03, 0.01]} />
                <meshStandardMaterial color="#c93636" />
              </mesh>
              <mesh position={[0, 0, 0.085]}>
                <boxGeometry args={[0.03, 0.1, 0.01]} />
                <meshStandardMaterial color="#c93636" />
              </mesh>
            </group>
          )}
        </group>

        {/* Right Arm */}
        <group ref={rightArmRef} position={[0.31, 0.18, 0]}>
          <mesh position={[0, -0.22, 0]} castShadow>
            <boxGeometry args={[0.14, 0.54, 0.15]} />
            <meshStandardMaterial color={character.shirtColor} roughness={0.82} />
          </mesh>
          <mesh position={[0, -0.52, 0]} castShadow>
            <boxGeometry args={[0.12, 0.12, 0.12]} />
            <meshStandardMaterial color={character.skinColor} roughness={0.75} />
          </mesh>

          {/* Salsa's Smartphone for Vlogging */}
          {character.activity === 'vlog' && (
            <group position={[0, -0.56, 0.1]} rotation={[0.3, 0, 0]}>
              <mesh castShadow>
                <boxGeometry args={[0.09, 0.17, 0.018]} />
                <meshStandardMaterial color="#1f2329" roughness={0.3} />
              </mesh>
              <mesh position={[0, 0, -0.011]}>
                <planeGeometry args={[0.075, 0.145]} />
                <meshStandardMaterial color="#9ad5f5" emissive="#66b3e0" emissiveIntensity={1.1} />
              </mesh>
            </group>
          )}

          {/* Aldi's Camera */}
          {character.activity === 'camera' && (
            <group position={[-0.14, -0.52, 0.14]}>
              <mesh castShadow>
                <boxGeometry args={[0.2, 0.13, 0.12]} />
                <meshStandardMaterial color="#212429" roughness={0.45} />
              </mesh>
              <mesh position={[0, 0, 0.08]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.045, 0.045, 0.07, 12]} />
                <meshStandardMaterial color="#111317" metalness={0.6} roughness={0.3} />
              </mesh>
            </group>
          )}

          {/* Ririn's Warm Tea Mug */}
          {character.activity === 'tea_sit' && (
            <mesh position={[0, -0.52, 0.1]} castShadow>
              <cylinderGeometry args={[0.055, 0.05, 0.11, 12]} />
              <meshStandardMaterial color="#e8dec8" roughness={0.4} />
            </mesh>
          )}

          {/* Dimas's Mountain Expedition Brochure */}
          {character.activity === 'brochure' && (
            <mesh position={[0, -0.55, 0.12]} rotation={[0.2, 0, 0.1]} castShadow>
              <boxGeometry args={[0.22, 0.28, 0.015]} />
              <meshStandardMaterial color="#f0d9b5" roughness={0.8} />
            </mesh>
          )}
        </group>

        {/* Neck */}
        <mesh position={[0, 0.33, 0]} castShadow>
          <boxGeometry args={[0.14, 0.1, 0.14]} />
          <meshStandardMaterial color={character.skinColor} roughness={0.75} />
        </mesh>

        {/* Head Group */}
        <group ref={headRef} position={[0, 0.53, 0]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[0.34, 0.34, 0.34]} />
            <meshStandardMaterial color={character.skinColor} roughness={0.72} />
          </mesh>
          <mesh position={[0, 0.12, -0.02]} castShadow>
            <boxGeometry args={[0.365, 0.14, 0.37]} />
            <meshStandardMaterial color={character.hairColor} roughness={0.9} />
          </mesh>
          <mesh position={[0, 0.02, -0.16]} castShadow>
            <boxGeometry args={[0.36, 0.24, 0.06]} />
            <meshStandardMaterial color={character.hairColor} roughness={0.9} />
          </mesh>
          {/* Eyes */}
          <mesh position={[-0.075, 0.01, 0.174]}>
            <boxGeometry args={[0.045, 0.045, 0.01]} />
            <meshStandardMaterial color="#161414" roughness={0.3} />
          </mesh>
          <mesh position={[0.075, 0.01, 0.174]}>
            <boxGeometry args={[0.045, 0.045, 0.01]} />
            <meshStandardMaterial color="#161414" roughness={0.3} />
          </mesh>
        </group>
      </group>

      {/* Clean Floating Nameplate */}
      {!horrorMode && (
        <Html position={[0, isSitting ? 1.85 : 2.04, 0]} center distanceFactor={6.5} style={{ pointerEvents: 'none' }}>
          <div className={`npc-tag ${isTarget ? 'active' : ''} ${talked ? 'done' : ''}`}>
            <span>{character.name}</span>
            {character.id !== 'dimas' && (
              <span className="npc-badge">{talked ? '✓' : '!'}</span>
            )}
          </div>
        </Html>
      )}
    </group>
  );
}
