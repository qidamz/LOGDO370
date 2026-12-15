import * as THREE from 'three';

function drawInformaWordmark(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  fontSize: number,
  darkBg = true
) {
  ctx.save();
  ctx.font = `800 ${fontSize}px "Plus Jakarta Sans", Arial, sans-serif`;
  ctx.textBaseline = 'middle';

  const letters = ['i', 'n', 'f', 'o', 'r', 'm', 'a'];
  const colors = darkBg
    ? ['#FFFFFF', '#FFFFFF', '#FBBF24', '#FFFFFF', '#FFFFFF', '#FFFFFF', '#FFFFFF']
    : ['#13447C', '#13447C', '#F59E0B', '#13447C', '#13447C', '#13447C', '#13447C'];

  let cursorX = x;
  for (let i = 0; i < letters.length; i++) {
    const ch = letters[i];
    ctx.fillStyle = colors[i];
    ctx.fillText(ch, cursorX, y);
    const w = ctx.measureText(ch).width;
    if (ch === 'i') {
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.arc(cursorX + w * 0.45, y - fontSize * 0.42, fontSize * 0.11, 0, Math.PI * 2);
      ctx.fill();
    }
    if (ch === 'o') {
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = Math.max(2, fontSize * 0.08);
      ctx.beginPath();
      ctx.arc(cursorX + w * 0.5, y + fontSize * 0.04, fontSize * 0.24, 0, Math.PI * 2);
      ctx.stroke();
    }
    cursorX += w * 0.96;
  }
  ctx.restore();
}

/**
 * Generates the signature Foto-1 INFORMA Container Wrap texture (bedroom + dining room +
 * #13447C diagonal brand corner + Informa Cilegon Center Mall badge).
 * `side: 'right'` keeps furniture near +Z (cab) and navy block near -Z (rear) on +X faces;
 * `side: 'left'` mirrors layout cleanly without flipping text on -X faces.
 */
export function createInformaContainerWrapTexture(
  side: 'right' | 'left' = 'right'
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 288;
  const ctx = canvas.getContext('2d');

  const drawGraphic = (photoImg?: HTMLImageElement) => {
    if (!ctx) return;
    const W = canvas.width;
    const H = canvas.height;

    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(0, 0, W, H);

    // Subtle interior furniture showcase fallback matching Foto 1
    if (photoImg) {
      // Crop exact container mural from Foto 1 (504x608 -> container bounds x: 92..424, y: 204..304)
      const sx = Math.round(photoImg.width * 0.184);
      const sy = Math.round(photoImg.height * 0.336);
      const sw = Math.round(photoImg.width * 0.655);
      const sh = Math.round(photoImg.height * 0.168);

      if (side === 'right') {
        ctx.drawImage(photoImg, sx, sy, sw, sh, 0, 0, W, H);
      } else {
        // Draw lifestyle left-half mirrored horizontally to stay adjacent to cab (+Z),
        // then cleanly overpaint the right-side text brand panel un-mirrored on left!
        ctx.save();
        ctx.translate(W, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(photoImg, sx, sy, sw, sh, 0, 0, W, H);
        ctx.restore();

        // Repaint left brand corner un-mirrored so "informa" never mirrors
        ctx.fillStyle = '#13447C';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(W * 0.37, 0);
        ctx.lineTo(W * 0.25, H * 0.56);
        ctx.lineTo(0, H * 0.56);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.moveTo(0, H * 0.54);
        ctx.lineTo(W * 0.32, H * 0.54);
        ctx.lineTo(W * 0.28, H);
        ctx.lineTo(0, H);
        ctx.closePath();
        ctx.fill();

        drawInformaWordmark(ctx, 22, 62, 42, true);
        ctx.fillStyle = '#E0F2FE';
        ctx.font = '700 13px "Plus Jakarta Sans", Arial, sans-serif';
        ctx.fillText('FURNISHINGS WITH STYLE', 24, 96);

        ctx.fillStyle = '#13447C';
        ctx.font = '800 15px "Plus Jakarta Sans", Arial, sans-serif';
        ctx.fillText('CILEGON CENTER MALL', 22, 188);
        ctx.fillStyle = '#0284C7';
        ctx.fillRect(22, 206, 156, 28);
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '700 13px "JetBrains Mono", monospace';
        ctx.fillText('DELIVERY STORE', 34, 224);
      }
    } else {
      // Crisp immediate procedural render matching Foto 1 before JPEG finishes decoding
      const furnX = side === 'right' ? 0 : W * 0.32;
      const furnW = W * 0.68;

      // Bedroom panel
      const g1 = ctx.createLinearGradient(furnX, 0, furnX + furnW * 0.45, H);
      g1.addColorStop(0, '#E2D9CE');
      g1.addColorStop(1, '#B89F86');
      ctx.fillStyle = g1;
      ctx.fillRect(furnX, 0, furnW * 0.46, H);
      // Warm bed silhouette
      ctx.fillStyle = '#7C4A2D';
      ctx.fillRect(furnX + furnW * 0.12, H * 0.5, furnW * 0.24, H * 0.28);
      ctx.fillStyle = '#F5EFE6';
      ctx.fillRect(furnX + furnW * 0.14, H * 0.53, furnW * 0.2, H * 0.15);

      // Dining room bright panel
      const dX = furnX + furnW * 0.46;
      const g2 = ctx.createLinearGradient(dX, 0, dX + furnW * 0.54, H);
      g2.addColorStop(0, '#F1F5F9');
      g2.addColorStop(1, '#E2E8F0');
      ctx.fillStyle = g2;
      ctx.fillRect(dX, 0, furnW * 0.54, H);
      ctx.fillStyle = '#D6C7B2';
      ctx.fillRect(dX + 20, H * 0.72, furnW * 0.44, H * 0.28);
      ctx.fillStyle = '#5C3A21';
      ctx.fillRect(dX + 38, H * 0.52, furnW * 0.3, 14);
      ctx.fillRect(dX + 48, H * 0.52, 8, 56);
      ctx.fillRect(dX + furnW * 0.26, H * 0.52, 8, 56);

      // Diagonal #13447C brand corner
      if (side === 'right') {
        ctx.fillStyle = '#13447C';
        ctx.beginPath();
        ctx.moveTo(W * 0.62, 0);
        ctx.lineTo(W, 0);
        ctx.lineTo(W, H * 0.58);
        ctx.lineTo(W * 0.75, H * 0.58);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.moveTo(W * 0.68, H * 0.54);
        ctx.lineTo(W, H * 0.54);
        ctx.lineTo(W, H);
        ctx.lineTo(W * 0.72, H);
        ctx.closePath();
        ctx.fill();

        drawInformaWordmark(ctx, W * 0.72, 62, 42, true);
        ctx.fillStyle = '#E0F2FE';
        ctx.font = '700 12px "Plus Jakarta Sans", Arial, sans-serif';
        ctx.fillText('FURNISHINGS WITH STYLE', W * 0.73, 96);

        ctx.fillStyle = '#13447C';
        ctx.font = '800 14px "Plus Jakarta Sans", Arial, sans-serif';
        ctx.fillText('CILEGON CENTER MALL', W * 0.73, 188);
      }
    }

    // Crisp bottom store strip & subtle roof edge
    ctx.fillStyle = '#13447C';
    ctx.fillRect(0, 0, W, 8);
    ctx.fillRect(0, H - 10, W, 10);

    if (side === 'right' && photoImg) {
      ctx.fillStyle = 'rgba(19, 68, 124, 0.94)';
      ctx.fillRect(W * 0.68, H - 40, W * 0.31, 26);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 12px "Plus Jakarta Sans", Arial, sans-serif';
      ctx.fillText('CILEGON CENTER MALL', W * 0.695, H - 23);
    }
  };

  drawGraphic();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;

  if (typeof Image !== 'undefined') {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      drawGraphic(img);
      tex.needsUpdate = true;
    };
    img.src = '/assets/aistudio/images__16__0a1817c8.jpeg';
  }

  return tex;
}

/**
 * Generates crisp illuminated INFORMA / INFORMA ELECTRONICS architectural fascia signage
 * matching Foto 2 & Foto 4.
 */
