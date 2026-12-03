import * as THREE from 'three';
import gsap from 'gsap';

/**
 * Creates a sophisticated, deep midnight-garden cinematic environment:
 * - Deep black & charcoal sky-dome with subtle midnight-blue undertones
 * - Soft, restrained behind-the-rose moonlight aura (never washing out petal detail)
 * - Subtle upper-side moonlight shaft and faint atmospheric haze
 * - A few distant out-of-focus bokeh lights for shallow-DOF depth
 * - Real PCF shadow-receiving ground plane + radial contact pool beneath the stem
 */
export function createCinematicEnvironment(
  scene,
  groundShadowTex,
  bokehTex,
  isSoftwareGl
) {
  const envGroup = new THREE.Group();
  envGroup.name = 'CinematicEnvironment';
  scene.add(envGroup);

  const shared = {
    uTime: { value: 0 },
    uDomeTop: { value: new THREE.Color('#04060d') },
    uDomeMid: { value: new THREE.Color('#080d18') },
    uDomeBottom: { value: new THREE.Color('#020204') },
    uAuraColor: { value: new THREE.Color('#1a2438') },
    uMoonBeamColor: { value: new THREE.Color('#c7d6f0') },
    uHazeColor: { value: new THREE.Color('#111724') },
    uBokehColor: { value: new THREE.Color('#8ea5cc') },
    uDomeVis: { value: 1.0 },
    uAuraVis: { value: 1.0 },
    uBeamVis: { value: 1.0 },
    uHazeVis: { value: 1.0 },
    uBokehVis: { value: 1.0 },
  };

  // ---------------------------------------------------------------------------
  // 1. Deep Obsidian & Midnight-Indigo Sky Dome
  // ---------------------------------------------------------------------------
  const domeGeo = new THREE.SphereGeometry(24, 32, 24);
  const domeMat = new THREE.ShaderMaterial({
    uniforms: {
      uTop: shared.uDomeTop,
      uMid: shared.uDomeMid,
      uBottom: shared.uDomeBottom,
      uVis: shared.uDomeVis,
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uTop;
      uniform vec3 uMid;
      uniform vec3 uBottom;
      uniform float uVis;
      varying vec3 vWorldPos;

      void main() {
        vec3 dir = normalize(vWorldPos);
        float h = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);
        vec3 col = mix(uBottom, uMid, smoothstep(0.18, 0.54, h));
        col = mix(col, uTop, smoothstep(0.54, 0.92, h));
        col *= uVis;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: false,
  });
  const domeMesh = new THREE.Mesh(domeGeo, domeMat);
  envGroup.add(domeMesh);

  // ---------------------------------------------------------------------------
  // 2. Restrained Moonlight Rim Glow Behind the Rose (No White Fog Washout)
  // ---------------------------------------------------------------------------
  const auraGroup = new THREE.Group();
  auraGroup.position.set(0, 0.68, -1.75);
  envGroup.add(auraGroup);

  const auraGeo = new THREE.PlaneGeometry(5.2, 5.2);
  const auraMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: shared.uTime,
      uColor: shared.uAuraColor,
      uVis: shared.uAuraVis,
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uVis;
      varying vec2 vUv;

      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float dist = length(p);
        float core = exp(-dist * dist * 4.4);
        float outer = exp(-dist * dist * 1.6) * 0.35;
        float breathe = 0.94 + 0.06 * sin(uTime * 0.32);
        float alpha = (core + outer) * 0.24 * breathe * smoothstep(1.0, 0.2, dist) * uVis;
        if (alpha < 0.002) discard;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const auraMesh = new THREE.Mesh(auraGeo, auraMat);
  auraGroup.add(auraMesh);

  // ---------------------------------------------------------------------------
  // 3. Delicate Upper-Side Moonlight Shaft
  // ---------------------------------------------------------------------------
  const beamGeo = new THREE.PlaneGeometry(5.2, 7.2);
  const beamMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: shared.uTime,
      uColor: shared.uMoonBeamColor,
      uVis: shared.uBeamVis,
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uVis;
      varying vec2 vUv;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      void main() {
        float centerX = 0.5;
        float halfWidth = mix(0.2, 0.44, 1.0 - vUv.y);
        float dx = abs(vUv.x - centerX) / halfWidth;
        float radialMask = exp(-dx * dx * 2.6) * smoothstep(1.0, 0.25, dx);
        float vertFade = smoothstep(0.05, 0.52, vUv.y) * smoothstep(1.0, 0.62, vUv.y);
        float mist = noise(vec2(vUv.x * 3.5 + uTime * 0.025, vUv.y * 2.2 - uTime * 0.035));
        float shimmer = 0.8 + 0.2 * mist;

        float alpha = radialMask * vertFade * shimmer * 0.044 * uVis;
        if (alpha < 0.002) discard;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const beamPivot = new THREE.Group();
  beamPivot.position.set(0.55, 0.95, -0.85);
  envGroup.add(beamPivot);

  const beamMesh = new THREE.Mesh(beamGeo, beamMat);
  beamMesh.rotation.z = 0.28;
  beamPivot.add(beamMesh);

  // ---------------------------------------------------------------------------
  // 4. Very Subtle Midnight Atmospheric Mist
  // ---------------------------------------------------------------------------
  const hazeGeo = new THREE.PlaneGeometry(10.0, 6.4);
  const hazeMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: shared.uTime,
      uColor: shared.uHazeColor,
      uVis: shared.uHazeVis,
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uVis;
      varying vec2 vUv;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      float fbm(vec2 p) {
        float v = 0.0;
        v += 0.55 * noise(p);
        v += 0.30 * noise(p * 2.1 + vec2(1.7, -0.8));
        v += 0.15 * noise(p * 4.3 + vec2(-2.3, 1.4));
        return v;
      }

      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float radial = smoothstep(1.05, 0.18, length(p));
        float n = fbm(vUv * vec2(2.6, 1.8) + vec2(uTime * 0.015, -uTime * 0.008));
        float alpha = smoothstep(0.36, 0.88, n) * radial * 0.075 * uVis;
        if (alpha < 0.002) discard;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
  });
  const hazeMesh = new THREE.Mesh(hazeGeo, hazeMat);
  hazeMesh.position.set(0, 0.3, -2.9);
  envGroup.add(hazeMesh);

  // ---------------------------------------------------------------------------
  // 5. Distant Out-of-Focus Night Garden Bokeh Lights (Shallow-DOF Cinema Feel)
  // ---------------------------------------------------------------------------
  const BOKEH_COUNT = 12;
  const bokehPositions = new Float32Array(BOKEH_COUNT * 3);
  const bokehScales = new Float32Array(BOKEH_COUNT);
  const bokehPhases = new Float32Array(BOKEH_COUNT);
  const bokehBaseCoords = [];

  for (let i = 0; i < BOKEH_COUNT; i++) {
    // Spread softly in background perimeter away from central rose crown
    const angle = (i / BOKEH_COUNT) * Math.PI * 2 + 0.4;
    const dist = 6.2 + (i % 4) * 1.45;
    const bx = Math.cos(angle) * dist * 0.65;
    const by = -0.9 + ((i * 0.37) % 1) * 3.1;
    const bz = -5.2 - (i % 5) * 1.15;

    bokehBaseCoords.push({ x: bx, y: by, z: bz });
    bokehPositions[i * 3] = bx;
    bokehPositions[i * 3 + 1] = by;
    bokehPositions[i * 3 + 2] = bz;
    bokehScales[i] = 0.75 + ((i * 0.618) % 1) * 1.15;
    bokehPhases[i] = i * 1.13;
  }

  const bokehGeo = new THREE.BufferGeometry();
  bokehGeo.setAttribute('position', new THREE.BufferAttribute(bokehPositions, 3));
  bokehGeo.setAttribute('aScale', new THREE.BufferAttribute(bokehScales, 1));
  bokehGeo.setAttribute('aPhase', new THREE.BufferAttribute(bokehPhases, 1));

  const bokehMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: shared.uTime,
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      uMap: { value: bokehTex },
      uColor: shared.uBokehColor,
      uVis: shared.uBokehVis,
    },
    vertexShader: `
      attribute float aScale;
      attribute float aPhase;
      uniform float uTime;
      uniform float uPixelRatio;
      varying float vAlpha;

      void main() {
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        float breath = 0.45 + 0.55 * (0.5 + 0.5 * sin(uTime * 0.42 + aPhase));
        vAlpha = breath * 0.14;
        gl_PointSize = aScale * 140.0 * uPixelRatio * (1.0 / max(1.0, -mvPos.z));
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform vec3 uColor;
      uniform float uVis;
      varying float vAlpha;

      void main() {
        vec4 tex = texture2D(uMap, gl_PointCoord);
        float alpha = tex.a * vAlpha * uVis;
        if (alpha < 0.002) discard;
        gl_FragColor = vec4(uColor * tex.rgb, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const bokehPoints = new THREE.Points(bokehGeo, bokehMat);
  bokehPoints.frustumCulled = false;
  envGroup.add(bokehPoints);

  // ---------------------------------------------------------------------------
  // 6. Soft Ground Contact Pool + Real PCF Shadow-Receiving Floor (at 0.76 scale base)
  // ---------------------------------------------------------------------------
  const contactGeo = new THREE.PlaneGeometry(3.4, 3.4);
  contactGeo.rotateX(-Math.PI / 2);
  const contactMat = new THREE.MeshBasicMaterial({
    map: groundShadowTex,
    transparent: true,
    opacity: 0.68,
    depthWrite: false,
  });
  const contactPlane = new THREE.Mesh(contactGeo, contactMat);
  contactPlane.position.set(0, -1.262, 0);
  scene.add(contactPlane);

  let shadowFloor = null;
  let shadowFloorGeo = null;
  let shadowFloorMat = null;
  if (!isSoftwareGl) {
    shadowFloorGeo = new THREE.PlaneGeometry(6.5, 6.5);
    shadowFloorGeo.rotateX(-Math.PI / 2);
    shadowFloorMat = new THREE.ShadowMaterial({
      color: new THREE.Color('#010204'),
      opacity: 0.58,
    });
    shadowFloor = new THREE.Mesh(shadowFloorGeo, shadowFloorMat);
    shadowFloor.position.set(0, -1.254, 0);
    shadowFloor.receiveShadow = true;
    scene.add(shadowFloor);
  }

  // ---------------------------------------------------------------------------
  // Mood Sync & Parallax Update
  // ---------------------------------------------------------------------------
  const MOOD_ATMOSPHERE = {
    moonlight: {
      top: '#04060d',
      mid: '#080d18',
      bottom: '#020204',
      aura: '#1a2438',
      beam: '#c7d6f0',
      haze: '#111724',
      bokeh: '#8ea5cc',
      beamRotZ: 0.28,
      beamX: 0.52,
    },
    candlelight: {
      top: '#070506',
      mid: '#0f0a09',
      bottom: '#020203',
      aura: '#2c1d15',
      beam: '#f5cfa0',
      haze: '#1c120e',
      bokeh: '#cca478',
      beamRotZ: 0.34,
      beamX: 0.62,
    },
    dawn: {
      top: '#070810',
      mid: '#10111c',
      bottom: '#020204',
      aura: '#252132',
      beam: '#edd6de',
      haze: '#181622',
      bokeh: '#b3a4c2',
      beamRotZ: -0.26,
      beamX: -0.52,
    },
  };

  const tmpColor = new THREE.Color();
  const beamState = { rotZ: 0.28, sideX: 0.52 };
  const auraState = { targetY: 0.68, scale: 1.0 };
  const _backDir = new THREE.Vector3();
  const _rightDir = new THREE.Vector3();
  const _upAxis = new THREE.Vector3(0, 1, 0);

  function enterSilenceState(instant = false) {
    gsap.killTweensOf([
      shared.uDomeVis,
      shared.uAuraVis,
      shared.uBeamVis,
      shared.uHazeVis,
      shared.uBokehVis,
      auraState,
      contactMat,
      shadowFloorMat,
    ]);

    shared.uDomeVis.value = 0.0;
    shared.uBeamVis.value = 0.0;
    shared.uHazeVis.value = 0.0;
    shared.uBokehVis.value = 0.0;
    contactMat.opacity = 0.0;
    if (shadowFloorMat) shadowFloorMat.opacity = 0.0;

    auraState.targetY = -1.1;
    auraState.scale = 0.36;
    shared.uAuraVis.value = 0.0;

    if (instant) {
      shared.uAuraVis.value = 0.16;
      return;
    }

    gsap.to(shared.uAuraVis, {
      value: 0.16,
      duration: 2.5,
      delay: 0.45,
      ease: 'sine.inOut',
    });
  }

  function revealCinematicAtmosphere(duration = 4.2) {
    gsap.to(shared.uDomeVis, { value: 1.0, duration, ease: 'power2.inOut' });
    gsap.to(shared.uAuraVis, { value: 1.0, duration, ease: 'power2.inOut' });
    gsap.to(shared.uBeamVis, { value: 1.0, duration: duration * 1.05, delay: 0.4, ease: 'power2.inOut' });
    gsap.to(shared.uHazeVis, { value: 1.0, duration, delay: 0.2, ease: 'power2.inOut' });
    gsap.to(shared.uBokehVis, { value: 1.0, duration: duration * 1.15, delay: 0.6, ease: 'power2.inOut' });
    gsap.to(auraState, { targetY: 0.68, scale: 1.0, duration: duration * 1.1, ease: 'power2.inOut' });
    gsap.to(contactMat, { opacity: 0.68, duration, delay: 0.3, ease: 'power2.inOut' });
    if (shadowFloorMat) {
      gsap.to(shadowFloorMat, { opacity: 0.58, duration, delay: 0.3, ease: 'power2.inOut' });
    }
  }

  function setMood(moodName, duration = 1.4) {
    const m = MOOD_ATMOSPHERE[moodName] || MOOD_ATMOSPHERE.moonlight;
    const tweenCol = (target, hex) => {
      tmpColor.set(hex);
      gsap.to(target, {
        r: tmpColor.r,
        g: tmpColor.g,
        b: tmpColor.b,
        duration,
        ease: 'power2.inOut',
      });
    };

    tweenCol(shared.uDomeTop.value, m.top);
    tweenCol(shared.uDomeMid.value, m.mid);
    tweenCol(shared.uDomeBottom.value, m.bottom);
    tweenCol(shared.uAuraColor.value, m.aura);
    tweenCol(shared.uMoonBeamColor.value, m.beam);
    tweenCol(shared.uHazeColor.value, m.haze);
    tweenCol(shared.uBokehColor.value, m.bokeh);

    gsap.to(beamState, {
      rotZ: m.beamRotZ,
      sideX: m.beamX,
      duration,
      ease: 'power2.inOut',
    });
  }

  function setPixelRatio(pr) {
    bokehMat.uniforms.uPixelRatio.value = pr;
  }

  function update(elapsed, camera, parallaxOffset) {
    shared.uTime.value = elapsed;

    _backDir.set(-camera.position.x, 0, -camera.position.z);
    if (_backDir.lengthSq() < 0.0001) _backDir.set(0, 0, -1);
    _backDir.normalize();
    _rightDir.crossVectors(_upAxis, _backDir).normalize();

    auraGroup.position
      .copy(_backDir)
      .multiplyScalar(1.75)
      .addScaledVector(_rightDir, -parallaxOffset.x * 0.22);
    auraGroup.position.y = auraState.targetY - parallaxOffset.y * 0.14;
    auraGroup.scale.setScalar(auraState.scale);
    auraGroup.lookAt(camera.position);

    hazeMesh.position
      .copy(_backDir)
      .multiplyScalar(2.85)
      .addScaledVector(_rightDir, -parallaxOffset.x * 0.36);
    hazeMesh.position.y = 0.3 - parallaxOffset.y * 0.18;
    hazeMesh.lookAt(camera.position);

    beamPivot.position
      .copy(_backDir)
      .multiplyScalar(0.95)
      .addScaledVector(_rightDir, beamState.sideX - parallaxOffset.x * 0.14);
    beamPivot.position.y = 0.95 - parallaxOffset.y * 0.08;
    beamPivot.lookAt(camera.position.x, beamPivot.position.y, camera.position.z);
    beamMesh.rotation.z = beamState.rotZ;

    // Gentle distant bokeh drift & depth parallax
    const posAttr = bokehGeo.attributes.position;
    for (let i = 0; i < BOKEH_COUNT; i++) {
      const base = bokehBaseCoords[i];
      const p = bokehPhases[i];
      posAttr.setXYZ(
        i,
        base.x + Math.sin(elapsed * 0.12 + p) * 0.18 - parallaxOffset.x * 0.55,
        base.y + Math.cos(elapsed * 0.09 + p) * 0.14 - parallaxOffset.y * 0.35,
        base.z
      );
    }
    posAttr.needsUpdate = true;
  }

  function dispose() {
    gsap.killTweensOf([
      shared.uDomeVis,
      shared.uAuraVis,
      shared.uBeamVis,
      shared.uHazeVis,
      shared.uBokehVis,
      shared.uDomeTop.value,
      shared.uDomeMid.value,
      shared.uDomeBottom.value,
      shared.uAuraColor.value,
      shared.uMoonBeamColor.value,
      shared.uHazeColor.value,
      shared.uBokehColor.value,
      beamState,
      auraState,
      contactMat,
      shadowFloorMat,
    ]);
    domeGeo.dispose();
    domeMat.dispose();
    auraGeo.dispose();
    auraMat.dispose();
    beamGeo.dispose();
    beamMat.dispose();
    hazeGeo.dispose();
    hazeMat.dispose();
    bokehGeo.dispose();
    bokehMat.dispose();
    contactGeo.dispose();
    contactMat.dispose();
    shadowFloorGeo?.dispose();
    shadowFloorMat?.dispose();
  }

  return {
    enterSilenceState,
    revealCinematicAtmosphere,
    setMood,
    setPixelRatio,
    update,
    dispose,
  };
}
