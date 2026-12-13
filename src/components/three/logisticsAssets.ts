import * as THREE from 'three';

export function createTruckLiveryTexture(
  label = 'ST CILEGON',
  sublabel = 'DELIVERY ORDER',
  bgColor = '#13447C',
  textColor = '#FFFFFF'
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, 512, 192);

    // Subtle crisp cyan-blue logistics accent stripe
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(0, 148, 512, 8);

    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(0, 160, 512, 32);

    ctx.fillStyle = textColor;
    ctx.font = 'bold 54px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 38, 80);

    ctx.fillStyle = 'rgba(224,242,254,0.9)';
    ctx.font = '600 22px "JetBrains Mono", monospace';
    ctx.fillText(sublabel, 40, 124);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createRoadStripeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#94A3B8';
    ctx.fillRect(0, 0, 256, 256);

    // Subtle asphalt grain
    ctx.fillStyle = 'rgba(15,23,42,0.12)';
    for (let i = 0; i < 420; i++) {
      const x = (i * 73) % 256;
      const y = (i * 137) % 256;
      ctx.fillRect(x, y, 2, 2);
    }

    // Center dashed lane line
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(122, 18, 12, 86);
    ctx.fillRect(122, 146, 12, 86);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 14);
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
    // Cone UV runs vertically from tip (y=0 in canvas top/bottom) along length.
    // Smooth gradient from bright emitter to soft transparent fade at far distance.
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

export interface SharedLogisticsMaterials {
  fleetNavyPaint: THREE.MeshPhysicalMaterial;
  accentCrimsonPaint: THREE.MeshPhysicalMaterial;
  whitePaint: THREE.MeshStandardMaterial;
  slateMetal: THREE.MeshStandardMaterial;
  darkChassis: THREE.MeshStandardMaterial;
  tireRubber: THREE.MeshStandardMaterial;
  wheelRim: THREE.MeshStandardMaterial;
  windshieldGlass: THREE.MeshPhysicalMaterial;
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
}

export function createSharedMaterials(
  maxAnisotropy: number,
  roadTex: THREE.Texture
): SharedLogisticsMaterials {
  const cardboardTex = createCardboardTexture();
  cardboardTex.anisotropy = maxAnisotropy;
  const radialGlowTex = createRadialGlowTexture();
  const beamTex = createHeadlightBeamTexture();

  return {
    fleetNavyPaint: new THREE.MeshPhysicalMaterial({
      color: 0x13447c,
      roughness: 0.26,
      metalness: 0.22,
      clearcoat: 0.85,
      clearcoatRoughness: 0.16,
    }),
    accentCrimsonPaint: new THREE.MeshPhysicalMaterial({
      color: 0x1d4ed8,
      roughness: 0.34,
      metalness: 0.25,
      clearcoat: 0.6,
      clearcoatRoughness: 0.22,
    }),
    whitePaint: new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.48,
      metalness: 0.08,
    }),
    slateMetal: new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.36,
      metalness: 0.72,
    }),
    darkChassis: new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.72,
      metalness: 0.35,
    }),
    tireRubber: new THREE.MeshStandardMaterial({
      color: 0x171717,
      roughness: 0.9,
      metalness: 0.04,
    }),
    wheelRim: new THREE.MeshStandardMaterial({
      color: 0xd1d5db,
      roughness: 0.22,
      metalness: 0.88,
    }),
    windshieldGlass: new THREE.MeshPhysicalMaterial({
      color: 0x0f172a,
      roughness: 0.1,
      metalness: 0.24,
      clearcoat: 1.0,
      opacity: 0.88,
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
      emissiveIntensity: 0.05,
      roughness: 0.18,
      metalness: 0.35,
    }),
    beaconGlow: new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.3,
      roughness: 0.2,
    }),
    groundMat: new THREE.MeshStandardMaterial({
      color: 0xe6eae5,
      roughness: 0.94,
      metalness: 0.0,
    }),
    roadMat: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: roadTex,
      roughness: 0.82,
      metalness: 0.04,
    }),
    concrete: new THREE.MeshStandardMaterial({
      color: 0xdbe0e6,
      roughness: 0.86,
      metalness: 0.03,
    }),
    wallLight: new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 0.72,
      metalness: 0.04,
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
      color: 0x7cb342,
      roughness: 0.82,
      metalness: 0.0,
    }),
    foliageDark: new THREE.MeshStandardMaterial({
      color: 0x558b2f,
      roughness: 0.85,
      metalness: 0.0,
    }),
    trunk: new THREE.MeshStandardMaterial({
      color: 0x795548,
      roughness: 0.9,
      metalness: 0.0,
    }),
    water: new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      roughness: 0.14,
      metalness: 0.12,
      clearcoat: 0.95,
    }),
  };
}