export function createInformaFasciaTexture(
  subtitle = 'CILEGON CENTER MALL',
  withElectronics = false
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#13447C';
    ctx.fillRect(0, 0, 768, 160);

    ctx.fillStyle = 'rgba(255,255,255,0.1)';
    ctx.fillRect(0, 146, 768, 14);

    drawInformaWordmark(ctx, 36, 66, 62, true);

    if (withElectronics) {
      ctx.fillStyle = '#EA580C';
      ctx.fillRect(36, 108, 224, 28);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 16px "Plus Jakarta Sans", Arial, sans-serif';
      ctx.fillText('ELECTRONICS', 56, 127);

      ctx.fillStyle = '#E0F2FE';
      ctx.font = '700 18px "JetBrains Mono", monospace';
      ctx.fillText(subtitle, 282, 127);
    } else {
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(36, 114, 10, 20);
      ctx.fillStyle = '#E0F2FE';
      ctx.font = '700 20px "JetBrains Mono", monospace';
      ctx.fillText(subtitle, 58, 129);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates upper glass curtain-wall promo billboards matching Foto 2 & Foto 4.
 */
export function createInformaBillboardTexture(variant: 0 | 1): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 224;
  const ctx = canvas.getContext('2d');

  const drawFallback = (photoImg?: HTMLImageElement) => {
    if (!ctx) return;
    if (photoImg) {
      // Crop exact promo banners from Foto 2/4 (495x619)
      if (variant === 0) {
        ctx.drawImage(
          photoImg,
          Math.round(photoImg.width * 0.515),
          Math.round(photoImg.height * 0.472),
          Math.round(photoImg.width * 0.272),
          Math.round(photoImg.height * 0.132),
          0,
          0,
          384,
          224
        );
      } else {
        ctx.drawImage(
          photoImg,
          Math.round(photoImg.width * 0.855),
          Math.round(photoImg.height * 0.433),
          Math.round(photoImg.width * 0.145),
          Math.round(photoImg.height * 0.128),
          0,
          0,
          384,
          224
        );
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 6;
      ctx.strokeRect(3, 3, 378, 218);
      return;
    }

    const g = ctx.createLinearGradient(0, 0, 384, 224);
    if (variant === 0) {
      g.addColorStop(0, '#E2E8F0');
      g.addColorStop(1, '#CBD5E1');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 384, 224);
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(0, 0, 128, 86);
      ctx.fillStyle = '#D97706';
      ctx.fillRect(212, 118, 120, 48);
      ctx.fillStyle = '#13447C';
      ctx.font = '800 22px "Plus Jakarta Sans", Arial, sans-serif';
      ctx.fillText('INFORMA LIVING', 24, 194);
    } else {
      g.addColorStop(0, '#F8FAFC');
      g.addColorStop(1, '#E2E8F0');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 384, 224);
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.arc(96, 110, 36, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#13447C';
      ctx.font = '800 22px "Plus Jakarta Sans", Arial, sans-serif';
      ctx.fillText('CILEGON CENTER', 152, 116);
    }
  };

  drawFallback();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;

  if (typeof Image !== 'undefined') {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      drawFallback(img);
      tex.needsUpdate = true;
    };
    img.src = '/assets/aistudio/images__23__b8f3781b.jpeg';
  }

  return tex;
}

/**
 * Multi-lane dark city arterial road texture with crisp white dashed divider and shoulder lines
 * matching Foto 3's clean city avenues.
 */
export function createRoadStripeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#475569';
    ctx.fillRect(0, 0, 256, 256);

    // Subtle urban asphalt texture grain
    ctx.fillStyle = 'rgba(15,23,42,0.16)';
    for (let i = 0; i < 420; i++) {
      const x = (i * 73) % 256;
      const y = (i * 137) % 256;
      ctx.fillRect(x, y, 2, 2);
    }

    // Crisp outer shoulder lines
    ctx.fillStyle = 'rgba(248,250,252,0.72)';
    ctx.fillRect(10, 0, 6, 256);
    ctx.fillRect(240, 0, 6, 256);

    // Center dashed arterial lane markings
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(123, 18, 10, 86);
    ctx.fillRect(123, 146, 10, 86);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 20);
  tex.needsUpdate = true;
  return tex;
}

export function createCardboardTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#D4A373';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#BC8A5F';
    ctx.fillRect(0, 58, 128, 12);
    ctx.fillStyle = '#F5EBE0';
    ctx.fillRect(14, 18, 34, 20);
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(18, 24, 24, 3);
    ctx.fillRect(18, 30, 16, 3);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createRadialGlowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 4, 128, 128, 126);
    grad.addColorStop(0, 'rgba(255, 248, 220, 0.95)');
    grad.addColorStop(0.28, 'rgba(253, 230, 138, 0.55)');
    grad.addColorStop(0.65, 'rgba(251, 191, 36, 0.14)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createHeadlightBeamTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, 'rgba(254, 249, 195, 0.95)');
    grad.addColorStop(0.35, 'rgba(254, 240, 138, 0.42)');
    grad.addColorStop(0.75, 'rgba(253, 224, 71, 0.1)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createAsphaltBumpTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2400; i++) {
      const x = (i * 97) % 256;
      const y = (i * 193) % 256;
      const shade = i % 3 === 0 ? 175 : i % 2 === 0 ? 110 : 72;
      ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      ctx.fillRect(x, y, 2, 2);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 20);
  tex.needsUpdate = true;
  return tex;
}

export function createWoodSlatTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#9C6644';
    ctx.fillRect(0, 0, 256, 256);
    for (let x = 0; x < 256; x += 16) {
      ctx.fillStyle = x % 32 === 0 ? '#A47148' : '#8F5A38';
      ctx.fillRect(x, 0, 13, 256);
      ctx.fillStyle = '#4A2C18';
      ctx.fillRect(x + 13, 0, 3, 256);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

export function createStandingSeamRoofTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#2D3748';
    ctx.fillRect(0, 0, 256, 256);
    for (let x = 0; x < 256; x += 24) {
      ctx.fillStyle = '#39465B';
      ctx.fillRect(x, 0, 20, 256);
      ctx.fillStyle = '#1A202C';
      ctx.fillRect(x + 20, 0, 4, 256);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.needsUpdate = true;
  return tex;
}

export function createConcretePaverTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#DFE4EA';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = 'rgba(100,116,139,0.22)';
    ctx.lineWidth = 2;
    for (let g = 0; g <= 256; g += 64) {
      ctx.beginPath();
      ctx.moveTo(g, 0);
      ctx.lineTo(g, 256);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, g);
      ctx.lineTo(256, g);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.needsUpdate = true;
  return tex;
}

export function createSoftContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
    grad.addColorStop(0, 'rgba(2, 6, 23, 0.56)');
    grad.addColorStop(0.55, 'rgba(2, 6, 23, 0.24)');
    grad.addColorStop(1, 'rgba(2, 6, 23, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createMeadowTerrainTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#8FA368';
    ctx.fillRect(0, 0, 512, 512);

    // Organic soil / moss / sunlit grass patches
    for (let i = 0; i < 48; i++) {
      const x = (i * 173 + 37) % 512;
      const y = (i * 251 + 83) % 512;
      const r = 36 + (i % 5) * 18;
      const grad = ctx.createRadialGradient(x, y, 4, x, y, r);
      if (i % 3 === 0) {
        grad.addColorStop(0, 'rgba(170, 184, 96, 0.36)');
      } else if (i % 3 === 1) {
        grad.addColorStop(0, 'rgba(92, 118, 62, 0.34)');
      } else {
        grad.addColorStop(0, 'rgba(130, 118, 78, 0.22)');
      }
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Fine grass blade micro-strokes for Blender/Higgsfield ground fidelity
    for (let i = 0; i < 4200; i++) {
      const x = (i * 97 + (i % 13) * 19) % 512;
      const y = (i * 193 + (i % 7) * 29) % 512;
      const h = 3 + (i % 5);
      ctx.fillStyle =
        i % 4 === 0
          ? 'rgba(195, 206, 128, 0.42)'
          : i % 4 === 1
            ? 'rgba(72, 102, 48, 0.45)'
            : i % 4 === 2
              ? 'rgba(122, 145, 76, 0.38)'
              : 'rgba(104, 92, 64, 0.25)';
      ctx.fillRect(x, y, 1.5, h);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 22);
  tex.needsUpdate = true;
  return tex;
}

export function createTerrainBumpTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 3200; i++) {
      const x = (i * 89) % 256;
      const y = (i * 167) % 256;
      const v = i % 3 === 0 ? 195 : i % 2 === 0 ? 130 : 68;
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, y, 2, 3);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 22);
  tex.needsUpdate = true;
  return tex;
}

