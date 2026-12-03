/**
 * Original Cinematic Felt-Piano & Ambient Soundscape for "The Living White Rose — For Orni".
 *
 * - 100% original slow-tempo composition ("White Rose Nocturne" in E Major / C#m9, ~52 BPM)
 *   synthesized natively via Web Audio API (zero copyrighted music, mobile-friendly, works offline).
 * - Optional royalty-free audio track slot (`OPTIONAL_AUDIO_ASSET_URL`) documented below if you
 *   ever wish to substitute a pre-recorded `.mp3`/`.m4a` file.
 * - Starts only on explicit user interaction (e.g. clicking "Let the rose bloom ✨"),
 *   respecting browser autoplay restrictions with a smooth fade-in and gentle volume.
 */

// Optional: set to a legally usable royalty-free audio URL (e.g. '/audio/piano-nocturne.mp3')
// to stream an external track instead of the built-in procedural felt-piano composition.
const OPTIONAL_AUDIO_ASSET_URL = null;

const BEAT_SECONDS = 1.15; // ~52 BPM slow emotional tempo
const TOTAL_BEATS = 64; // 16-bar seamless loop (~73.6s)
const TARGET_VOLUME = 0.36;

// Original 16-bar sparse felt-piano arrangement: [beatOffset, midiNote, velocity, sustainSec]
const PIANO_SCORE = [
  // Phrase A (Bars 1-4: Quiet awakening)
  [0.0, 52, 0.34, 4.8],
  [0.55, 59, 0.25, 4.2],
  [1.3, 66, 0.32, 3.6],
  [2.6, 68, 0.36, 3.8],

  [4.0, 51, 0.32, 4.6],
  [4.55, 59, 0.24, 4.0],
  [5.4, 66, 0.30, 3.2],
  [6.7, 64, 0.33, 3.8],

  [8.0, 49, 0.35, 5.0],
  [8.55, 56, 0.25, 4.4],
  [9.3, 63, 0.31, 3.6],
  [10.5, 64, 0.35, 3.2],
  [11.35, 68, 0.37, 3.6],

  [12.0, 45, 0.35, 5.0],
  [12.55, 52, 0.24, 4.4],
  [13.25, 59, 0.30, 3.6],
  [14.5, 64, 0.32, 3.4],

  // Phrase B (Bars 5-8: Gentle unfolding)
  [16.0, 52, 0.35, 5.0],
  [16.55, 59, 0.26, 4.2],
  [17.25, 68, 0.36, 3.6],
  [18.5, 71, 0.40, 4.0],

  [20.0, 44, 0.34, 5.0],
  [20.55, 51, 0.25, 4.2],
  [21.25, 59, 0.28, 3.4],
  [22.1, 66, 0.34, 3.2],
  [23.1, 68, 0.32, 3.4],

  [24.0, 45, 0.36, 5.2],
  [24.55, 52, 0.25, 4.4],
  [25.3, 61, 0.33, 3.6],
  [26.5, 64, 0.36, 3.2],
  [27.3, 71, 0.34, 3.6],

  [28.0, 47, 0.34, 5.0],
  [28.55, 54, 0.25, 4.2],
  [29.35, 64, 0.33, 3.0],
  [30.65, 63, 0.30, 4.2],

  // Phrase C (Bars 9-12: Luminous heart)
  [32.0, 49, 0.36, 5.2],
  [32.55, 56, 0.26, 4.4],
  [33.2, 64, 0.34, 3.4],
  [34.1, 68, 0.38, 3.6],
  [35.0, 73, 0.37, 4.0],

  [36.0, 45, 0.36, 5.2],
  [36.55, 52, 0.25, 4.4],
  [37.3, 71, 0.38, 3.8],
  [38.7, 69, 0.33, 3.4],

  [40.0, 44, 0.35, 5.0],
  [40.55, 52, 0.25, 4.2],
  [41.3, 59, 0.28, 3.4],
  [42.25, 68, 0.36, 3.8],
  [43.25, 66, 0.32, 3.6],

  [44.0, 42, 0.34, 5.2],
  [44.55, 49, 0.25, 4.4],
  [45.35, 57, 0.30, 3.6],
  [46.5, 64, 0.33, 4.2],

  // Phrase D (Bars 13-16: Peaceful rest)
  [48.0, 45, 0.34, 5.2],
  [48.55, 52, 0.24, 4.4],
  [49.35, 59, 0.31, 3.6],
  [50.6, 66, 0.34, 3.8],

  [52.0, 47, 0.32, 5.0],
  [52.55, 54, 0.23, 4.2],
  [53.4, 64, 0.30, 3.4],
  [54.65, 63, 0.28, 4.0],

  [56.0, 40, 0.35, 6.2],
  [56.55, 47, 0.25, 5.4],
  [57.2, 54, 0.28, 4.6],
  [58.1, 68, 0.34, 4.4],

  [60.0, 52, 0.26, 4.8],
  [61.2, 59, 0.24, 4.4],
  [62.4, 64, 0.26, 4.6],
];

