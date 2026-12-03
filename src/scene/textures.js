import * as THREE from 'three';

/**
 * Generates procedural botanical textures in-memory using HTML5 Canvas
 * (zero external file dependencies, full sRGB/linear color space fidelity).
 */

function createCanvas(size) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  return canvas;
}

/**
 * Helper to paint subtle branching botanical petal veins onto a 2D canvas.
 */
function drawPetalVeins(ctx, size, colorMain, colorFork, widthBoost = 1.0) {
  ctx.save();
  const veinCount = 46;
  for (let i = 0; i < veinCount; i++) {
    const t = i / (veinCount - 1) - 0.5;
    const startX = size * 0.5 + t * size * 0.1;
    const startY = size * 0.99;
    const endX = size * 0.5 + t * size * 1.12;
    const endY = size * (0.025 + Math.abs(t) * 0.26);
    const ctrlX = size * 0.5 + t * size * 0.42;
    const ctrlY = size * 0.52;

    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.quadraticCurveTo(ctrlX, ctrlY, endX, endY);
    ctx.strokeStyle = colorMain;
    ctx.lineWidth = (Math.abs(t) < 0.06 ? 2.0 : 0.95) * widthBoost;
    ctx.stroke();

    if (i % 2 === 0) {
      const midX = 0.25 * startX + 0.5 * ctrlX + 0.25 * endX;
      const midY = 0.25 * startY + 0.5 * ctrlY + 0.25 * endY;
      ctx.beginPath();
      ctx.moveTo(midX, midY);
      ctx.quadraticCurveTo(
        midX + t * (size * 0.052),
        midY - size * 0.09,
        endX + Math.sign(t || 1) * (size * 0.026),
        endY + size * 0.032
      );
      ctx.strokeStyle = colorFork;
      ctx.lineWidth = 0.65 * widthBoost;
      ctx.stroke();
    }
  }
  ctx.restore();
}

/**
 * Adds micro-velvet epidermal papillae grain to a canvas context.
 */
function applyVelvetGrain(ctx, size, strength = 4.6) {
  const grainData = ctx.getImageData(0, 0, size, size);
  const data = grainData.data;
  let seed = 1337;
  for (let i = 0; i < data.length; i += 4) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const n = ((seed & 0xff) / 255 - 0.5) * strength;
    data[i] = Math.min(255, Math.max(0, data[i] + n));
    data[i + 1] = Math.min(255, Math.max(0, data[i + 1] + n));
    data[i + 2] = Math.min(255, Math.max(0, data[i + 2] + n));
  }
  ctx.putImageData(grainData, 0, 0);
}

/**
 * Creates calibrated ivory/cream/pearl albedo, roughness, and bump maps
 * for realistic white garden rose petals without blown-out pure white clipping.
 * @param {number} maxAnisotropy
 * @param {number} size
 */
export function createPetalTextures(maxAnisotropy = 4, size = 1024) {
  // 1A. Inner / Mid Petal Albedo Map (warm champagne-cream heart -> soft pearl-ivory margin)
  const colorCanvas = createCanvas(size);
  const ctx = colorCanvas.getContext('2d');

  const baseGrad = ctx.createLinearGradient(0, size, 0, 0);
  baseGrad.addColorStop(0.0, '#ccbc9f');
  baseGrad.addColorStop(0.14, '#ded3be');
  baseGrad.addColorStop(0.38, '#ede6d8');
  baseGrad.addColorStop(0.74, '#f3efe6');
  baseGrad.addColorStop(1.0, '#f7f4ee');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, size, size);

  const heartGlow = ctx.createRadialGradient(
    size * 0.5,
    size * 0.93,
    size * 0.02,
    size * 0.5,
    size * 0.82,
    size * 0.56
  );
  heartGlow.addColorStop(0, 'rgba(196, 174, 134, 0.42)');
  heartGlow.addColorStop(0.55, 'rgba(226, 214, 192, 0.18)');
  heartGlow.addColorStop(1, 'rgba(247, 244, 238, 0)');
  ctx.fillStyle = heartGlow;
  ctx.fillRect(0, 0, size, size);

  drawPetalVeins(ctx, size, 'rgba(196, 184, 162, 0.24)', 'rgba(210, 198, 178, 0.13)');
  applyVelvetGrain(ctx, size, 4.8);

  const colorMap = new THREE.CanvasTexture(colorCanvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.anisotropy = maxAnisotropy;
  colorMap.wrapS = THREE.ClampToEdgeWrapping;
  colorMap.wrapT = THREE.ClampToEdgeWrapping;

  // 1B. Outer Guard Petal Albedo Map (faintest celadon-sage claw -> luminous pearl-white lip)
  const guardCanvas = createCanvas(size);
  const gCtx = guardCanvas.getContext('2d');

  const guardGrad = gCtx.createLinearGradient(0, size, 0, 0);
  guardGrad.addColorStop(0.0, '#c8cebd');
  guardGrad.addColorStop(0.16, '#dfe1d6');
  guardGrad.addColorStop(0.45, '#eeece4');
  guardGrad.addColorStop(0.78, '#f4f2ec');
  guardGrad.addColorStop(1.0, '#f8f6f1');
  gCtx.fillStyle = guardGrad;
  gCtx.fillRect(0, 0, size, size);

  drawPetalVeins(gCtx, size, 'rgba(196, 198, 186, 0.22)', 'rgba(212, 212, 202, 0.12)');
  applyVelvetGrain(gCtx, size, 4.4);

  const guardColorMap = new THREE.CanvasTexture(guardCanvas);
  guardColorMap.colorSpace = THREE.SRGBColorSpace;
  guardColorMap.anisotropy = maxAnisotropy;
  guardColorMap.wrapS = THREE.ClampToEdgeWrapping;
  guardColorMap.wrapT = THREE.ClampToEdgeWrapping;

  // 2. Bump Map (Linear) - delicate venation & velvety epidermal relief
  const bumpCanvas = createCanvas(size);
  const bCtx = bumpCanvas.getContext('2d');
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  drawPetalVeins(bCtx, size, 'rgba(212, 212, 212, 0.36)', 'rgba(186, 186, 186, 0.22)', 1.25);
  applyVelvetGrain(bCtx, size, 7.0);

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.anisotropy = maxAnisotropy;

  // 3. Roughness Map (Linear) - velvety matte base, softly silky outer lip
  const roughCanvas = createCanvas(size);
  const rCtx = roughCanvas.getContext('2d');
  const roughGrad = rCtx.createLinearGradient(0, size, 0, 0);
  roughGrad.addColorStop(0.0, '#dcdcdc');
  roughGrad.addColorStop(0.5, '#c2c2c2');
  roughGrad.addColorStop(1.0, '#a8a8a8');
  rCtx.fillStyle = roughGrad;
  rCtx.fillRect(0, 0, size, size);
  drawPetalVeins(rCtx, size, 'rgba(220, 220, 220, 0.18)', 'rgba(200, 200, 200, 0.1)', 1.1);

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.anisotropy = maxAnisotropy;

  return { colorMap, guardColorMap, bumpMap, roughnessMap };
}

