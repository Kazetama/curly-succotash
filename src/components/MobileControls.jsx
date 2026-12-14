import React, { useRef, useState } from 'react';

const MAX_RADIUS = 44;

export default function MobileControls({
  mobileInputRef,
  targetObj,
  flashlightOn,
  onInteract,
  onToggleFlashlight,
  onOpenJournal,
}) {
  const joyBaseRef = useRef(null);
  const joyTouchIdRef = useRef(null);
  const lookTouchRef = useRef({ id: null, lastX: 0, lastY: 0 });
  const [knob, setKnob] = useState({ x: 0, y: 0, active: false });

  // ---- Virtual Analog Joystick Handlers (Pointer + Touch friendly) ----
  const updateJoystick = (clientX, clientY) => {
    if (!joyBaseRef.current) return;
    const rect = joyBaseRef.current.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;

    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);

    if (dist > MAX_RADIUS) {
      dx = (dx / dist) * MAX_RADIUS;
      dy = (dy / dist) * MAX_RADIUS;
    }

    setKnob({ x: dx, y: dy, active: true });
    if (mobileInputRef.current) {
      mobileInputRef.current.moveX = dx / MAX_RADIUS;
      mobileInputRef.current.moveY = -dy / MAX_RADIUS; // up on screen = forward (+1)
    }
  };

  const resetJoystick = () => {
    joyTouchIdRef.current = null;
    setKnob({ x: 0, y: 0, active: false });
    if (mobileInputRef.current) {
      mobileInputRef.current.moveX = 0;
      mobileInputRef.current.moveY = 0;
    }
  };

  const handleJoyPointerDown = (e) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    joyTouchIdRef.current = e.pointerId;
    updateJoystick(e.clientX, e.clientY);
  };

  const handleJoyPointerMove = (e) => {
    if (joyTouchIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    updateJoystick(e.clientX, e.clientY);
  };

  const handleJoyPointerUp = (e) => {
    if (joyTouchIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    resetJoystick();
  };

  // ---- Right-side Touch Look Pad Handlers ----
  const handleLookPointerDown = (e) => {
    if (lookTouchRef.current.id !== null) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    lookTouchRef.current = { id: e.pointerId, lastX: e.clientX, lastY: e.clientY };
  };

  const handleLookPointerMove = (e) => {
    if (lookTouchRef.current.id !== e.pointerId) return;
    const dx = e.clientX - lookTouchRef.current.lastX;
    const dy = e.clientY - lookTouchRef.current.lastY;
    lookTouchRef.current.lastX = e.clientX;
    lookTouchRef.current.lastY = e.clientY;
    if (mobileInputRef.current) {
      mobileInputRef.current.lookDeltaX += dx;
      mobileInputRef.current.lookDeltaY += dy;
    }
  };

  const handleLookPointerUp = (e) => {
    if (lookTouchRef.current.id !== e.pointerId) return;
    lookTouchRef.current.id = null;
  };

  return (
    <div className="mobile-controls">
      {/* Invisible right-half swipe zone for smooth First-Person camera look */}
      <div
        className="look-pad"
        onPointerDown={handleLookPointerDown}
        onPointerMove={handleLookPointerMove}
        onPointerUp={handleLookPointerUp}
        onPointerCancel={handleLookPointerUp}
      >
        <span className="look-hint">Geser di sini untuk lihat sekeliling</span>
      </div>

      {/* Left Virtual Analog Stick */}
      <div
        ref={joyBaseRef}
        className={`joystick-base ${knob.active ? 'active' : ''}`}
        onPointerDown={handleJoyPointerDown}
        onPointerMove={handleJoyPointerMove}
        onPointerUp={handleJoyPointerUp}
        onPointerCancel={handleJoyPointerUp}
      >
        <div className="joystick-ring" />
        <div
          className="joystick-knob"
          style={{
            transform: `translate(${knob.x}px, ${knob.y}px)`,
          }}
        />
        <span className="joy-label">GERAK</span>
      </div>

      {/* Right Action Buttons */}
      <div className="mobile-actions">
        <button
          className={`m-btn m-interact ${targetObj ? 'ready' : ''}`}
          disabled={!targetObj}
          onPointerDown={(e) => {
            e.stopPropagation();
            if (targetObj) onInteract(targetObj);
          }}
        >
          <span className="m-icon">💬</span>
          <span>{targetObj ? 'Interaksi' : 'Dekati'}</span>
        </button>

        <div className="m-sub-row">
          <button
            className={`m-btn m-small ${flashlightOn ? 'on' : ''}`}
            onPointerDown={(e) => {
              e.stopPropagation();
              onToggleFlashlight();
            }}
          >
            🔦
          </button>
          <button
            className="m-btn m-small"
            onPointerDown={(e) => {
              e.stopPropagation();
              onOpenJournal();
            }}
          >
            📓
          </button>
        </div>
      </div>
    </div>
  );
}
