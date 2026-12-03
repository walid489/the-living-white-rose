/**
 * Wires minimal HTML5/CSS3 UI controls to the 3D Living White Rose experience
 * and procedural Web Audio soundscape.
 */
export function initControls({ experience, soundscape }) {
  const introOverlay = document.getElementById('intro-overlay');
  const introCta = document.getElementById('intro-cta');
  const endingDedication = document.getElementById('ending-dedication');
  const bloomAgainBtn = document.getElementById('bloom-again-btn');
  const header = document.getElementById('dedication-header');
  const whisper = document.getElementById('whisper-hint');
  const dockWrapper = document.getElementById('dock-wrapper');
  const dockToggle = document.getElementById('dock-toggle');
  const dockToggleLabel = document.getElementById('dock-toggle-label');
  const bloomSlider = document.getElementById('bloom-slider');
  const moodButtons = Array.from(document.querySelectorAll('[data-mood]'));
  const replayBtn = document.getElementById('replay-btn');
  const breezeBtn = document.getElementById('breeze-btn');
  const soundBtn = document.getElementById('sound-btn');
  const letterBtn = document.getElementById('letter-btn');
  const letterOverlay = document.getElementById('letter-overlay');
  const letterBackdrop = document.getElementById('letter-backdrop');
  const letterClose = document.getElementById('letter-close');

  let dockCollapsed = false;
  let bloomStarted = false;
  let endingHideTimer = null;
  let whisperTimer = null;

  function revealIntro() {
    if (!introOverlay || bloomStarted) return;
    requestAnimationFrame(() => {
      introOverlay.classList.add('is-visible');
    });
  }

  function revealUI() {
    header?.classList.add('is-visible');
    dockWrapper?.classList.remove('is-prelaunch');
    if (whisperTimer) clearTimeout(whisperTimer);
    whisperTimer = window.setTimeout(() => {
      if (endingDedication?.hidden) {
        whisper?.classList.add('is-visible');
      }
    }, 650);
  }

  function syncSoundButton(active) {
    if (!soundBtn) return;
    soundBtn.setAttribute('aria-pressed', String(active));
    soundBtn.classList.toggle('is-active', active);
    soundBtn.textContent = active ? 'Music On' : 'Music Off';
  }

  function revealEnding() {
    if (!endingDedication) return;
    if (endingHideTimer) {
      clearTimeout(endingHideTimer);
      endingHideTimer = null;
    }
    hideWhisper();
    endingDedication.classList.remove('is-exiting');
    endingDedication.hidden = false;
    if (bloomAgainBtn) bloomAgainBtn.disabled = false;
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        endingDedication.classList.add('is-visible');
      });
    });
  }

  function hideEnding() {
    if (!endingDedication || endingDedication.hidden) return;
    endingDedication.classList.remove('is-visible');
    endingDedication.classList.add('is-exiting');
    if (endingHideTimer) clearTimeout(endingHideTimer);
    endingHideTimer = window.setTimeout(() => {
      if (!endingDedication.classList.contains('is-visible')) {
        endingDedication.hidden = true;
        endingDedication.classList.remove('is-exiting');
        if (bloomAgainBtn) bloomAgainBtn.disabled = false;
      }
    }, 850);
  }

  function replayFullExperience() {
    hideEnding();
    hideWhisper();
    experience.playOpeningBloom({
      onBloomComplete: revealEnding,
    });
  }

  introCta?.addEventListener('click', () => {
    if (bloomStarted) return;
    bloomStarted = true;
    introCta.disabled = true;

    // Unlock and gently fade in the soft felt-piano composition on explicit user tap
    const musicStarted = soundscape.start(3.2);
    syncSoundButton(musicStarted);
    introCta.blur();

    if (introOverlay) {
      introOverlay.classList.remove('is-visible');
      introOverlay.classList.add('is-exiting');
      setTimeout(() => {
        introOverlay.hidden = true;
      }, 1050);
    }

    experience.beginBloomFromSilence({
      onUIReveal: revealUI,
      onBloomComplete: revealEnding,
    });
  });

  bloomAgainBtn?.addEventListener('click', () => {
    bloomAgainBtn.disabled = true;
    replayFullExperience();
  });

  function hideWhisper() {
    if (whisperTimer) {
      clearTimeout(whisperTimer);
      whisperTimer = null;
    }
    whisper?.classList.remove('is-visible');
  }

  function setBloomSliderValue(val) {
    if (bloomSlider) {
      bloomSlider.value = String(val.toFixed(3));
      bloomSlider.style.setProperty('--bloom-pct', `${(Math.min(1, Math.max(0, val)) * 100).toFixed(1)}%`);
    }
  }

  // Bloom openness slider
  bloomSlider?.addEventListener('input', (e) => {
    const val = parseFloat(e.target.value);
    setBloomSliderValue(val);
    experience.setBloom(val);
    if (val < 0.45) {
      hideEnding();
    }
    hideWhisper();
  });

  // Lighting mood presets
  moodButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const mood = btn.getAttribute('data-mood');
      moodButtons.forEach((b) => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      experience.setMood(mood);
      hideWhisper();
    });
  });

  // Replay full 8-stage botanical growth & bloom sequence
  replayBtn?.addEventListener('click', replayFullExperience);

  // Gentle breeze impulse
  breezeBtn?.addEventListener('click', () => {
    experience.triggerBreeze();
    hideWhisper();
  });

  // Procedural felt-piano soundscape toggle
  soundBtn?.addEventListener('click', () => {
    const active = soundscape.toggle();
    syncSoundButton(active);
    hideWhisper();
  });

  // Collapsible bottom dock (Zen / Cinema Mode)
  function toggleDock(forceState) {
    dockCollapsed = typeof forceState === 'boolean' ? forceState : !dockCollapsed;
    dockWrapper?.classList.toggle('is-collapsed', dockCollapsed);
    dockToggle?.setAttribute('aria-expanded', String(!dockCollapsed));
    if (dockToggle) {
      dockToggle.title = dockCollapsed ? 'Show controls (H)' : 'Hide controls (H)';
    }
    if (dockToggleLabel) {
      dockToggleLabel.textContent = dockCollapsed ? 'Show Controls' : 'Hide Controls';
    }
  }

  dockToggle?.addEventListener('click', () => toggleDock());

  // Dedication note modal
  function openLetter() {
    if (!letterOverlay) return;
    letterOverlay.hidden = false;
    requestAnimationFrame(() => {
      letterOverlay.classList.add('is-open');
    });
    letterClose?.focus();
    hideWhisper();
  }

  function closeLetter() {
    if (!letterOverlay) return;
    letterOverlay.classList.remove('is-open');
    setTimeout(() => {
      if (!letterOverlay.classList.contains('is-open')) {
        letterOverlay.hidden = true;
      }
    }, 450);
    letterBtn?.focus();
  }

  letterBtn?.addEventListener('click', openLetter);
  letterClose?.addEventListener('click', closeLetter);
  letterBackdrop?.addEventListener('click', closeLetter);

  window.addEventListener('keydown', (e) => {
    if (letterOverlay && !letterOverlay.hidden) {
      if (e.key === 'Escape') {
        closeLetter();
      } else if (e.key === 'Tab' && letterClose) {
        e.preventDefault();
        letterClose.focus();
      }
      return;
    }

    if (
      (e.key === 'h' || e.key === 'H') &&
      !e.ctrlKey &&
      !e.metaKey &&
      !e.altKey &&
      introOverlay?.hidden
    ) {
      toggleDock();
    }
  });

  return {
    revealIntro,
    revealUI,
    hideWhisper,
    setBloomSliderValue,
  };
}
