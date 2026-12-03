import * as THREE from 'three';

/**
 * Creates the calibrated PBR material library for the Living White Rose.
 * Uses velvety matte-silk MeshPhysicalMaterial extended via onBeforeCompile for
 * delicate botanical rim translucency, inner-cup shadow occlusion, and organic living motion.
 */
export function createMaterials(textures, isSoftwareGl, isMobile = false) {
  const sharedUniforms = {
    uTime: { value: 0 },
    uBreeze: { value: 0 },
    uBacklightDir: { value: new THREE.Vector3(-0.35, 0.65, -0.68).normalize() },
    uBacklightColor: { value: new THREE.Color('#ebe5d8') },
    uSubsurfaceStrength: { value: 0.22 },
    uTouchWorldPos: { value: new THREE.Vector3(0, 99, 0) },
    uTouchStrength: { value: 0 },
  };

  /**
   * Builds a petal material for a given botanical tier (inner heart -> outer guard)
   * with calibrated ivory/cream tonal depth, natural inner-cup shading, and velvety finish.
   */
  function makePetalMaterial({
    key,
    tintHex,
    colorMap,
    subsurfaceScale = 1.0,
    phaseOffset = 0,
    roughness = 0.7,
    baseAO = 0.72,
    rimAO = 0.96,
  }) {
    const mat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(tintHex),
      map: colorMap,
      bumpMap: textures.petal.bumpMap,
      bumpScale: 0.008,
      roughnessMap: textures.petal.roughnessMap,
      roughness,
      metalness: 0.0,
      sheen: 0.56,
      sheenRoughness: 0.72,
      sheenColor: new THREE.Color('#f7f0e2'),
      clearcoat: 0.0,
      envMapIntensity: 0.42,
      side: THREE.DoubleSide,
    });

    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = sharedUniforms.uTime;
      shader.uniforms.uBreeze = sharedUniforms.uBreeze;
      shader.uniforms.uBacklightDir = sharedUniforms.uBacklightDir;
      shader.uniforms.uBacklightColor = sharedUniforms.uBacklightColor;
      shader.uniforms.uSubsurfaceStrength = sharedUniforms.uSubsurfaceStrength;
      shader.uniforms.uTouchWorldPos = sharedUniforms.uTouchWorldPos;
      shader.uniforms.uTouchStrength = sharedUniforms.uTouchStrength;
      shader.uniforms.uSubsurfaceScale = { value: subsurfaceScale };
      shader.uniforms.uPhaseOffset = { value: phaseOffset };
      shader.uniforms.uBaseAO = { value: baseAO };
      shader.uniforms.uRimAO = { value: rimAO };

      // Vertex shader: non-repetitive multi-harmonic breath & gentle touch yielding
      shader.vertexShader =
        `
        uniform float uTime;
        uniform float uBreeze;
        uniform float uPhaseOffset;
        uniform vec3 uTouchWorldPos;
        uniform float uTouchStrength;
        varying vec2 vPetalUv;
        varying vec3 vWorldPos;
        varying vec3 vWorldNorm;
        ` + shader.vertexShader;

      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        vPetalUv = uv;

        // Keep base claw anchored; upper blade breathes organically and delicately
        float flex = smoothstep(0.1, 1.0, uv.y);
        float slowDrift = sin(uTime * 0.39 + uPhaseOffset) * 0.0042 + cos(uTime * 0.67 + uPhaseOffset * 1.3) * 0.003;
        float marginWave = sin(uv.x * 7.5 + uTime * 0.88 + uPhaseOffset) * 0.0045;
        float breezeWave = (sin(uTime * 1.95 + uv.x * 3.8 + uPhaseOffset) * 0.7 + cos(uTime * 2.6 + uv.y * 2.8) * 0.3) * uBreeze * 0.04;

        transformed.z += (slowDrift + marginWave + breezeWave) * flex;
        transformed.y += breezeWave * 0.16 * flex;

        // Soft yielding when pointer/finger gently touches petal
        vec4 worldPosTmp = modelMatrix * vec4(transformed, 1.0);
        float distToTouch = distance(worldPosTmp.xyz, uTouchWorldPos);
        float touchMask = smoothstep(0.55, 0.0, distToTouch) * uTouchStrength * flex;
        transformed.z -= touchMask * 0.036;
        `
      );

      shader.vertexShader = shader.vertexShader.replace(
        '#include <worldpos_vertex>',
        `
        #include <worldpos_vertex>
        vWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vWorldNorm = normalize(mat3(modelMatrix) * objectNormal);
        `
      );

      // Fragment shader: tiered ambient occlusion + thin-edge translucency (never blown out)
      shader.fragmentShader =
        `
        uniform float uTime;
        uniform vec3 uBacklightDir;
        uniform vec3 uBacklightColor;
        uniform float uSubsurfaceStrength;
        uniform float uSubsurfaceScale;
        uniform float uBaseAO;
        uniform float uRimAO;
        uniform vec3 uTouchWorldPos;
        uniform float uTouchStrength;
        varying vec2 vPetalUv;
        varying vec3 vWorldPos;
        varying vec3 vWorldNorm;
        ` + shader.fragmentShader;

      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
        #include <map_fragment>
        // Botanical inner-cup occlusion: deeper shade inside nested whorls, softer light on upper lips
        float petalBaseAO = mix(uBaseAO, uRimAO, smoothstep(0.0, 0.58, vPetalUv.y));
        diffuseColor.rgb *= petalBaseAO;
        `
      );

      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `
        #include <emissivemap_fragment>
        vec3 viewDirW = normalize(cameraPosition - vWorldPos);
        vec3 normW = normalize(vWorldNorm);

        // View-dependent backlit translucency concentrated along thin outer edges & upper lip
        float backAlign = clamp(dot(viewDirW, -uBacklightDir) * 0.5 + 0.5, 0.0, 1.0);
        float thinness = smoothstep(0.26, 0.98, vPetalUv.y);
        float sideEdge = smoothstep(0.18, 0.5, abs(vPetalUv.x - 0.5));
        float upperEdge = smoothstep(0.74, 0.99, vPetalUv.y);
        float marginGlow = 0.36 + sideEdge * 0.32 + upperEdge * 0.42;
        float sss = pow(backAlign, 2.35) * thinness * marginGlow * uSubsurfaceStrength * uSubsurfaceScale;

        // Subtle moonlight grazing edge highlight traveling calmly across curved petal lips
        vec3 travelDir = normalize(vec3(sin(uTime * 0.16), 0.72, cos(uTime * 0.16)));
        float grazing = pow(1.0 - abs(dot(viewDirW, normW)), 2.6);
        float sweep = pow(max(0.0, dot(normW, travelDir)), 3.2);
        float softTravelHighlight = grazing * sweep * smoothstep(0.32, 0.96, vPetalUv.y) * 0.075;

        // Subtle warm response near user touch
        float touchProx = smoothstep(0.48, 0.0, distance(vWorldPos, uTouchWorldPos)) * uTouchStrength * thinness;

        totalEmissiveRadiance += uBacklightColor * (sss + softTravelHighlight + touchProx * 0.09);
        `
      );
    };

    mat.customProgramCacheKey = () => `ivory-petal-${key}`;
    return mat;
  }

  // Four calibrated botanical tiers: shaded warm cream heart -> pearl inner -> soft ivory mid -> garden porcelain outer
  const petalHeart = makePetalMaterial({
    key: 'heart',
    tintHex: '#dfd3bc',
    colorMap: textures.petal.colorMap,
    subsurfaceScale: 0.45,
    phaseOffset: 0.0,
    roughness: 0.75,
    baseAO: 0.60,
    rimAO: 0.86,
  });
  const petalInner = makePetalMaterial({
    key: 'inner',
    tintHex: '#ece5d6',
    colorMap: textures.petal.colorMap,
    subsurfaceScale: 0.65,
    phaseOffset: 1.1,
    roughness: 0.72,
    baseAO: 0.70,
    rimAO: 0.93,
  });
  const petalMid = makePetalMaterial({
    key: 'mid',
    tintHex: '#f3efe6',
    colorMap: textures.petal.colorMap,
    subsurfaceScale: 0.85,
    phaseOffset: 2.3,
    roughness: 0.69,
    baseAO: 0.79,
    rimAO: 0.98,
  });
  const petalOuter = makePetalMaterial({
    key: 'outer',
    tintHex: '#f6f4ef',
    colorMap: textures.petal.guardColorMap,
    subsurfaceScale: 1.0,
    phaseOffset: 3.7,
    roughness: 0.66,
    baseAO: 0.84,
    rimAO: 1.0,
  });

  // Subtle muted botanical stamens deep in the floral heart
  const stamen = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#c8b07a'),
    roughness: 0.72,
    metalness: 0.0,
  });

  // Natural dark olive-emerald sepals (calyx) & receptacle
  const sepal = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#1e3422'),
    roughness: 0.76,
    metalness: 0.0,
    sheen: 0.25,
    sheenColor: new THREE.Color('#3e5a3e'),
    side: THREE.DoubleSide,
    envMapIntensity: 0.35,
  });

  // Organic botanical stem with subtle longitudinal fiber bump & natural low gloss
  const stem = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#d2dfd0'),
    map: textures.stem.colorMap,
    bumpMap: textures.stem.bumpMap,
    bumpScale: 0.009,
    roughness: 0.58,
    metalness: 0.0,
    clearcoat: 0.1,
    clearcoatRoughness: 0.58,
    envMapIntensity: 0.38,
  });

  // Subtle reddish-olive hooked prickles
  const thorn = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#3a2621'),
    roughness: 0.62,
    metalness: 0.0,
  });

  // Compound rose leaves with realistic waxy cuticle, embossed veins, and deep green tone
  const leaf = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#d4e0d4'),
    map: textures.leaf.colorMap,
    bumpMap: textures.leaf.bumpMap,
    bumpScale: 0.018,
    roughnessMap: textures.leaf.roughnessMap,
    roughness: 0.48,
    metalness: 0.0,
    clearcoat: 0.24,
    clearcoatRoughness: 0.36,
    sheen: 0.16,
    sheenColor: new THREE.Color('#3a543c'),
    envMapIntensity: 0.62,
    side: THREE.DoubleSide,
  });

  // Crystal morning dewdrops (skip double-pass transmission on mobile/software GL to keep 60 FPS)
  const useTransmission = !isSoftwareGl && !isMobile;
  const dewdrop = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#ffffff'),
    metalness: 0.0,
    roughness: 0.02,
    transmission: useTransmission ? 0.96 : 0,
    transparent: true,
    opacity: useTransmission ? 1.0 : 0.55,
    ior: 1.333,
    reflectivity: 1.0,
    thickness: 0.22,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    envMapIntensity: useTransmission ? 2.1 : 2.35,
  });

  return {
    sharedUniforms,
    petalHeart,
    petalInner,
    petalMid,
    petalOuter,
    stamen,
    sepal,
    stem,
    thorn,
    leaf,
    dewdrop,
    dispose() {
      petalHeart.dispose();
      petalInner.dispose();
      petalMid.dispose();
      petalOuter.dispose();
      stamen.dispose();
      sepal.dispose();
      stem.dispose();
      thorn.dispose();
      leaf.dispose();
      dewdrop.dispose();
    },
  };
}
