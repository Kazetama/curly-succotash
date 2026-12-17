import React, { useCallback, useEffect, useRef, useState } from 'react';
import { audio } from '../audio';

/**
 * Isolated rapid-tap padlock-breaking action overlay.
 * Runs at ~15fps internally so progress updates do NOT re-render the 3D Canvas.
 */
export default function GateLockQTE({ isMobileMode, onHit, onSuccess, onCaught }) {
  const [progress, setProgress] = useState(0);
  const [threat, setThreat] = useState(0);
  const [hitFlash, setHitFlash] = useState(false);

  const progressRef = useRef(0);
  const threatRef = useRef(0);
  const finishedRef = useRef(false);
  const lastStepRef = useRef(0);

  const handleMash = useCallback(() => {
    if (finishedRef.current) return;
    audio.playChainHit();
    if (onHit) onHit(0.11);
    setHitFlash(true);
    setTimeout(() => setHitFlash(false), 75);

    const next = Math.min(100, progressRef.current + 17);
    progressRef.current = next;
    setProgress(next);

    if (next >= 100) {
      finishedRef.current = true;
      audio.playLockOpen();
      if (onSuccess) onSuccess();
    }
  }, [onHit, onSuccess]);

  // Keyboard E / Space mashing
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.repeat) return;
      const k = e.key.toLowerCase();
      if (k === 'e' || k === ' ' || k === 'enter') {
        e.preventDefault();
        handleMash();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleMash]);

  // Approaching footsteps & threat timer (~7.8 seconds before caught)
  useEffect(() => {
    let lastTick = performance.now();
    const id = setInterval(() => {
      if (finishedRef.current) {
        clearInterval(id);
        return;
      }
      const now = performance.now();
      const dt = (now - lastTick) / 1000;
      lastTick = now;

      // Slight tension slip on padlock progress
      if (progressRef.current > 0) {
        progressRef.current = Math.max(0, progressRef.current - 4.5 * dt);
        setProgress(progressRef.current);
      }

      const nextThreat = Math.min(100, threatRef.current + 12.8 * dt);
      threatRef.current = nextThreat;
      setThreat(nextThreat);

      // Stomping footsteps accelerate as threat grows
      const stepInterval = nextThreat > 70 ? 340 : nextThreat > 40 ? 520 : 760;
      if (now - lastStepRef.current >= stepInterval) {
        lastStepRef.current = now;
        audio.playHeavyThud();
        if (onHit) onHit(nextThreat > 65 ? 0.12 : 0.06);
      }

      if (nextThreat >= 100) {
        finishedRef.current = true;
        clearInterval(id);
        if (onCaught) onCaught();
      }
    }, 66);

    return () => clearInterval(id);
  }, [onCaught, onHit]);

  return (
    <div className="qte-overlay">
      <div className="qte-card">
        <div className="qte-alert">⚠️ SESUATU MENDEKAT DI BELAKANGMU!</div>
        <p className="qte-sub">
          {isMobileMode
            ? 'Ketuk tombol di bawah secepatnya untuk mematahkan gembok berkarat!'
            : <>Tekan <strong>[E]</strong> / <strong>[Spasi]</strong> atau klik tombol secepatnya untuk membuka gembok!</>}
        </p>

        <div className="qte-meters">
          <div className="qte-meter-row">
            <span>Gembok Rantai</span>
            <strong>{Math.round(progress)}%</strong>
          </div>
          <div className="qte-bar-bg">
            <div className="qte-bar-fill lock" style={{ width: `${progress}%` }} />
          </div>

          <div className="qte-meter-row danger" style={{ marginTop: 10 }}>
            <span>Jarak Sosok di Belakang</span>
            <strong>{Math.round(threat)}%</strong>
          </div>
          <div className="qte-bar-bg">
            <div className="qte-bar-fill threat" style={{ width: `${threat}%` }} />
          </div>
        </div>

        <button
          type="button"
          className={`qte-mash-btn ${hitFlash ? 'hit' : ''}`}
          onClick={handleMash}
        >
          🔓 {isMobileMode ? 'KETUK CEPAT — BUKA GEMBOK!' : 'TEKAN [E] / KLIK — HANTAM GEMBOK!'}
        </button>
      </div>
    </div>
  );
}
