import * as THREE from 'three';

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5)); // ~137.508 deg

function seededNoise(seed) {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

/**
 * Builds a single sculpted 3D garden rose petal BufferGeometry with:
 * - Soft rounded obovate/cordate botanical silhouette (zero sharp corners or flat triangles)
 * - Concave transverse cupping & delicate inner scroll
 * - Classic rolled/reflexed outer rose lip (+Z outward)
 * - Subtle scalloped rim undulation & per-petal asymmetry
 */
function createPetalGeometry({
  width,
  height,
  cupDepth,
  tipCurl,
  ruffleAmp,
  asymmetry,
  segU = 24,
  segV = 28,
}) {
  const geometry = new THREE.BufferGeometry();
  const cols = segU + 1;
  const rows = segV + 1;
  const vertCount = cols * rows;

  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const indices = [];

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;

    // Narrow botanical claw -> lush, rounded garden-rose upper blade
    const widthProfile =
      0.13 +
      0.87 * Math.pow(Math.sin(Math.pow(v, 0.68) * Math.PI * 0.935), 0.72);

    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      const s = (u - 0.5) * 2; // -1..1 symmetric coordinate
      const idx = iv * cols + iu;

      const asymFactor = 1.0 + asymmetry * s * 0.092 * Math.sin(v * Math.PI);
      const x = s * width * 0.5 * widthProfile * asymFactor;

      // Delicate heart cleft on broader petals + soft organic rim curve
      const apexDip =
        Math.pow(v, 5.0) * 0.036 * height * Math.exp(-s * s * 5.5) * (tipCurl > 0.07 ? 1 : 0.18);
      const edgeArch = -Math.pow(Math.abs(s), 2.15) * 0.155 * height * Math.pow(v, 1.32);
      const rimUndulate =
        Math.sin(u * Math.PI * 2.5 + asymmetry * 3.8) * 0.014 * height * Math.pow(v, 3.2);

      // Transverse cupping: center swells outward (+Z) while side margins wrap gently around the core
      const cupMask = Math.sin(v * Math.PI * 0.93);
      const cupZ = ((1.0 - s * s) - 0.54) * cupDepth * cupMask;

      // Longitudinal spine curve & outer tip reflex (+Z outward)
      const spineArch = Math.sin(v * Math.PI * 0.82) * cupDepth * 0.3 - Math.pow(v, 1.55) * 0.028;
      const reflexT = Math.max(0, (v - 0.54) / 0.46);
      const reflexCurl = Math.pow(reflexT, 2.05) * tipCurl * (0.74 + 0.26 * (1 - s * s * 0.32));

      // Rolled upper shoulder curls (+Z outward)
      const shoulderCurl =
        Math.pow(Math.abs(s), 1.95) * Math.pow(Math.max(0, v - 0.45), 1.55) * tipCurl * 0.65;

      // Delicate margin ruffling
      const ruffleMask = Math.pow(v, 2.1) * (0.42 + 0.58 * Math.abs(s));
      const ruffle =
        (Math.sin(u * Math.PI * 3.0 + asymmetry * 5.2) * 0.62 +
          Math.cos(u * Math.PI * 5.0 - asymmetry * 3.4) * 0.38) *
        ruffleAmp *
        ruffleMask;

      const y = v * height + edgeArch - apexDip + rimUndulate - Math.pow(reflexT, 2.3) * tipCurl * 0.21;
      const z = cupZ + spineArch + reflexCurl + shoulderCurl + ruffle;

      positions[idx * 3] = x;
      positions[idx * 3 + 1] = y;
      positions[idx * 3 + 2] = z;

      uvs[idx * 2] = u;
      uvs[idx * 2 + 1] = v;
    }
  }

  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * cols + iu;
      const b = a + 1;
      const c = (iv + 1) * cols + iu;
      const d = c + 1;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();

  return geometry;
}

/**
 * Builds a tapering, gracefully recurved calyx sepal geometry.
 */
function createSepalGeometry(length = 0.76, width = 0.23) {
  const segU = 10;
  const segV = 18;
  const cols = segU + 1;
  const rows = segV + 1;
  const positions = new Float32Array(cols * rows * 3);
  const uvs = new Float32Array(cols * rows * 2);
  const indices = [];

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    const w =
      Math.pow(1 - v, 0.88) *
      (0.42 + 0.58 * Math.sin(Math.min(1, v * 2.3) * Math.PI * 0.5));
    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      const s = (u - 0.5) * 2;
      const idx = iv * cols + iu;

      const x = s * width * 0.5 * w;
      const y = v * length;
      const z =
        Math.sin(v * Math.PI * 0.75) * 0.088 -
        Math.pow(v, 1.9) * 0.15 +
        (1 - s * s) * 0.03 * (1 - v);

      positions[idx * 3] = x;
      positions[idx * 3 + 1] = y;
      positions[idx * 3 + 2] = z;

      uvs[idx * 2] = u;
      uvs[idx * 2 + 1] = v;
    }
  }

  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * cols + iu;
      const b = a + 1;
      const c = (iv + 1) * cols + iu;
      const d = c + 1;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds an ovate-acuminate, doubly-serrated rose leaflet with physical midrib V-crease
 * and embossed pinnate lateral vein relief.
 */