export function createStuccoBumpTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#848484';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1800; i++) {
      const x = (i * 61) % 256;
      const y = (i * 149) % 256;
      const v = i % 2 === 0 ? 156 : 102;
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, y, 2, 2);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.needsUpdate = true;
  return tex;
}

export function createFoliageCanopyTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#6E8F43';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 900; i++) {
      const x = (i * 79) % 256;
      const y = (i * 131) % 256;
      const r = 4 + (i % 6);
      ctx.fillStyle =
        i % 3 === 0
          ? 'rgba(154, 184, 86, 0.52)'
          : i % 3 === 1
            ? 'rgba(56, 86, 36, 0.56)'
            : 'rgba(116, 146, 62, 0.48)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

export interface SharedLogisticsMaterials {
  fleetNavyPaint: THREE.MeshPhysicalMaterial;
  accentCrimsonPaint: THREE.MeshPhysicalMaterial;
  whitePaint: THREE.MeshStandardMaterial;
  slateMetal: THREE.MeshStandardMaterial;
  darkChassis: THREE.MeshStandardMaterial;
  charcoalRoof: THREE.MeshStandardMaterial;
  warmWood: THREE.MeshStandardMaterial;
  carSilver: THREE.MeshPhysicalMaterial;
  carDarkBlue: THREE.MeshPhysicalMaterial;
  tireRubber: THREE.MeshStandardMaterial;
  wheelRimBlue: THREE.MeshStandardMaterial;
  wheelRimChrome: THREE.MeshPhysicalMaterial;
  windshieldGlass: THREE.MeshPhysicalMaterial;
  curtainGlass: THREE.MeshPhysicalMaterial;
  headlightGlow: THREE.MeshStandardMaterial;
  taillightGlow: THREE.MeshStandardMaterial;
  headlightBeam: THREE.MeshBasicMaterial;
  lampBulbGlow: THREE.MeshStandardMaterial;
  lampPoolGlow: THREE.MeshBasicMaterial;
  windowGlow: THREE.MeshStandardMaterial;
  beaconGlow: THREE.MeshStandardMaterial;
  groundMat: THREE.MeshStandardMaterial;
  roadMat: THREE.MeshStandardMaterial;
  concrete: THREE.MeshStandardMaterial;
  wallLight: THREE.MeshStandardMaterial;
  safetyYellow: THREE.MeshStandardMaterial;
  rackOrange: THREE.MeshStandardMaterial;
  woodPallet: THREE.MeshStandardMaterial;
  cardboard: THREE.MeshStandardMaterial;
  statusReady: THREE.MeshStandardMaterial;
  statusPrep: THREE.MeshStandardMaterial;
  statusDelivered: THREE.MeshStandardMaterial;
  foliageLight: THREE.MeshStandardMaterial;
  foliageDark: THREE.MeshStandardMaterial;
  trunk: THREE.MeshStandardMaterial;
  water: THREE.MeshPhysicalMaterial;
  contactShadowMat: THREE.MeshBasicMaterial;
}

export function createSharedMaterials(
  maxAnisotropy: number,
  roadTex: THREE.Texture
): SharedLogisticsMaterials {
  const cardboardTex = createCardboardTexture();
  cardboardTex.anisotropy = maxAnisotropy;
  const radialGlowTex = createRadialGlowTexture();
  const beamTex = createHeadlightBeamTexture();
  const asphaltBumpTex = createAsphaltBumpTexture();
  asphaltBumpTex.anisotropy = maxAnisotropy;
  const woodSlatTex = createWoodSlatTexture();
  woodSlatTex.anisotropy = maxAnisotropy;
  const roofSeamTex = createStandingSeamRoofTexture();
  roofSeamTex.anisotropy = maxAnisotropy;
  const concretePaverTex = createConcretePaverTexture();
  concretePaverTex.anisotropy = maxAnisotropy;
  const contactShadowTex = createSoftContactShadowTexture();
  const meadowTex = createMeadowTerrainTexture();
  meadowTex.anisotropy = maxAnisotropy;
  const meadowBumpTex = createTerrainBumpTexture();
  meadowBumpTex.anisotropy = maxAnisotropy;
  const stuccoBumpTex = createStuccoBumpTexture();
  stuccoBumpTex.anisotropy = maxAnisotropy;
  const foliageTex = createFoliageCanopyTexture();
  foliageTex.anisotropy = maxAnisotropy;

  return {
    fleetNavyPaint: new THREE.MeshPhysicalMaterial({
      color: 0x13447c,
      roughness: 0.22,
      metalness: 0.26,
      clearcoat: 0.92,
      clearcoatRoughness: 0.14,
      reflectivity: 0.9,
    }),
    accentCrimsonPaint: new THREE.MeshPhysicalMaterial({
      color: 0xea580c,
      roughness: 0.34,
      metalness: 0.2,
      clearcoat: 0.58,
    }),
    whitePaint: new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.38,
      metalness: 0.08,
    }),
    slateMetal: new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.34,
      metalness: 0.7,
    }),
    darkChassis: new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.68,
      metalness: 0.34,
    }),
    charcoalRoof: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: roofSeamTex,
      bumpMap: roofSeamTex,
      bumpScale: 0.04,
      roughness: 0.72,
      metalness: 0.18,
    }),
    warmWood: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: woodSlatTex,
      bumpMap: woodSlatTex,
      bumpScale: 0.04,
      roughness: 0.68,
      metalness: 0.04,
    }),
    carSilver: new THREE.MeshPhysicalMaterial({
      color: 0xcbd5e1,
      roughness: 0.18,
      metalness: 0.72,
      clearcoat: 0.95,
      clearcoatRoughness: 0.1,
    }),
    carDarkBlue: new THREE.MeshPhysicalMaterial({
      color: 0x13447c,
      roughness: 0.18,
      metalness: 0.48,
      clearcoat: 0.95,
      clearcoatRoughness: 0.1,
    }),
    tireRubber: new THREE.MeshStandardMaterial({
      color: 0x141619,
      roughness: 0.9,
      metalness: 0.04,
    }),
    wheelRimBlue: new THREE.MeshStandardMaterial({
      color: 0x13447c,
      roughness: 0.26,
      metalness: 0.68,
    }),
    wheelRimChrome: new THREE.MeshPhysicalMaterial({
      color: 0xe2e8f0,
      roughness: 0.14,
      metalness: 0.92,
      clearcoat: 0.8,
    }),
    windshieldGlass: new THREE.MeshPhysicalMaterial({
      color: 0x0f172a,
      roughness: 0.08,
      metalness: 0.25,
      clearcoat: 1.0,
      ior: 1.52,
      reflectivity: 0.95,
      opacity: 0.88,
      transparent: true,
    }),
    curtainGlass: new THREE.MeshPhysicalMaterial({
      color: 0x93c5fd,
      roughness: 0.09,
      metalness: 0.22,
      clearcoat: 1.0,
      ior: 1.52,
      reflectivity: 0.95,
      opacity: 0.56,
      transparent: true,
    }),
    headlightGlow: new THREE.MeshStandardMaterial({
      color: 0xfef9c3,
      emissive: 0xfef08a,
      emissiveIntensity: 0.5,
      roughness: 0.15,
    }),
    taillightGlow: new THREE.MeshStandardMaterial({
      color: 0xfca5a5,
      emissive: 0xef4444,
      emissiveIntensity: 0.35,
      roughness: 0.2,
    }),
    headlightBeam: new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      map: beamTex,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    }),
    lampBulbGlow: new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xfde68a,
      emissiveIntensity: 0.15,
      roughness: 0.2,
    }),
    lampPoolGlow: new THREE.MeshBasicMaterial({
      color: 0xfde68a,
      map: radialGlowTex,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
    windowGlow: new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      emissive: 0xfbbf24,
      emissiveIntensity: 0.08,
      roughness: 0.16,
      metalness: 0.38,
    }),
    beaconGlow: new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.35,
      roughness: 0.2,
    }),
    groundMat: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: meadowTex,
      bumpMap: meadowBumpTex,
      bumpScale: 0.14,
      roughness: 0.94,
      metalness: 0.0,
    }),
    roadMat: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: roadTex,
      bumpMap: asphaltBumpTex,
      bumpScale: 0.055,
      roughness: 0.76,
      metalness: 0.06,
    }),
    concrete: new THREE.MeshStandardMaterial({
      color: 0xdbe0e6,
      map: concretePaverTex,
      bumpMap: stuccoBumpTex,
      bumpScale: 0.03,
      roughness: 0.84,
      metalness: 0.03,
    }),
    wallLight: new THREE.MeshStandardMaterial({
      color: 0xf4f6f9,
      bumpMap: stuccoBumpTex,
      bumpScale: 0.045,
      roughness: 0.72,
      metalness: 0.03,
    }),
    safetyYellow: new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.55,
    }),
    rackOrange: new THREE.MeshStandardMaterial({
      color: 0xea580c,
      roughness: 0.48,
      metalness: 0.25,
    }),
    woodPallet: new THREE.MeshStandardMaterial({
      color: 0xb08968,
      roughness: 0.85,
      metalness: 0.0,
    }),
    cardboard: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: cardboardTex,
      roughness: 0.82,
      metalness: 0.02,
    }),
    statusReady: new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      roughness: 0.35,
      metalness: 0.2,
    }),
    statusPrep: new THREE.MeshStandardMaterial({
      color: 0xd97706,
      roughness: 0.35,
      metalness: 0.2,
    }),
    statusDelivered: new THREE.MeshStandardMaterial({
      color: 0x16a34a,
      roughness: 0.35,
      metalness: 0.2,
    }),
    foliageLight: new THREE.MeshStandardMaterial({
      color: 0xa3c962,
      map: foliageTex,
      bumpMap: foliageTex,
      bumpScale: 0.08,
      roughness: 0.86,
      metalness: 0.0,
    }),
    foliageDark: new THREE.MeshStandardMaterial({
      color: 0x6c9340,
      map: foliageTex,
      bumpMap: foliageTex,
      bumpScale: 0.09,
      roughness: 0.88,
      metalness: 0.0,
    }),
    trunk: new THREE.MeshStandardMaterial({
      color: 0x5c4033,
      bumpMap: stuccoBumpTex,
      bumpScale: 0.08,
      roughness: 0.92,
      metalness: 0.0,
    }),
    water: new THREE.MeshPhysicalMaterial({
      color: 0x0ea5e9,
      roughness: 0.06,
      metalness: 0.14,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      ior: 1.33,
      reflectivity: 0.96,
    }),
    contactShadowMat: new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.85,
    }),
  };
}

