import * as THREE from 'three';
import gsap from 'gsap';

/**
 * Creates a sparse, serene field of drifting dust motes around the rose.
 * Uses soft Gaussian sprite falloff and restrained twinkle so particles feel
 * calm and cinematic, never distracting from the rose petals.
 */
export function createLuminousParticles(particleTexture, count = 52) {
  const positions = new Float32Array(count * 3);
  const scales = new Float32Array(count);
  const phases = new Float32Array(count);
  const speeds = new Float32Array(count);
  const bursts = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const isCenterSeed = i < Math.floor(count * 0.35);
    const radius = isCenterSeed
      ? 0.24 + Math.pow(Math.random(), 0.75) * 1.15
      : 0.45 + Math.pow(Math.random(), 0.7) * 2.35;
    positions[i * 3] = Math.cos(angle) * radius;
    positions[i * 3 + 1] = isCenterSeed
      ? -1.45 + Math.random() * 1.65
      : -1.45 + Math.random() * 3.3;
    positions[i * 3 + 2] = Math.sin(angle) * radius;

    scales[i] = 0.28 + Math.random() * 0.72;
    phases[i] = Math.random() * Math.PI * 2;
    speeds[i] = 0.055 + Math.random() * 0.095;
    bursts[i] = 0;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
  geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
  geometry.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      uMap: { value: particleTexture },
      uColor: { value: new THREE.Color('#eef1f8') },
      uOpacity: { value: 0.0 },
    },
    vertexShader: `
      attribute float aScale;
      attribute float aPhase;
      uniform float uTime;
      uniform float uPixelRatio;
      varying float vAlpha;

      void main() {
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        float twinkle = 0.34 + 0.66 * (0.5 + 0.5 * sin(uTime * 1.05 + aPhase));
        float heightFade = smoothstep(-1.65, -0.85, position.y) * (1.0 - smoothstep(1.3, 1.95, position.y));
        vAlpha = twinkle * heightFade;

        gl_PointSize = aScale * 26.0 * uPixelRatio * (1.0 / max(0.5, -mvPosition.z));
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform vec3 uColor;
      uniform float uOpacity;
      varying float vAlpha;

      void main() {
        vec4 tex = texture2D(uMap, gl_PointCoord);
        float alpha = tex.a * vAlpha * uOpacity;
        if (alpha < 0.005) discard;
        gl_FragColor = vec4(uColor * tex.rgb, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;

  let burstCursor = 0;

  function update(elapsed, delta, breezeIntensity = 0) {
    material.uniforms.uTime.value = elapsed;
    const posAttr = geometry.attributes.position;
    const arr = posAttr.array;

    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      const phase = phases[i];
      const speed = speeds[i];
      const boost = bursts[i];

      arr[i3 + 1] += delta * (speed + boost * 0.42);
      arr[i3] += Math.sin(elapsed * 0.42 + phase) * delta * (0.045 + breezeIntensity * 0.2);
      arr[i3 + 2] += Math.cos(elapsed * 0.36 + phase) * delta * 0.045;

      if (boost > 0) {
        bursts[i] = Math.max(0, boost - delta * 0.45);
      }

      if (arr[i3 + 1] > 1.95) {
        const angle = Math.random() * Math.PI * 2;
        const radius = 0.4 + Math.pow(Math.random(), 0.75) * 2.1;
        arr[i3] = Math.cos(angle) * radius;
        arr[i3 + 1] = -1.5;
        arr[i3 + 2] = Math.sin(angle) * radius;
      }
    }

    posAttr.needsUpdate = true;
  }

  /**
   * Gently releases a few luminous dust motes near a touched world position.
   */
  function emitNear(worldPos, amount = 6) {
    const posAttr = geometry.attributes.position;
    const arr = posAttr.array;
    for (let n = 0; n < amount; n++) {
      const i = (burstCursor + n) % count;
      const i3 = i * 3;
      arr[i3] = worldPos.x + (Math.random() - 0.5) * 0.28;
      arr[i3 + 1] = worldPos.y + (Math.random() - 0.5) * 0.2;
      arr[i3 + 2] = worldPos.z + (Math.random() - 0.5) * 0.28;
      bursts[i] = 1.0;
    }
    burstCursor = (burstCursor + amount) % count;
    posAttr.needsUpdate = true;
  }

  function setOpacity(opacity, duration = 0) {
    gsap.killTweensOf(material.uniforms.uOpacity);
    if (duration > 0) {
      gsap.to(material.uniforms.uOpacity, {
        value: opacity,
        duration,
        ease: 'power2.inOut',
      });
    } else {
      material.uniforms.uOpacity.value = opacity;
    }
  }

  function setTint(hex, opacity = 0.54) {
    material.uniforms.uColor.value.set(hex);
    material.uniforms.uOpacity.value = opacity;
  }

  function setPixelRatio(pr) {
    material.uniforms.uPixelRatio.value = pr;
  }

  return {
    points,
    update,
    emitNear,
    setOpacity,
    setTint,
    setPixelRatio,
    dispose() {
      gsap.killTweensOf(material.uniforms.uOpacity);
      geometry.dispose();
      material.dispose();
    },
  };
}
