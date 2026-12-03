import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import gsap from 'gsap';

import {
  createPetalTextures,
  createLeafTextures,
  createStemTextures,
  createParticleTexture,
  createBokehTexture,
  createGroundShadowTexture,
} from './textures.js';
import { createMaterials } from './materials.js';
import { buildLivingWhiteRose } from './roseBuilder.js';
import { createLuminousParticles } from './particles.js';
import { createLightingRig } from './lighting.js';
import { createCinematicEnvironment } from './environment.js';

/**
 * Detects software WebGL (SwiftShader/llvmpipe/WARP) to pace rendering cleanly
 * without changing scene contents or visual fidelity.
 */
function detectSoftwareWebGL() {
  const probe = document.createElement('canvas');
  const gl = probe.getContext('webgl2') || probe.getContext('webgl');
  if (!gl) return { supported: false, isSoftwareGl: true };

  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const gpu = String(gl.getParameter(param) || '');
  gl.getExtension('WEBGL_lose_context')?.loseContext();

  const isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  return { supported: true, isSoftwareGl };
}

/**
 * Initializes the complete 3D Living White Rose WebGL experience.
 */
export function createRoseExperience(
  container,
  { onFirstInteract, onPetalTouch, onBloomProgress }
) {
  const { supported, isSoftwareGl } = detectSoftwareWebGL();
  if (!supported) {
    return null;
  }

  const isCoarsePointer = window.matchMedia('(pointer: coarse)').matches;
  const isMobileDevice =
    /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
      navigator.userAgent
    ) || isCoarsePointer;
  const isLowSpecDevice =
    (typeof navigator.deviceMemory === 'number' && navigator.deviceMemory <= 4) ||
    (typeof navigator.hardwareConcurrency === 'number' && navigator.hardwareConcurrency <= 4);

  function getTargetPixelRatio() {
    if (isSoftwareGl) return 1;
    const dpr = window.devicePixelRatio || 1;
    if (isMobileDevice) {
      return Math.min(dpr, isLowSpecDevice ? 1.25 : 1.5);
    }
    return Math.min(dpr, 2);
  }

  function getFraming(w, h) {
    const a = w / Math.max(1, h);
    const isPortrait = a < 0.85;
    if (isPortrait) {
      const safeAspect = Math.max(0.4, a);
      const bloomZ = THREE.MathUtils.clamp(3.15 / safeAspect, 5.35, 7.2);
      return {
        isPortrait: true,
        silenceCam: [0.1, -0.78, THREE.MathUtils.clamp(1.42 / safeAspect, 2.4, 3.35)],
        silenceTarget: [0, -1.22, 0],
        riseCam: [0.36, 0.66, bloomZ + 0.85],
        riseTarget: [0, -0.16, 0],
        bloomCam: [0.28, 0.56, bloomZ],
        bloomTarget: [0, -0.22, 0],
      };
    }
    const isShortLandscape = h < 540 && a > 1.2;
    const bloomZ = isShortLandscape ? 5.55 : a < 1.15 ? 5.75 : 5.25;
    return {
      isPortrait: false,
      silenceCam: [0.12, -0.76, isShortLandscape ? 2.45 : 2.18],
      silenceTarget: [0, -1.22, 0],
      riseCam: [0.42, 0.72, bloomZ + 0.85],
      riseTarget: [0, -0.06, 0],
      bloomCam: [0.34, isShortLandscape ? 0.55 : 0.64, bloomZ],
      bloomTarget: [0, isShortLandscape ? -0.14 : -0.1, 0],
    };
  }

  const width = container.clientWidth || window.innerWidth;
  const height = container.clientHeight || window.innerHeight;
  const aspect = width / Math.max(1, height);
  const initialFraming = getFraming(width, height);
  let lastIsPortrait = initialFraming.isPortrait;

  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.94;
  renderer.setPixelRatio(getTargetPixelRatio());
  renderer.setSize(width, height);
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(34, aspect, 0.1, 48);
  camera.position.set(...initialFraming.bloomCam);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(...initialFraming.bloomTarget);
  controls.enableDamping = !isSoftwareGl;
  controls.dampingFactor = 0.045;
  controls.enablePan = false;
  controls.minDistance = 2.15;
  controls.maxDistance = 9.4;
  controls.minPolarAngle = 0.36;
  controls.maxPolarAngle = Math.PI * 0.66;
  controls.autoRotate = false;
  controls.update();

  // Procedural Textures & Materials (scaled cleanly for mobile GPU memory)
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const effectiveAniso = isMobileDevice ? Math.min(2, maxAniso) : maxAniso;
  const textures = {
    petal: createPetalTextures(effectiveAniso, isMobileDevice ? 512 : 1024),
    leaf: createLeafTextures(effectiveAniso, isMobileDevice ? 256 : 512),
    stem: createStemTextures(effectiveAniso, isMobileDevice ? 128 : 256),
    particle: createParticleTexture(),
    bokeh: createBokehTexture(),
    groundShadow: createGroundShadowTexture(),
  };
  const materials = createMaterials(textures, isSoftwareGl, isMobileDevice);

  // 3D Botanical White Rose Sculpture
  const rose = buildLivingWhiteRose(materials);
  scene.add(rose.root);

  // Sparse Floating Dust Motes (restrained count so the flower stays the focus)
  const particles = createLuminousParticles(textures.particle, isMobileDevice ? 34 : 52);
  scene.add(particles.points);

  // Chiaroscuro Three-Point + Subsurface Moonlight Rig
  const lighting = createLightingRig(
    scene,
    renderer,
    materials,
    particles,
    isSoftwareGl,
    isMobileDevice ? 1024 : 2048
  );

  // Deep Midnight Garden Environment (Sky-Dome, Subtle Aura, Moonbeam, Haze, Bokeh, Shadow Floor)
  const environment = createCinematicEnvironment(
    scene,
    textures.groundShadow,
    textures.bokeh,
    isSoftwareGl
  );

  // Post-Processing: Whisper-light bloom strictly for crystal dewdrops & motes (zero white petal fog)
  let composer = null;
  let bloomPass = null;
  if (!isSoftwareGl) {
    const pr = getTargetPixelRatio();
    composer = new EffectComposer(renderer);
    composer.setPixelRatio(pr);
    composer.setSize(width, height);

    composer.addPass(new RenderPass(scene, camera));
    bloomPass = new UnrealBloomPass(
      new THREE.Vector2(
        isMobileDevice ? Math.floor(width * 0.5) : width,
        isMobileDevice ? Math.floor(height * 0.5) : height
      ),
      0.085,
      0.36,
      0.97
    );
    composer.addPass(bloomPass);
    composer.addPass(new OutputPass());
  }

  if (!isSoftwareGl) {
    renderer.compile(scene, camera);
  }

  // Ensure frame 0 starts cleanly in pure darkness with zero bright flash
  lighting.enterSilenceState(false);
  environment.enterSilenceState(false);

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

  // ---------------------------------------------------------------------------
  // Interactive & Growth State
  // ---------------------------------------------------------------------------
  const state = {
    inSilence: true,
    stemGrowth: 0.045,
    leafGrowth: 0.0,
    budScale: 0.08,
    sepalOpen: 0.0,
    bloomTarget: 0.0,
    bloomCurrent: 0.0,
    breezeIntensity: 0.0,
    touchStrength: 0.0,
    pointerParallax: new THREE.Vector2(0, 0),
    targetParallax: new THREE.Vector2(0, 0),
    reactiveSway: new THREE.Vector2(0, 0),
    userInteracted: false,
    reducedMotion: reducedMotionQuery.matches,
  };

  function onReducedMotionChange(e) {
    state.reducedMotion = e.matches;
  }
  reducedMotionQuery.addEventListener('change', onReducedMotionChange);

  let growthTimeline = null;
  let cameraTimeline = null;

  const raycaster = new THREE.Raycaster();
  raycaster.layers.set(1);
  const pointerNdc = new THREE.Vector2(99, 99);
  const prevPointerNdc = new THREE.Vector2(0, 0);
  let hasPrevPointer = false;
  let lastRaycastTime = 0;
  let lastHoverEmitTime = 0;
  let pointerDownPos = { x: 0, y: 0 };

  function updatePointerNdc(clientX, clientY, pointerType) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    if (!isCoarsePointer && pointerType !== 'touch') {
      state.targetParallax.set(pointerNdc.x * 0.4, pointerNdc.y * 0.32);
    }
  }

  function markInteracted() {
    if (!state.userInteracted) {
      state.userInteracted = true;
      onFirstInteract?.();
    }
  }

  function cancelCameraScript() {
    if (cameraTimeline) {
      cameraTimeline.kill();
      cameraTimeline = null;
    }
  }

  function onPointerMove(e) {
    if (state.inSilence) return;
    updatePointerNdc(e.clientX, e.clientY, e.pointerType);

    let velX = 0;
    let velY = 0;
    if (hasPrevPointer) {
      velX = THREE.MathUtils.clamp((pointerNdc.x - prevPointerNdc.x) * 6.5, -0.65, 0.65);
      velY = THREE.MathUtils.clamp((pointerNdc.y - prevPointerNdc.y) * 6.5, -0.65, 0.65);
    }
    prevPointerNdc.copy(pointerNdc);
    hasPrevPointer = true;

    const now = performance.now();
    if (now - lastRaycastTime < (isMobileDevice ? 75 : 45)) return;
    lastRaycastTime = now;

    raycaster.setFromCamera(pointerNdc, camera);
    const hits = raycaster.intersectObjects(rose.petalMeshes, false);

    if (hits.length > 0) {
      const hit = hits[0];
      container.classList.add('is-hovering-petal');
      materials.sharedUniforms.uTouchWorldPos.value.copy(hit.point);
      state.touchStrength = THREE.MathUtils.lerp(state.touchStrength, 0.72, 0.5);

      state.reactiveSway.x = THREE.MathUtils.clamp(state.reactiveSway.x + velX * 0.42, -0.65, 0.65);
      state.reactiveSway.y = THREE.MathUtils.clamp(state.reactiveSway.y + velY * 0.42, -0.65, 0.65);

      const speedSq = velX * velX + velY * velY;
      if (speedSq > 0.002 && now - lastHoverEmitTime > 240) {
        lastHoverEmitTime = now;
        particles.emitNear(hit.point, 2);
        const petalIndex = hit.object.userData.petalIndex ?? 28;
        rose.pulsePetal(petalIndex, 0.04);
      }
    } else {
      container.classList.remove('is-hovering-petal');
    }
  }

  function onPointerDown(e) {
    if (state.inSilence) return;
    pointerDownPos = { x: e.clientX, y: e.clientY };
    updatePointerNdc(e.clientX, e.clientY, e.pointerType);
    prevPointerNdc.copy(pointerNdc);
    hasPrevPointer = true;
    markInteracted();

    raycaster.setFromCamera(pointerNdc, camera);
    const hits = raycaster.intersectObjects(rose.petalMeshes, false);
    if (hits.length > 0) {
      const hit = hits[0];
      const petalIndex = hit.object.userData.petalIndex ?? 28;
      rose.pulsePetal(petalIndex, 0.07);
      materials.sharedUniforms.uTouchWorldPos.value.copy(hit.point);
      state.touchStrength = 0.85;
      particles.emitNear(hit.point, 4);
      state.reactiveSway.x = THREE.MathUtils.clamp(-pointerNdc.x * 0.32, -0.45, 0.45);
      state.reactiveSway.y = THREE.MathUtils.clamp(-pointerNdc.y * 0.24, -0.45, 0.45);
    }
  }

  function onPointerUp(e) {
    if (state.inSilence) return;
    const dx = e.clientX - pointerDownPos.x;
    const dy = e.clientY - pointerDownPos.y;
    if (dx * dx + dy * dy < 36) {
      updatePointerNdc(e.clientX, e.clientY, e.pointerType);
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(rose.petalMeshes, false);

      if (hits.length > 0) {
        const hit = hits[0];
        const petalIndex = hit.object.userData.petalIndex ?? 28;
        rose.pulsePetal(petalIndex, 0.085);
        materials.sharedUniforms.uTouchWorldPos.value.copy(hit.point);
        state.touchStrength = 0.92;
        particles.emitNear(hit.point, 6);
        onPetalTouch?.(petalIndex);
      }
    }
  }

  function onPointerLeave() {
    hasPrevPointer = false;
    state.targetParallax.set(0, 0);
    container.classList.remove('is-hovering-petal');
  }

  controls.addEventListener('start', () => {
    markInteracted();
    cancelCameraScript();
  });
  renderer.domElement.addEventListener('pointermove', onPointerMove);
  renderer.domElement.addEventListener('pointerdown', onPointerDown);
  renderer.domElement.addEventListener('pointerup', onPointerUp);
  renderer.domElement.addEventListener('pointerleave', onPointerLeave);

  function onContextLost(e) {
    e.preventDefault();
    cancelAnimationFrame(frameId);
    clearTimeout(frameId);
  }
  function onContextRestored() {
    if (disposed || document.hidden) return;
    clock.getDelta();
    tick();
  }
  renderer.domElement.addEventListener('webglcontextlost', onContextLost);
  renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

  function onResize() {
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    if (w <= 0 || h <= 0) return;

    const pr = getTargetPixelRatio();
    const framing = getFraming(w, h);

    camera.aspect = w / h;
    camera.updateProjectionMatrix();

    renderer.setPixelRatio(pr);
    renderer.setSize(w, h);
    particles.setPixelRatio(pr);
    environment.setPixelRatio(pr);

    if (composer) {
      composer.setPixelRatio(pr);
      composer.setSize(w, h);
      bloomPass?.resolution.set(
        isMobileDevice ? Math.floor(w * 0.5) : w,
        isMobileDevice ? Math.floor(h * 0.5) : h
      );
    }

    const orientationChanged = framing.isPortrait !== lastIsPortrait;
    lastIsPortrait = framing.isPortrait;

    if (state.inSilence) {
      camera.position.set(...framing.silenceCam);
      controls.target.set(...framing.silenceTarget);
      controls.update();
    } else if (
      (!cameraTimeline || !cameraTimeline.isActive()) &&
      (!state.userInteracted || orientationChanged)
    ) {
      camera.position.set(...framing.bloomCam);
      controls.target.set(...framing.bloomTarget);
      controls.update();
    }
  }

  let resizeRaf = 0;
  function scheduleResize() {
    cancelAnimationFrame(resizeRaf);
    resizeRaf = requestAnimationFrame(onResize);
  }
  window.addEventListener('resize', scheduleResize);
  window.addEventListener('orientationchange', scheduleResize);

  // ---------------------------------------------------------------------------
  // Animation Loop (60 FPS on GPU, paused when tab hidden to save Android battery)
  // ---------------------------------------------------------------------------
  const clock = new THREE.Clock();
  let frameId = 0;
  let disposed = false;

  function afterDraw(cb) {
    const gl = renderer.getContext();
    if (typeof gl.fenceSync !== 'function') {
      frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (disposed || document.hidden) return;
      const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (status === gl.UNSIGNALED) {
        frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        frameId = window.setTimeout(cb, 80);
      }
    };
    frameId = window.setTimeout(poll, 5);
  }

  function tick() {
    if (disposed || document.hidden) return;

    const delta = Math.min(clock.getDelta(), 0.05);
    const elapsed = clock.getElapsedTime();

    state.bloomCurrent = THREE.MathUtils.damp(state.bloomCurrent, state.bloomTarget, 2.8, delta);
    state.breezeIntensity = THREE.MathUtils.damp(state.breezeIntensity, 0.0, 0.85, delta);
    state.touchStrength = THREE.MathUtils.damp(state.touchStrength, 0.0, 3.2, delta);
    state.pointerParallax.x = THREE.MathUtils.damp(
      state.pointerParallax.x,
      state.targetParallax.x,
      2.6,
      delta
    );
    state.pointerParallax.y = THREE.MathUtils.damp(
      state.pointerParallax.y,
      state.targetParallax.y,
      2.6,
      delta
    );
    state.reactiveSway.x = THREE.MathUtils.damp(state.reactiveSway.x, 0, 1.8, delta);
    state.reactiveSway.y = THREE.MathUtils.damp(state.reactiveSway.y, 0, 1.8, delta);

    const activeTime = state.reducedMotion ? 0 : elapsed;
    materials.sharedUniforms.uTime.value = activeTime;
    materials.sharedUniforms.uBreeze.value = state.reducedMotion ? 0 : state.breezeIntensity;
    materials.sharedUniforms.uTouchStrength.value = state.touchStrength;

    lighting.update(activeTime);
    environment.update(
      activeTime,
      camera,
      state.reducedMotion ? { x: 0, y: 0 } : state.pointerParallax
    );

    const combinedSway = state.reducedMotion
      ? { x: 0, y: 0 }
      : {
          x: state.pointerParallax.x + state.reactiveSway.x,
          y: state.pointerParallax.y + state.reactiveSway.y,
        };

    if (!state.reducedMotion && !isCoarsePointer) {
      rose.root.position.x = state.pointerParallax.x * 0.04;
      rose.root.position.y = state.pointerParallax.y * 0.02;
    }

    rose.update(
      activeTime,
      delta,
      {
        stemGrowth: state.stemGrowth,
        leafGrowth: state.leafGrowth,
        budScale: state.budScale,
        sepalOpen: state.sepalOpen,
        bloomProgress: state.bloomCurrent,
      },
      state.reducedMotion ? 0 : state.breezeIntensity,
      combinedSway
    );
    particles.update(activeTime, state.reducedMotion ? 0 : delta, state.breezeIntensity);
    controls.update();

    if (composer && !isSoftwareGl) {
      composer.render();
    } else {
      renderer.render(scene, camera);
    }

    if (isSoftwareGl) {
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }
  }

  function onVisibilityChange() {
    if (disposed) return;
    if (document.hidden) {
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
    } else {
      clock.getDelta();
      tick();
    }
  }
  document.addEventListener('visibilitychange', onVisibilityChange);

  tick();

  // ---------------------------------------------------------------------------
  // Cinematic Silence Intro & Seamless Blooming Sequence
  // ---------------------------------------------------------------------------
  function playSilenceIntro(onIntroReady) {
    growthTimeline?.kill();
    cameraTimeline?.kill();

    state.inSilence = true;
    controls.enabled = false;
    controls.minDistance = 1.6;

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    const framing = getFraming(w, h);

    camera.position.set(...framing.silenceCam);
    controls.target.set(...framing.silenceTarget);
    controls.update();

    if (state.reducedMotion) {
      state.stemGrowth = 0.045;
      state.leafGrowth = 0.0;
      state.budScale = 0.5;
      state.sepalOpen = 0.06;
      state.bloomTarget = 0.0;
      state.bloomCurrent = 0.0;
      lighting.enterSilenceState(true);
      environment.enterSilenceState(true);
      particles.setOpacity(0.36, 0);
      onBloomProgress?.(0.0);
      onIntroReady?.();
      return;
    }

    state.stemGrowth = 0.045;
    state.leafGrowth = 0.0;
    state.budScale = 0.08;
    state.sepalOpen = 0.0;
    state.bloomTarget = 0.0;
    state.bloomCurrent = 0.0;
    onBloomProgress?.(0.0);

    lighting.enterSilenceState(false);
    environment.enterSilenceState(false);
    particles.setOpacity(0.0, 0);

    growthTimeline = gsap.timeline();
    growthTimeline.to(
      particles.points.material.uniforms.uOpacity,
      {
        value: 0.36,
        duration: 2.6,
        ease: 'power1.inOut',
      },
      0.15
    );
    growthTimeline.to(
      state,
      {
        budScale: 0.5,
        sepalOpen: 0.06,
        duration: 2.6,
        ease: 'sine.inOut',
      },
      0.55
    );
    growthTimeline.call(() => onIntroReady?.(), [], 1.05);
  }

  function beginBloomFromSilence(callbacks = {}) {
    const { onUIReveal, onBloomComplete } =
      typeof callbacks === 'function' ? { onUIReveal: callbacks } : callbacks;

    growthTimeline?.kill();
    cameraTimeline?.kill();

    state.inSilence = false;
    controls.enabled = true;

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    const framing = getFraming(w, h);

    if (state.reducedMotion) {
      controls.minDistance = 2.15;
      camera.position.set(...framing.bloomCam);
      controls.target.set(...framing.bloomTarget);
      controls.update();
      lighting.revealCinematicLighting(0.01);
      environment.revealCinematicAtmosphere(0.01);
      particles.setOpacity(0.54, 0);
      state.stemGrowth = 1.0;
      state.leafGrowth = 1.0;
      state.budScale = 1.0;
      state.sepalOpen = 1.0;
      state.bloomTarget = 0.86;
      state.bloomCurrent = 0.86;
      onBloomProgress?.(0.86);
      onUIReveal?.();
      onBloomComplete?.();
      return;
    }

    lighting.revealCinematicLighting(4.4);
    environment.revealCinematicAtmosphere(4.6);
    particles.setOpacity(0.54, 3.4);
    particles.emitNear(new THREE.Vector3(0, -1.12, 0), 8);

    // 2-stage cinematic camera journey: pull up cleanly to reveal stem & leaves, then slow subtle push-in during petal unfold
    cameraTimeline = gsap.timeline();
    cameraTimeline
      .to(
        controls.target,
        {
          x: framing.riseTarget[0],
          y: framing.riseTarget[1],
          z: framing.riseTarget[2],
          duration: 3.8,
          ease: 'power1.inOut',
        },
        0.15
      )
      .to(
        camera.position,
        {
          x: framing.riseCam[0],
          y: framing.riseCam[1],
          z: framing.riseCam[2],
          duration: 4.1,
          ease: 'power2.inOut',
        },
        0.15
      )
      .to(
        controls.target,
        {
          x: framing.bloomTarget[0],
          y: framing.bloomTarget[1],
          z: framing.bloomTarget[2],
          duration: 6.4,
          ease: 'sine.inOut',
        },
        4.15
      )
      .to(
        camera.position,
        {
          x: framing.bloomCam[0],
          y: framing.bloomCam[1],
          z: framing.bloomCam[2],
          duration: 6.6,
          ease: 'sine.inOut',
        },
        4.15
      )
      .to(
        controls,
        { minDistance: 2.15, duration: 2.8, ease: 'power1.inOut' },
        1.2
      );

    growthTimeline = gsap.timeline();

    // 1. Stem slowly grows upward from the emerging rosebud
    growthTimeline.to(
      state,
      {
        stemGrowth: 1.0,
        duration: 4.0,
        ease: 'power1.inOut',
      },
      0.15
    );

    // 2. Rosebud swells gracefully to full botanical proportion
    growthTimeline.to(
      state,
      {
        budScale: 1.0,
        duration: 3.4,
        ease: 'power1.inOut',
      },
      0.9
    );

    // 3. Compound serrated leaves emerge & unfold along the stem
    growthTimeline.to(
      state,
      {
        leafGrowth: 1.0,
        duration: 3.4,
        ease: 'power2.out',
      },
      1.45
    );

    // 4. Calyx sepals gently relax downward
    growthTimeline.to(
      state,
      {
        sepalOpen: 1.0,
        duration: 2.6,
        ease: 'sine.inOut',
      },
      2.8
    );

    growthTimeline.call(() => onUIReveal?.(), [], 2.9);

    // 5. Outer guard petals open first, mid whorls stagger smoothly, inner scrolled heart follows delicately
    growthTimeline.to(
      state,
      {
        bloomTarget: 0.86,
        duration: 6.8,
        ease: 'sine.inOut',
        onUpdate: () => onBloomProgress?.(state.bloomTarget),
      },
      3.55
    );

    growthTimeline.call(() => {
      particles.emitNear(new THREE.Vector3(0, 0.78, 0), 5);
    }, [], 5.2);

    // Wait calmly after full bloom (~10.35s), then reveal Orni's personalized message
    growthTimeline.call(() => {
      particles.emitNear(new THREE.Vector3(0, 0.75, 0), 4);
      onBloomComplete?.();
    }, [], 12.6);
  }

  // ---------------------------------------------------------------------------
  // Full Botanical Growth & Blooming Sequence (Replay)
  // ---------------------------------------------------------------------------
  function playOpeningBloom(callbacks = {}) {
    const { onUIReveal, onBloomComplete } =
      typeof callbacks === 'function' ? { onUIReveal: callbacks } : callbacks;

    growthTimeline?.kill();
    cameraTimeline?.kill();

    state.inSilence = false;
    controls.enabled = true;
    controls.minDistance = 2.15;

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    const framing = getFraming(w, h);

    if (state.reducedMotion) {
      camera.position.set(...framing.bloomCam);
      controls.target.set(...framing.bloomTarget);
      controls.update();
      state.stemGrowth = 1.0;
      state.leafGrowth = 1.0;
      state.budScale = 1.0;
      state.sepalOpen = 1.0;
      state.bloomTarget = 0.86;
      state.bloomCurrent = 0.86;
      onBloomProgress?.(0.86);
      onUIReveal?.();
      onBloomComplete?.();
      return;
    }

    const startZ = Math.max(3.6, framing.riseCam[2] - 1.2);
    const shouldFoldPrelude = state.stemGrowth > 0.25 || state.bloomCurrent > 0.08;
    const offset = shouldFoldPrelude ? 1.15 : 0;

    cameraTimeline = gsap.timeline();
    growthTimeline = gsap.timeline();

    if (shouldFoldPrelude) {
      cameraTimeline
        .to(
          controls.target,
          { x: 0, y: -1.0, z: 0, duration: 1.0, ease: 'power2.inOut' },
          0
        )
        .to(
          camera.position,
          { x: framing.riseCam[0] * 0.65, y: -0.2, z: startZ, duration: 1.0, ease: 'power2.inOut' },
          0
        );

      growthTimeline.to(
        state,
        {
          bloomTarget: 0.0,
          sepalOpen: 0.0,
          leafGrowth: 0.0,
          budScale: 0.34,
          stemGrowth: 0.04,
          duration: 1.05,
          ease: 'power2.inOut',
          onUpdate: () => onBloomProgress?.(state.bloomCurrent),
        },
        0
      );
    } else {
      state.stemGrowth = 0.04;
      state.leafGrowth = 0.0;
      state.budScale = 0.34;
      state.sepalOpen = 0.0;
      state.bloomTarget = 0.0;
      state.bloomCurrent = 0.0;
      onBloomProgress?.(0.0);

      camera.position.set(framing.riseCam[0] * 0.65, -0.2, startZ);
      controls.target.set(0, -1.0, 0);
      controls.update();
    }

    cameraTimeline
      .to(
        controls.target,
        {
          x: framing.riseTarget[0],
          y: framing.riseTarget[1],
          z: framing.riseTarget[2],
          duration: 3.8,
          ease: 'power1.inOut',
        },
        offset + 0.2
      )
      .to(
        camera.position,
        {
          x: framing.riseCam[0],
          y: framing.riseCam[1],
          z: framing.riseCam[2],
          duration: 4.1,
          ease: 'power2.inOut',
        },
        offset + 0.2
      )
      .to(
        controls.target,
        {
          x: framing.bloomTarget[0],
          y: framing.bloomTarget[1],
          z: framing.bloomTarget[2],
          duration: 6.2,
          ease: 'sine.inOut',
        },
        offset + 4.2
      )
      .to(
        camera.position,
        {
          x: framing.bloomCam[0],
          y: framing.bloomCam[1],
          z: framing.bloomCam[2],
          duration: 6.4,
          ease: 'sine.inOut',
        },
        offset + 4.2
      );

    growthTimeline.to(
      state,
      {
        stemGrowth: 1.0,
        duration: 3.9,
        ease: 'power1.inOut',
      },
      offset + 0.25
    );

    growthTimeline.to(
      state,
      {
        leafGrowth: 1.0,
        duration: 3.3,
        ease: 'power2.out',
      },
      offset + 1.5
    );

    growthTimeline.to(
      state,
      {
        budScale: 1.0,
        duration: 3.4,
        ease: 'power1.inOut',
      },
      offset + 1.15
    );

    growthTimeline.to(
      state,
      {
        sepalOpen: 1.0,
        duration: 2.5,
        ease: 'sine.inOut',
      },
      offset + 2.95
    );

    growthTimeline.call(() => onUIReveal?.(), [], offset + 1.9);

    growthTimeline.to(
      state,
      {
        bloomTarget: 0.86,
        duration: 6.6,
        ease: 'sine.inOut',
        onUpdate: () => onBloomProgress?.(state.bloomTarget),
      },
      offset + 3.7
    );

    growthTimeline.call(() => {
      particles.emitNear(new THREE.Vector3(0, 0.75, 0), 4);
      onBloomComplete?.();
    }, [], offset + 12.6);
  }

  function setBloom(value) {
    if (growthTimeline && growthTimeline.isActive()) {
      growthTimeline.kill();
      gsap.to(state, {
        stemGrowth: 1.0,
        leafGrowth: 1.0,
        budScale: 1.0,
        sepalOpen: 1.0,
        duration: 0.9,
        ease: 'power2.out',
      });
    }
    state.bloomTarget = THREE.MathUtils.clamp(value, 0, 1);
  }

  function setMood(moodName) {
    lighting.setMood(moodName);
    environment.setMood(moodName);
  }

  function triggerBreeze() {
    if (state.reducedMotion) {
      particles.emitNear(new THREE.Vector3(0, 0.82, 0), 6);
      return;
    }
    gsap.killTweensOf(state, 'breezeIntensity');
    gsap
      .timeline()
      .to(state, { breezeIntensity: 1.0, duration: 0.75, ease: 'power2.out' })
      .to(state, { breezeIntensity: 0.0, duration: 3.4, ease: 'power1.inOut' });
    particles.emitNear(new THREE.Vector3(0, 0.82, 0), 9);
  }

  function dispose() {
    disposed = true;
    growthTimeline?.kill();
    cameraTimeline?.kill();
    gsap.killTweensOf(state);
    cancelAnimationFrame(frameId);
    cancelAnimationFrame(resizeRaf);
    clearTimeout(frameId);
    window.removeEventListener('resize', scheduleResize);
    window.removeEventListener('orientationchange', scheduleResize);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    reducedMotionQuery.removeEventListener('change', onReducedMotionChange);
    controls.dispose();
    renderer.domElement.removeEventListener('pointermove', onPointerMove);
    renderer.domElement.removeEventListener('pointerdown', onPointerDown);
    renderer.domElement.removeEventListener('pointerup', onPointerUp);
    renderer.domElement.removeEventListener('pointerleave', onPointerLeave);
    renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
    renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

    rose.dispose();
    particles.dispose();
    lighting.dispose();
    environment.dispose();
    materials.dispose();
    textures.petal.colorMap.dispose();
    textures.petal.guardColorMap.dispose();
    textures.petal.bumpMap.dispose();
    textures.petal.roughnessMap.dispose();
    textures.leaf.colorMap.dispose();
    textures.leaf.bumpMap.dispose();
    textures.leaf.roughnessMap.dispose();
    textures.stem.colorMap.dispose();
    textures.stem.bumpMap.dispose();
    textures.particle.dispose();
    textures.bokeh.dispose();
    textures.groundShadow.dispose();
    bloomPass?.dispose?.();
    composer?.dispose();
    scene.clear();
    renderer.renderLists?.dispose?.();
    renderer.dispose();
  }

  return {
    playSilenceIntro,
    beginBloomFromSilence,
    playOpeningBloom,
    setBloom,
    setMood,
    triggerBreeze,
    dispose,
  };
}