/**
 * Builds the Foto-1 INFORMA Cilegon Center Mall delivery truck:
 * - White cab with #13447C upper aero fairing
 * - Full-wrap bedroom/dining/INFORMA container box on both left & right sides
 * - #13447C blue wheel hubs with chrome lug rings
 * - Feathered night headlight cones & taillights
 */
export function buildDeliveryTruck(
  mats: SharedLogisticsMaterials,
  variant: 'store-navy' | 'sewa-white' = 'store-navy',
  wrapTexRight?: THREE.Texture,
  wrapTexLeft?: THREE.Texture
): THREE.Group {
  const truck = new THREE.Group();
  const bodyRoot = new THREE.Group();
  truck.add(bodyRoot);

  // Soft Blender-style contact shadow disc directly beneath truck chassis
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.8, 6.4),
    mats.contactShadowMat
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.set(0, 0.028, -0.15);
  truck.add(contactShadow);

  // 1. Chassis frame + side underrun safety bars + fuel tank
  const chassis = new THREE.Mesh(
    new THREE.BoxGeometry(1.55, 0.22, 5.55),
    mats.darkChassis
  );
  chassis.position.set(0, 0.42, 0);
  chassis.castShadow = true;
  bodyRoot.add(chassis);

  const fuelTankGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.9, 12);
  fuelTankGeo.rotateX(Math.PI / 2);
  const fuelTank = new THREE.Mesh(fuelTankGeo, mats.wheelRimChrome);
  fuelTank.position.set(0.72, 0.36, 0.65);
  bodyRoot.add(fuelTank);

  const sideGuardGeo = new THREE.BoxGeometry(0.06, 0.12, 1.7);
  for (const sx of [-0.82, 0.82]) {
    const guard = new THREE.Mesh(sideGuardGeo, mats.slateMetal);
    guard.position.set(sx, 0.34, 0.45);
    bodyRoot.add(guard);
  }

  // 2. Cargo Box with multi-material UV faces matching Foto 1
  const boxGeo = new THREE.BoxGeometry(1.8, 1.76, 4.05);
  let cargoMaterials: THREE.Material | THREE.Material[];
  if (variant === 'store-navy' && wrapTexRight && wrapTexLeft) {
    const rightMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: wrapTexRight,
      roughness: 0.26,
      metalness: 0.1,
      clearcoat: 0.72,
      clearcoatRoughness: 0.15,
    });
    const leftMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: wrapTexLeft,
      roughness: 0.26,
      metalness: 0.1,
      clearcoat: 0.72,
      clearcoatRoughness: 0.15,
    });
    cargoMaterials = [
      rightMat, // +X
      leftMat, // -X
      mats.whitePaint, // +Y
      mats.darkChassis, // -Y
      mats.whitePaint, // +Z
      mats.fleetNavyPaint, // -Z rear door
    ];
  } else {
    cargoMaterials = mats.fleetNavyPaint;
  }

  const cargoBox = new THREE.Mesh(boxGeo, cargoMaterials);
  cargoBox.position.set(0, 1.4, -0.78);
  cargoBox.castShadow = true;
  cargoBox.receiveShadow = true;
  bodyRoot.add(cargoBox);

  // 3. Top trim cap (#13447C band)
  const roofCap = new THREE.Mesh(
    new THREE.BoxGeometry(1.84, 0.09, 4.1),
    variant === 'store-navy' ? mats.fleetNavyPaint : mats.whitePaint
  );
  roofCap.position.set(0, 2.31, -0.78);
  bodyRoot.add(roofCap);

  // 4. White Cab body (matching Foto 1!)
  const cab = new THREE.Mesh(
    new THREE.BoxGeometry(1.68, 1.32, 1.36),
    mats.whitePaint
  );
  cab.position.set(0, 1.15, 2.02);
  cab.castShadow = true;
  bodyRoot.add(cab);

  // 5. #13447C Upper Cab Aero Fairing + amber roof clearance beacons
  const aero = new THREE.Mesh(
    new THREE.BoxGeometry(1.64, 0.38, 0.96),
    mats.fleetNavyPaint
  );
  aero.position.set(0, 1.94, 1.82);
  aero.rotation.x = 0.28;
  bodyRoot.add(aero);

  const clearanceGeo = new THREE.BoxGeometry(0.14, 0.07, 0.08);
  for (const cx of [-0.45, 0, 0.45]) {
    const cl = new THREE.Mesh(clearanceGeo, mats.headlightGlow);
    cl.position.set(cx, 2.13, 2.18);
    bodyRoot.add(cl);
  }

  // 6. Windshield + side cab windows
  const windshield = new THREE.Mesh(
    new THREE.BoxGeometry(1.54, 0.56, 0.08),
    mats.windshieldGlass
  );
  windshield.position.set(0, 1.36, 2.68);
  bodyRoot.add(windshield);

  const sideWinGeo = new THREE.BoxGeometry(1.7, 0.44, 0.65);
  const sideWin = new THREE.Mesh(sideWinGeo, mats.windshieldGlass);
  sideWin.position.set(0, 1.36, 2.18);
  bodyRoot.add(sideWin);

  // Front #13447C grille stripe + bumper + chrome emblem
  const grille = new THREE.Mesh(
    new THREE.BoxGeometry(1.24, 0.24, 0.06),
    mats.fleetNavyPaint
  );
  grille.position.set(0, 0.88, 2.71);
  bodyRoot.add(grille);

  const bumper = new THREE.Mesh(
    new THREE.BoxGeometry(1.72, 0.26, 0.16),
    mats.slateMetal
  );
  bumper.position.set(0, 0.45, 2.72);
  bodyRoot.add(bumper);

  // 7. Twin headlights + Night feathered light beam cones
  const hlGeo = new THREE.BoxGeometry(0.24, 0.14, 0.06);
  const beamGeo = new THREE.ConeGeometry(0.55, 4.0, 14, 1, true);
  beamGeo.rotateX(-Math.PI / 2);

  for (const hx of [-0.56, 0.56]) {
    const hl = new THREE.Mesh(hlGeo, mats.headlightGlow);
    hl.position.set(hx, 0.72, 2.71);
    bodyRoot.add(hl);

    const beam = new THREE.Mesh(beamGeo, mats.headlightBeam);
    beam.position.set(hx, 0.56, 4.7);
    beam.rotation.x = 0.06;
    bodyRoot.add(beam);
  }

  // 8. Twin red taillights + rear rubber mudflaps
  const tlGeo = new THREE.BoxGeometry(0.22, 0.12, 0.06);
  const flapGeo = new THREE.BoxGeometry(0.32, 0.24, 0.04);
  for (const tx of [-0.62, 0.62]) {
    const tl = new THREE.Mesh(tlGeo, mats.taillightGlow);
    tl.position.set(tx, 0.54, -2.81);
    const flap = new THREE.Mesh(flapGeo, mats.tireRubber);
    flap.position.set(tx, 0.25, -2.42);
    bodyRoot.add(tl, flap);
  }

  // 9. Side mirrors
  const mirrorGeo = new THREE.BoxGeometry(0.08, 0.34, 0.12);
  const mirrorL = new THREE.Mesh(mirrorGeo, mats.darkChassis);
  mirrorL.position.set(-0.92, 1.35, 2.48);
  const mirrorR = new THREE.Mesh(mirrorGeo, mats.darkChassis);
  mirrorR.position.set(0.92, 1.35, 2.48);
  bodyRoot.add(mirrorL, mirrorR);

  // 10. Wheels with #13447C blue hubs & chrome outer rim ring (grouped per axle for Seedance spin!)
  const tireGeo = new THREE.CylinderGeometry(0.37, 0.37, 0.25, 16);
  tireGeo.rotateZ(Math.PI / 2);
  const chromeGeo = new THREE.CylinderGeometry(0.23, 0.23, 0.265, 14);
  chromeGeo.rotateZ(Math.PI / 2);
  const blueHubGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.28, 12);
  blueHubGeo.rotateZ(Math.PI / 2);

  const wheelPositions: [number, number][] = [
    [-0.84, 2.04],
    [0.84, 2.04],
    [-0.84, -0.58],
    [0.84, -0.58],
    [-0.84, -1.72],
    [0.84, -1.72],
  ];

  const wheels: THREE.Object3D[] = [];
  for (const [wx, wz] of wheelPositions) {
    const wheelGroup = new THREE.Group();
    wheelGroup.position.set(wx, 0.37, wz);
    const tire = new THREE.Mesh(tireGeo, mats.tireRubber);
    tire.castShadow = true;
    const chrome = new THREE.Mesh(chromeGeo, mats.wheelRimChrome);
    const blueHub = new THREE.Mesh(blueHubGeo, mats.wheelRimBlue);
    wheelGroup.add(tire, chrome, blueHub);
    truck.add(wheelGroup);
    wheels.push(wheelGroup);
  }

  truck.userData = { wheels, bodyRoot };
  return truck;
}

