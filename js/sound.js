(function (global) {
  "use strict";

  class SoundEffects {
    constructor() {
      this.ctx = null;
      this.muted = false;
    }

    ensureContext() {
      if (this.muted) {
        return null;
      }
      if (!this.ctx) {
        const AudioCtx = global.AudioContext || global.webkitAudioContext;
        if (!AudioCtx) {
          return null;
        }
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(function () {});
      }
      return this.ctx;
    }

    setMuted(muted) {
      this.muted = Boolean(muted);
    }

    isMuted() {
      return this.muted;
    }

    playTone(freq, startOffset, duration, type, volume) {
      const ctx = this.ensureContext();
      if (!ctx) return;

      const now = ctx.currentTime + startOffset;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = type || "triangle";
      osc.frequency.setValueAtTime(freq, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(volume || 0.1, now + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    playSelect() {
      this.playTone(580, 0, 0.055, "sine", 0.06);
    }

    playKey() {
      this.playTone(460, 0, 0.04, "triangle", 0.05);
    }

    playCrayonPick() {
      this.playTone(520, 0, 0.06, "triangle", 0.07);
      this.playTone(680, 0.045, 0.07, "triangle", 0.07);
    }

    playSolved() {
      this.playTone(523.25, 0, 0.1, "triangle", 0.09);
      this.playTone(659.25, 0.07, 0.14, "triangle", 0.1);
    }

    playColor() {
      this.playTone(587.33, 0, 0.09, "sine", 0.09);
      this.playTone(783.99, 0.06, 0.12, "triangle", 0.11);
      this.playTone(1046.5, 0.13, 0.18, "sine", 0.09);
    }

    playWrong() {
      this.playTone(250, 0, 0.11, "sine", 0.08);
      this.playTone(205, 0.09, 0.16, "sine", 0.08);
    }

    playVictory() {
      const notes = [523.25, 659.25, 783.99, 1046.5, 987.77, 1046.5];
      const times = [0, 0.09, 0.18, 0.28, 0.42, 0.54];
      const durs = [0.14, 0.14, 0.14, 0.2, 0.14, 0.38];
      notes.forEach((f, idx) => {
        this.playTone(f, times[idx], durs[idx], "triangle", 0.11);
      });
    }
  }

  global.ColorByMath = global.ColorByMath || {};
  global.ColorByMath.Sound = new SoundEffects();
})(window);