/**
 * Builds a composite 12-part delivery truck pivoted at bottom-center (y = 0)
 * using corporate navy #13447C fleet livery + headlight beams & taillights.
 */
export function buildDeliveryTruck(
  mats: SharedLogisticsMaterials,
  variant: 'store-navy' | 'sewa-white' = 'store-navy',
  liveryTex?: THREE.Texture
): THREE.Group {
  const truck = new THREE.Group();

  // 1. Chassis frame
  const chassisGeo = new THREE.BoxGeometry(1.55, 0.22, 5.4);
  const chassis = new THREE.Mesh(chassisGeo, mats.darkChassis);
  chassis.position.set(0, 0.42, 0);
  chassis.castShadow = true;
  truck.add(chassis);

  // 2. Cargo Box (primary silhouette)
  const boxMat =
    variant === 'store-navy'
      ? liveryTex
        ? new THREE.MeshPhysicalMaterial({
            color: 0xffffff,
            map: liveryTex,
            roughness: 0.32,
            metalness: 0.18,
            clearcoat: 0.65,
            clearcoatRoughness: 0.18,
          })
        : mats.fleetNavyPaint
      : mats.whitePaint;

  const boxGeo = new THREE.BoxGeometry(1.78, 1.72, 3.85);
  const cargoBox = new THREE.Mesh(boxGeo, boxMat);
  cargoBox.position.set(0, 1.38, -0.72);
  cargoBox.castShadow = true;
  cargoBox.receiveShadow = true;
  truck.add(cargoBox);

  // 3. Cargo roof cap
  const roofGeo = new THREE.BoxGeometry(1.82, 0.08, 3.9);
  const roofCap = new THREE.Mesh(
    roofGeo,
    variant === 'store-navy' ? mats.whitePaint : mats.fleetNavyPaint
  );
  roofCap.position.set(0, 2.26, -0.72);
  truck.add(roofCap);

  // 4. Cab body (#13447C for Store fleet)
  const cabMat = variant === 'store-navy' ? mats.fleetNavyPaint : mats.whitePaint;
  const cabGeo = new THREE.BoxGeometry(1.66, 1.32, 1.35);
  const cab = new THREE.Mesh(cabGeo, cabMat);
  cab.position.set(0, 1.15, 1.98);
  cab.castShadow = true;
  truck.add(cab);

  // 5. Cab upper aero visor
  const aeroGeo = new THREE.BoxGeometry(1.62, 0.32, 0.9);
  const aero = new THREE.Mesh(aeroGeo, cabMat);
  aero.position.set(0, 1.92, 1.78);
  aero.rotation.x = 0.22;
  truck.add(aero);

  // 6. Windshield glass
  const glassGeo = new THREE.BoxGeometry(1.52, 0.56, 0.08);
  const windshield = new THREE.Mesh(glassGeo, mats.windshieldGlass);
  windshield.position.set(0, 1.36, 2.64);
  truck.add(windshield);

  // 7. Front bumper + grille
  const bumperGeo = new THREE.BoxGeometry(1.7, 0.28, 0.16);
  const bumper = new THREE.Mesh(bumperGeo, mats.slateMetal);
  bumper.position.set(0, 0.45, 2.68);
  truck.add(bumper);

  // 8. Twin headlights + Night feathered light beam cones
  const hlGeo = new THREE.BoxGeometry(0.24, 0.14, 0.06);
  const beamGeo = new THREE.ConeGeometry(0.55, 4.0, 14, 1, true);
  beamGeo.rotateX(-Math.PI / 2);

  for (const hx of [-0.56, 0.56]) {
    const hl = new THREE.Mesh(hlGeo, mats.headlightGlow);
    hl.position.set(hx, 0.72, 2.67);
    truck.add(hl);

    const beam = new THREE.Mesh(beamGeo, mats.headlightBeam);
    beam.position.set(hx, 0.56, 4.65);
    beam.rotation.x = 0.06;
    truck.add(beam);
  }

  // 9. Twin red taillights
  const tlGeo = new THREE.BoxGeometry(0.22, 0.12, 0.06);
  for (const tx of [-0.62, 0.62]) {
    const tl = new THREE.Mesh(tlGeo, mats.taillightGlow);
    tl.position.set(tx, 0.54, -2.66);
    truck.add(tl);
  }

  // 10. Side mirrors
  const mirrorGeo = new THREE.BoxGeometry(0.08, 0.32, 0.12);
  const mirrorL = new THREE.Mesh(mirrorGeo, mats.darkChassis);
  mirrorL.position.set(-0.9, 1.35, 2.45);
  const mirrorR = new THREE.Mesh(mirrorGeo, mats.darkChassis);
  mirrorR.position.set(0.9, 1.35, 2.45);
  truck.add(mirrorL, mirrorR);

  // 11. 6 Wheels with metallic rims (bottom flush at y = 0)
  const tireGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.24, 16);
  tireGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.26, 12);
  rimGeo.rotateZ(Math.PI / 2);

  const wheelPositions: [number, number][] = [
    [-0.82, 2.02],
    [0.82, 2.02],
    [-0.82, -0.55],
    [0.82, -0.55],
    [-0.82, -1.65],
    [0.82, -1.65],
  ];

  for (const [wx, wz] of wheelPositions) {
    const tire = new THREE.Mesh(tireGeo, mats.tireRubber);
    tire.position.set(wx, 0.36, wz);
    tire.castShadow = true;
    const rim = new THREE.Mesh(rimGeo, mats.wheelRim);
    rim.position.set(wx, 0.36, wz);
    truck.add(tire, rim);
  }

  return truck;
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
    new THREE.CircleGeometry(3.6, 24),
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
 * Builds a composite 6-part forklift matching the #13447C store fleet vibe.
 */