// Delicate E Major upper-register chime pitches when Orni touches petals
const CHIME_MIDI = [68, 71, 73, 76, 78, 80];

function midiToFreq(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/**
 * Generates a warm, velvety hall impulse response for the Web Audio ConvolverNode.
 */
function createWarmHallImpulse(ctx, seconds = 2.8, decay = 2.6) {
  const rate = ctx.sampleRate;
  const length = Math.floor(rate * seconds);
  const impulse = ctx.createBuffer(2, length, rate);

  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < length; i++) {
      const t = i / length;
      // Soft attack envelope avoids metallic early snap; exponential tail
      const env = Math.min(1, i / (rate * 0.025)) * Math.pow(1 - t, decay);
      const white = Math.random() * 2 - 1;
      // Simple 1-pole lowpass inside the impulse tail for warm acoustic absorption
      lp = lp * 0.72 + white * 0.28;
      data[i] = lp * env;
    }
  }
  return impulse;
}

/**
 * Generates a subtle 20ms soft wool/felt hammer noise burst buffer.
 */
function createHammerBuffer(ctx) {
  const rate = ctx.sampleRate;
  const length = Math.floor(rate * 0.024);
  const buf = ctx.createBuffer(1, length, rate);
  const data = buf.getChannelData(0);
  let smooth = 0;
  for (let i = 0; i < length; i++) {
    const env = Math.sin((i / length) * Math.PI);
    smooth = smooth * 0.8 + (Math.random() * 2 - 1) * 0.2;
    data[i] = smooth * env;
  }
  return buf;
}

