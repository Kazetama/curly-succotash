// Procedural Web Audio Engine: campus ambience, footsteps, flashlight click, horror drone & heartbeat

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.ambientTimer = null;
    this.droneNodes = null;
    this.mode = 'none';
    this.lastStepTime = 0;
  }

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  toggle() {
    this.enabled = !this.enabled;
    if (!this.enabled) {
      this.stopAmbience();
    } else {
      this.init();
      if (this.mode === 'campus') this.startCampusAmbience();
      if (this.mode === 'horror') this.startHorrorAmbience();
    }
    return this.enabled;
  }

  playTone(freq, duration = 0.12, type = 'sine', volume = 0.06) {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  playFootstep(isHorror = false) {
    if (!this.enabled || !this.ctx) return;
    const now = performance.now();
    if (now - this.lastStepTime < 370) return;
    this.lastStepTime = now;

    // Short muffled wooden thud
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    const base = isHorror ? 72 : 95 + Math.random() * 25;
    osc.frequency.setValueAtTime(base, t);
    osc.frequency.exponentialRampToValueAtTime(38, t + 0.075);
    gain.gain.setValueAtTime(isHorror ? 0.09 : 0.055, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.085);
  }

  playFlashlightClick() {
    this.playTone(1250, 0.03, 'square', 0.04);
    setTimeout(() => this.playTone(820, 0.025, 'triangle', 0.035), 25);
  }

  playClick() {
    this.playTone(520, 0.06, 'triangle', 0.045);
  }

  playDialogueTick() {
    this.playTone(340 + Math.random() * 80, 0.04, 'sine', 0.025);
  }

  playSuccess() {
    this.playTone(523.25, 0.12, 'triangle', 0.06);
    setTimeout(() => this.playTone(659.25, 0.16, 'triangle', 0.06), 90);
  }

  playWarning() {
    this.playTone(210, 0.18, 'sawtooth', 0.04);
    setTimeout(() => this.playTone(170, 0.22, 'sawtooth', 0.04), 120);
  }

  playHeartbeat() {
    if (!this.enabled || !this.ctx) return;
    this.playTone(58, 0.16, 'sine', 0.14);
    setTimeout(() => this.playTone(50, 0.22, 'sine', 0.11), 230);
  }

  playHorrorSting() {
    if (!this.enabled || !this.ctx) return;
    this.playTone(88, 0.75, 'sawtooth', 0.08);
    this.playTone(137, 0.55, 'square', 0.03);
    setTimeout(() => this.playTone(64, 1.1, 'sine', 0.13), 180);
  }

  stopAmbience() {
    if (this.ambientTimer) {
      clearInterval(this.ambientTimer);
      this.ambientTimer = null;
    }
    if (this.droneNodes) {
      this.droneNodes.forEach((n) => {
        try {
          n.stop();
        } catch (_) {}
      });
      this.droneNodes = null;
    }
  }

  startCampusAmbience() {
    this.mode = 'campus';
    this.stopAmbience();
    if (!this.enabled || !this.ctx) return;

    const chords = [
      [261.63, 329.63, 392.0, 493.88],
      [220.0, 261.63, 329.63, 392.0],
      [174.61, 220.0, 261.63, 329.63],
      [196.0, 246.94, 293.66, 392.0],
    ];
    let idx = 0;

    const strum = () => {
      if (!this.enabled || !this.ctx || this.mode !== 'campus') return;
      const chord = chords[idx % chords.length];
      chord.forEach((note, i) => {
        setTimeout(() => {
          this.playTone(note, 1.4, 'triangle', 0.015);
        }, i * 115);
      });
      idx++;
    };

    strum();
    this.ambientTimer = setInterval(strum, 4800);
  }

  startHorrorAmbience() {
    this.mode = 'horror';
    this.stopAmbience();
    if (!this.enabled || !this.ctx) return;

    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc1.type = 'sine';
    osc1.frequency.value = 50;
    osc2.type = 'triangle';
    osc2.frequency.value = 52.3;

    gain.gain.value = 0.05;
    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(this.ctx.destination);
    osc1.start();
    osc2.start();
    this.droneNodes = [osc1, osc2];

    this.playHeartbeat();
    this.ambientTimer = setInterval(() => {
      if (this.enabled && this.mode === 'horror') {
        this.playHeartbeat();
      }
    }, 2350);
  }
}

export const audio = new SoundEngine();