/**
 * Creates botanical leaf albedo, bump, and cuticle roughness textures
 * with crisp primary/secondary/tertiary venation and deep forest green tones.
 * @param {number} maxAnisotropy
 * @param {number} size
 */
export function createLeafTextures(maxAnisotropy = 4, size = 512) {
  const colorCanvas = createCanvas(size);
  const ctx = colorCanvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, size, 0, 0);
  grad.addColorStop(0.0, '#0f1f14');
  grad.addColorStop(0.45, '#172d1d');
  grad.addColorStop(1.0, '#213a25');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle reddish-bronze botanical blush along serrated margin
  const edgeGrad = ctx.createRadialGradient(
    size * 0.5,
    size * 0.5,
    size * 0.24,
    size * 0.5,
    size * 0.5,
    size * 0.54
  );
  edgeGrad.addColorStop(0, 'rgba(0,0,0,0)');
  edgeGrad.addColorStop(0.75, 'rgba(34, 24, 20, 0.14)');
  edgeGrad.addColorStop(1, 'rgba(66, 28, 24, 0.34)');
  ctx.fillStyle = edgeGrad;
  ctx.fillRect(0, 0, size, size);

  const bumpCanvas = createCanvas(size);
  const bCtx = bumpCanvas.getContext('2d');
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  const roughCanvas = createCanvas(size);
  const rCtx = roughCanvas.getContext('2d');
  rCtx.fillStyle = '#7c7c7c'; // gently waxy lamina
  rCtx.fillRect(0, 0, size, size);

  // Central midrib
  ctx.beginPath();
  ctx.moveTo(size * 0.5, size * 0.99);
  ctx.lineTo(size * 0.5, size * 0.04);
  ctx.strokeStyle = 'rgba(68, 102, 68, 0.72)';
  ctx.lineWidth = size * 0.008;
  ctx.stroke();

  bCtx.beginPath();
  bCtx.moveTo(size * 0.5, size * 0.99);
  bCtx.lineTo(size * 0.5, size * 0.04);
  bCtx.strokeStyle = 'rgba(235, 235, 235, 0.85)';
  bCtx.lineWidth = size * 0.01;
  bCtx.stroke();

  rCtx.beginPath();
  rCtx.moveTo(size * 0.5, size * 0.99);
  rCtx.lineTo(size * 0.5, size * 0.04);
  rCtx.strokeStyle = 'rgba(185, 185, 185, 0.75)';
  rCtx.lineWidth = size * 0.01;
  rCtx.stroke();

  // Arched pinnate secondary veins + subtle tertiary forks
  const pairs = 11;
  for (let i = 1; i <= pairs; i++) {
    const frac = i / (pairs + 1);
    const y = size * (0.93 - frac * 0.84);
    const span = size * (0.43 - Math.abs(frac - 0.45) * 0.28);

    for (const dir of [-1, 1]) {
      const cx = size * 0.5 + dir * span * 0.52;
      const cy = y - size * 0.025;
      const ex = size * 0.5 + dir * span;
      const ey = y - size * 0.095;

      ctx.beginPath();
      ctx.moveTo(size * 0.5, y);
      ctx.quadraticCurveTo(cx, cy, ex, ey);
      ctx.strokeStyle = 'rgba(64, 98, 66, 0.46)';
      ctx.lineWidth = size * 0.0034;
      ctx.stroke();

      bCtx.beginPath();
      bCtx.moveTo(size * 0.5, y);
      bCtx.quadraticCurveTo(cx, cy, ex, ey);
      bCtx.strokeStyle = 'rgba(205, 205, 205, 0.62)';
      bCtx.lineWidth = size * 0.0044;
      bCtx.stroke();

      rCtx.beginPath();
      rCtx.moveTo(size * 0.5, y);
      rCtx.quadraticCurveTo(cx, cy, ex, ey);
      rCtx.strokeStyle = 'rgba(165, 165, 165, 0.5)';
      rCtx.lineWidth = size * 0.004;
      rCtx.stroke();

      // Tertiary veinlets
      const mx = 0.25 * (size * 0.5) + 0.5 * cx + 0.25 * ex;
      const my = 0.25 * y + 0.5 * cy + 0.25 * ey;
      bCtx.beginPath();
      bCtx.moveTo(mx, my);
      bCtx.lineTo(mx + dir * span * 0.34, my - size * 0.035);
      bCtx.strokeStyle = 'rgba(168, 168, 168, 0.35)';
      bCtx.lineWidth = size * 0.0022;
      bCtx.stroke();
    }
  }

  applyVelvetGrain(ctx, size, 4.0);

  const colorMap = new THREE.CanvasTexture(colorCanvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.anisotropy = maxAnisotropy;

  return { colorMap, bumpMap, roughnessMap };
}