/**
 * Builds passing urban passenger cars / SUVs for the Jalan Raya & Perumahan cluster (Foto 3 & 5).
 */
export function buildCityCar(
  mats: SharedLogisticsMaterials,
  colorVariant: 'silver' | 'navy' | 'white' = 'silver'
): THREE.Group {
  const car = new THREE.Group();
  const bodyRoot = new THREE.Group();
  car.add(bodyRoot);

  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.9, 3.6),
    mats.contactShadowMat
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.set(0, 0.025, 0);
  car.add(contactShadow);

  const bodyMat =
    colorVariant === 'navy'
      ? mats.carDarkBlue
      : colorVariant === 'white'
        ? mats.whitePaint
        : mats.carSilver;

  const lower = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.5, 3.05), bodyMat);
  lower.position.set(0, 0.45, 0);
  lower.castShadow = true;
  bodyRoot.add(lower);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.46, 1.68), bodyMat);
  cabin.position.set(0, 0.92, -0.15);
  cabin.castShadow = true;
  bodyRoot.add(cabin);

  const glassBand = new THREE.Mesh(
    new THREE.BoxGeometry(1.25, 0.34, 1.72),
    mats.windshieldGlass
  );
  glassBand.position.set(0, 0.88, -0.15);
  bodyRoot.add(glassBand);

  const hlGeo = new THREE.BoxGeometry(0.22, 0.1, 0.05);
  for (const hx of [-0.46, 0.46]) {
    const hl = new THREE.Mesh(hlGeo, mats.headlightGlow);
    hl.position.set(hx, 0.48, 1.53);
    const tl = new THREE.Mesh(hlGeo, mats.taillightGlow);
    tl.position.set(hx, 0.48, -1.53);
    bodyRoot.add(hl, tl);
  }

  const tireGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.18, 12);
  tireGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.195, 10);
  rimGeo.rotateZ(Math.PI / 2);

  const wheels: THREE.Object3D[] = [];
  for (const [wx, wz] of [
    [-0.66, 0.94],
    [0.66, 0.94],
    [-0.66, -0.94],
    [0.66, -0.94],
  ]) {
    const wg = new THREE.Group();
    wg.position.set(wx, 0.24, wz);
    const w = new THREE.Mesh(tireGeo, mats.tireRubber);
    const r = new THREE.Mesh(rimGeo, mats.wheelRimChrome);
    wg.add(w, r);
    car.add(wg);
    wheels.push(wg);
  }

  car.userData = { wheels, bodyRoot };
  return car;
}

/**
 * Builds the iconic INFORMA upper architectural fascia + white cantilevered canopy +
 * gridded curtain glass with promotional furniture billboards (Foto 2 & Foto 4).
 */
export function buildInformaUpperCrown(
  mats: SharedLogisticsMaterials,
  width: number,
  depth: number,
  fasciaTex: THREE.Texture,
  billboardTex0: THREE.Texture,
  billboardTex1: THREE.Texture,
  facingAxis: 'z' | 'x' = 'z'
): THREE.Group {
  const crown = new THREE.Group();

  const fasciaMat = new THREE.MeshStandardMaterial({
    map: fasciaTex,
    roughness: 0.32,
    metalness: 0.12,
    emissive: 0x0b2545,
    emissiveIntensity: 0.22,
  });
  const bbMat0 = new THREE.MeshStandardMaterial({
    map: billboardTex0,
    roughness: 0.3,
    emissive: 0xfef3c7,
    emissiveIntensity: 0.22,
  });
  const bbMat1 = new THREE.MeshStandardMaterial({
    map: billboardTex1,
    roughness: 0.3,
    emissive: 0xfef3c7,
    emissiveIntensity: 0.22,
  });

  // 1. Gridded upper curtain-wall box
  const upperBox = new THREE.Mesh(
    new THREE.BoxGeometry(width, 2.35, depth),
    mats.curtainGlass
  );
  upperBox.position.y = 1.18;
  crown.add(upperBox);

  // Dark slate aluminum vertical mullions + horizontal transom bar
  const spanLen = facingAxis === 'z' ? width : depth;
  const frontOffset = (facingAxis === 'z' ? depth : width) / 2 + 0.04;
  const mulCount = Math.max(4, Math.floor(spanLen / 2.2));
  for (let i = 0; i <= mulCount; i++) {
    const t = -spanLen / 2 + (i / mulCount) * spanLen;
    const mul = new THREE.Mesh(
      new THREE.BoxGeometry(
        facingAxis === 'z' ? 0.1 : 0.1,
        2.35,
        facingAxis === 'z' ? 0.1 : 0.1
      ),
      mats.darkChassis
    );
    if (facingAxis === 'z') {
      mul.position.set(t, 1.18, frontOffset);
    } else {
      mul.position.set(frontOffset, 1.18, t);
    }
    crown.add(mul);
  }

  // Promotional sofa/lifestyle billboards behind upper glass (Foto 2 & Foto 4)
  const bb1 = new THREE.Mesh(new THREE.PlaneGeometry(spanLen * 0.34, 1.65), bbMat0);
  const bb2 = new THREE.Mesh(new THREE.PlaneGeometry(spanLen * 0.28, 1.65), bbMat1);
  if (facingAxis === 'z') {
    bb1.position.set(spanLen * 0.06, 1.15, frontOffset + 0.02);
    bb2.position.set(spanLen * 0.38, 1.15, frontOffset + 0.02);
  } else {
    bb1.rotation.y = Math.PI / 2;
    bb2.rotation.y = Math.PI / 2;
    bb1.position.set(frontOffset + 0.02, 1.15, -spanLen * 0.06);
    bb2.position.set(frontOffset + 0.02, 1.15, spanLen * 0.34);
  }
  crown.add(bb1, bb2);

  // 2. Cantilevered Crisp White Soffit Canopy (Foto 2 & Foto 4 overhang)
  const canopy = new THREE.Mesh(
    new THREE.BoxGeometry(
      facingAxis === 'z' ? width + 0.8 : width + 2.4,
      0.34,
      facingAxis === 'z' ? depth + 2.4 : depth + 0.8
    ),
    mats.whitePaint
  );
  canopy.position.set(
    facingAxis === 'x' ? 0.9 : 0,
    0.04,
    facingAxis === 'z' ? 0.9 : 0
  );
  canopy.castShadow = true;
  crown.add(canopy);

  // Thin #13447C canopy nose band
  const canopyBand = new THREE.Mesh(
    new THREE.BoxGeometry(
      facingAxis === 'z' ? width + 0.84 : width + 2.44,
      0.16,
      facingAxis === 'z' ? depth + 2.44 : depth + 0.84
    ),
    mats.fleetNavyPaint
  );
  canopyBand.position.set(
    facingAxis === 'x' ? 0.9 : 0,
    0.16,
    facingAxis === 'z' ? 0.9 : 0
  );
  crown.add(canopyBand);

  // 3. Top Sloped #13447C Mansard Fascia + Illuminated INFORMA Brand Sign
  const mansard = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.5, 1.75, depth + 0.5),
    mats.fleetNavyPaint
  );
  mansard.position.y = 3.1;
  mansard.castShadow = true;
  crown.add(mansard);

  const signPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(spanLen * 0.88, 1.35),
    fasciaMat
  );
  if (facingAxis === 'z') {
    signPlane.position.set(0, 3.12, depth / 2 + 0.28);
  } else {
    signPlane.rotation.y = Math.PI / 2;
    signPlane.position.set(width / 2 + 0.28, 3.12, 0);
  }
  crown.add(signPlane);

  return crown;
}

