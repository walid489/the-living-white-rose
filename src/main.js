import './styles/main.css';
import { createRoseExperience } from './scene/roseExperience.js';
import { createSoundscape } from './audio/soundscape.js';
import { initControls } from './ui/controls.js';

function bootstrap() {
  const stage = document.getElementById('canvas-stage');
  const fallback = document.getElementById('webgl-fallback');
  if (!stage) return;

  const soundscape = createSoundscape();
  let ui = null;

  const experience = createRoseExperience(stage, {
    onFirstInteract: () => {
      ui?.hideWhisper();
    },
    onPetalTouch: (petalIndex) => {
      soundscape.playPetalChime(petalIndex);
    },
    onBloomProgress: (value) => {
      ui?.setBloomSliderValue(value);
    },
  });

  if (!experience) {
    if (fallback) fallback.hidden = false;
    return;
  }

  ui = initControls({ experience, soundscape });

  // Begin in pure black stillness as soft motes and the emerging rosebud appear
  experience.playSilenceIntro(() => {
    ui.revealIntro();
  });

  window.addEventListener('beforeunload', () => {
    experience.dispose();
    soundscape.dispose();
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap);
} else {
  bootstrap();
}