/**
 * Creates subtle longitudinal botanical stem cuticle & fiber textures.
 * @param {number} maxAnisotropy
 * @param {number} size
 */
export function createStemTextures(maxAnisotropy = 4, size = 256) {
  const colorCanvas = createCanvas(size);
  const ctx = colorCanvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, size, 0, 0);
  grad.addColorStop(0.0, '#162719');
  grad.addColorStop(0.55, '#1e3322');
  grad.addColorStop(1.0, '#28412b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const bumpCanvas = createCanvas(size);
  const bCtx = bumpCanvas.getContext('2d');
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  // Subtle vertical vascular striation
  for (let i = 0; i < 42; i++) {
    const x = (i / 42) * size;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + (i % 2 === 0 ? 2 : -2), size);
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(48, 72, 46, 0.24)' : 'rgba(14, 24, 16, 0.22)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    bCtx.beginPath();
    bCtx.moveTo(x, 0);
    bCtx.lineTo(x, size);
    bCtx.strokeStyle = i % 2 === 0 ? 'rgba(155, 155, 155, 0.28)' : 'rgba(105, 105, 105, 0.26)';
    bCtx.lineWidth = 1.6;
    bCtx.stroke();
  }

  const colorMap = new THREE.CanvasTexture(colorCanvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.anisotropy = maxAnisotropy;
  colorMap.wrapS = THREE.RepeatWrapping;
  colorMap.wrapT = THREE.ClampToEdgeWrapping;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.colorSpace = THREE.NoColorSpace;
  bumpMap.anisotropy = maxAnisotropy;
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.ClampToEdgeWrapping;

  return { colorMap, bumpMap };
}

/**
 * Soft radial sprite texture for sparse floating dust motes.
 */
export function createParticleTexture() {
  const size = 128;
  const canvas = createCanvas(size);
  const ctx = canvas.getContext('2d');
  const center = size / 2;

  const grad = ctx.createRadialGradient(center, center, 0, center, center, center);
  grad.addColorStop(0.0, 'rgba(255, 253, 248, 1.0)');
  grad.addColorStop(0.22, 'rgba(248, 240, 224, 0.65)');
  grad.addColorStop(0.5, 'rgba(218, 208, 190, 0.16)');
  grad.addColorStop(1.0, 'rgba(218, 208, 190, 0.0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Distant shallow-DOF lens bokeh orb texture for subtle midnight garden depth.
 */
export function createBokehTexture() {
  const size = 128;
  const canvas = createCanvas(size);
  const ctx = canvas.getContext('2d');
  const c = size / 2;

  const grad = ctx.createRadialGradient(c, c, size * 0.04, c, c, c * 0.94);
  grad.addColorStop(0.0, 'rgba(245, 248, 255, 0.52)');
  grad.addColorStop(0.55, 'rgba(225, 234, 248, 0.36)');
  grad.addColorStop(0.78, 'rgba(240, 244, 255, 0.42)');
  grad.addColorStop(0.92, 'rgba(210, 222, 242, 0.10)');
  grad.addColorStop(1.0, 'rgba(210, 222, 242, 0.0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Soft radial ambient contact shadow under the rose stem.
 */
export function createGroundShadowTexture() {
  const size = 256;
  const canvas = createCanvas(size);
  const ctx = canvas.getContext('2d');
  const c = size / 2;

  const grad = ctx.createRadialGradient(c, c, 2, c, c, c);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.78)');
  grad.addColorStop(0.45, 'rgba(0, 0, 0, 0.34)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0.0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