/**
 * Builds Zone 4 Flagship Terminal Building matching Foto 4 (INFORMA + INFORMA ELECTRONICS
 * Cilegon Center Mall showroom + dispatch terminal).
 */
export function buildInformaTerminalBuilding(
  mats: SharedLogisticsMaterials,
  fasciaTexMain: THREE.Texture,
  fasciaTexElec: THREE.Texture,
  bb0: THREE.Texture,
  bb1: THREE.Texture
): THREE.Group {
  const g = new THREE.Group();

  // Podium base & stone steps
  const podium = new THREE.Mesh(
    new THREE.BoxGeometry(15.6, 0.34, 8.6),
    mats.concrete
  );
  podium.position.y = 0.17;
  podium.receiveShadow = true;
  g.add(podium);

  const steps = new THREE.Mesh(
    new THREE.BoxGeometry(4.2, 0.18, 1.3),
    mats.concrete
  );
  steps.position.set(-4.2, 0.09, 4.9);
  g.add(steps);

  // Dark charcoal lower facade box (height 3.4m)
  const lower = new THREE.Mesh(
    new THREE.BoxGeometry(14.8, 3.3, 7.6),
    mats.darkChassis
  );
  lower.position.y = 1.98;
  lower.castShadow = true;
  lower.receiveShadow = true;
  g.add(lower);

  // Left Entrance Portal (INFORMA main store entrance)
  const doorGlow = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 2.35, 0.25),
    mats.windowGlow
  );
  doorGlow.position.set(-4.2, 1.55, 3.78);
  g.add(doorGlow);

  const leftPortalHeader = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 0.68),
    new THREE.MeshStandardMaterial({ map: fasciaTexMain, roughness: 0.3 })
  );
  leftPortalHeader.position.set(-4.2, 3.05, 3.84);
  g.add(leftPortalHeader);

  // Right Showcase Windows (INFORMA ELECTRONICS warm-lit display bays)
  for (const wx of [0.6, 4.5]) {
    const showcase = new THREE.Mesh(
      new THREE.BoxGeometry(3.3, 2.25, 0.24),
      mats.windowGlow
    );
    showcase.position.set(wx, 1.52, 3.78);
    g.add(showcase);
  }
  const elecHeader = new THREE.Mesh(
    new THREE.PlaneGeometry(4.8, 0.75),
    new THREE.MeshStandardMaterial({ map: fasciaTexElec, roughness: 0.3 })
  );
  elecHeader.position.set(2.5, 3.05, 3.84);
  g.add(elecHeader);

  // Upper INFORMA blue-glass crown + wide white cantilevered canopy
  const crown = buildInformaUpperCrown(
    mats,
    14.8,
    7.6,
    fasciaTexMain,
    bb0,
    bb1,
    'z'
  );
  crown.position.y = 3.62;
  g.add(crown);

  // Visible upper right INFORMA ELECTRONICS badge on canopy nose so it's readable from aerial view
  const canopyElecBadge = new THREE.Mesh(
    new THREE.PlaneGeometry(5.2, 0.88),
    new THREE.MeshStandardMaterial({
      map: fasciaTexElec,
      roughness: 0.3,
      emissive: 0x0b2545,
      emissiveIntensity: 0.18,
    })
  );
  canopyElecBadge.position.set(4.1, 4.18, 5.15);
  g.add(canopyElecBadge);

  return g;
}

/**
 * Builds a clean, flat multi-lane urban road ribbon + subtle concrete curb along a closed CatmullRomCurve3
 * with upward (0, 1, 0) normals and distortion-free lane UVs.
 */
export function buildRoadRibbonMesh(
  curve: THREE.CatmullRomCurve3,
  halfWidth: number,
  segments: number,
  roadMat: THREE.Material,
  curbMat: THREE.Material
): THREE.Group {
  const group = new THREE.Group();

  const buildStrip = (hw: number, yOffset: number, mat: THREE.Material) => {
    const positions: number[] = [];
    const normals: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    const totalLen = curve.getLength();
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const pt = curve.getPointAt(t % 1);
      const tan = curve.getTangentAt(t % 1).setY(0).normalize();
      const perpX = -tan.z;
      const perpZ = tan.x;

      const lx = pt.x + perpX * hw;
      const lz = pt.z + perpZ * hw;
      const rx = pt.x - perpX * hw;
      const rz = pt.z - perpZ * hw;

      positions.push(lx, yOffset, lz, rx, yOffset, rz);
      normals.push(0, 1, 0, 0, 1, 0);
      const vCoord = (t * totalLen) / 22;
      uvs.push(0, vCoord, 1, vCoord);

      if (i < segments) {
        const base = i * 2;
        indices.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);

    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    return mesh;
  };

  group.add(buildStrip(halfWidth + 0.65, 0.035, curbMat));
  group.add(buildStrip(halfWidth, 0.065, roadMat));
  return group;
}

/**
 * Builds a sleek 2-story modern Indonesian residential cluster home matching Foto 5:
 * - Crisp white stucco walls + warm wood vertical slat accent panel
 * - Steep asymmetric charcoal slate gable roof + white trim
 * - Cantilevered white concrete carport canopy + dark-framed illuminated windows
 */
