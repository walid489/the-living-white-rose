import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import gsap from 'gsap';

export const LIGHTING_MOODS = {
  moonlight: {
    keyColor: '#eef3fc',
    keyIntensity: 1.32,
    keyPos: [2.8, 4.4, 2.6],
    hemiSky: '#4e678c',
    hemiGround: '#090b10',
    hemiIntensity: 0.4,
    rimColor: '#dce8ff',
    rimIntensity: 1.38,
    rimPos: [-1.9, 3.0, -3.5],
    fillColor: '#efe7d9',
    fillIntensity: 0.32,
    backlightColor: '#ebe5d8',
    sssStrength: 0.22,
    particleTint: '#e9e4d9',
    bgHex: '#04050a',
  },
  candlelight: {
    keyColor: '#ffdfb8',
    keyIntensity: 1.4,
    keyPos: [3.0, 3.3, 2.4],
    hemiSky: '#5c4234',
    hemiGround: '#0a0706',
    hemiIntensity: 0.38,
    rimColor: '#ffcfa0',
    rimIntensity: 1.48,
    rimPos: [-2.1, 2.5, -3.2],
    fillColor: '#ffdbb2',
    fillIntensity: 0.36,
    backlightColor: '#ffd7ad',
    sssStrength: 0.28,
    particleTint: '#f5d9b2',
    bgHex: '#060405',
  },
  dawn: {
    keyColor: '#f6eff4',
    keyIntensity: 1.36,
    keyPos: [-2.6, 4.1, 2.8],
    hemiSky: '#6f7e9c',
    hemiGround: '#0c0d13',
    hemiIntensity: 0.46,
    rimColor: '#f7dce5',
    rimIntensity: 1.3,
    rimPos: [1.9, 2.8, -3.3],
    fillColor: '#efe6eb',
    fillIntensity: 0.35,
    backlightColor: '#f5dfe5',
    sssStrength: 0.24,
    particleTint: '#f2e4ea',
    bgHex: '#06070c',
  },
};

/**
 * Sets up sculpted chiaroscuro 3-point + subsurface moonlight rig and RoomEnvironment IBL
 * so white petals show crisp folds, subtle shadows, and luminous rim edges without overexposure.
 */
