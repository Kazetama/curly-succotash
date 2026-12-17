import React, { useCallback, useEffect, useRef, useState } from 'react';
import { audio } from '../audio';

/**
 * Isolated typewriter dialogue component so per-character typing updates
 * do NOT trigger re-renders of the parent App or 3D Canvas.
 */
const DialogueBox = React.memo(function DialogueBox({
  dialogue,
  isMobileMode,
  onAdvance,
  onChoiceSelect,
  onTypingChange,
}) {
  const fullText = dialogue?.text || '';
  const speakerId = dialogue?.speakerId || 'narration';
  const baseSpeed = dialogue?.speed === 'slow' ? 40 : 24;

  // Tie count directly to the active dialogue reference to avoid any 1-frame flash
  const [typedState, setTypedState] = useState({ dialogue, count: 0 });
  const visibleCount = typedState.dialogue === dialogue ? typedState.count : 0;

  const timerRef = useRef(null);
  const prevTypingRef = useRef(false);

  const isTyping = Boolean(dialogue) && visibleCount < fullText.length;

  // Optional panic countdown timer for tense timed choices (isolated inside DialogueBox)
  const hasTimer = Boolean(dialogue?.timerSec && dialogue?.choices && !isTyping);
  const [timeLeft, setTimeLeft] = useState(null);
  const timedOutRef = useRef(null);

  useEffect(() => {
    if (!hasTimer) {
      setTimeLeft(null);
      return;
    }
    const totalMs = dialogue.timerSec * 1000;
    const start = performance.now();
    let lastBeat = 0;
    setTimeLeft(dialogue.timerSec);

    const id = setInterval(() => {
      const elapsed = performance.now() - start;
      const rem = Math.max(0, (totalMs - elapsed) / 1000);
      setTimeLeft(rem);

      if (elapsed - lastBeat > (rem < 2.5 ? 420 : 680)) {
        lastBeat = elapsed;
        audio.playHeartbeat();
      }

      if (rem <= 0 && timedOutRef.current !== dialogue) {
        timedOutRef.current = dialogue;
        clearInterval(id);
        const idx = dialogue.timeoutChoiceIndex ?? 0;
        const fallback = dialogue.choices[idx] || dialogue.choices[0];
        if (fallback) onChoiceSelect(fallback);
      }
    }, 66);

    return () => clearInterval(id);
  }, [hasTimer, dialogue, onChoiceSelect]);

  // Notify parent only when typing flips between true/false
  useEffect(() => {
    if (prevTypingRef.current !== isTyping) {
      prevTypingRef.current = isTyping;
      if (onTypingChange) onTypingChange(isTyping);
    }
  }, [isTyping, onTypingChange]);

  useEffect(() => {
    return () => {
      if (onTypingChange && prevTypingRef.current) {
        onTypingChange(false);
      }
    };
  }, [onTypingChange]);

  // Character-by-character timer with natural punctuation pauses
  useEffect(() => {
    if (!dialogue || visibleCount >= fullText.length) return;

    const ch = fullText[visibleCount];
    let delay = baseSpeed;

    if (ch === '.' || ch === '!' || ch === '?') {
      delay = baseSpeed + (dialogue?.speed === 'slow' ? 280 : 210);
    } else if (ch === ',') {
      delay = baseSpeed + 120;
    } else if (ch === ';' || ch === ':' || ch === '—') {
      delay = baseSpeed + 150;
    } else if (ch === ' ') {
      delay = Math.max(12, baseSpeed - 6);
    }

    timerRef.current = setTimeout(() => {
      const nextCount = visibleCount + 1;
      setTypedState({ dialogue, count: nextCount });

      if (ch && ch !== ' ' && ch !== '(' && ch !== ')' && ch !== '"' && nextCount % 2 === 1) {
        audio.playVoiceTick(speakerId);
      }
    }, delay);

    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [dialogue, visibleCount, fullText, baseSpeed, speakerId]);

  const handleContinue = useCallback(() => {
    if (!dialogue) return;
    if (isTyping) {
      setTypedState({ dialogue, count: fullText.length });
      return;
    }
    if (!dialogue.choices) {
      onAdvance();
    }
  }, [dialogue, isTyping, fullText.length, onAdvance]);

  // Space / Enter to advance, and 1/2/3 hotkeys to pick dialogue choices
  useEffect(() => {
    if (!dialogue) return;
    const onKeyDown = (e) => {
      const k = e.key.toLowerCase();
      if (dialogue.choices && !isTyping) {
        const idx = parseInt(k, 10) - 1;
        if (idx >= 0 && idx < dialogue.choices.length) {
          e.preventDefault();
          onChoiceSelect(dialogue.choices[idx]);
        }
        return;
      }
      if (k === ' ' || k === 'enter') {
        e.preventDefault();
        handleContinue();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dialogue, isTyping, handleContinue, onChoiceSelect]);

  if (!dialogue) return null;

  const shownText = fullText.slice(0, visibleCount);
  const isWhisper = speakerId === 'whisper';
  const isNarration = speakerId === 'narration' || dialogue.role === 'Batin';

  return (
    <div
      className={`dialogue-box ${isWhisper ? 'is-whisper' : ''} ${isNarration ? 'is-narration' : ''}`}
      onClick={() => {
        if (isTyping || !dialogue.choices) handleContinue();
      }}
    >
      <div className="dlg-avatar" style={{ background: dialogue.color || '#e59a4c' }}>
        {isWhisper ? '?' : dialogue.speaker.slice(0, 2).toUpperCase()}
      </div>
      <div className="dlg-body">
        <div className="dlg-top">
          <span className="dlg-speaker" style={{ color: dialogue.color || '#f4c890' }}>
            {dialogue.speaker}
          </span>
          <span className="dlg-role">{dialogue.role}</span>
        </div>
        <p className={`dlg-text ${isNarration ? 'italic' : ''}`}>
          {shownText}
          {isTyping && <span className="type-cursor">▍</span>}
        </p>

        {!isTyping && dialogue.choices ? (
          <div className="dlg-choices" onClick={(e) => e.stopPropagation()}>
            {hasTimer && timeLeft !== null && (
              <div className="panic-timer-wrap">
                <div
                  className="panic-timer-bar"
                  style={{ width: `${Math.max(0, Math.min(100, (timeLeft / dialogue.timerSec) * 100))}%` }}
                />
                <span className="panic-timer-label">
                  ⚡ AMBIL KEPUTUSAN — {timeLeft.toFixed(1)} dtk
                </span>
              </div>
            )}
            {dialogue.choices.map((ch, idx) => (
              <button
                key={idx}
                className="choice-btn"
                onClick={() => onChoiceSelect(ch)}
              >
                {ch.label}
              </button>
            ))}
            {!isMobileMode && (
              <span className="dlg-hint" style={{ marginTop: 2 }}>
                Klik jawaban atau tekan tombol <strong>1 / 2 / 3</strong> • Tekan <strong>C</strong> jika kursor tidak terlihat
              </span>
            )}
          </div>
        ) : (
          <div className="dlg-footer">
            <span className="dlg-hint">
              {isTyping
                ? isMobileMode
                  ? 'Ketuk untuk percepat teks'
                  : 'Tekan Spasi / klik untuk percepat'
                : isMobileMode
                  ? 'Ketuk untuk lanjut'
                  : <>Tekan <strong>Spasi / Enter</strong> atau klik Lanjut</>}
            </span>
            {!dialogue.choices && (
              <button
                className="btn-small"
                onClick={(e) => {
                  e.stopPropagation();
                  handleContinue();
                }}
              >
                {isTyping ? 'Tampilkan ▸' : 'Lanjut ▸'}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
});

export default DialogueBox;