export function buildClusterHouse(
  mats: SharedLogisticsMaterials,
  mirrorWoodSide = false
): THREE.Group {
  const house = new THREE.Group();

  // Main 2-story white stucco body
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(4.6, 4.1, 5.2),
    mats.wallLight
  );
  body.position.set(0, 2.05, 0);
  body.castShadow = true;
  body.receiveShadow = true;
  house.add(body);

  // Warm vertical wood slat panel on upper gable half (Foto 5 signature)
  const woodPanel = new THREE.Mesh(
    new THREE.BoxGeometry(2.15, 2.05, 0.14),
    mats.warmWood
  );
  woodPanel.position.set(mirrorWoodSide ? -1.1 : 1.1, 3.15, 2.61);
  house.add(woodPanel);

  // Asymmetric pitched charcoal slate roof + white gable peak
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-2.45, 0);
  roofShape.lineTo(0.45, 1.95);
  roofShape.lineTo(2.45, 0);
  roofShape.closePath();

  const gableGeo = new THREE.ExtrudeGeometry(roofShape, {
    depth: 5.5,
    bevelEnabled: false,
  });
  gableGeo.translate(0, 4.1, -2.75);
  const gableMesh = new THREE.Mesh(gableGeo, mats.wallLight);
  gableMesh.castShadow = true;
  house.add(gableMesh);

  // Charcoal roof slopes sitting just above gable
  const leftSlope = new THREE.Mesh(
    new THREE.BoxGeometry(3.6, 0.16, 5.85),
    mats.charcoalRoof
  );
  leftSlope.position.set(-1.1, 5.05, 0);
  leftSlope.rotation.z = 0.59;
  leftSlope.castShadow = true;

  const rightSlope = new THREE.Mesh(
    new THREE.BoxGeometry(2.9, 0.16, 5.85),
    mats.charcoalRoof
  );
  rightSlope.position.set(1.5, 4.98, 0);
  rightSlope.rotation.z = -0.77;
  rightSlope.castShadow = true;
  house.add(leftSlope, rightSlope);

  // Ground-floor white cantilevered carport canopy (Foto 5)
  const carport = new THREE.Mesh(
    new THREE.BoxGeometry(4.85, 0.22, 2.1),
    mats.whitePaint
  );
  carport.position.set(0, 2.25, 3.35);
  carport.castShadow = true;
  house.add(carport);

  // Dark bronze framed windows (glow warmly at night)
  const winUpper = new THREE.Mesh(
    new THREE.BoxGeometry(1.45, 1.1, 0.12),
    mats.windowGlow
  );
  winUpper.position.set(mirrorWoodSide ? 1.15 : -1.15, 3.18, 2.62);

  const winGround = new THREE.Mesh(
    new THREE.BoxGeometry(1.55, 1.55, 0.12),
    mats.windowGlow
  );
  winGround.position.set(mirrorWoodSide ? 1.05 : -1.05, 1.02, 2.62);

  const frontDoor = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 1.85, 0.14),
    mats.warmWood
  );
  frontDoor.position.set(mirrorWoodSide ? -1.1 : 1.1, 0.96, 2.61);

  house.add(winUpper, winGround, frontDoor);

  // Concrete driveway pad & front lawn accent
  const driveway = new THREE.Mesh(
    new THREE.BoxGeometry(4.6, 0.06, 2.3),
    mats.concrete
  );
  driveway.position.set(0, 0.03, 3.6);
  house.add(driveway);

  return house;
}

/**
 * Builds the Foto-3 orange-wood & dark-slate boulevard entrance pergola arching across avenues.
 */
export function buildBoulevardPergola(mats: SharedLogisticsMaterials): THREE.Group {
  const p = new THREE.Group();

  for (const px of [-3.6, 3.6]) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.55, 4.1, 0.65), mats.darkChassis);
    col.position.set(px, 2.05, 0);
    col.castShadow = true;
    p.add(col);
  }

  // Timber crossbeams matching Foto 3's signature entrance pergolas
  const mainBeam = new THREE.Mesh(
    new THREE.BoxGeometry(8.2, 0.34, 1.6),
    mats.fleetNavyPaint
  );
  mainBeam.position.set(0, 4.15, 0);
  p.add(mainBeam);

  for (let i = -3; i <= 3; i++) {
    const slat = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.28, 2.3),
      mats.rackOrange
    );
    slat.position.set(i * 1.05, 4.38, 0);
    p.add(slat);
  }

  return p;
}

/**
 * Builds a sleek urban commercial / city storefront block for Foto-3 city corridor.
 */
export function buildCityBlockBuilding(
  mats: SharedLogisticsMaterials,
  w: number,
  h: number,
  d: number,
  style: 'navy' | 'cream' | 'slate'
): THREE.Group {
  const b = new THREE.Group();
  const bodyMat =
    style === 'navy' ? mats.darkChassis : style === 'cream' ? mats.wallLight : mats.slateMetal;

  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bodyMat);
  body.position.y = h / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  b.add(body);

  const floors = Math.max(2, Math.floor(h / 1.45));
  for (let f = 0; f < floors; f++) {
    const fy = 0.85 + f * 1.35;
    if (fy > h - 0.5) break;
    const band = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.08, 0.5, d + 0.08),
      f === floors - 1 ? mats.fleetNavyPaint : mats.windowGlow
    );
    band.position.y = fy;
    b.add(band);
  }

  const parapet = new THREE.Mesh(
    new THREE.BoxGeometry(w + 0.2, 0.24, d + 0.2),
    mats.fleetNavyPaint
  );
  parapet.position.y = h + 0.12;
  b.add(parapet);

  return b;
}

/**
 * Builds a tropical palm tree matching Foto 3's avenue & park landscaping.
 */
export function buildPalmTree(
  mats: SharedLogisticsMaterials,
  scale = 1
): THREE.Group {
  const palm = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.19, 3.15, 8),
    mats.trunk
  );
  trunk.position.y = 1.57;
  trunk.castShadow = true;
  palm.add(trunk);

  const crownGroup = new THREE.Group();
  crownGroup.position.set(0, 3.12, 0);
  const frondGeo = new THREE.ConeGeometry(0.42, 1.75, 5);
  frondGeo.rotateX(Math.PI * 0.42);
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    const frond = new THREE.Mesh(
      frondGeo,
      i % 2 === 0 ? mats.foliageLight : mats.foliageDark
    );
    frond.position.set(Math.sin(angle) * 0.68, 0, Math.cos(angle) * 0.68);
    frond.rotation.y = angle;
    crownGroup.add(frond);
  }
  palm.add(crownGroup);

  palm.userData = { crownGroup };
  palm.scale.setScalar(scale);
  return palm;
}

/**
 * Builds a composite street lamp with cantilevered arm, glowing bulb, and ground light pool.
 */
export function buildStreetLamp(mats: SharedLogisticsMaterials): THREE.Group {
  const lamp = new THREE.Group();

  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.18, 0.35, 8),
    mats.slateMetal
  );
  base.position.y = 0.175;
  lamp.add(base);

  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.08, 4.4, 8),
    mats.slateMetal
  );
  pole.position.y = 2.35;
  pole.castShadow = true;
  lamp.add(pole);

  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.08, 0.1), mats.slateMetal);
  arm.position.set(0.38, 4.5, 0);
  lamp.add(arm);

  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 10, 8),
    mats.lampBulbGlow
  );
  bulb.position.set(0.75, 4.38, 0);
  lamp.add(bulb);

  const pool = new THREE.Mesh(
    new THREE.CircleGeometry(3.8, 24),
    mats.lampPoolGlow
  );
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(0.75, 0.08, 0);
  lamp.add(pool);

  return lamp;
}

/**
 * Builds a composite multi-tier warehouse pallet rack with pallets and status-colored koli boxes.
 */
export function buildWarehouseRack(
  mats: SharedLogisticsMaterials,
  bays = 3,
  levels = 3,
  statusKind: 'persiapan' | 'siap_kirim' | 'diterima' = 'siap_kirim'
): THREE.Group {
  const rack = new THREE.Group();
  const bayW = 1.85;
  const depth = 1.25;
  const levelH = 1.35;
  const totalW = bays * bayW;

  const postGeo = new THREE.BoxGeometry(0.1, levels * levelH + 0.3, 0.1);
  const beamGeo = new THREE.BoxGeometry(totalW, 0.09, 0.08);
  const palletGeo = new THREE.BoxGeometry(1.45, 0.11, 1.05);
  const boxGeo = new THREE.BoxGeometry(0.58, 0.52, 0.56);

  for (let b = 0; b <= bays; b++) {
    const x = -totalW / 2 + b * bayW;
    for (const z of [-depth / 2, depth / 2]) {
      const post = new THREE.Mesh(postGeo, mats.rackOrange);
      post.position.set(x, (levels * levelH + 0.3) / 2, z);
      post.castShadow = true;
      rack.add(post);
    }
  }

  const tagMat =
    statusKind === 'diterima'
      ? mats.statusDelivered
      : statusKind === 'siap_kirim'
        ? mats.statusReady
        : mats.statusPrep;

  for (let l = 0; l < levels; l++) {
    const y = 0.25 + l * levelH;
    for (const z of [-depth / 2, depth / 2]) {
      const beam = new THREE.Mesh(beamGeo, mats.rackOrange);
      beam.position.set(0, y, z);
      rack.add(beam);
    }

    for (let b = 0; b < bays; b++) {
      const bx = -totalW / 2 + (b + 0.5) * bayW;
      const pallet = new THREE.Mesh(palletGeo, mats.woodPallet);
      pallet.position.set(bx, y + 0.09, 0);
      rack.add(pallet);

      for (const ox of [-0.34, 0.34]) {
        const koli = new THREE.Mesh(boxGeo, mats.cardboard);
        koli.position.set(bx + ox, y + 0.4, 0);
        koli.castShadow = true;
        rack.add(koli);

        const label = new THREE.Mesh(
          new THREE.BoxGeometry(0.24, 0.14, 0.02),
          tagMat
        );
        label.position.set(bx + ox, y + 0.46, 0.29);
        rack.add(label);
      }
    }
  }

  return rack;
}