export function createLightingRig(
  scene,
  renderer,
  materials,
  particles,
  isSoftwareGl,
  shadowMapSize = 2048
) {
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  scene.environmentIntensity = 0.24;
  pmremGenerator.dispose();

  const initial = LIGHTING_MOODS.moonlight;
  scene.background = new THREE.Color(initial.bgHex);
  scene.fog = new THREE.FogExp2(initial.bgHex, 0.042);

  const keyAnchor = new THREE.Vector3(...initial.keyPos);
  const rimAnchor = new THREE.Vector3(...initial.rimPos);

  const keyLight = new THREE.DirectionalLight(initial.keyColor, initial.keyIntensity);
  keyLight.position.copy(keyAnchor);
  keyLight.castShadow = !isSoftwareGl;
  keyLight.shadow.mapSize.width = shadowMapSize;
  keyLight.shadow.mapSize.height = shadowMapSize;
  const d = 2.15;
  keyLight.shadow.camera.left = -d;
  keyLight.shadow.camera.right = d;
  keyLight.shadow.camera.top = d;
  keyLight.shadow.camera.bottom = -d;
  keyLight.shadow.camera.near = 0.5;
  keyLight.shadow.camera.far = 14;
  keyLight.shadow.bias = -0.00035;
  keyLight.shadow.normalBias = 0.016;
  keyLight.shadow.radius = 4.0;
  keyLight.target.position.set(0, 0.1, 0);
  scene.add(keyLight);
  scene.add(keyLight.target);

  const hemiLight = new THREE.HemisphereLight(
    initial.hemiSky,
    initial.hemiGround,
    initial.hemiIntensity
  );
  scene.add(hemiLight);

  const rimLight = new THREE.DirectionalLight(initial.rimColor, initial.rimIntensity);
  rimLight.position.copy(rimAnchor);
  rimLight.target.position.set(0, 0.5, 0);
  scene.add(rimLight);
  scene.add(rimLight.target);

  const fillLight = new THREE.PointLight(initial.fillColor, initial.fillIntensity, 8.5, 1.6);
  fillLight.position.set(-1.45, 0.55, 2.2);
  scene.add(fillLight);

  // Delicate central spot pool used only during the initial silence opening to kiss the emerging rosebud
  const introBudLight = new THREE.SpotLight('#f7f2e8', 0, 6.0, Math.PI * 0.22, 0.94, 1.25);
  introBudLight.position.set(0.16, -0.35, 1.38);
  introBudLight.target.position.set(0, -1.16, 0);
  scene.add(introBudLight);
  scene.add(introBudLight.target);

  const tmpColor = new THREE.Color();
  let activeMood = 'moonlight';

  /**
   * Gently drifts key & rim light angles in a calm nocturnal arc
   * so soft highlights glide naturally across curved petal lips and dewdrops.
   */
  function update(elapsed) {
    const keyDriftX = Math.sin(elapsed * 0.14) * 0.52;
    const keyDriftY = Math.cos(elapsed * 0.11) * 0.22;
    const keyDriftZ = Math.sin(elapsed * 0.09) * 0.32;
    keyLight.position.set(
      keyAnchor.x + keyDriftX,
      keyAnchor.y + keyDriftY,
      keyAnchor.z + keyDriftZ
    );

    const rimDriftX = Math.cos(elapsed * 0.13) * 0.48;
    const rimDriftY = Math.sin(elapsed * 0.1) * 0.2;
    rimLight.position.set(
      rimAnchor.x + rimDriftX,
      rimAnchor.y + rimDriftY,
      rimAnchor.z
    );

    materials.sharedUniforms.uBacklightDir.value
      .copy(rimLight.position)
      .normalize();
  }

  function setMood(moodName, duration = 1.4) {
    activeMood = LIGHTING_MOODS[moodName] ? moodName : 'moonlight';
    const m = LIGHTING_MOODS[activeMood];

    const animateColor = (targetColor, hex) => {
      tmpColor.set(hex);
      gsap.to(targetColor, {
        r: tmpColor.r,
        g: tmpColor.g,
        b: tmpColor.b,
        duration,
        ease: 'power2.inOut',
      });
    };

    animateColor(keyLight.color, m.keyColor);
    gsap.to(keyLight, { intensity: m.keyIntensity, duration, ease: 'power2.inOut' });
    gsap.to(keyAnchor, {
      x: m.keyPos[0],
      y: m.keyPos[1],
      z: m.keyPos[2],
      duration,
      ease: 'power2.inOut',
    });

    animateColor(hemiLight.color, m.hemiSky);
    animateColor(hemiLight.groundColor, m.hemiGround);
    gsap.to(hemiLight, { intensity: m.hemiIntensity, duration, ease: 'power2.inOut' });

    animateColor(rimLight.color, m.rimColor);
    gsap.to(rimLight, { intensity: m.rimIntensity, duration, ease: 'power2.inOut' });
    gsap.to(rimAnchor, {
      x: m.rimPos[0],
      y: m.rimPos[1],
      z: m.rimPos[2],
      duration,
      ease: 'power2.inOut',
    });

    animateColor(fillLight.color, m.fillColor);
    gsap.to(fillLight, { intensity: m.fillIntensity, duration, ease: 'power2.inOut' });

    animateColor(materials.sharedUniforms.uBacklightColor.value, m.backlightColor);
    gsap.to(materials.sharedUniforms.uSubsurfaceStrength, {
      value: m.sssStrength,
      duration,
      ease: 'power2.inOut',
    });

    const pColor = new THREE.Color(m.particleTint);
    gsap.to(particles.points.material.uniforms.uColor.value, {
      r: pColor.r,
      g: pColor.g,
      b: pColor.b,
      duration,
      ease: 'power2.inOut',
    });

    animateColor(scene.background, m.bgHex);
    animateColor(scene.fog.color, m.bgHex);
  }

  /**
   * Drops the stage into pure black darkness and gently kindles a delicate
   * center pool of light around the emerging small white rosebud.
   */
  function enterSilenceState(instant = false) {
    gsap.killTweensOf([
      keyLight,
      hemiLight,
      rimLight,
      fillLight,
      introBudLight,
      scene,
      materials.sharedUniforms.uSubsurfaceStrength,
    ]);

    scene.background.set('#000000');
    scene.fog.color.set('#000000');
    scene.environmentIntensity = 0;
    keyLight.intensity = 0;
    hemiLight.intensity = 0;
    rimLight.intensity = 0;
    fillLight.intensity = 0;
    introBudLight.intensity = 0;
    materials.sharedUniforms.uSubsurfaceStrength.value = 0.08;
    particles.points.material.uniforms.uColor.value.set('#eef2fa');

    if (instant) {
      introBudLight.intensity = 1.65;
      rimLight.intensity = 0.34;
      scene.environmentIntensity = 0.06;
      return;
    }

    gsap.to(introBudLight, {
      intensity: 1.65,
      duration: 2.5,
      delay: 0.45,
      ease: 'sine.inOut',
    });
    gsap.to(rimLight, {
      intensity: 0.34,
      duration: 2.4,
      delay: 0.65,
      ease: 'sine.inOut',
    });
    gsap.to(scene, {
      environmentIntensity: 0.06,
      duration: 2.4,
      delay: 0.65,
      ease: 'sine.inOut',
    });
  }

  /**
   * Swells full chiaroscuro moonlight / selected mood smoothly from the silence state.
   */
  function revealCinematicLighting(duration = 4.2) {
    gsap.killTweensOf(introBudLight);
    gsap.to(introBudLight, {
      intensity: 0,
      duration: Math.min(2.6, duration * 0.65),
      ease: 'power2.out',
    });
    gsap.to(scene, {
      environmentIntensity: 0.24,
      duration,
      ease: 'power2.inOut',
    });
    setMood(activeMood, duration);
  }

  return {
    keyLight,
    hemiLight,
    rimLight,
    fillLight,
    update,
    setMood,
    enterSilenceState,
    revealCinematicLighting,
    dispose() {
      gsap.killTweensOf([
        keyLight,
        keyLight.color,
        keyAnchor,
        hemiLight,
        hemiLight.color,
        hemiLight.groundColor,
        rimLight,
        rimLight.color,
        rimAnchor,
        fillLight,
        fillLight.color,
        introBudLight,
        scene,
        scene.background,
        scene.fog.color,
        materials.sharedUniforms.uSubsurfaceStrength,
        materials.sharedUniforms.uBacklightColor.value,
        particles.points.material.uniforms.uColor.value,
      ]);
      keyLight.shadow.map?.dispose();
      envTex.dispose();
    },
  };
}