export function createSoundscape() {
  let ctx = null;
  let masterGain = null;
  let pianoBus = null;
  let reverbNode = null;
  let padGain = null;
  let hammerBuffer = null;
  let externalAudioEl = null;
  let isPlaying = false;
  let schedulerTimer = null;
  let nextEventIdx = 0;
  let loopOriginTime = 0;

  function initContext() {
    if (ctx) return true;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;

    ctx = new AudioCtx();

    // Gentle limiter/compressor prevents any peak buildup on mobile speakers
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -16;
    compressor.knee.value = 18;
    compressor.ratio.value = 3;
    compressor.attack.value = 0.015;
    compressor.release.value = 0.35;

    masterGain = ctx.createGain();
    masterGain.gain.value = 0.0;
    masterGain.connect(compressor);
    compressor.connect(ctx.destination);

    // Optional external royalty-free track path if configured
    if (OPTIONAL_AUDIO_ASSET_URL) {
      externalAudioEl = new Audio(OPTIONAL_AUDIO_ASSET_URL);
      externalAudioEl.loop = true;
      externalAudioEl.crossOrigin = 'anonymous';
      externalAudioEl.preload = 'auto';
      const mediaSource = ctx.createMediaElementSource(externalAudioEl);
      mediaSource.connect(masterGain);
      return true;
    }

    // Piano & reverb routing
    pianoBus = ctx.createGain();
    pianoBus.gain.value = 0.85;

    reverbNode = ctx.createConvolver();
    reverbNode.buffer = createWarmHallImpulse(ctx, 2.8, 2.5);

    const reverbWet = ctx.createGain();
    reverbWet.gain.value = 0.44;
    const reverbFilter = ctx.createBiquadFilter();
    reverbFilter.type = 'lowpass';
    reverbFilter.frequency.value = 2100;

    // Gentle stereo echo shimmer feeding into reverb
    const delay = ctx.createDelay(1.2);
    delay.delayTime.value = 0.44;
    const delayFeedback = ctx.createGain();
    delayFeedback.gain.value = 0.24;
    const delayTone = ctx.createBiquadFilter();
    delayTone.type = 'lowpass';
    delayTone.frequency.value = 1250;
    const delayWet = ctx.createGain();
    delayWet.gain.value = 0.16;

    pianoBus.connect(masterGain);
    pianoBus.connect(reverbFilter);
    reverbFilter.connect(reverbNode);
    reverbNode.connect(reverbWet);
    reverbWet.connect(masterGain);

    pianoBus.connect(delay);
    delay.connect(delayTone);
    delayTone.connect(delayFeedback);
    delayFeedback.connect(delay);
    delayTone.connect(delayWet);
    delayWet.connect(reverbFilter);

    hammerBuffer = createHammerBuffer(ctx);

    // Subliminal warm E-major pad cushion beneath the felt piano
    padGain = ctx.createGain();
    padGain.gain.value = 0.045;
    const padFilter = ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.value = 540;
    padFilter.Q.value = 0.6;
    padGain.connect(padFilter);
    padFilter.connect(reverbFilter);
    padFilter.connect(masterGain);

    const padMidi = [40, 47, 56, 63]; // E2, B2, G#3, D#4
    padMidi.forEach((m, i) => {
      const osc = ctx.createOscillator();
      const vGain = ctx.createGain();
      osc.type = i === 0 ? 'sine' : 'triangle';
      osc.frequency.value = midiToFreq(m) * (i % 2 === 0 ? 1.0 : 1.0012);
      vGain.gain.value = i === 0 ? 0.45 : 0.18;
      osc.connect(vGain);
      vGain.connect(padGain);
      osc.start();
    });

    // Subtle slow filter breath on the background pad
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.07;
    lfoGain.gain.value = 160;
    lfo.connect(lfoGain);
    lfoGain.connect(padFilter.frequency);
    lfo.start();

    return true;
  }

  /**
   * Synthesizes a single soft felt-piano note with warm harmonics, subtle wool
   * hammer texture, pitch-tracked lowpass damping, and gentle stereo placement.
   */
  function scheduleFeltPianoNote(when, midi, velocity = 0.34, duration = 3.8) {
    if (!ctx || !pianoBus) return;

    const freq = midiToFreq(midi);
    const noteGain = ctx.createGain();
    const toneFilter = ctx.createBiquadFilter();
    toneFilter.type = 'lowpass';

    // Higher notes and firmer touches open slightly brighter, then mellow smoothly
    const peakCutoff = Math.min(2400, 460 + freq * 2.2 + velocity * 750);
    const sustainCutoff = Math.min(950, 280 + freq * 0.9);
    toneFilter.frequency.setValueAtTime(peakCutoff, when);
    toneFilter.frequency.exponentialRampToValueAtTime(
      Math.max(180, sustainCutoff),
      when + Math.min(duration * 0.65, 2.2)
    );
    toneFilter.Q.value = 0.65;

    // Gentle acoustic stereo spread from bass (left) to treble (right)
    const pan = Math.max(-0.34, Math.min(0.34, (midi - 58) / 38));
    const panner = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (panner) {
      panner.pan.setValueAtTime(pan, when);
    }

    // Soft felt envelope (14ms attack, gentle bloom, long singing decay)
    const peakAmp = velocity * 0.24;
    noteGain.gain.setValueAtTime(0.0001, when);
    noteGain.gain.linearRampToValueAtTime(peakAmp, when + 0.016);
    noteGain.gain.exponentialRampToValueAtTime(peakAmp * 0.42, when + 0.35);
    noteGain.gain.exponentialRampToValueAtTime(0.0001, when + duration);

    // 3 warm harmonic partials (felt hammers dampen upper metallic overtones)
    const partials = [
      { mult: 1.0, amp: 1.0, decayMult: 1.0 },
      { mult: 2.0, amp: 0.32, decayMult: 0.72 },
      { mult: 3.001, amp: 0.09, decayMult: 0.45 },
    ];

    partials.forEach((p) => {
      const osc = ctx.createOscillator();
      const pGain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * p.mult, when);
      pGain.gain.setValueAtTime(p.amp, when);
      pGain.gain.exponentialRampToValueAtTime(
        0.001,
        when + duration * p.decayMult
      );
      osc.connect(pGain);
      pGain.connect(toneFilter);
      osc.start(when);
      osc.stop(when + duration + 0.08);
    });

    // Subtle soft felt hammer thump
    if (hammerBuffer) {
      const thump = ctx.createBufferSource();
      thump.buffer = hammerBuffer;
      const thumpGain = ctx.createGain();
      thumpGain.gain.setValueAtTime(velocity * 0.045, when);
      thump.connect(thumpGain);
      thumpGain.connect(toneFilter);
      thump.start(when);
    }

    toneFilter.connect(noteGain);
    if (panner) {
      noteGain.connect(panner);
      panner.connect(pianoBus);
    } else {
      noteGain.connect(pianoBus);
    }
  }

  function runScheduler() {
    if (!ctx || !isPlaying || document.hidden) return;
    const lookahead = 0.45;
    const horizon = ctx.currentTime + lookahead;

    while (true) {
      const evt = PIANO_SCORE[nextEventIdx];
      const eventTime = loopOriginTime + evt[0] * BEAT_SECONDS;
      if (eventTime > horizon) break;

      // Subtle human rubato & touch nuance
      const microJitter = (Math.random() - 0.5) * 0.018;
      const velNuance = evt[2] * (0.94 + Math.random() * 0.12);
      scheduleFeltPianoNote(
        Math.max(ctx.currentTime + 0.01, eventTime + microJitter),
        evt[1],
        velNuance,
        evt[3]
      );

      nextEventIdx += 1;
      if (nextEventIdx >= PIANO_SCORE.length) {
        nextEventIdx = 0;
        loopOriginTime += TOTAL_BEATS * BEAT_SECONDS;
      }
    }
  }

  function startScheduler() {
    stopScheduler();
    if (!ctx || OPTIONAL_AUDIO_ASSET_URL) return;
    nextEventIdx = 0;
    loopOriginTime = ctx.currentTime + 0.08;
    runScheduler();
    schedulerTimer = window.setInterval(runScheduler, 140);
  }

  function stopScheduler() {
    if (schedulerTimer !== null) {
      clearInterval(schedulerTimer);
      schedulerTimer = null;
    }
  }

  function start(fadeDuration = 3.0) {
    if (!initContext() || !ctx || !masterGain) return false;

    const wasSuspended = ctx.state === 'suspended';
    if (wasSuspended) {
      ctx
        .resume()
        .then(() => {
          if (isPlaying && !schedulerTimer && !OPTIONAL_AUDIO_ASSET_URL) {
            startScheduler();
          }
        })
        .catch(() => {});
    }

    if (OPTIONAL_AUDIO_ASSET_URL && externalAudioEl) {
      externalAudioEl.play().catch(() => {});
    } else if (!isPlaying && !wasSuspended) {
      startScheduler();
    }

    const now = ctx.currentTime;
    masterGain.gain.cancelScheduledValues(now);
    masterGain.gain.setValueAtTime(masterGain.gain.value, now);
    masterGain.gain.linearRampToValueAtTime(TARGET_VOLUME, now + fadeDuration);

    isPlaying = true;
    return true;
  }

  function stop(fadeDuration = 1.0) {
    if (!ctx || !masterGain) {
      isPlaying = false;
      return false;
    }

    const now = ctx.currentTime;
    masterGain.gain.cancelScheduledValues(now);
    masterGain.gain.setValueAtTime(masterGain.gain.value, now);
    masterGain.gain.linearRampToValueAtTime(0.0, now + fadeDuration);

    isPlaying = false;
    stopScheduler();
    if (externalAudioEl) {
      setTimeout(() => {
        if (!isPlaying) externalAudioEl?.pause();
      }, fadeDuration * 1000 + 50);
    }
    return false;
  }

  function toggle() {
    if (isPlaying) {
      return stop(1.0);
    }
    return start(1.6);
  }

  /**
   * Plays a delicate felt-celesta overtone when Orni gently touches a petal.
   */
  function playPetalChime(petalIndex = 0) {
    if (!isPlaying || !ctx || ctx.state !== 'running') return;
    const midi = CHIME_MIDI[petalIndex % CHIME_MIDI.length];
    scheduleFeltPianoNote(ctx.currentTime + 0.01, midi, 0.22, 3.0);
  }

  function onVisibilityChange() {
    if (!ctx || !isPlaying) return;
    if (document.hidden) {
      stopScheduler();
    } else {
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      if (!OPTIONAL_AUDIO_ASSET_URL) {
        startScheduler();
      }
    }
  }
  document.addEventListener('visibilitychange', onVisibilityChange);

  function dispose() {
    stopScheduler();
    document.removeEventListener('visibilitychange', onVisibilityChange);
    if (externalAudioEl) {
      externalAudioEl.pause();
      externalAudioEl.src = '';
      externalAudioEl = null;
    }
    if (ctx) {
      ctx.close().catch(() => {});
      ctx = null;
    }
  }

  return {
    start,
    stop,
    toggle,
    playPetalChime,
    isPlaying: () => isPlaying,
    dispose,
  };
}
