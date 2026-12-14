import React, { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { PointerLockControls } from '@react-three/drei';
import * as THREE from 'three';
import { audio } from '../audio';

const EYE_HEIGHT = 1.62;
const MOVE_SPEED = 3.2;

// Solid rectangular obstacles inside room [minX, maxX, minZ, maxZ]
const OBSTACLES = [
  [-1.45, 1.45, -1.0, 0.72],   // Center meeting table
  [3.55, 5.5, -4.45, -3.35],   // Archive shelf back-right
  [3.9, 5.4, 1.45, 3.85],      // Sofa right-front
  [-5.2, -3.6, 2.35, 3.45],    // Snack table left-front
];

export default function FirstPersonController({
  enabled,
  isMobileMode,
  mobileInputRef,
  horrorMode,
  flashlightOn,
  interactables,
  onTargetChange,
  onLockChange,
  onInteract,
}) {
  const { camera } = useThree();
  const controlsRef = useRef();
  const keysRef = useRef({});
  const bobTimeRef = useRef(0);
  const currentTargetRef = useRef(null);

  // Flashlight spotlight & target attached to scene
  const lightRef = useRef();
  const lightTargetRef = useRef();

  const forwardVec = useRef(new THREE.Vector3());
  const rightVec = useRef(new THREE.Vector3());
  const moveVec = useRef(new THREE.Vector3());
  const lookDir = useRef(new THREE.Vector3());
  const toObj = useRef(new THREE.Vector3());
  const eulerRef = useRef(new THREE.Euler(0, 0, 0, 'YXZ'));

  // Set initial camera spawn looking toward center of secretariat
  useEffect(() => {
    camera.position.set(0, EYE_HEIGHT, 3.35);
    camera.lookAt(0, 1.45, -0.5);
    camera.rotation.order = 'YXZ';
  }, [camera]);

  // Unlock pointer automatically when modal/dialogue opens or mobile mode enabled
  useEffect(() => {
    if ((!enabled || isMobileMode) && document.pointerLockElement) {
      document.exitPointerLock();
    }
  }, [enabled, isMobileMode]);

  // Attach spotlight target object to scene
  useEffect(() => {
    if (lightRef.current && lightTargetRef.current) {
      lightRef.current.target = lightTargetRef.current;
    }
  }, []);

  // Keyboard listeners
  useEffect(() => {
    const onKeyDown = (e) => {
      const k = e.key.toLowerCase();
      keysRef.current[k] = true;

      if (enabled && k === 'e' && currentTargetRef.current) {
        e.preventDefault();
        onInteract(currentTargetRef.current);
      }
    };
    const onKeyUp = (e) => {
      keysRef.current[e.key.toLowerCase()] = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [enabled, onInteract]);

  function collides(nx, nz) {
    if (nx < -5.15 || nx > 5.15 || nz < -4.15 || nz > 4.15) return true;
    for (const [minX, maxX, minZ, maxZ] of OBSTACLES) {
      if (nx > minX && nx < maxX && nz > minZ && nz < maxZ) return true;
    }
    return false;
  }

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);

    // 1. Update handheld flashlight transform smoothly to follow camera
    if (lightRef.current && lightTargetRef.current) {
      camera.getWorldDirection(lookDir.current);
      lightRef.current.position
        .copy(camera.position)
        .add(new THREE.Vector3(0.18, -0.14, 0).applyQuaternion(camera.quaternion));
      lightTargetRef.current.position.copy(camera.position).addScaledVector(lookDir.current, 6);
      lightTargetRef.current.updateMatrixWorld();
    }

    if (!enabled) return;

    // 2. Apply Mobile Touch Look Delta smoothly
    const mobile = mobileInputRef?.current;
    if (mobile && (mobile.lookDeltaX !== 0 || mobile.lookDeltaY !== 0)) {
      eulerRef.current.setFromQuaternion(camera.quaternion, 'YXZ');
      eulerRef.current.y -= mobile.lookDeltaX * 0.0055;
      eulerRef.current.x -= mobile.lookDeltaY * 0.0045;
      eulerRef.current.x = Math.max(-1.25, Math.min(1.25, eulerRef.current.x));
      camera.quaternion.setFromEuler(eulerRef.current);
      mobile.lookDeltaX = 0;
      mobile.lookDeltaY = 0;
    }

    // 3. Combined Movement (Keyboard WASD + Mobile Virtual Joystick)
    const keys = keysRef.current;
    let fInput = (keys['w'] || keys['arrowup'] ? 1 : 0) - (keys['s'] || keys['arrowdown'] ? 1 : 0);
    let sInput = (keys['d'] || keys['arrowright'] ? 1 : 0) - (keys['a'] || keys['arrowleft'] ? 1 : 0);

    if (mobile) {
      if (Math.abs(mobile.moveY) > 0.05) fInput += mobile.moveY;
      if (Math.abs(mobile.moveX) > 0.05) sInput += mobile.moveX;
    }

    camera.getWorldDirection(forwardVec.current);
    forwardVec.current.y = 0;
    forwardVec.current.normalize();

    rightVec.current.crossVectors(forwardVec.current, camera.up).normalize();
    moveVec.current.set(0, 0, 0);
    moveVec.current.addScaledVector(forwardVec.current, fInput);
    moveVec.current.addScaledVector(rightVec.current, sInput);

    const mag = moveVec.current.length();
    if (mag > 0.05) {
      const clampedMag = Math.min(1, mag);
      moveVec.current.normalize().multiplyScalar(MOVE_SPEED * clampedMag * dt);
      const nextX = camera.position.x + moveVec.current.x;
      const nextZ = camera.position.z + moveVec.current.z;

      if (!collides(nextX, camera.position.z)) camera.position.x = nextX;
      if (!collides(camera.position.x, nextZ)) camera.position.z = nextZ;

      bobTimeRef.current += dt * (8.5 + clampedMag * 2);
      camera.position.y = EYE_HEIGHT + Math.sin(bobTimeRef.current) * 0.04 * clampedMag;
      audio.playFootstep(horrorMode);
    } else {
      camera.position.y = THREE.MathUtils.lerp(camera.position.y, EYE_HEIGHT, 0.14);
    }

    // 4. Crosshair look-at detection for nearby interactables
    camera.getWorldDirection(lookDir.current);
    let best = null;
    let bestScore = -Infinity;

    for (const item of interactables) {
      toObj.current.set(
        item.lookPos[0] - camera.position.x,
        item.lookPos[1] - camera.position.y,
        item.lookPos[2] - camera.position.z
      );
      const dist = toObj.current.length();
      if (dist > (item.maxDist || 3.2)) continue;

      toObj.current.normalize();
      const dot = lookDir.current.dot(toObj.current);
      if (dot > 0.82) {
        const score = dot * 2 - dist * 0.25;
        if (score > bestScore) {
          bestScore = score;
          best = item;
        }
      }
    }

    const prevId = currentTargetRef.current ? currentTargetRef.current.id : null;
    const nextId = best ? best.id : null;
    if (prevId !== nextId) {
      currentTargetRef.current = best;
      onTargetChange(best);
    }
  });

  return (
    <>
      {!isMobileMode && (
        <PointerLockControls
          ref={controlsRef}
          selector="#fps-lock-surface"
          onLock={() => onLockChange(true)}
          onUnlock={() => onLockChange(false)}
        />
      )}

      {/* Handheld Flashlight Spotlight */}
      <spotLight
        ref={lightRef}
        intensity={flashlightOn ? (horrorMode ? 8.5 : 4.2) : 0}
        distance={14}
        angle={0.46}
        penumbra={0.62}
        decay={1.5}
        color={horrorMode ? '#d7edf5' : '#fff2d9'}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
      />
      <object3D ref={lightTargetRef} />
    </>
  );
}