/**
 * Builds a composite forklift matching the #13447C store fleet with animated fork carriage & carried koli.
 */
export function buildForklift(mats: SharedLogisticsMaterials): THREE.Group {
  const fl = new THREE.Group();

  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.6, 2.3),
    mats.contactShadowMat
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.set(0, 0.02, 0.15);
  fl.add(contactShadow);

  const body = new THREE.Mesh(
    new THREE.BoxGeometry(1.0, 0.85, 1.55),
    mats.fleetNavyPaint
  );
  body.position.set(0, 0.56, 0);
  body.castShadow = true;
  fl.add(body);

  const cage = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.85, 1.0), mats.darkChassis);
  cage.position.set(0, 1.4, -0.15);
  fl.add(cage);

  const beacon = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.08, 0.14, 8),
    mats.beaconGlow
  );
  beacon.position.set(0, 1.9, -0.15);
  fl.add(beacon);

  const mast = new THREE.Mesh(new THREE.BoxGeometry(0.75, 2.1, 0.12), mats.slateMetal);
  mast.position.set(0, 1.2, 0.88);
  fl.add(mast);

  // Moving fork carriage + pallet & koli box for Seedance lifting choreography
  const forkCarriage = new THREE.Group();
  forkCarriage.position.set(0, 0.26, 1.32);

  const fork = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.06, 0.85), mats.slateMetal);
  forkCarriage.add(fork);

  const carriedPallet = new THREE.Mesh(
    new THREE.BoxGeometry(0.88, 0.08, 0.78),
    mats.woodPallet
  );
  carriedPallet.position.set(0, 0.08, 0.05);
  forkCarriage.add(carriedPallet);

  const carriedBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.62, 0.52, 0.58),
    mats.cardboard
  );
  carriedBox.position.set(0, 0.38, 0.05);
  carriedBox.castShadow = true;
  forkCarriage.add(carriedBox);

  fl.add(forkCarriage);

  const wheelGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.18, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  for (const [wx, wz] of [
    [-0.52, 0.5],
    [0.52, 0.5],
    [-0.52, -0.55],
    [0.52, -0.55],
  ]) {
    const w = new THREE.Mesh(wheelGeo, mats.tireRubber);
    w.position.set(wx, 0.22, wz);
    fl.add(w);
  }

  fl.userData = { forkCarriage };
  return fl;
}

/**
 * Builds an organic botanical shade tree with flared trunk, secondary branches,
 * layered textured canopy clusters, and ground contact shadow (Blender/Higgsfield look).
 */
export function buildTree(
  mats: SharedLogisticsMaterials,
  scale = 1
): THREE.Group {
  const g = new THREE.Group();

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(3.4, 3.4),
    mats.contactShadowMat
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  g.add(shadow);

  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.26, 1.55, 8),
    mats.trunk
  );
  trunk.position.y = 0.78;
  trunk.castShadow = true;
  g.add(trunk);

  const branchGeo = new THREE.CylinderGeometry(0.06, 0.11, 0.95, 6);
  for (const [bx, bz, rx, rz] of [
    [0.24, 0.08, 0.18, -0.52],
    [-0.22, -0.14, -0.22, 0.48],
    [0.04, 0.24, 0.46, 0.12],
  ]) {
    const branch = new THREE.Mesh(branchGeo, mats.trunk);
    branch.position.set(bx, 1.55, bz);
    branch.rotation.set(rx, 0, rz);
    branch.castShadow = true;
    g.add(branch);
  }

  const canopyClusters: Array<[number, number, number, number, boolean]> = [
    [0, 2.35, 0, 1.05, false],
    [0.62, 2.08, 0.34, 0.78, true],
    [-0.58, 2.12, -0.28, 0.82, false],
    [0.18, 2.82, -0.25, 0.74, true],
    [-0.25, 2.52, 0.56, 0.72, false],
    [0.42, 2.58, 0.42, 0.65, true],
  ];

  const canopyGroup = new THREE.Group();
  for (const [cx, cy, cz, r, isLight] of canopyClusters) {
    const puff = new THREE.Mesh(
      new THREE.IcosahedronGeometry(r, 1),
      isLight ? mats.foliageLight : mats.foliageDark
    );
    puff.position.set(cx, cy, cz);
    puff.scale.set(1.15, 0.86, 1.1);
    puff.castShadow = true;
    puff.receiveShadow = true;
    canopyGroup.add(puff);
  }
  g.add(canopyGroup);

  g.userData = { canopyGroup };
  g.scale.setScalar(scale);
  return g;
}

/**
 * Builds organic roadside botanical shrubs/hedges to soften concrete curbs and lawn hills.
 */
export function buildRoadsideShrub(
  mats: SharedLogisticsMaterials,
  scale = 1
): THREE.Group {
  const shrub = new THREE.Group();
  const puffs: Array<[number, number, number, number, boolean]> = [
    [0, 0.34, 0, 0.44, false],
    [0.34, 0.26, 0.16, 0.32, true],
    [-0.32, 0.28, -0.14, 0.34, true],
  ];
  for (const [x, y, z, r, light] of puffs) {
    const m = new THREE.Mesh(
      new THREE.IcosahedronGeometry(r, 1),
      light ? mats.foliageLight : mats.foliageDark
    );
    m.position.set(x, y, z);
    m.scale.set(1.2, 0.82, 1.15);
    m.castShadow = true;
    shrub.add(m);
  }
  shrub.scale.setScalar(scale);
  return shrub;
}

/**
 * Builds a distant misty Banten mountain ridge ring around the horizon (Foto 3 atmosphere).
 */
export function buildDistantMountainRidge(): THREE.Mesh {
  const radialSegs = 96;
  const ringSegs = 4;
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const baseColor = new THREE.Color(0x526b4a);
  const midColor = new THREE.Color(0x63786a);
  const peakColor = new THREE.Color(0x889cab);
  const tmpColor = new THREE.Color();

  for (let r = 0; r <= ringSegs; r++) {
    const ringT = r / ringSegs;
    for (let s = 0; s <= radialSegs; s++) {
      const theta = (s / radialSegs) * Math.PI * 2;
      const radius = 88 + ringT * 52;

      const wave =
        Math.sin(theta * 5 + 0.4) * 5.2 +
        Math.cos(theta * 9 - 0.8) * 3.4 +
        Math.sin(theta * 15 + 1.7) * 1.9 +
        Math.cos(theta * 23) * 0.9;

      const profile = Math.sin(ringT * Math.PI);
      const y =
        r === 0 || r === ringSegs
          ? -0.8
          : Math.max(1.2, profile * (14.5 + wave));

      positions.push(Math.cos(theta) * radius, y, Math.sin(theta) * radius);

      const hNorm = THREE.MathUtils.clamp(y / 22, 0, 1);
      if (hNorm < 0.45) {
        tmpColor.copy(baseColor).lerp(midColor, hNorm / 0.45);
      } else {
        tmpColor.copy(midColor).lerp(peakColor, (hNorm - 0.45) / 0.55);
      }
      colors.push(tmpColor.r, tmpColor.g, tmpColor.b);
    }
  }

  const rowLen = radialSegs + 1;
  for (let r = 0; r < ringSegs; r++) {
    for (let s = 0; s < radialSegs; s++) {
      const a = r * rowLen + s;
      const b = a + rowLen;
      indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.96,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return mesh;
}
