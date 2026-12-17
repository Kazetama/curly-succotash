import { VOICE_PROFILES } from './storyData';

// Procedural Web Audio Engine: suspense ambience, footsteps, door slam, voice ticks, horror drone
class SoundEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.ambientTimer = null;
    this.droneNodes = null;
    this.engineNodes = null;
    this.mode = 'none';
    this.lastStepTime = 0;
    this.lastVoiceTime = 0;
    this.noiseBuffer = null;
  }

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    if (this.ctx && !this.noiseBuffer) {
      const sampleRate = this.ctx.sampleRate;
      const length = Math.floor(sampleRate * 1.2);
      const buffer = this.ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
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

  playTone(freq, duration = 0.12, type = 'sine', volume = 0.06, endFreq = null) {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  playNoiseBurst(duration = 0.25, filterFreq = 400, volume = 0.08, q = 1.2) {
    if (!this.enabled || !this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.Q.value = q;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + Math.min(0.04, duration * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  playVoiceTick(speakerId = 'tama') {
    if (!this.enabled || !this.ctx) return;
    const nowMs = performance.now();
    if (nowMs - this.lastVoiceTime < 52) return;
    this.lastVoiceTime = nowMs;

    const profile = VOICE_PROFILES[speakerId] || VOICE_PROFILES.narration;
    const jitter = 0.92 + Math.random() * 0.16;
    const freq = profile.freq * jitter;

    if (speakerId === 'whisper') {
      this.playNoiseBurst(0.06, 950 + Math.random() * 350, 0.018, 2.5);
      return;
    }

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = profile.type;
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.88, t + 0.038);

    filter.type = 'lowpass';
    filter.frequency.value = Math.min(1400, freq * 2.8);

    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(profile.vol, t + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.04);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.045);
  }

  playFootstep(isHorror = false) {
    if (!this.enabled || !this.ctx) return;
    const now = performance.now();
    if (now - this.lastStepTime < 395) return;
    this.lastStepTime = now;

    const base = isHorror ? 68 : 88 + Math.random() * 20;
    this.playTone(base, 0.085, 'triangle', isHorror ? 0.095 : 0.055, 36);
  }

  playDoorSlam() {
    this.init();
    if (!this.enabled || !this.ctx) return;
    // Heavy low impact + wood rattle
    this.playTone(115, 0.28, 'sine', 0.24, 28);
    this.playTone(72, 0.34, 'triangle', 0.16, 24);
    this.playNoiseBurst(0.28, 220, 0.18, 0.9);
    setTimeout(() => {
      this.playNoiseBurst(0.14, 520, 0.07, 1.4);
    }, 90);
  }

  playDoorCreak() {
    if (!this.enabled || !this.ctx) return;
    this.playTone(185, 0.55, 'sawtooth', 0.018, 132);
    this.playNoiseBurst(0.5, 420, 0.02, 3.0);
  }

  playItemPickup() {
    this.init();
    this.playTone(440, 0.09, 'triangle', 0.055);
    setTimeout(() => this.playTone(587.33, 0.16, 'sine', 0.05), 65);
  }

  playLockOpen() {
    this.init();
    this.playTone(980, 0.05, 'square', 0.03, 620);
    setTimeout(() => this.playTone(740, 0.07, 'triangle', 0.05, 420), 75);
    setTimeout(() => this.playNoiseBurst(0.18, 650, 0.04, 1.8), 110);
  }

  playLockedRattle() {
    this.init();
    this.playTone(190, 0.07, 'square', 0.025, 130);
    setTimeout(() => this.playTone(160, 0.08, 'square', 0.025, 110), 85);
  }

  playWhisperWind() {
    this.init();
    this.playNoiseBurst(1.05, 620, 0.055, 1.8);
    this.playTone(92, 0.95, 'sine', 0.05, 64);
  }

  playFlashlightClick() {
    this.playTone(1250, 0.03, 'square', 0.04);
    setTimeout(() => this.playTone(820, 0.025, 'triangle', 0.035), 25);
  }

  playClick() {
    this.playTone(480, 0.055, 'triangle', 0.038);
  }

  playWarning() {
    this.playTone(145, 0.28, 'sawtooth', 0.045, 98);
    setTimeout(() => this.playTone(110, 0.35, 'triangle', 0.05, 72), 140);
  }

  playHeartbeat() {
    if (!this.enabled || !this.ctx) return;
    this.playTone(58, 0.16, 'sine', 0.15, 36);
    setTimeout(() => this.playTone(50, 0.22, 'sine', 0.11, 32), 230);
  }

  playHorrorSting() {
    if (!this.enabled || !this.ctx) return;
    this.playTone(82, 0.85, 'sawtooth', 0.075, 58);
    this.playTone(131, 0.65, 'square', 0.024, 116);
    this.playNoiseBurst(0.75, 520, 0.05, 1.6);
    setTimeout(() => this.playTone(58, 1.1, 'sine', 0.14, 38), 160);
  }

  playJumpscare() {
    this.init();
    if (!this.enabled || !this.ctx) return;
    this.playTone(62, 0.55, 'sawtooth', 0.22, 34);
    this.playTone(290, 0.42, 'sawtooth', 0.11, 145);
    this.playTone(415, 0.35, 'square', 0.06, 205);
    this.playNoiseBurst(0.55, 920, 0.24, 1.1);
  }

  playBulbPop() {
    this.init();
    if (!this.enabled || !this.ctx) return;
    this.playNoiseBurst(0.11, 1800, 0.12, 2.2);
    this.playTone(320, 0.08, 'square', 0.04, 90);
  }

  playTwigSnap() {
    this.init();
    if (!this.enabled || !this.ctx) return;
    this.playNoiseBurst(0.08, 2200, 0.16, 2.6);
    setTimeout(() => this.playNoiseBurst(0.09, 1400, 0.12, 2.0), 65);
    setTimeout(() => this.playTone(95, 0.18, 'triangle', 0.09, 45), 110);
  }

  playKentongan() {
    this.init();
    if (!this.enabled || !this.ctx) return;
    // Hollow wooden bamboo percussion strike with eerie resonance
    this.playTone(295, 0.48, 'triangle', 0.18, 260);
    this.playTone(590, 0.24, 'sine', 0.08, 520);
    this.playNoiseBurst(0.06, 1100, 0.08, 3.0);
  }

  playChainHit() {
    this.init();
    if (!this.enabled || !this.ctx) return;
    this.playTone(1120 + Math.random() * 240, 0.08, 'square', 0.035, 620);
    this.playTone(420, 0.1, 'triangle', 0.07, 180);
    this.playNoiseBurst(0.09, 1900, 0.08, 2.4);
  }

  playHeavyThud() {
    this.init();
    if (!this.enabled || !this.ctx) return;
    this.playTone(84, 0.26, 'sine', 0.22, 28);
    this.playNoiseBurst(0.18, 180, 0.14, 0.9);
  }

  playBrakeScreech() {
    this.init();
    if (!this.enabled || !this.ctx) return;
    this.playTone(880, 0.65, 'sawtooth', 0.04, 420);
    this.playNoiseBurst(0.7, 1250, 0.11, 3.8);
    this.playTone(92, 0.35, 'triangle', 0.16, 36);
  }

  startEngineRumble(moving = false) {
    this.init();
    this.stopEngineRumble();
    if (!this.enabled || !this.ctx) return;
    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.value = moving ? 52 : 38;
    osc2.type = 'triangle';
    osc2.frequency.value = moving ? 78 : 56;
    filter.type = 'lowpass';
    filter.frequency.value = moving ? 170 : 120;
    gain.gain.value = moving ? 0.065 : 0.042;
    osc.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc2.start();
    this.engineNodes = { osc, osc2, gain };
  }

  stopEngineRumble() {
    if (!this.engineNodes) return;
    try {
      this.engineNodes.osc.stop();
      this.engineNodes.osc2.stop();
    } catch (_) {}
    this.engineNodes = null;
  }

  playEngineLeave() {
    this.stopEngineRumble();
    if (!this.enabled || !this.ctx) return;
    this.playTone(54, 1.8, 'sawtooth', 0.055, 30);
    this.playNoiseBurst(1.6, 210, 0.06, 1.0);
  }

  stopAmbience() {
    this.stopEngineRumble();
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

    // Moody dusk minor/suspended acoustic notes (sparse & atmospheric)
    const chords = [
      [220.0, 261.63, 329.63], // Am
      [174.61, 220.0, 261.63], // Fmaj
      [164.81, 246.94, 329.63], // Em
      [146.83, 220.0, 261.63], // Dm7
    ];
    let idx = 0;

    // Very soft low room hum
    const hum = this.ctx.createOscillator();
    const humGain = this.ctx.createGain();
    hum.type = 'sine';
    hum.frequency.value = 56;
    humGain.gain.value = 0.012;
    hum.connect(humGain);
    humGain.connect(this.ctx.destination);
    hum.start();
    this.droneNodes = [hum];

    const strum = () => {
      if (!this.enabled || !this.ctx || this.mode !== 'campus') return;
      const chord = chords[idx % chords.length];
      chord.forEach((note, i) => {
        setTimeout(() => {
          this.playTone(note, 1.8, 'triangle', 0.012);
        }, i * 190);
      });
      idx++;
    };

    strum();
    this.ambientTimer = setInterval(strum, 6200);
  }

  startHorrorAmbience() {
    this.mode = 'horror';
    this.stopAmbience();
    if (!this.enabled || !this.ctx) return;

    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc1.type = 'sine';
    osc1.frequency.value = 48;
    osc2.type = 'triangle';
    osc2.frequency.value = 50.6;

    gain.gain.value = 0.052;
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
    }, 2150);
  }
}

export const audio = new SoundEngine();
