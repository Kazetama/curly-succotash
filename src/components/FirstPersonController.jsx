import React, { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { PointerLockControls } from '@react-three/drei';
import * as THREE from 'three';
import { audio } from '../audio';

const EYE_HEIGHT = 1.62;
const MOVE_SPEED = 2.95;
const UP_VEC = new THREE.Vector3(0, 1, 0);

// Default solid rectangular obstacles inside Bab 1 room [minX, maxX, minZ, maxZ]
const DEFAULT_BOUNDS = { minX: -5.15, maxX: 5.15, minZ: -4.15, maxZ: 4.15 };
const DEFAULT_OBSTACLES = [
  [-1.45, 1.45, -1.0, 0.72],     // Center meeting table
  [3.55, 5.5, -4.45, -3.35],     // Archive shelf back-right
  [3.9, 5.4, 1.45, 3.85],        // Sofa right-front
  [-5.2, -3.6, 2.35, 3.45],      // Snack table left-front
  [-5.1, -3.55, -4.15, -3.35],   // Floor lamp & crate back-left
];

export default function FirstPersonController({
  enabled,
  isMobileMode,
  mobileInputRef,
  cameraStateRef,
  cameraShot,
  dimasPosRef,
  obstacles = DEFAULT_OBSTACLES,
  bounds = DEFAULT_BOUNDS,
  spawnPose = null,
  shakeEvent,
  horrorMode,
  tensionLevel = 0,
  flashlightOn,
  flashlightShadow = false,
  interactables,
  onTargetChange,
  onLockChange,
  onInteract,
  onFpsUpdate,
}) {
  const { camera, gl } = useThree();
  const controlsRef = useRef();
  const keysRef = useRef({});
  const bobTimeRef = useRef(0);
  const currentTargetRef = useRef(null);

  // Flashlight spotlight & target attached to scene
  const lightRef = useRef();
  const lightTargetRef = useRef();

  // Reusable math objects (zero allocations per frame)
  const forwardVec = useRef(new THREE.Vector3());
  const rightVec = useRef(new THREE.Vector3());
  const moveVec = useRef(new THREE.Vector3());
  const lookDir = useRef(new THREE.Vector3());
  const toObj = useRef(new THREE.Vector3());
  const flashlightOffset = useRef(new THREE.Vector3());
  const eulerRef = useRef(new THREE.Euler(0, 0, 0, 'YXZ'));

  // Cinematic camera director state (zero allocations per frame)
  const savedFpsPosRef = useRef(new THREE.Vector3(0, EYE_HEIGHT, 3.35));
  const savedFpsQuatRef = useRef(new THREE.Quaternion());
  const hasSavedFpsRef = useRef(false);
  const wasInShotRef = useRef(false);
  const returningToFpsRef = useRef(false);
  const returnElapsedRef = useRef(0);
  const lastShotKeyRef = useRef(null);

  const dollyPosRef = useRef(new THREE.Vector3());
  const dollyToVec = useRef(new THREE.Vector3());
  const targetLookVec = useRef(new THREE.Vector3());
  const lookMat = useRef(new THREE.Matrix4());
  const targetQuat = useRef(new THREE.Quaternion());
  const baseShotQuat = useRef(new THREE.Quaternion());
  const offsetEuler = useRef(new THREE.Euler(0, 0, 0, 'YXZ'));
  const offsetQuat = useRef(new THREE.Quaternion());
  const currentRollRef = useRef(0);

  // Impact shake
  const shakeRef = useRef(0);
  const lastShakeIdRef = useRef(0);

  // Lightweight FPS tracker
  const fpsCounterRef = useRef({ frames: 0, elapsed: 0 });

  // Restore saved camera state (or set initial spawn looking toward center)
  useEffect(() => {
    camera.rotation.order = 'YXZ';
    const saved = cameraStateRef?.current;
    if (saved && saved.pos) {
      camera.position.set(saved.pos[0], saved.pos[1], saved.pos[2]);
      camera.quaternion.set(saved.quat[0], saved.quat[1], saved.quat[2], saved.quat[3]);
    } else {
      camera.position.set(0, EYE_HEIGHT, 3.35);
      camera.lookAt(0, 1.45, -0.5);
    }
    savedFpsPosRef.current.copy(camera.position);
    savedFpsQuatRef.current.copy(camera.quaternion);
    baseShotQuat.current.copy(camera.quaternion);
    hasSavedFpsRef.current = true;
  }, [camera, cameraStateRef]);

  // Reset saved FPS spawn pose whenever switching to a new chapter/map
  const lastSpawnIdRef = useRef(null);
  useEffect(() => {
    if (!spawnPose || spawnPose.id === lastSpawnIdRef.current) return;
    lastSpawnIdRef.current = spawnPose.id;
    savedFpsPosRef.current.set(spawnPose.pos[0], spawnPose.pos[1], spawnPose.pos[2]);
    lookMat.current.lookAt(
      savedFpsPosRef.current,
      targetLookVec.current.set(spawnPose.lookAt[0], spawnPose.lookAt[1], spawnPose.lookAt[2]),
      UP_VEC
    );
    savedFpsQuatRef.current.setFromRotationMatrix(lookMat.current);
    hasSavedFpsRef.current = true;
    returningToFpsRef.current = false;
    if (cameraStateRef) {
      cameraStateRef.current = {
        pos: [...spawnPose.pos],
        quat: [
          savedFpsQuatRef.current.x,
          savedFpsQuatRef.current.y,
          savedFpsQuatRef.current.z,
          savedFpsQuatRef.current.w,
        ],
      };
    }
  }, [spawnPose, cameraStateRef]);

  // Trigger decaying camera shake on dramatic events (door slam, window chill, horror sting)
  useEffect(() => {
    if (shakeEvent && shakeEvent.id !== lastShakeIdRef.current) {
      lastShakeIdRef.current = shakeEvent.id;
      shakeRef.current = Math.max(shakeRef.current, shakeEvent.intensity || 0.12);
    }
  }, [shakeEvent]);

  // Unlock pointer automatically when modal/dialogue/cutscene opens or mobile mode enabled
  useEffect(() => {
    if ((!enabled || isMobileMode) && document.pointerLockElement) {
      try {
        document.exitPointerLock();
      } catch {
        // ignore browser exit errors
      }
      onLockChange(false);
    }
  }, [enabled, isMobileMode, onLockChange]);

  // Safety guard: immediately release pointer lock if a browser lock resolves while UI/dialogue is open
  useEffect(() => {
    const handlePointerLockChange = () => {
      const locked = Boolean(document.pointerLockElement);
      if (locked && (!enabled || isMobileMode)) {
        try {
          document.exitPointerLock();
        } catch {
          // ignore
        }
        onLockChange(false);
        return;
      }
      onLockChange(locked);
    };
    const handlePointerLockError = () => {
      onLockChange(false);
    };

    document.addEventListener('pointerlockchange', handlePointerLockChange);
    document.addEventListener('pointerlockerror', handlePointerLockError);
    return () => {
      document.removeEventListener('pointerlockchange', handlePointerLockChange);
      document.removeEventListener('pointerlockerror', handlePointerLockError);
    };
  }, [enabled, isMobileMode, onLockChange]);

  // Clear stuck held keys when disabled (e.g. entering cutscene while holding W)
  useEffect(() => {
    if (!enabled) {
      keysRef.current = {};
    }
  }, [enabled]);

  // Attach spotlight target object whenever flashlight mounts
  useEffect(() => {
    if (flashlightOn && lightRef.current && lightTargetRef.current) {
      lightRef.current.target = lightTargetRef.current;
    }
  }, [flashlightOn]);

  // Keyboard listeners (WASD, E interact, C cursor toggle)
  useEffect(() => {
    const onKeyDown = (e) => {
      const k = e.key.toLowerCase();
      keysRef.current[k] = true;
      if (e.repeat) return;

      // Press [C] to toggle mouse cursor (show/hide)
      if (!isMobileMode && k === 'c') {
        e.preventDefault();
        if (document.pointerLockElement) {
          try {
            document.exitPointerLock();
          } catch {
            // ignore
          }
          onLockChange(false);
        } else if (enabled) {
          const el = controlsRef.current?.domElement || gl.domElement;
          if (el && el.requestPointerLock) {
            try {
              const maybePromise = el.requestPointerLock();
              if (maybePromise && typeof maybePromise.catch === 'function') {
                maybePromise.catch(() => {});
              }
            } catch {
              // ignore rapid toggle security error
            }
          }
        }
        return;
      }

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
  }, [enabled, gl, isMobileMode, onInteract, onLockChange]);

  function collides(nx, nz) {
    if (nx < bounds.minX || nx > bounds.maxX || nz < bounds.minZ || nz > bounds.maxZ) return true;
    for (const [minX, maxX, minZ, maxZ] of obstacles) {
      if (nx > minX && nx < maxX && nz > minZ && nz < maxZ) return true;
    }
    return false;
  }

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = clock.getElapsedTime();

    // FPS counter (1 update/sec)
    if (onFpsUpdate && delta > 0) {
      const fc = fpsCounterRef.current;
      fc.frames += 1;
      fc.elapsed += delta;
      if (fc.elapsed >= 1.0) {
        onFpsUpdate(Math.round(fc.frames / fc.elapsed));
        fc.frames = 0;
        fc.elapsed = 0;
      }
    }

    // Decay impact shake
    if (shakeRef.current > 0.0005) {
      shakeRef.current *= Math.exp(-7.5 * dt);
    } else {
      shakeRef.current = 0;
    }
    const shakeAmt = shakeRef.current;

    const tensionFrac = Math.max(0, Math.min(1, tensionLevel / 4));
    const baseFpsFov = horrorMode ? 57 : 63 - tensionFrac * 3;

    // ==================== A. CINEMATIC CUTSCENE / FOCUS SHOT ====================
    if (cameraShot) {
      if (!wasInShotRef.current) {
        wasInShotRef.current = true;
        // Save player FPS pose before entering cutscene (skip during intro or mid-return lerp)
        if (!cameraShot.skipSaveFps && !returningToFpsRef.current) {
          savedFpsPosRef.current.copy(camera.position);
          savedFpsQuatRef.current.copy(camera.quaternion);
          hasSavedFpsRef.current = true;
        }
        returningToFpsRef.current = false;
        baseShotQuat.current.copy(camera.quaternion);
      }

      // Compute current look-at target (supports live Dimas tracking during walk-in)
      if (cameraShot.trackDimas && dimasPosRef?.current) {
        targetLookVec.current.set(
          dimasPosRef.current.x,
          1.46,
          dimasPosRef.current.z
        );
      } else {
        targetLookVec.current.set(
          cameraShot.lookAt[0],
          cameraShot.lookAt[1],
          cameraShot.lookAt[2]
        );
      }

      const shotKey = cameraShot.uid || cameraShot.key;
      if (lastShotKeyRef.current !== shotKey) {
        lastShotKeyRef.current = shotKey;
        dollyPosRef.current.set(
          cameraShot.position[0],
          cameraShot.position[1],
          cameraShot.position[2]
        );

        if (cameraShot.instant) {
          camera.position.copy(dollyPosRef.current);
          lookMat.current.lookAt(camera.position, targetLookVec.current, UP_VEC);
          baseShotQuat.current.setFromRotationMatrix(lookMat.current);
          camera.quaternion.copy(baseShotQuat.current);
        }
      }

      // Slow cinematic dolly push-in / pull-back
      if (cameraShot.dollyTo) {
        dollyToVec.current.set(
          cameraShot.dollyTo[0],
          cameraShot.dollyTo[1],
          cameraShot.dollyTo[2]
        );
        const dollyDamp = 1 - Math.exp(-(cameraShot.dollySpeed || 0.4) * dt);
        dollyPosRef.current.lerp(dollyToVec.current, dollyDamp);
      }

      const damp = 1 - Math.exp(-(cameraShot.speed || 4.5) * dt);
      camera.position.lerp(dollyPosRef.current, damp);

      // Optional bumpy moving-truck ride vibration
      let bounceRoll = 0;
      if (cameraShot.rideBounce) {
        camera.position.y += Math.sin(t * 17) * 0.014 + Math.sin(t * 7.5) * 0.009;
        bounceRoll = Math.sin(t * 5.2) * 0.016;
      }

      // Subtle handheld cinematic breathing + impact shake
      const swayMult = horrorMode ? 1.55 : 0.85 + tensionFrac * 0.45;
      const swayX = Math.sin(t * 1.45) * 0.008 * swayMult;
      const swayY = Math.cos(t * 1.1) * 0.006 * swayMult;
      const swayRoll = Math.sin(t * 0.85) * 0.0055 * swayMult + bounceRoll;
      const targetRoll = cameraShot.dutchTilt || 0;
      currentRollRef.current += (targetRoll - currentRollRef.current) * damp;

      lookMat.current.lookAt(camera.position, targetLookVec.current, UP_VEC);
      targetQuat.current.setFromRotationMatrix(lookMat.current);
      baseShotQuat.current.slerp(targetQuat.current, damp);

      const sPitch = shakeAmt > 0 ? (Math.sin(t * 67) * shakeAmt * 0.16) : 0;
      const sYaw = shakeAmt > 0 ? (Math.cos(t * 53) * shakeAmt * 0.16) : 0;
      const sRoll = shakeAmt > 0 ? (Math.sin(t * 41) * shakeAmt * 0.22) : 0;

      offsetEuler.current.set(swayX + sPitch, swayY + sYaw, currentRollRef.current + swayRoll + sRoll, 'YXZ');
      offsetQuat.current.setFromEuler(offsetEuler.current);
      camera.quaternion.copy(baseShotQuat.current).multiply(offsetQuat.current);

      const targetFov = cameraShot.fov || 46;
      const nextFov = camera.fov + (targetFov - camera.fov) * damp;
      if (Math.abs(nextFov - camera.fov) > 0.02) {
        camera.fov = nextFov;
        camera.updateProjectionMatrix();
      }
    } else {
      // Transitioning OUT of cutscene -> glide smoothly back to Tama's eyes
      if (wasInShotRef.current) {
        wasInShotRef.current = false;
        lastShotKeyRef.current = null;
        if (hasSavedFpsRef.current) {
          // Avoid returning the player directly inside Dimas's body after he walks in
          if (dimasPosRef?.current && dimasPosRef.current.z < 3.6) {
            const dx = savedFpsPosRef.current.x - dimasPosRef.current.x;
            const dz = savedFpsPosRef.current.z - dimasPosRef.current.z;
            if (Math.hypot(dx, dz) < 0.9) {
              savedFpsPosRef.current.set(0.1, EYE_HEIGHT, 1.35);
            }
          }
          returningToFpsRef.current = true;
          returnElapsedRef.current = 0;
        }
      }

      if (returningToFpsRef.current) {
        returnElapsedRef.current += dt;
        const retDamp = 1 - Math.exp(-7.5 * dt);
        camera.position.lerp(savedFpsPosRef.current, retDamp);
        camera.quaternion.slerp(savedFpsQuatRef.current, retDamp);
        const nextFov = camera.fov + (baseFpsFov - camera.fov) * retDamp;
        if (Math.abs(nextFov - camera.fov) > 0.02) {
          camera.fov = nextFov;
          camera.updateProjectionMatrix();
        }
        const dist = camera.position.distanceTo(savedFpsPosRef.current);
        const ang = camera.quaternion.angleTo(savedFpsQuatRef.current);
        if ((dist < 0.015 && ang < 0.015) || returnElapsedRef.current > 0.65) {
          camera.position.copy(savedFpsPosRef.current);
          camera.quaternion.copy(savedFpsQuatRef.current);
          camera.fov = baseFpsFov;
          camera.updateProjectionMatrix();
          returningToFpsRef.current = false;
        }
      } else if (enabled) {
        // ==================== B. IMMERSIVE FIRST-PERSON GAMEPLAY ====================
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

        rightVec.current.crossVectors(forwardVec.current, UP_VEC).normalize();
        moveVec.current.set(0, 0, 0);
        moveVec.current.addScaledVector(forwardVec.current, fInput);
        moveVec.current.addScaledVector(rightVec.current, sInput);

        const breathRate = horrorMode ? 2.8 : 1.55 + tensionFrac * 0.7;
        const breathAmp = horrorMode ? 0.018 : 0.009 + tensionFrac * 0.006;
        const breathY = Math.sin(t * breathRate) * breathAmp;

        const mag = moveVec.current.length();
        if (mag > 0.05) {
          const clampedMag = Math.min(1, mag);
          moveVec.current.normalize().multiplyScalar(MOVE_SPEED * clampedMag * dt);
          const nextX = camera.position.x + moveVec.current.x;
          const nextZ = camera.position.z + moveVec.current.z;

          if (!collides(nextX, camera.position.z)) camera.position.x = nextX;
          if (!collides(camera.position.x, nextZ)) camera.position.z = nextZ;

          bobTimeRef.current += dt * (7.8 + clampedMag * 2.0);
          const bobY = Math.sin(bobTimeRef.current) * 0.048 * clampedMag;
          camera.position.y = EYE_HEIGHT + bobY;
          audio.playFootstep(horrorMode);
        } else {
          const targetY = EYE_HEIGHT + breathY;
          camera.position.y += (targetY - camera.position.y) * (1 - Math.exp(-8 * dt));
        }

        // Subtle claustrophobic FOV & heartbeat pulse during horror mode
        const pulseFov = horrorMode ? Math.sin(t * 2.9) * 0.65 : 0;
        const shakeFov = shakeAmt * 8;
        const desiredFov = baseFpsFov + pulseFov - shakeFov;
        if (Math.abs(desiredFov - camera.fov) > 0.04) {
          camera.fov += (desiredFov - camera.fov) * (1 - Math.exp(-4 * dt));
          camera.updateProjectionMatrix();
        }

        // Apply tiny vertical shake directly (safe with PointerLockControls)
        if (shakeAmt > 0.001) {
          camera.position.y += Math.sin(t * 62) * shakeAmt * 0.25;
        }

        // Crosshair look-at detection for nearby interactables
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
          if (dist > (item.maxDist || 3.1)) continue;

          toObj.current.normalize();
          const dot = lookDir.current.dot(toObj.current);
          const minDot = item.type === 'item' ? 0.78 : 0.82;
          if (dot > minDot) {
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
      }
    }

    // Persist safe FPS transform across Canvas remounts (don't overwrite with temporary cutscene pose)
    if (cameraStateRef && !cameraShot && !returningToFpsRef.current) {
      if (!cameraStateRef.current) {
        cameraStateRef.current = { pos: [0, EYE_HEIGHT, 3.35], quat: [0, 0, 0, 1] };
      }
      const s = cameraStateRef.current;
      s.pos[0] = camera.position.x;
      s.pos[1] = camera.position.y;
      s.pos[2] = camera.position.z;
      s.quat[0] = camera.quaternion.x;
      s.quat[1] = camera.quaternion.y;
      s.quat[2] = camera.quaternion.z;
      s.quat[3] = camera.quaternion.w;
    }

    // Update handheld flashlight transform only when ON (zero allocations)
    if (flashlightOn && lightRef.current && lightTargetRef.current) {
      camera.getWorldDirection(lookDir.current);
      flashlightOffset.current.set(0.18, -0.14, 0).applyQuaternion(camera.quaternion);
      lightRef.current.position.copy(camera.position).add(flashlightOffset.current);
      lightTargetRef.current.position.copy(camera.position).addScaledVector(lookDir.current, 6);
      lightTargetRef.current.updateMatrixWorld();
    }
  });

  return (
    <>
      {/* Mount PointerLockControls ONLY during active free-look FPS so clicks during dialogue/choices never hide cursor */}
      {!isMobileMode && enabled && (
        <PointerLockControls
          ref={controlsRef}
          selector="#fps-lock-surface"
          onLock={() => onLockChange(true)}
          onUnlock={() => onLockChange(false)}
        />
      )}

      {/* Handheld Flashlight Spotlight (only mounted when ON) */}
      {flashlightOn && (
        <spotLight
          ref={lightRef}
          intensity={horrorMode ? 9.5 : 4.8}
          distance={14}
          angle={0.44}
          penumbra={0.62}
          decay={1.5}
          color={horrorMode ? '#d7edf5' : '#fff0d1'}
          castShadow={flashlightShadow}
          shadow-mapSize-width={512}
          shadow-mapSize-height={512}
        />
      )}
      <object3D ref={lightTargetRef} />
    </>
  );
}