export function buildForklift(mats: SharedLogisticsMaterials): THREE.Group {
  const fl = new THREE.Group();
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

  const mast = new THREE.Mesh(new THREE.BoxGeometry(0.75, 2.0, 0.12), mats.slateMetal);
  mast.position.set(0, 1.15, 0.88);
  fl.add(mast);

  const fork = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.06, 0.85), mats.slateMetal);
  fork.position.set(0, 0.25, 1.32);
  fl.add(fork);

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
  return fl;
}

/**
 * Builds a composite 4-part isometric tree pivoted at bottom-center.
 */
export function buildTree(
  mats: SharedLogisticsMaterials,
  scale = 1
): THREE.Group {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.2, 1.0, 8),
    mats.trunk
  );
  trunk.position.y = 0.5;
  trunk.castShadow = true;
  g.add(trunk);

  const c1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.78, 1), mats.foliageDark);
  c1.position.set(0, 1.45, 0);
  c1.castShadow = true;
  g.add(c1);

  const c2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.56, 1), mats.foliageLight);
  c2.position.set(0.28, 1.75, 0.18);
  g.add(c2);

  g.scale.setScalar(scale);
  return g;
}

/**
 * Builds the gantry crane with corporate #13447C girders and glowing beacon light.
 */
export function buildGantryCrane(mats: SharedLogisticsMaterials): THREE.Group {
  const crane = new THREE.Group();
  const legGeo = new THREE.BoxGeometry(0.45, 7.2, 0.45);
  const legPositions: [number, number][] = [
    [-5.2, -3.5],
    [-5.2, 3.5],
    [5.2, -3.5],
    [5.2, 3.5],
  ];
  for (const [lx, lz] of legPositions) {
    const leg = new THREE.Mesh(legGeo, mats.fleetNavyPaint);
    leg.position.set(lx, 3.6, lz);
    leg.castShadow = true;
    crane.add(leg);
  }

  for (const gz of [-1.2, 1.2]) {
    const girder = new THREE.Mesh(
      new THREE.BoxGeometry(16.5, 0.65, 0.55),
      mats.fleetNavyPaint
    );
    girder.position.set(0, 7.3, gz);
    girder.castShadow = true;
    crane.add(girder);
  }

  for (const bx of [-5.2, 5.2]) {
    const sideBeam = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.55, 7.6),
      mats.fleetNavyPaint
    );
    sideBeam.position.set(bx, 7.0, 0);
    crane.add(sideBeam);
  }

  const craneBeacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 10, 8),
    mats.beaconGlow
  );
  craneBeacon.position.set(5.2, 7.65, 3.5);
  crane.add(craneBeacon);

  const trolley = new THREE.Group();
  const trolleyCar = new THREE.Mesh(
    new THREE.BoxGeometry(1.8, 0.45, 2.8),
    mats.slateMetal
  );
  trolleyCar.position.set(0, 7.75, 0);
  trolley.add(trolleyCar);

  const cableGeo = new THREE.CylinderGeometry(0.04, 0.04, 2.6, 6);
  for (const [cx, cz] of [
    [-0.7, -0.7],
    [0.7, -0.7],
    [-0.7, 0.7],
    [0.7, 0.7],
  ]) {
    const cable = new THREE.Mesh(cableGeo, mats.darkChassis);
    cable.position.set(cx, 6.3, cz);
    trolley.add(cable);
  }

  const container = new THREE.Mesh(
    new THREE.BoxGeometry(4.2, 1.7, 1.8),
    mats.fleetNavyPaint
  );
  container.position.set(0, 4.3, 0);
  container.castShadow = true;
  trolley.add(container);

  trolley.name = 'craneTrolley';
  crane.add(trolley);

  return crane;
}

