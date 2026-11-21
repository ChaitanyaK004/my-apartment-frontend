/**
 * Emergency Alarm & Siren Sound Generator
 * Uses Web Audio API to synthesize a high-urgency, dual-tone emergency siren
 * without requiring any external audio files. Works seamlessly offline,
 * on desktop browsers, and within Android Capacitor WebView.
 */

let audioCtx = null;
let sirenOsc = null;
let sirenGain = null;
let sirenInterval = null;
let isPlaying = false;

export function playEmergencySiren() {
  if (isPlaying) return;

  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;

    audioCtx = new AudioContextClass();
    if (audioCtx.state === "suspended") {
      audioCtx.resume();
    }

    sirenGain = audioCtx.createGain();
    // Loud, clear volume
    sirenGain.gain.setValueAtTime(0.4, audioCtx.currentTime);
    sirenGain.connect(audioCtx.destination);

    sirenOsc = audioCtx.createOscillator();
    // Sawtooth creates piercing, harmonic-rich siren acoustics
    sirenOsc.type = "sawtooth";
    sirenOsc.frequency.setValueAtTime(650, audioCtx.currentTime);
    sirenOsc.connect(sirenGain);
    sirenOsc.start();
    isPlaying = true;

    // Siren frequency sweep: ramps from 650Hz up to 1150Hz and back down
    let pitchHigh = false;
    sirenInterval = setInterval(() => {
      if (!audioCtx || !sirenOsc) return;
      const now = audioCtx.currentTime;
      if (pitchHigh) {
        sirenOsc.frequency.exponentialRampToValueAtTime(650, now + 0.32);
      } else {
        sirenOsc.frequency.exponentialRampToValueAtTime(1150, now + 0.32);
      }
      pitchHigh = !pitchHigh;
    }, 350);

    // Vibrate device (on supported mobile devices / Capacitor)
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate([600, 250, 600, 250, 600, 250, 600]);
    }
  } catch (err) {
    console.warn("Could not start emergency siren audio:", err);
  }
}

export function stopEmergencySiren() {
  try {
    if (sirenInterval) {
      clearInterval(sirenInterval);
      sirenInterval = null;
    }
    if (sirenOsc) {
      try {
        sirenOsc.stop();
        sirenOsc.disconnect();
      } catch {}
      sirenOsc = null;
    }
    if (sirenGain) {
      try {
        sirenGain.disconnect();
      } catch {}
      sirenGain = null;
    }
    if (audioCtx) {
      try {
        audioCtx.close();
      } catch {}
      audioCtx = null;
    }
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate(0);
    }
  } catch (err) {
    console.warn("Error stopping emergency siren:", err);
  } finally {
    isPlaying = false;
  }
}

export function isEmergencySirenPlaying() {
  return isPlaying;
}

/**
 * Pleasant, crisp chime for incoming requests & normal notifications.
 * Uses Web Audio API without any external assets.
 */
export function playNotificationPing() {
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    const ctx = new AudioContextClass();
    if (ctx.state === "suspended") ctx.resume();

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "sine";
    const now = ctx.currentTime;
    // Pleasant melodic chime (880Hz -> 1320Hz, A5 to E6)
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.exponentialRampToValueAtTime(1320, now + 0.12);

    gain.gain.setValueAtTime(0.25, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.36);
    setTimeout(() => {
      try { ctx.close(); } catch {}
    }, 450);
  } catch {}
}