function createLeafletGeometry(length = 0.82, width = 0.44) {
  const segU = 16;
  const segV = 22;
  const cols = segU + 1;
  const rows = segV + 1;
  const positions = new Float32Array(cols * rows * 3);
  const uvs = new Float32Array(cols * rows * 2);
  const indices = [];

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    // Rounded ovate base tapering smoothly to a graceful acuminate apex
    const baseProfile =
      Math.sin(Math.pow(v, 0.58) * Math.PI) * (1.0 - Math.pow(v, 1.45) * 0.22);
    const serration =
      1.0 + Math.sin(v * Math.PI * 18.0) * 0.042 * Math.sin(v * Math.PI);

    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      const s = (u - 0.5) * 2;
      const idx = iv * cols + iu;

      const x = s * width * 0.5 * baseProfile * serration;
      const y = v * length;
      const midribV = Math.abs(s) * 0.048 * baseProfile;
      // Subtle embossed diagonal pinnate vein undulations
      const veinCoord = v * 11.0 - Math.abs(s) * 2.6;
      const veinRelief =
        Math.sin(veinCoord * Math.PI) *
        0.0045 *
        Math.sin(v * Math.PI) *
        (1.0 - Math.pow(Math.abs(s), 2.5));
      const droop = -Math.pow(v, 1.85) * 0.175 + Math.sin(v * Math.PI) * 0.025;
      const z = midribV + droop + veinRelief;

      positions[idx * 3] = x;
      positions[idx * 3 + 1] = y;
      positions[idx * 3 + 2] = z;

      uvs[idx * 2] = u;
      uvs[idx * 2 + 1] = v;
    }
  }

  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * cols + iu;
      const b = a + 1;
      const c = (iv + 1) * cols + iu;
      const d = c + 1;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a gracefully arched tapered petiole/rachis along a natural curve.
 */
function createPetioleGeometry(length = 0.44) {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0.025, length * 0.35),
    new THREE.Vector3(0, 0.015, length * 0.72),
    new THREE.Vector3(0, -0.022, length),
  ]);
  const radialSegs = 7;
  const tubularSegs = 12;
  const frames = curve.computeFrenetFrames(tubularSegs, false);
  const cols = radialSegs + 1;
  const rows = tubularSegs + 1;
  const positions = new Float32Array(cols * rows * 3);
  const uvs = new Float32Array(cols * rows * 2);
  const indices = [];

  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    const p = curve.getPointAt(t);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    const r = THREE.MathUtils.lerp(0.019, 0.0085, Math.pow(t, 0.75));
    for (let j = 0; j <= radialSegs; j++) {
      const theta = (j / radialSegs) * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);
      const idx = i * cols + j;
      positions[idx * 3] = p.x + (N.x * cosT + B.x * sinT) * r;
      positions[idx * 3 + 1] = p.y + (N.y * cosT + B.y * sinT) * r;
      positions[idx * 3 + 2] = p.z + (N.z * cosT + B.z * sinT) * r;
      uvs[idx * 2] = j / radialSegs;
      uvs[idx * 2 + 1] = t;
    }
  }

  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * cols + j;
      const b = a + 1;
      const c = (i + 1) * cols + j;
      const d = c + 1;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a tiny hooked botanical rose prickle (curved downward rather than a stiff cone).
 */