/**
 * Builds a sleek multi-story store / customer building with night-illuminated window bands.
 */
export function buildModernStoreBuilding(
  mats: SharedLogisticsMaterials,
  width: number,
  height: number,
  depth: number,
  accentStyle: 'navy-tower' | 'cream-store' | 'glass-hub'
): THREE.Group {
  const b = new THREE.Group();

  const bodyMat =
    accentStyle === 'navy-tower'
      ? mats.darkChassis
      : accentStyle === 'cream-store'
        ? mats.wallLight
        : mats.slateMetal;

  const body = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), bodyMat);
  body.position.y = height / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  b.add(body);

  const floors = Math.max(2, Math.floor(height / 1.5));
  for (let f = 0; f < floors; f++) {
    const fy = 0.85 + f * 1.4;
    if (fy > height - 0.6) break;
    const band = new THREE.Mesh(
      new THREE.BoxGeometry(width + 0.08, 0.55, depth + 0.08),
      f === floors - 1 ? mats.fleetNavyPaint : mats.windowGlow
    );
    band.position.y = fy;
    b.add(band);
  }

  const parapet = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.2, 0.26, depth + 0.2),
    mats.fleetNavyPaint
  );
  parapet.position.y = height + 0.13;
  b.add(parapet);

  const rooftopUnit = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.4, 0.5, depth * 0.4),
    mats.whitePaint
  );
  rooftopUnit.position.set(0, height + 0.5, 0);
  b.add(rooftopUnit);

  const roofBeacon = new THREE.Mesh(
    new THREE.BoxGeometry(0.35, 0.18, 0.35),
    mats.beaconGlow
  );
  roofBeacon.position.set(0, height + 0.84, 0);
  b.add(roofBeacon);

  return b;
}