function createHookedThornGeometry() {
  const segs = 10;
  const radSegs = 8;
  const cols = radSegs + 1;
  const rows = segs + 1;
  const positions = new Float32Array(cols * rows * 3);
  const indices = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const radius = 0.024 * Math.pow(1 - t, 1.25);
    const zOut = t * 0.082;
    const yHook = -Math.pow(t, 1.9) * 0.036;
    for (let j = 0; j <= radSegs; j++) {
      const a = (j / radSegs) * Math.PI * 2;
      const idx = i * cols + j;
      // Broad elliptical base clasping stem vertically, tapering to sharp tip
      const rx = radius * 0.72;
      const ry = radius * (1.35 - t * 0.55);
      positions[idx * 3] = Math.cos(a) * rx;
      positions[idx * 3 + 1] = yHook + Math.sin(a) * ry;
      positions[idx * 3 + 2] = zOut;
    }
  }

  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < radSegs; j++) {
      const a = i * cols + j;
      const b = a + 1;
      const c = (i + 1) * cols + j;
      const d = c + 1;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createDewdropGeometry(radius = 0.022) {
  const geo = new THREE.SphereGeometry(radius, 18, 14);
  geo.scale(1.0, 0.76, 1.12);
  return geo;
}

/**
 * Builds the complete hierarchical 3D Living White Rose sculpture with
 * progressive botanical growth (stem -> thorns -> 3 compound leaves -> bud -> sepals -> 60 petals).
 */
export function buildLivingWhiteRose(materials) {
  const root = new THREE.Group();
  root.name = 'LivingWhiteRose';
  // Calibrated 24% scale reduction so complete stem, leaves & blossom breathe inside the viewport
  root.scale.setScalar(0.76);

  const swayGroup = new THREE.Group();
  swayGroup.position.set(0, -1.65, 0);
  root.add(swayGroup);

  const geometriesToDispose = [];

  // ---------------------------------------------------------------------------
  // 1. Progressive S-Curved Organic Stem with Nodal Bulges & Cuticle Detail
  // ---------------------------------------------------------------------------
  const stemCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.0, 0.0, 0.0),
    new THREE.Vector3(-0.075, 0.58, 0.042),
    new THREE.Vector3(0.062, 1.24, -0.028),
    new THREE.Vector3(-0.028, 1.88, 0.032),
    new THREE.Vector3(0.0, 2.36, 0.0),
  ]);

  const STEM_SEGS = 54;
  const RAD_SEGS = 14;
  const stemGeo = new THREE.BufferGeometry();
  const stemCols = RAD_SEGS + 1;
  const stemRows = STEM_SEGS + 1;
  const stemPositions = new Float32Array(stemCols * stemRows * 3);
  const stemUvs = new Float32Array(stemCols * stemRows * 2);
  const stemIndices = [];

  for (let i = 0; i <= STEM_SEGS; i++) {
    for (let j = 0; j <= RAD_SEGS; j++) {
      const idx = i * stemCols + j;
      stemUvs[idx * 2] = j / RAD_SEGS;
      stemUvs[idx * 2 + 1] = i / STEM_SEGS;
    }
  }
  for (let i = 0; i < STEM_SEGS; i++) {
    for (let j = 0; j < RAD_SEGS; j++) {
      const a = i * stemCols + j;
      const b = a + 1;
      const c = (i + 1) * stemCols + j;
      const d = c + 1;
      stemIndices.push(a, b, d);
      stemIndices.push(a, d, c);
    }
  }
  stemGeo.setAttribute('position', new THREE.BufferAttribute(stemPositions, 3));
  stemGeo.setAttribute('uv', new THREE.BufferAttribute(stemUvs, 2));
  stemGeo.setIndex(stemIndices);
  geometriesToDispose.push(stemGeo);

  const stemMesh = new THREE.Mesh(stemGeo, materials.stem);
  stemMesh.castShadow = true;
  stemMesh.receiveShadow = true;
  swayGroup.add(stemMesh);

  // Pre-allocated helpers for zero-GC stem geometry & flexible bending updates
  const _pt = new THREE.Vector3();
  const _tan = new THREE.Vector3();
  const _norm = new THREE.Vector3();
  const _binorm = new THREE.Vector3();
  const _upRef = new THREE.Vector3(0, 0, 1);
  let lastStemGrowth = -1;
  let lastBendX = 99;
  let lastBendZ = 99;

  const NODE_TS = [0.34, 0.56, 0.76];

  function evalBentPoint(t, bendX, bendZ, out) {
    stemCurve.getPointAt(t, out);
    const flex = Math.pow(t, 1.75);
    out.x += bendX * flex;
    out.z += bendZ * flex;
    return out;
  }

  function updateStemGeometry(stemGrowth, bendX = 0, bendZ = 0) {
    const g = THREE.MathUtils.clamp(stemGrowth, 0.025, 1.0);
    if (
      Math.abs(g - lastStemGrowth) < 0.0004 &&
      Math.abs(bendX - lastBendX) < 0.0002 &&
      Math.abs(bendZ - lastBendZ) < 0.0002
    ) {
      return;
    }
    lastStemGrowth = g;
    lastBendX = bendX;
    lastBendZ = bendZ;

    const posAttr = stemGeo.attributes.position;
    const baseRadius = 0.044 * (0.45 + 0.55 * Math.pow(g, 0.55));

    for (let i = 0; i <= STEM_SEGS; i++) {
      const frac = i / STEM_SEGS;
      const t = frac * g;
      evalBentPoint(t, bendX, bendZ, _pt);
      stemCurve.getTangentAt(t, _tan);
      const flexDeriv = 1.75 * Math.pow(Math.max(t, 0.0001), 0.75);
      _tan.x += (bendX * flexDeriv) / 2.36;
      _tan.z += (bendZ * flexDeriv) / 2.36;
      _tan.normalize();

      _norm.crossVectors(_tan, _upRef);
      if (_norm.lengthSq() < 0.0001) _norm.set(1, 0, 0);
      _norm.normalize();
      _binorm.crossVectors(_tan, _norm).normalize();

      // Natural stem thickness variation: thick root base, subtle leaf-node swells, slender neck & calyx flare
      let nodeSwell = 0;
      for (let n = 0; n < NODE_TS.length; n++) {
        const dt = t - NODE_TS[n];
        nodeSwell += Math.exp(-(dt * dt) / 0.0009) * 0.14;
      }

      const taper =
        1.14 -
        t * 0.28 +
        nodeSwell +
        Math.pow(Math.max(0, frac - 0.89), 2) * 3.9 * g;
      const r = baseRadius * taper;

      for (let j = 0; j <= RAD_SEGS; j++) {
        const theta = (j / RAD_SEGS) * Math.PI * 2;
        const cosT = Math.cos(theta);
        const sinT = Math.sin(theta);
        const idx = i * stemCols + j;

        posAttr.setXYZ(
          idx,
          _pt.x + (_norm.x * cosT + _binorm.x * sinT) * r,
          _pt.y + (_norm.y * cosT + _binorm.y * sinT) * r,
          _pt.z + (_norm.z * cosT + _binorm.z * sinT) * r
        );
      }
    }

    posAttr.needsUpdate = true;
    stemGeo.computeVertexNormals();
    stemGeo.computeBoundingSphere();
  }

  // Hooked botanical rose thorns along stem
  const thornGeo = createHookedThornGeometry();
  geometriesToDispose.push(thornGeo);

  const thornControllers = [];
  const thornSpecs = [
    { t: 0.21, angle: 0.65, scale: 0.96 },
    { t: 0.43, angle: 2.75, scale: 1.05 },
    { t: 0.65, angle: -1.15, scale: 0.9 },
    { t: 0.83, angle: 1.85, scale: 0.78 },
  ];
  thornSpecs.forEach(({ t, angle, scale }) => {
    const pt = stemCurve.getPointAt(t);
    const thorn = new THREE.Mesh(thornGeo, materials.thorn);
    thorn.position.copy(pt);
    thorn.rotation.y = angle;
    thorn.position.x += Math.sin(angle) * 0.032;
    thorn.position.z += Math.cos(angle) * 0.032;
    thorn.castShadow = true;
    thorn.scale.setScalar(0.0001);
    swayGroup.add(thorn);
    thornControllers.push({ mesh: thorn, stemT: t, targetScale: scale });
  });

  // ---------------------------------------------------------------------------
  // 2. Three Varied Compound Serrated Rose Leaves (5-Leaflet & 3-Leaflet)
  // ---------------------------------------------------------------------------
  const leafControllers = [];
  const mainLeafletGeo = createLeafletGeometry(0.84, 0.45);
  const sideLeafletGeo = createLeafletGeometry(0.6, 0.33);
  const lowerSideLeafletGeo = createLeafletGeometry(0.48, 0.27);
  const stipuleGeo = createLeafletGeometry(0.16, 0.08);
  const longPetioleGeo = createPetioleGeometry(0.58);
  const shortPetioleGeo = createPetioleGeometry(0.42);
  geometriesToDispose.push(
    mainLeafletGeo,
    sideLeafletGeo,
    lowerSideLeafletGeo,
    stipuleGeo,
    longPetioleGeo,
    shortPetioleGeo
  );

  function addCompoundLeaf({
    stemT,
    yaw,
    pitch,
    scale,
    delayOffset,
    fiveLeaflets = false,
  }) {
    const pt = stemCurve.getPointAt(stemT);
    const holder = new THREE.Group();
    holder.position.copy(pt);
    holder.rotation.set(0, yaw, 0);

    const branch = new THREE.Group();
    branch.rotation.x = pitch;
    holder.add(branch);

    const petiole = new THREE.Mesh(
      fiveLeaflets ? longPetioleGeo : shortPetioleGeo,
      materials.stem
    );
    petiole.castShadow = true;
    branch.add(petiole);

    // Pair of delicate basal stipules clasping the node
    for (const side of [-1, 1]) {
      const stipule = new THREE.Mesh(stipuleGeo, materials.sepal);
      stipule.position.set(side * 0.015, 0.008, 0.03);
      stipule.rotation.set(Math.PI * 0.46, side * 0.14, -side * 0.65);
      branch.add(stipule);
    }

    // Terminal leaflet
    const termZ = fiveLeaflets ? 0.56 : 0.4;
    const term = new THREE.Mesh(mainLeafletGeo, materials.leaf);
    term.position.set(0, -0.02, termZ);
    term.rotation.x = Math.PI * 0.53;
    term.castShadow = true;
    term.receiveShadow = true;
    branch.add(term);

    // Lateral leaflet pairs (unfold gracefully as leaf matures)
    const laterals = [];
    const upperPairZ = fiveLeaflets ? 0.37 : 0.22;
    for (const side of [-1, 1]) {
      const lat = new THREE.Mesh(sideLeafletGeo, materials.leaf);
      lat.position.set(side * 0.018, 0.012, upperPairZ);
      lat.rotation.set(Math.PI * 0.49, side * 0.14, -side * 0.94);
      lat.castShadow = true;
      lat.receiveShadow = true;
      branch.add(lat);
      laterals.push({ mesh: lat, side, baseSpread: 0.94 });
    }

    if (fiveLeaflets) {
      for (const side of [-1, 1]) {
        const lowLat = new THREE.Mesh(lowerSideLeafletGeo, materials.leaf);
        lowLat.position.set(side * 0.018, 0.02, 0.18);
        lowLat.rotation.set(Math.PI * 0.47, side * 0.18, -side * 1.12);
        lowLat.castShadow = true;
        lowLat.receiveShadow = true;
        branch.add(lowLat);
        laterals.push({ mesh: lowLat, side, baseSpread: 1.12 });
      }
    }

    swayGroup.add(holder);
    leafControllers.push({
      holder,
      branch,
      term,
      laterals,
      basePitch: pitch,
      targetScale: scale,
      stemT,
      delayOffset,
      phase: yaw,
    });
    return { holder, term };
  }

  // Lower 5-leaflet compound leaf
  addCompoundLeaf({
    stemT: 0.34,
    yaw: -2.02,
    pitch: 0.34,
    scale: 1.02,
    delayOffset: 0.0,
    fiveLeaflets: true,
  });

  // Mid 3-leaflet compound leaf
  addCompoundLeaf({
    stemT: 0.56,
    yaw: 0.92,
    pitch: 0.25,
    scale: 0.88,
    delayOffset: 0.16,
    fiveLeaflets: false,
  });

  // Upper delicate bract leaf near calyx
  const upperLeaf = addCompoundLeaf({
    stemT: 0.76,
    yaw: -0.78,
    pitch: 0.18,
    scale: 0.66,
    delayOffset: 0.3,
    fiveLeaflets: false,
  });

  // Dewdrop resting flush on the upper compound leaf surface (segU=16 -> 17 cols)
  const leafDewGeo = createDewdropGeometry(0.02);
  geometriesToDispose.push(leafDewGeo);
  const leafDew = new THREE.Mesh(leafDewGeo, materials.dewdrop);
  const leafPos = mainLeafletGeo.attributes.position;
  const leafNorm = mainLeafletGeo.attributes.normal;
  const leafVIdx = 9 * 17 + 10;
  leafDew.position.set(
    leafPos.getX(leafVIdx) - leafNorm.getX(leafVIdx) * 0.011,
    leafPos.getY(leafVIdx) - leafNorm.getY(leafVIdx) * 0.011,
    leafPos.getZ(leafVIdx) - leafNorm.getZ(leafVIdx) * 0.011
  );
  upperLeaf.term.add(leafDew);

  // ---------------------------------------------------------------------------
  // 3. Flower Head: Receptacle, 5 Sepals, Stamens, and 60 Layered Ivory Petals
  // ---------------------------------------------------------------------------
  const headGroup = new THREE.Group();
  headGroup.position.copy(stemCurve.getPointAt(1.0));
  headGroup.rotation.set(0.14, 0.0, -0.04);
  swayGroup.add(headGroup);

  const recepProfile = [
    new THREE.Vector2(0.0, -0.06),
    new THREE.Vector2(0.044, -0.03),
    new THREE.Vector2(0.105, 0.04),
    new THREE.Vector2(0.135, 0.12),
    new THREE.Vector2(0.105, 0.18),
    new THREE.Vector2(0.0, 0.19),
  ];
  const recepGeo = new THREE.LatheGeometry(recepProfile, 24);
  geometriesToDispose.push(recepGeo);
  const recepMesh = new THREE.Mesh(recepGeo, materials.sepal);
  recepMesh.castShadow = true;
  recepMesh.receiveShadow = true;
  headGroup.add(recepMesh);

  // Subtle golden-cream botanical stamens deep inside the floral heart
  const stamenGroup = new THREE.Group();
  stamenGroup.position.set(0, 0.2, 0);
  headGroup.add(stamenGroup);

  const filamentGeo = new THREE.CylinderGeometry(0.0024, 0.0034, 0.125, 5);
  filamentGeo.translate(0, 0.062, 0);
  const antherGeo = new THREE.SphereGeometry(0.008, 7, 6);
  antherGeo.scale(1.2, 0.85, 0.85);
  geometriesToDispose.push(filamentGeo, antherGeo);

  const STAMEN_COUNT = 22;
  for (let i = 0; i < STAMEN_COUNT; i++) {
    const a = i * GOLDEN_ANGLE;
    const r = 0.014 + (i / STAMEN_COUNT) * 0.038;
    const sPivot = new THREE.Group();
    sPivot.rotation.y = a;
    sPivot.position.set(Math.sin(a) * r, 0, Math.cos(a) * r);
    sPivot.rotation.x = 0.14 + (i / STAMEN_COUNT) * 0.24;

    const fil = new THREE.Mesh(filamentGeo, materials.stamen);
    const ant = new THREE.Mesh(antherGeo, materials.stamen);
    ant.position.y = 0.125;
    sPivot.add(fil);
    sPivot.add(ant);
    stamenGroup.add(sPivot);
  }

  // 5 Calyx Sepals (tightly clasping closed bud initially, reflexing gently downward on bloom)
  const sepalGeo = createSepalGeometry(0.76, 0.23);
  geometriesToDispose.push(sepalGeo);
  const sepalControllers = [];
  for (let i = 0; i < 5; i++) {
    const theta = (i / 5) * Math.PI * 2 + 0.35;
    const pivot = new THREE.Group();
    pivot.rotation.y = theta;
    pivot.position.set(Math.sin(theta) * 0.1, 0.13, Math.cos(theta) * 0.1);

    const sepalMesh = new THREE.Mesh(sepalGeo, materials.sepal);
    sepalMesh.castShadow = true;
    sepalMesh.receiveShadow = true;
    pivot.add(sepalMesh);
    headGroup.add(pivot);

    sepalControllers.push({
      mesh: sepalMesh,
      closedAngle: -0.08 + (seededNoise(i + 4) - 0.5) * 0.06,
      openAngle: 1.56 + (seededNoise(i + 9) - 0.5) * 0.16,
      phase: i * 1.25,
    });
  }

  // 60 Sculpted Garden-Rose Ivory Petals across Tight Scrolled Heart -> Wide Outer Guard
  const TOTAL_PETALS = 60;
  const petalControllers = [];
  const petalMeshes = [];
  const dewGeoPetal = createDewdropGeometry(0.02);
  geometriesToDispose.push(dewGeoPetal);

  for (let i = 0; i < TOTAL_PETALS; i++) {
    const t = i / (TOTAL_PETALS - 1); // 0 = innermost tight heart, 1 = outermost guard petal
    const randA = seededNoise(i * 3.17 + 1.0);
    const randB = seededNoise(i * 7.41 + 2.0);
    const randC = seededNoise(i * 11.23 + 3.0);

    const material =
      t < 0.2
        ? materials.petalHeart
        : t < 0.46
        ? materials.petalInner
        : t < 0.74
        ? materials.petalMid
        : materials.petalOuter;

    // Inner petals smaller & tighter; outer petals wider, softer, gracefully recurved
    const width = THREE.MathUtils.lerp(0.25, 1.15, Math.pow(t, 0.74)) * (0.93 + randA * 0.14);
    const height = THREE.MathUtils.lerp(0.52, 0.90, Math.pow(t, 0.58)) * (0.94 + randB * 0.12);
    const cupDepth = THREE.MathUtils.lerp(0.11, 0.27, Math.sin(t * Math.PI * 0.86));
    const tipCurl = THREE.MathUtils.lerp(0.012, 0.30, Math.pow(t, 1.38));
    const ruffleAmp = THREE.MathUtils.lerp(0.003, 0.026, Math.pow(t, 1.16));

    const petalGeo = createPetalGeometry({
      width,
      height,
      cupDepth,
      tipCurl,
      ruffleAmp,
      asymmetry: (randC - 0.5) * 2.0,
      segU: 24,
      segV: 28,
    });
    geometriesToDispose.push(petalGeo);

    const theta = i * GOLDEN_ANGLE + (randA - 0.5) * 0.085;
    const baseRadius = THREE.MathUtils.lerp(0.036, 0.172, Math.pow(t, 1.08));
    const baseY = THREE.MathUtils.lerp(0.245, 0.13, Math.pow(t, 0.82));

    const pivot = new THREE.Group();
    pivot.rotation.y = theta;
    pivot.position.set(
      Math.sin(theta) * baseRadius,
      baseY,
      Math.cos(theta) * baseRadius
    );

    const mesh = new THREE.Mesh(petalGeo, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.layers.enable(1);
    mesh.userData.petalIndex = i;
    mesh.userData.tier = t;
    mesh.rotation.z = (randB - 0.5) * 0.11;

    const petalArm = new THREE.Group();
    const petalOrient = new THREE.Group();
    // Classic imbricate spiral scroll around the center heart
    petalOrient.rotation.y = (0.26 - t * 0.17) + (randC - 0.5) * 0.06;
    petalOrient.add(mesh);
    petalArm.add(petalOrient);
    pivot.add(petalArm);
    headGroup.add(pivot);

    // Closed teardrop bud vs lush garden bloom (+X tilts outward)
    const closedAngle =
      THREE.MathUtils.lerp(-0.25, -0.04, Math.pow(t, 1.25)) + (randC - 0.5) * 0.03;
    const openAngle =
      THREE.MathUtils.lerp(-0.02, 1.16, Math.pow(t, 0.88)) + (randA - 0.5) * 0.09;

    // Crystal morning dewdrops of varied sizes on selected outer & mid petals (segU=24 -> 25 cols, segV=28)
    if (i === 31 || i === 38 || i === 45 || i === 51 || i === 55 || i === 58) {
      const dewScale = 0.62 + randC * 0.42;
      const dew = new THREE.Mesh(dewGeoPetal, materials.dewdrop);
      dew.scale.setScalar(dewScale);
      const posAttr = petalGeo.attributes.position;
      const normAttr = petalGeo.attributes.normal;
      const targetRow = Math.round((0.58 + randA * 0.16) * 28);
      const targetCol = Math.round((0.34 + randB * 0.32) * 24);
      const vIdx = targetRow * 25 + targetCol;
      const offset = 0.013 * dewScale;
      dew.position.set(
        posAttr.getX(vIdx) - normAttr.getX(vIdx) * offset,
        posAttr.getY(vIdx) - normAttr.getY(vIdx) * offset,
        posAttr.getZ(vIdx) - normAttr.getZ(vIdx) * offset
      );
      mesh.add(dew);
    }

    petalMeshes.push(mesh);
    petalControllers.push({
      arm: petalArm,
      mesh,
      tier: t,
      closedAngle,
      openAngle,
      currentAngle: closedAngle,
      touchPush: 0,
      phase: i * 0.47,
      timeBias: (randB - 0.5) * 0.06,
    });
  }

  // Initialize stem at initial growth
  updateStemGeometry(1.0, 0, 0);

  // ---------------------------------------------------------------------------
  // 4. Unified Update (Growth + Bloom + Flexible Stem Bend + Peaceful Motion)
  // ---------------------------------------------------------------------------
  const _headPt = new THREE.Vector3();
  const _nodePt = new THREE.Vector3();
  let currentBendX = 0;
  let currentBendZ = 0;

  function update(elapsed, delta, growthState, breezeIntensity, pointerSway) {
    const {
      stemGrowth = 1.0,
      leafGrowth = 1.0,
      budScale = 1.0,
      sepalOpen = 1.0,
      bloomProgress = 0.82,
    } = growthState;

    // 1. Subtle passing nocturnal air current + gentle reactive pointer sway
    const passingAir =
      Math.max(0, Math.sin(elapsed * 0.21) * 0.55 + Math.cos(elapsed * 0.34) * 0.45);
    const activeBreeze = breezeIntensity + passingAir * 0.2;

    const idleBendX =
      (Math.sin(elapsed * 0.37) * 0.55 + Math.sin(elapsed * 0.61) * 0.45) * 0.03 +
      (Math.sin(elapsed * 1.28) * 0.65 + Math.cos(elapsed * 1.82) * 0.35) *
        0.064 *
        activeBreeze;
    const idleBendZ =
      (Math.cos(elapsed * 0.31) * 0.55 + Math.sin(elapsed * 0.53) * 0.45) * 0.024 +
      (Math.cos(elapsed * 1.15) * 0.65 + Math.sin(elapsed * 1.67) * 0.35) *
        0.05 *
        activeBreeze;

    const swayWeight = 0.15 + 0.85 * stemGrowth;
    const targetBendX = (idleBendX + pointerSway.x * 0.07) * swayWeight;
    const targetBendZ = (idleBendZ - pointerSway.y * 0.052) * swayWeight;

    currentBendX = THREE.MathUtils.damp(currentBendX, targetBendX, 2.8, delta);
    currentBendZ = THREE.MathUtils.damp(currentBendZ, targetBendZ, 2.8, delta);

    // 2. Update flexibly bent stem geometry & place flower head seamlessly on stem tip
    updateStemGeometry(stemGrowth, currentBendX, currentBendZ);
    const tipT = THREE.MathUtils.clamp(stemGrowth, 0.025, 1.0);
    evalBentPoint(tipT, currentBendX, currentBendZ, _headPt);
    headGroup.position.copy(_headPt);
    headGroup.scale.setScalar(THREE.MathUtils.clamp(budScale, 0.01, 1.0));

    // 3. Subtle head poise following stem curvature & delicate breathing
    const headBreath =
      Math.sin(elapsed * 0.48) * 0.0055 + Math.cos(elapsed * 0.79) * 0.0038;
    headGroup.rotation.x = 0.14 + headBreath + currentBendZ * 0.42 + pointerSway.y * 0.026;
    headGroup.rotation.z = -0.04 - currentBendX * 0.45;
    headGroup.rotation.y =
      Math.sin(elapsed * 0.23) * 0.016 + pointerSway.x * 0.03;

    // 4. Thorns follow bent stem & emerge as stem grows past them
    for (let i = 0; i < thornControllers.length; i++) {
      const th = thornControllers[i];
      const appear = THREE.MathUtils.smoothstep(stemGrowth, th.stemT - 0.04, th.stemT + 0.09);
      th.mesh.scale.setScalar(Math.max(0.0001, appear * th.targetScale));
      if (appear > 0.001) {
        evalBentPoint(th.stemT, currentBendX, currentBendZ, _nodePt);
        const angle = th.mesh.rotation.y;
        th.mesh.position.set(
          _nodePt.x + Math.sin(angle) * 0.031,
          _nodePt.y,
          _nodePt.z + Math.cos(angle) * 0.031
        );
      }
    }

    // 5. Three compound leaves follow bent stem & unfold gracefully
    for (let i = 0; i < leafControllers.length; i++) {
      const l = leafControllers[i];
      evalBentPoint(l.stemT, currentBendX, currentBendZ, l.holder.position);

      const stemReady = THREE.MathUtils.smoothstep(stemGrowth, l.stemT, l.stemT + 0.24);
      const maturity = THREE.MathUtils.clamp(
        stemReady * THREE.MathUtils.smoothstep(leafGrowth, l.delayOffset, 1.0),
        0.0001,
        1.0
      );
      const easedLeaf = maturity * maturity * (3 - 2 * maturity);

      l.branch.scale.setScalar(l.targetScale * easedLeaf);
      const shootLift = (1.0 - easedLeaf) * 0.55;
      const wave =
        (Math.sin(elapsed * 0.68 + l.phase) * 0.6 + Math.cos(elapsed * 1.08 + l.phase) * 0.4) *
          0.011 +
        Math.sin(elapsed * 2.1 + l.phase) * 0.036 * activeBreeze;
      l.branch.rotation.x = l.basePitch - shootLift + wave;

      for (let k = 0; k < l.laterals.length; k++) {
        const lat = l.laterals[k];
        lat.mesh.rotation.z = -lat.side * (0.34 + (lat.baseSpread - 0.34) * easedLeaf);
      }
    }

    // 6. Calyx sepals part slowly & flutter subtly in passing breeze
    for (let i = 0; i < sepalControllers.length; i++) {
      const s = sepalControllers[i];
      const combinedSepal = Math.max(
        THREE.MathUtils.smoothstep(sepalOpen, 0.0, 1.0),
        THREE.MathUtils.smoothstep(bloomProgress, 0.04, 0.72)
      );
      const flutter =
        (Math.sin(elapsed * 0.78 + s.phase) * 0.6 + Math.cos(elapsed * 1.24 + s.phase) * 0.4) *
        (0.007 + activeBreeze * 0.022);
      s.mesh.rotation.x =
        THREE.MathUtils.lerp(s.closedAngle, s.openAngle, combinedSepal) + flutter;
    }

    // 7. Petals unfold organically tier-by-tier (outer -> staggered mid -> delicate inner heart)
    for (let i = 0; i < petalControllers.length; i++) {
      const p = petalControllers[i];
      const delay = THREE.MathUtils.clamp(
        Math.pow(1.0 - p.tier, 1.15) * 0.48 + p.timeBias,
        0.0,
        0.58
      );
      const span = 1.0 - delay * 0.85;
      const localBloom = THREE.MathUtils.clamp((bloomProgress - delay) / span, 0, 1);
      const eased = localBloom * localBloom * localBloom * (localBloom * (localBloom * 6 - 15) + 10);

      // Very subtle organic breathing & gentle breeze response, never exaggerated
      const idleBreath =
        (Math.sin(elapsed * 0.46 + p.phase) * 0.55 +
          Math.cos(elapsed * 0.77 + p.phase * 1.37) * 0.45) *
          0.0085 *
          (0.25 + p.tier * 0.75) +
        (Math.sin(elapsed * 1.75 + p.phase) * 0.65 +
          Math.cos(elapsed * 2.42 + p.phase) * 0.35) *
          0.019 *
          activeBreeze *
          p.tier;

      p.touchPush = THREE.MathUtils.damp(p.touchPush, 0, 2.8, delta);

      const targetAngle =
        THREE.MathUtils.lerp(p.closedAngle, p.openAngle, eased) + idleBreath + p.touchPush;
      p.currentAngle = THREE.MathUtils.damp(p.currentAngle, targetAngle, 4.4, delta);
      p.arm.rotation.x = p.currentAngle;

      const openExpand = 0.86 + 0.14 * eased;
      const heightExpand =
        THREE.MathUtils.lerp(0.92, 0.84, p.tier) +
        THREE.MathUtils.lerp(0.08, 0.16, p.tier) * eased;
      p.mesh.scale.set(openExpand, heightExpand, 1.0);
    }

    stamenGroup.scale.setScalar(THREE.MathUtils.smoothstep(bloomProgress, 0.55, 0.96));
  }

  function pulsePetal(petalIndex, strength = 0.1) {
    for (let i = 0; i < petalControllers.length; i++) {
      const dist = Math.abs(i - petalIndex);
      if (dist <= 6) {
        const falloff = 1.0 - dist / 7.0;
        petalControllers[i].touchPush = Math.max(
          petalControllers[i].touchPush,
          strength * falloff
        );
      }
    }
  }

  return {
    root,
    headGroup,
    petalMeshes,
    update,
    pulsePetal,
    dispose() {
      geometriesToDispose.forEach((g) => g.dispose());
    },
  };
}
