import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  Building2,
  ChevronDown,
  ChevronUp,
  Compass,
  FolderOpen,
  Home,
  LogOut,
  Minus,
  Moon,
  Plus,
  RefreshCw,
  RotateCcw,
  Sun,
  SunMoon,
  Truck,
  Warehouse,
} from 'lucide-react';
import type {
  DashboardStats,
  DeliveryOrder,
  LightingMode,
  Scene3DId,
} from '../../types/delivery';
import {
  buildBoulevardPergola,
  buildCityBlockBuilding,
  buildCityCar,
  buildClusterHouse,
  buildDeliveryTruck,
  buildDistantMountainRidge,
  buildForklift,
  buildInformaTerminalBuilding,
  buildInformaUpperCrown,
  buildPalmTree,
  buildRoadRibbonMesh,
  buildRoadsideShrub,
  buildStreetLamp,
  buildTree,
  buildWarehouseRack,
  createInformaBillboardTexture,
  createInformaContainerWrapTexture,
  createInformaFasciaTexture,
  createRoadStripeTexture,
  createSharedMaterials,
} from './logisticsAssets';

interface LogisticsWorld3DProps {
  orders: DeliveryOrder[];
  stats: DashboardStats;
  activeScene: Scene3DId;
  syncSource?: 'google-sheets-live' | 'sheet-snapshot';
  activeSheetTitle?: string;
  activeTabTitle?: string;
  activePeriodLabel?: string;
  userEmail?: string | null;
  loadingSheet?: boolean;
  sheetError?: string | null;
  onRetrySheet?: () => void;
  onOpenDrivePicker?: () => void;
  onSignOut?: () => void;
  onSelectScene: (scene: Scene3DId) => void;
  onOpenDashboard: (
    tab?: 'overview' | 'map' | 'logbook' | 'recap' | 'whatsapp' | 'team',
    stageFilter?: string
  ) => void;
  onSelectOrderFrom3D: (order: DeliveryOrder) => void;
}

interface CameraPreset {
  id: Scene3DId;
  label: string;
  shortLabel: string;
  stageKey: 'siap_kirim' | 'persiapan' | 'dalam_pengiriman' | 'diterima';
  pos: [number, number, number];
  target: [number, number, number];
  roofLift: number;
}

const SCENE_PRESETS: CameraPreset[] = [
  {
    id: 1,
    label: 'Loading Store · Informa Cilegon',
    shortLabel: '01 Loading',
    stageKey: 'siap_kirim',
    pos: [-2, 16, 28],
    target: [-23, 2.2, 6],
    roofLift: 0,
  },
  {
    id: 2,
    label: 'Gudang & Rak Koli Store',
    shortLabel: '02 Gudang',
    stageKey: 'persiapan',
    pos: [-7, 13.5, 20],
    target: [-28, 2.2, 6],
    roofLift: 1,
  },
  {
    id: 3,
    label: 'Jalan Raya Lintas Kota Banten',
    shortLabel: '03 Jalan Raya',
    stageKey: 'dalam_pengiriman',
    pos: [2, 24, 32],
    target: [2, 1.0, 2],
    roofLift: 0,
  },
  {
    id: 4,
    label: 'Gedung Terminal · Informa Hub',
    shortLabel: '04 Terminal',
    stageKey: 'siap_kirim',
    pos: [41, 17, 12],
    target: [25, 3.0, -12],
    roofLift: 0,
  },
  {
    id: 5,
    label: 'Perumahan Customer Cluster',
    shortLabel: '05 Customer',
    stageKey: 'diterima',
    pos: [41, 15, 36],
    target: [23, 2.5, 18],
    roofLift: 0,
  },
];

const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();

const _dayBg = new THREE.Color(0xdde8ef);
const _nightBg = new THREE.Color(0x050b16);
const _dayGround = new THREE.Color(0xffffff);
const _nightGround = new THREE.Color(0x1f2b22);
const _dayConcrete = new THREE.Color(0xdbe0e6);
const _nightConcrete = new THREE.Color(0x0f172a);
const _dayRoadTint = new THREE.Color(0xffffff);
const _nightRoadTint = new THREE.Color(0x475569);
const _dayWallTint = new THREE.Color(0xf4f6f9);
const _nightWallTint = new THREE.Color(0x64748b);
const _daySunColor = new THREE.Color(0xffe6bd);
const _nightMoonColor = new THREE.Color(0x60a5fa);
const _dayHemiSky = new THREE.Color(0xe6f2ff);
const _nightHemiSky = new THREE.Color(0x1e3a8a);
const _dayHemiGround = new THREE.Color(0xb6c49d);
const _nightHemiGround = new THREE.Color(0x050b16);

const _daySkyDomeTint = new THREE.Color(0xffffff);
const _nightSkyDomeTint = new THREE.Color(0x162447);

function createSkyDomeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#6FA8DC');
    grad.addColorStop(0.38, '#B8D8EE');
    grad.addColorStop(0.68, '#EAE9DC');
    grad.addColorStop(0.88, '#F6DFB9');
    grad.addColorStop(1, '#E2ECE9');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function resolveAutoIsNight(hour: number): boolean {
  return hour < 6 || hour >= 18;
}

export function LogisticsWorld3D({
  orders,
  stats,
  activeScene,
  syncSource = 'google-sheets-live',
  activeSheetTitle,
  activeTabTitle,
  activePeriodLabel,
  userEmail,
  loadingSheet = false,
  sheetError = null,
  onRetrySheet,
  onOpenDrivePicker,
  onSignOut,
  onSelectScene,
  onOpenDashboard,
  onSelectOrderFrom3D,
}: LogisticsWorld3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [webglFallback, setWebglFallback] = useState(false);
  const [hoveredHotspot, setHoveredHotspot] = useState<string | null>(null);

  const initialLightingMode = useMemo<LightingMode>(() => {
    const q = new URLSearchParams(window.location.search).get('lighting');
    if (q === 'night' || q === 'day') return q;
    return 'auto';
  }, []);

  const [lightingMode, setLightingMode] = useState<LightingMode>(initialLightingMode);
  const [autoHour, setAutoHour] = useState<number>(() => new Date().getHours());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setAutoHour(new Date().getHours());
    }, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const effectiveNight =
    lightingMode === 'night'
      ? true
      : lightingMode === 'day'
        ? false
        : resolveAutoIsNight(autoHour);

  const targetNightRef = useRef(effectiveNight ? 1 : 0);
  targetNightRef.current = effectiveNight ? 1 : 0;

  const sceneRef = useRef(activeScene);
  sceneRef.current = activeScene;

  const onSelectSceneRef = useRef(onSelectScene);
  onSelectSceneRef.current = onSelectScene;

  const cameraActionRef = useRef<{
    zoomBy: (factor: number) => void;
    resetView: () => void;
    jumpToScene: (id: Scene3DId) => void;
  } | null>(null);

  useEffect(() => {
    cameraActionRef.current?.jumpToScene(activeScene);
  }, [activeScene]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFallback(true);
      return;
    }

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglFallback(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    let currentNight = targetNightRef.current;

    const scene = new THREE.Scene();
    const bgColor = _dayBg.clone().lerp(_nightBg, currentNight);
    scene.background = bgColor;
    const fog = new THREE.Fog(bgColor.getHex(), 74, 168);
    scene.fog = fog;

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = THREE.MathUtils.lerp(1.0, 0.16, currentNight);
    pmremGenerator.dispose();

    const skyDomeMat = new THREE.MeshBasicMaterial({
      map: createSkyDomeTexture(),
      color: _daySkyDomeTint.clone().lerp(_nightSkyDomeTint, currentNight),
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });
    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(185, 28, 16),
      skyDomeMat
    );
    scene.add(skyDome);

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.5, 280);
    const initialPreset = SCENE_PRESETS.find((p) => p.id === sceneRef.current) ?? SCENE_PRESETS[0];
    camera.position.set(...initialPreset.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...initialPreset.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.autoRotate = false;
    controls.autoRotateSpeed = 0.65;
    controls.maxPolarAngle = Math.PI * 0.46;
    controls.minPolarAngle = Math.PI * 0.14;
    controls.minDistance = 12;
    controls.maxDistance = 86;
    controls.update();

    // Dramatic 3-point + practical night lighting rig
    const hemi = new THREE.HemisphereLight(0xe0f2fe, 0xcbd5e1, 0.88);
    hemi.position.set(0, 45, 0);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff1d6, 2.38);
    keyLight.position.set(34, 48, 28);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.left = -58;
      keyLight.shadow.camera.right = 58;
      keyLight.shadow.camera.top = 58;
      keyLight.shadow.camera.bottom = -58;
      keyLight.shadow.camera.near = 4;
      keyLight.shadow.camera.far = 148;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.05);
    rimLight.position.set(-38, 24, -32);
    scene.add(rimLight);

    // Strategic practical PointLights with inverse-square decay (2.0) for localized dramatic night glow
    const warehouseInteriorLight = new THREE.PointLight(0xffdfb0, 0, 22, 2.0);
    warehouseInteriorLight.position.set(-26, 4.4, 6);
    scene.add(warehouseInteriorLight);

    const dockApronLight = new THREE.PointLight(0xbae6fd, 0, 22, 2.0);
    dockApronLight.position.set(-16, 6.2, 6);
    scene.add(dockApronLight);

    const avenueLoopLight = new THREE.PointLight(0x93c5fd, 0, 24, 2.0);
    avenueLoopLight.position.set(3, 7.8, 4);
    scene.add(avenueLoopLight);

    const terminalHubLight = new THREE.PointLight(0xbae6fd, 0, 24, 2.0);
    terminalHubLight.position.set(26, 8.2, -6);
    scene.add(terminalHubLight);

    const residentialPlazaLight = new THREE.PointLight(0xfde68a, 0, 24, 2.0);
    residentialPlazaLight.position.set(23, 7.2, 21);
    scene.add(residentialPlazaLight);

    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
    const roadTex = createRoadStripeTexture();
    roadTex.anisotropy = maxAnisotropy;
    const mats = createSharedMaterials(maxAnisotropy, roadTex);

    // Signature Foto-1 INFORMA Truck Wrap textures (both sides un-mirrored!)
    const wrapTexRight = createInformaContainerWrapTexture('right');
    wrapTexRight.anisotropy = maxAnisotropy;
    const wrapTexLeft = createInformaContainerWrapTexture('left');
    wrapTexLeft.anisotropy = maxAnisotropy;

    // Signature Foto-2 & Foto-4 INFORMA Building textures
    const fasciaMainTex = createInformaFasciaTexture('CILEGON CENTER MALL', false);
    fasciaMainTex.anisotropy = maxAnisotropy;
    const fasciaElecTex = createInformaFasciaTexture('CILEGON CENTER MALL', true);
    fasciaElecTex.anisotropy = maxAnisotropy;
    const billboardTex0 = createInformaBillboardTexture(0);
    billboardTex0.anisotropy = maxAnisotropy;
    const billboardTex1 = createInformaBillboardTexture(1);
    billboardTex1.anisotropy = maxAnisotropy;

    // Ground Terrain Base (y = 0) + Misty Distant Banten Mountain Ridge
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(280, 280), mats.groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    const mountainRidge = buildDistantMountainRidge();
    scene.add(mountainRidge);

    const interactables: THREE.Object3D[] = [];
    const registerHitbox = (
      x: number,
      y: number,
      z: number,
      sx: number,
      sy: number,
      sz: number,
      sceneId: Scene3DId,
      label: string
    ) => {
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(sx, sy, sz),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      box.position.set(x, y, z);
      box.userData = { sceneId, label };
      scene.add(box);
      interactables.push(box);
    };

    // =========================================================================
    // ZONE 1 & 2: INFORMA CILEGON CENTER MALL · WAREHOUSE & LOADING STORE (Foto 2)
    // =========================================================================
    const warehouseGroup = new THREE.Group();
    warehouseGroup.position.set(-26, 0, 6);
    scene.add(warehouseGroup);

    const apron = new THREE.Mesh(new THREE.BoxGeometry(25, 0.08, 22), mats.concrete);
    apron.position.set(3, 0.04, 0);
    apron.receiveShadow = true;
    warehouseGroup.add(apron);

    // Concrete front store loading steps + safety striping (Foto 2)
    const frontSteps = new THREE.Mesh(
      new THREE.BoxGeometry(4.6, 0.16, 1.35),
      mats.concrete
    );
    frontSteps.position.set(3.2, 0.12, 7.6);
    warehouseGroup.add(frontSteps);

    for (const dz of [-4.2, 0, 4.2]) {
      const guideLine = new THREE.Mesh(
        new THREE.BoxGeometry(5.8, 0.02, 0.12),
        mats.safetyYellow
      );
      guideLine.position.set(9.2, 0.09, dz + 1.25);
      warehouseGroup.add(guideLine);
    }

    const whFloor = new THREE.Mesh(
      new THREE.BoxGeometry(15.2, 0.12, 13.8),
      new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.78 })
    );
    whFloor.position.set(-1.5, 0.08, 0);
    whFloor.receiveShadow = true;
    warehouseGroup.add(whFloor);

    const backWall = new THREE.Mesh(new THREE.BoxGeometry(15.4, 4.6, 0.35), mats.darkChassis);
    backWall.position.set(-1.5, 2.3, -6.8);
    backWall.castShadow = true;
    warehouseGroup.add(backWall);

    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.35, 4.6, 13.8), mats.darkChassis);
    leftWall.position.set(-9.1, 2.3, 0);
    leftWall.castShadow = true;
    warehouseGroup.add(leftWall);

    // Front South Storefront Wall facing camera (Foto 2 showroom windows + INFORMA sign)
    const frontWallBase = new THREE.Mesh(
      new THREE.BoxGeometry(15.4, 4.4, 0.35),
      mats.darkChassis
    );
    frontWallBase.position.set(-1.5, 2.2, 6.8);
    frontWallBase.castShadow = true;
    warehouseGroup.add(frontWallBase);

    for (const wx of [-4.8, 0.2, 4.2]) {
      const storeWindow = new THREE.Mesh(
        new THREE.BoxGeometry(3.4, 2.5, 0.16),
        mats.windowGlow
      );
      storeWindow.position.set(wx, 1.65, 6.96);
      warehouseGroup.add(storeWindow);
    }
    const storeSign = new THREE.Mesh(
      new THREE.PlaneGeometry(4.2, 0.78),
      new THREE.MeshStandardMaterial({ map: fasciaElecTex, roughness: 0.3 })
    );
    storeSign.position.set(2.2, 3.55, 7.0);
    warehouseGroup.add(storeSign);

    // Interior overhead light fixture bars
    for (const lz of [-3.5, 0, 3.5]) {
      const tube = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.1, 0.28), mats.lampBulbGlow);
      tube.position.set(-1.5, 4.45, lz);
      warehouseGroup.add(tube);
    }

    // Loading dock bays on East wall (facing docked Foto-1 INFORMA trucks)
    const dockWallTop = new THREE.Mesh(new THREE.BoxGeometry(0.35, 1.6, 13.8), mats.darkChassis);
    dockWallTop.position.set(6.1, 3.85, 0);
    warehouseGroup.add(dockWallTop);

    for (const dz of [-4.2, 0, 4.2]) {
      const bayFrame = new THREE.Mesh(new THREE.BoxGeometry(0.42, 2.75, 2.65), mats.slateMetal);
      bayFrame.position.set(6.1, 1.45, dz);
      warehouseGroup.add(bayFrame);
      const bayRoll = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.9, 2.3), mats.fleetNavyPaint);
      bayRoll.position.set(6.1, 2.35, dz);
      warehouseGroup.add(bayRoll);
      const bayBeacon = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.14, 1.6), mats.beaconGlow);
      bayBeacon.position.set(6.1, 2.95, dz);
      warehouseGroup.add(bayBeacon);
    }

    // Retractable Upper INFORMA Store Crown (Foto 2 upper blue mansard + white canopy + glass billboards)
    // Lifts cleanly in Scene 2 ("02 Gudang") to inspect interior pallet racks!
    const roofGroup = new THREE.Group();
    const warehouseCrown = buildInformaUpperCrown(
      mats,
      15.4,
      13.8,
      fasciaMainTex,
      billboardTex0,
      billboardTex1,
      'x'
    );
    warehouseCrown.position.set(-1.5, 4.65, 0);
    roofGroup.add(warehouseCrown);

    // Front-facing INFORMA fascia sign on South crown side too so camera view looks iconic
    const frontCrownSign = new THREE.Mesh(
      new THREE.PlaneGeometry(12.2, 1.32),
      new THREE.MeshStandardMaterial({
        map: fasciaMainTex,
        roughness: 0.3,
        emissive: 0x0b2545,
        emissiveIntensity: 0.22,
      })
    );
    frontCrownSign.position.set(-1.5, 7.75, 7.18);
    roofGroup.add(frontCrownSign);

    const frontBillboard = new THREE.Mesh(
      new THREE.PlaneGeometry(6.2, 1.65),
      new THREE.MeshStandardMaterial({
        map: billboardTex0,
        roughness: 0.3,
        emissive: 0xfef3c7,
        emissiveIntensity: 0.2,
      })
    );
    frontBillboard.position.set(1.6, 5.8, 6.98);
    roofGroup.add(frontBillboard);

    warehouseGroup.add(roofGroup);

    // Interior Pallet Racks + #13447C Forklifts
    const rackConfigs: Array<{ x: number; z: number; status: 'persiapan' | 'siap_kirim' | 'diterima' }> = [
      { x: -4.2, z: -4.2, status: 'persiapan' },
      { x: -4.2, z: -1.4, status: 'siap_kirim' },
      { x: -4.2, z: 1.4, status: 'siap_kirim' },
      { x: -4.2, z: 4.2, status: 'diterima' },
    ];
    for (const rc of rackConfigs) {
      const rack = buildWarehouseRack(mats, 3, 3, rc.status);
      rack.position.set(rc.x, 0.14, rc.z);
      warehouseGroup.add(rack);
    }

    const forkliftA = buildForklift(mats);
    forkliftA.position.set(1.2, 0.14, -3.2);
    warehouseGroup.add(forkliftA);

    const forkliftB = buildForklift(mats);
    forkliftB.position.set(2.8, 0.14, 3.0);
    forkliftB.rotation.y = Math.PI;
    warehouseGroup.add(forkliftB);

    // Docked Foto-1 INFORMA Delivery Trucks outside Loading Bays
    const dockedTruck1 = buildDeliveryTruck(mats, 'store-navy', wrapTexRight, wrapTexLeft);
    dockedTruck1.position.set(9.4, 0.08, -4.2);
    dockedTruck1.rotation.y = Math.PI / 2;
    warehouseGroup.add(dockedTruck1);

    const dockedTruck2 = buildDeliveryTruck(mats, 'store-navy', wrapTexRight, wrapTexLeft);
    dockedTruck2.position.set(9.4, 0.08, 0);
    dockedTruck2.rotation.y = Math.PI / 2;
    warehouseGroup.add(dockedTruck2);

    const dockedTruck3 = buildDeliveryTruck(mats, 'store-navy', wrapTexRight, wrapTexLeft);
    dockedTruck3.position.set(9.4, 0.08, 4.2);
    dockedTruck3.rotation.y = Math.PI / 2;
    warehouseGroup.add(dockedTruck3);

    registerHitbox(-24, 3.5, 6, 22, 8, 18, 2, 'Gudang Informa Cilegon Center Mall · Rak Koli');
    registerHitbox(-16, 2.5, 6, 8, 5, 14, 1, 'Loading Store · Armada Container Informa');

    // =========================================================================
    // ZONE 3: JALAN RAYA MELEWATI KOTA-KOTA BANTEN (Foto 3)
    // =========================================================================
    const mainRouteCurve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(-12, 0.06, 12),
        new THREE.Vector3(-3, 0.06, 10),
        new THREE.Vector3(3, 0.06, 2),
        new THREE.Vector3(10, 0.06, -5.5),
        new THREE.Vector3(21, 0.06, -5.5),
        new THREE.Vector3(27, 0.06, 4.5),
        new THREE.Vector3(20, 0.06, 14.5),
        new THREE.Vector3(6, 0.06, 17.5),
        new THREE.Vector3(-6, 0.06, 16),
      ],
      true
    );

    // Flat multi-lane urban avenue ribbon + concrete sidewalk border (no bevel UV distortion)
    const roadRibbon = buildRoadRibbonMesh(
      mainRouteCurve,
      2.45,
      128,
      mats.roadMat,
      mats.concrete
    );
    scene.add(roadRibbon);

    const spurRoad = new THREE.Mesh(
      new THREE.BoxGeometry(10, 0.05, 4.0),
      new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.85 })
    );
    spurRoad.position.set(-14, 0.05, 12);
    scene.add(spurRoad);

    // Signature Foto-3 Orange-Wood & Navy Boulevard Pergola Gateways across avenues
    const pergolaSpots: Array<{ t: number }> = [{ t: 0.16 }, { t: 0.54 }, { t: 0.86 }];
    for (const ps of pergolaSpots) {
      mainRouteCurve.getPointAt(ps.t, _vec3A);
      mainRouteCurve.getPointAt((ps.t + 0.01) % 1, _vec3B);
      const pergola = buildBoulevardPergola(mats);
      pergola.position.set(_vec3A.x, 0, _vec3A.z);
      pergola.lookAt(_vec3B.x, 0, _vec3B.z);
      scene.add(pergola);
    }

    // City Blocks lining the Jalan Raya corridor ("melewati kota-kota" — Kota Cilegon, Kab. Serang, Kota Serang)
    const cityDistrictBlocks: Array<{
      x: number;
      z: number;
      w: number;
      h: number;
      d: number;
      style: 'navy' | 'cream' | 'slate';
    }> = [
      // Central Urban Island Plaza (Kota Cilegon - Serang commercial corridor)
      { x: 9.5, z: 6.2, w: 4.8, h: 5.2, d: 4.2, style: 'navy' },
      { x: 15.2, z: 5.6, w: 4.4, h: 3.8, d: 3.8, style: 'cream' },
      { x: 11.2, z: 1.0, w: 3.8, h: 3.2, d: 3.6, style: 'slate' },
      // Roadside Kota Serang / Kramatwatu blocks north & south of the avenue
      { x: 1.5, z: -8.5, w: 5.2, h: 4.6, d: 4.0, style: 'cream' },
      { x: -4.5, z: -7.5, w: 4.2, h: 3.6, d: 3.8, style: 'navy' },
      { x: 4.2, z: 24.5, w: 5.0, h: 4.4, d: 4.0, style: 'slate' },
      { x: -3.2, z: 24.2, w: 4.2, h: 3.6, d: 3.8, style: 'cream' },
    ];
    for (const cb of cityDistrictBlocks) {
      const building = buildCityBlockBuilding(mats, cb.w, cb.h, cb.d, cb.style);
      building.position.set(cb.x, 0, cb.z);
      scene.add(building);
    }

    // Moving Foto-1 INFORMA Container Trucks + Passing City Passenger Cars on the Jalan Raya
    const movingVehicles: Array<{ mesh: THREE.Group; offset: number; speed: number }> = [
      { mesh: buildDeliveryTruck(mats, 'store-navy', wrapTexRight, wrapTexLeft), offset: 0.04, speed: 0.036 },
      { mesh: buildDeliveryTruck(mats, 'store-navy', wrapTexRight, wrapTexLeft), offset: 0.37, speed: 0.033 },
      { mesh: buildDeliveryTruck(mats, 'store-navy', wrapTexRight, wrapTexLeft), offset: 0.71, speed: 0.031 },
      { mesh: buildCityCar(mats, 'silver'), offset: 0.19, speed: 0.042 },
      { mesh: buildCityCar(mats, 'navy'), offset: 0.53, speed: 0.04 },
      { mesh: buildCityCar(mats, 'white'), offset: 0.87, speed: 0.041 },
    ];
    for (const mv of movingVehicles) {
      scene.add(mv.mesh);
    }

    registerHitbox(4, 2.5, 4, 22, 5, 22, 3, 'Jalan Raya Lintas Kota Banten · Armada Informa');

    // =========================================================================
    // ZONE 4: GEDUNG TERMINAL FLAGSHIP INFORMA CILEGON CENTER MALL (Foto 4)
    // =========================================================================
    const hubGroup = new THREE.Group();
    hubGroup.position.set(26, 0, -13);
    scene.add(hubGroup);

    const hubDeck = new THREE.Mesh(new THREE.BoxGeometry(27, 0.16, 17), mats.concrete);
    hubDeck.position.set(0, 0.08, 0);
    hubDeck.receiveShadow = true;
    hubGroup.add(hubDeck);

    // Grand INFORMA + INFORMA ELECTRONICS Showroom Terminal Building (Foto 4)
    const terminalBuilding = buildInformaTerminalBuilding(
      mats,
      fasciaMainTex,
      fasciaElecTex,
      billboardTex0,
      billboardTex1
    );
    terminalBuilding.position.set(-2.5, 0.16, -2.0);
    hubGroup.add(terminalBuilding);

    // Adjacent container staging & dispatch bay next to Terminal Building
    const containerGeo = new THREE.BoxGeometry(3.9, 1.65, 1.75);
    const containerCoords: Array<[number, number, number, THREE.Material]> = [
      [8.8, 0.98, -3.5, mats.fleetNavyPaint],
      [8.8, 2.63, -3.5, mats.whitePaint],
      [8.8, 0.98, -1.2, mats.fleetNavyPaint],
    ];
    for (const [cx, cy, cz, cMat] of containerCoords) {
      const c = new THREE.Mesh(containerGeo, cMat);
      c.position.set(cx, cy, cz);
      c.castShadow = true;
      hubGroup.add(c);
    }

    const hubTruck = buildDeliveryTruck(mats, 'store-navy', wrapTexRight, wrapTexLeft);
    hubTruck.position.set(8.8, 0.16, 3.6);
    hubTruck.rotation.y = Math.PI / 2;
    hubGroup.add(hubTruck);

    registerHitbox(26, 4.5, -13, 25, 9, 16, 4, 'Gedung Terminal Informa Cilegon Center Mall');

    // =========================================================================
    // ZONE 5: PERUMAHAN CUSTOMER CLUSTER (Foto 5)
    // =========================================================================
    const cityGroup = new THREE.Group();
    cityGroup.position.set(23, 0, 21);
    scene.add(cityGroup);

    // Landscaped residential cluster ground & central boulevard road
    const clusterPad = new THREE.Mesh(new THREE.BoxGeometry(28, 0.1, 20), mats.concrete);
    clusterPad.position.set(0, 0.05, 0);
    clusterPad.receiveShadow = true;
    cityGroup.add(clusterPad);

    const clusterStreet = new THREE.Mesh(
      new THREE.BoxGeometry(26, 0.04, 4.8),
      new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.85 })
    );
    clusterStreet.position.set(0, 0.11, 0);
    cityGroup.add(clusterStreet);

    // Central garden & water park feature like Foto 3 & 5
    const parkLawn = new THREE.Mesh(
      new THREE.BoxGeometry(5.6, 0.06, 4.6),
      mats.foliageLight
    );
    parkLawn.position.set(9.5, 0.12, -5.8);
    cityGroup.add(parkLawn);

    const parkPond = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.08, 2.6), mats.water);
    parkPond.position.set(9.5, 0.14, -5.8);
    cityGroup.add(parkPond);

    // North row: 3 modern pitched-gable cluster homes facing street (+Z)
    const northHomes: Array<[number, boolean]> = [
      [-9.0, false],
      [-3.4, true],
      [2.2, false],
    ];
    for (const [hx, mirror] of northHomes) {
      const h = buildClusterHouse(mats, mirror);
      h.position.set(hx, 0.1, -6.2);
      cityGroup.add(h);
    }

    // South row: 3 modern pitched-gable cluster homes facing street (-Z)
    const southHomes: Array<[number, boolean]> = [
      [-9.0, true],
      [-3.4, false],
      [2.2, true],
    ];
    for (const [hx, mirror] of southHomes) {
      const h = buildClusterHouse(mats, mirror);
      h.position.set(hx, 0.1, 6.2);
      h.rotation.y = Math.PI;
      cityGroup.add(h);
    }

    // Parked family SUV + Foto-1 INFORMA delivery truck unloading at homeowner's cluster!
    const suvParked = buildCityCar(mats, 'white');
    suvParked.position.set(-8.8, 0.12, -2.9);
    suvParked.rotation.y = Math.PI / 2;
    cityGroup.add(suvParked);

    const customerTruck = buildDeliveryTruck(mats, 'store-navy', wrapTexRight, wrapTexLeft);
    customerTruck.position.set(5.4, 0.12, 0.2);
    customerTruck.rotation.y = Math.PI / 2;
    cityGroup.add(customerTruck);

    registerHitbox(23, 4, 21, 26, 9, 19, 5, 'Perumahan Customer Cluster · Delivery Selesai');

    // =========================================================================
    // STREET LAMPS, PALM TREES & SHADE TREES (Cleanly offset onto curbs)
    // =========================================================================
    const lampCoords: Array<[number, number, number]> = [
      [-15.5, 16.0, -Math.PI / 2],
      [-5.5, 19.8, -Math.PI / 2],
      [6.2, 21.4, -Math.PI / 2],
      [15.8, 17.5, Math.PI * 0.75],
      [30.5, 4.5, Math.PI],
      [14.2, -10.8, Math.PI / 2],
      [8.5, -9.2, Math.PI / 2],
      [-2.8, 6.2, Math.PI / 4],
      [-12.0, -2.0, 0],
      [14.2, 17.8, -Math.PI / 2],
      [28.5, 17.8, -Math.PI / 2],
    ];
    for (const [lx, lz, lrot] of lampCoords) {
      const lamp = buildStreetLamp(mats);
      lamp.position.set(lx, 0, lz);
      lamp.rotation.y = lrot;
      scene.add(lamp);
    }

    const palmCoords: Array<[number, number, number]> = [
      [-11.5, 17.5, 0.95],
      [0.5, 19.5, 1.05],
      [12.5, 19.2, 0.92],
      [29.5, -5.2, 1.0],
      [16.5, -9.2, 0.95],
      [34.5, 17.5, 1.05],
      [34.5, 24.5, 0.9],
      [11.5, 11.2, 0.92],
      [6.0, -1.5, 1.0],
    ];
    const palms: THREE.Group[] = [];
    for (const [px, pz, ps] of palmCoords) {
      const palm = buildPalmTree(mats, ps);
      palm.position.set(px, 0, pz);
      scene.add(palm);
      palms.push(palm);
    }

    const treeCoords: Array<[number, number, number]> = [
      [-37, -6, 1.15],
      [-38, 2, 1.0],
      [-36, 14, 1.25],
      [-14, -7, 1.05],
      [-9, -11, 1.15],
      [6, -13, 1.0],
      [-2, 27, 1.2],
      [9, 27, 1.05],
      [38, 10, 1.15],
      [38, 28, 1.05],
      [10, -20, 1.2],
      [42, -8, 1.3],
      [-26, -18, 1.25],
    ];
    const shadeTrees: THREE.Group[] = [];
    for (const [tx, tz, ts] of treeCoords) {
      const tree = buildTree(mats, ts);
      tree.position.set(tx, 0, tz);
      scene.add(tree);
      shadeTrees.push(tree);
    }

    const shrubCoords: Array<[number, number, number]> = [
      [-15.2, 14.5, 1.0],
      [-7.2, 18.8, 0.9],
      [3.5, 20.6, 1.1],
      [16.2, 16.8, 0.95],
      [29.6, 7.2, 1.05],
      [18.8, -8.5, 0.9],
      [8.2, 1.8, 1.15],
      [32.5, 29.8, 1.1],
      [-19.5, -2.5, 1.0],
    ];
    for (const [sx, sz, ss] of shrubCoords) {
      const shrub = buildRoadsideShrub(mats, ss);
      shrub.position.set(sx, 0, sz);
      scene.add(shrub);
    }

    // =========================================================================
    // CAMERA PRESETS, RAYCASTING & PACED RENDER LOOP
    // =========================================================================
    const desiredCamPos = new THREE.Vector3(...initialPreset.pos);
    const desiredTarget = new THREE.Vector3(...initialPreset.target);
    let desiredRoofLift = initialPreset.roofLift;
    let currentRoofLift = initialPreset.roofLift;
    let cameraAnimating = false;

    const jumpToScene = (id: Scene3DId) => {
      const preset = SCENE_PRESETS.find((p) => p.id === id) ?? SCENE_PRESETS[0];
      desiredCamPos.set(...preset.pos);
      desiredTarget.set(...preset.target);
      desiredRoofLift = preset.roofLift;
      cameraAnimating = true;
    };

    cameraActionRef.current = {
      jumpToScene,
      resetView: () => jumpToScene(sceneRef.current),
      zoomBy: (factor: number) => {
        cameraAnimating = false;
        _vec3A.subVectors(camera.position, controls.target);
        const len = THREE.MathUtils.clamp(_vec3A.length() * factor, 12, 82);
        _vec3A.setLength(len);
        camera.position.copy(controls.target).add(_vec3A);
        controls.update();
      },
    };

    controls.addEventListener('start', () => {
      cameraAnimating = false;
    });

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (dist > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(interactables, false);
      if (hits.length > 0) {
        const hitData = hits[0].object.userData as { sceneId?: Scene3DId; label?: string };
        if (hitData.sceneId) {
          onSelectSceneRef.current(hitData.sceneId);
        }
      }
    };

    let lastHoverCheck = 0;
    const onPointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastHoverCheck < 75) return;
      lastHoverCheck = now;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(interactables, false);
      if (hits.length > 0) {
        const hitData = hits[0].object.userData as { label?: string };
        renderer.domElement.style.cursor = 'pointer';
        setHoveredHotspot(hitData.label ?? null);
      } else {
        renderer.domElement.style.cursor = 'grab';
        setHoveredHotspot(null);
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointermove', onPointerMove);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let lastTimeMs = performance.now();
    const startTimeMs = lastTimeMs;
    let frameId = 0;
    let disposed = false;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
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
      if (disposed) return;
      const nowMs = performance.now();
      const dt = Math.min((nowMs - lastTimeMs) / 1000, 0.1);
      lastTimeMs = nowMs;
      const elapsed = (nowMs - startTimeMs) / 1000;

      // Smooth Day / Night Dramatic Lighting Transition
      currentNight = THREE.MathUtils.damp(currentNight, targetNightRef.current, 7.5, dt);
      if (Math.abs(targetNightRef.current - currentNight) < 0.01) {
        currentNight = targetNightRef.current;
      }

      bgColor.copy(_dayBg).lerp(_nightBg, currentNight);
      fog.color.copy(bgColor);
      skyDomeMat.color.copy(_daySkyDomeTint).lerp(_nightSkyDomeTint, currentNight);
      scene.environmentIntensity = THREE.MathUtils.lerp(1.0, 0.16, currentNight);

      mats.groundMat.color.copy(_dayGround).lerp(_nightGround, currentNight);
      mats.concrete.color.copy(_dayConcrete).lerp(_nightConcrete, currentNight);
      mats.roadMat.color.copy(_dayRoadTint).lerp(_nightRoadTint, currentNight);
      mats.wallLight.color.copy(_dayWallTint).lerp(_nightWallTint, currentNight);

      hemi.color.copy(_dayHemiSky).lerp(_nightHemiSky, currentNight);
      hemi.groundColor.copy(_dayHemiGround).lerp(_nightHemiGround, currentNight);
      hemi.intensity = THREE.MathUtils.lerp(0.88, 0.34, currentNight);

      keyLight.color.copy(_daySunColor).lerp(_nightMoonColor, currentNight);
      keyLight.intensity = THREE.MathUtils.lerp(2.4, 0.65, currentNight);

      const beaconPulse = 0.85 + Math.sin(elapsed * 2.6) * 0.25;
      rimLight.intensity = THREE.MathUtils.lerp(1.0, 1.55, currentNight) + Math.sin(elapsed * 0.9) * 0.08;

      warehouseInteriorLight.intensity = THREE.MathUtils.lerp(0.8, 18, currentNight);
      dockApronLight.intensity = THREE.MathUtils.lerp(0, 14, currentNight);
      avenueLoopLight.intensity = THREE.MathUtils.lerp(0, 12, currentNight);
      terminalHubLight.intensity = THREE.MathUtils.lerp(0, 16, currentNight);
      residentialPlazaLight.intensity = THREE.MathUtils.lerp(0, 16, currentNight);

      mats.headlightGlow.emissiveIntensity = THREE.MathUtils.lerp(0.45, 3.6, currentNight);
      mats.taillightGlow.emissiveIntensity = THREE.MathUtils.lerp(0.3, 2.6, currentNight);
      mats.headlightBeam.opacity = currentNight * 0.22;
      mats.lampBulbGlow.emissiveIntensity = THREE.MathUtils.lerp(0.15, 3.2, currentNight);
      mats.lampPoolGlow.opacity = currentNight * 0.48;
      mats.windowGlow.emissiveIntensity = THREE.MathUtils.lerp(0.08, 2.2, currentNight);
      mats.beaconGlow.emissiveIntensity = THREE.MathUtils.lerp(0.35, 2.6, currentNight) * beaconPulse;
      mats.water.clearcoatRoughness = 0.04 + Math.sin(elapsed * 2.2) * 0.03;
      renderer.toneMappingExposure = THREE.MathUtils.lerp(1.12, 1.28, currentNight);

      // Animate Foto-1 INFORMA trucks & cars with Seedance wheel spin + suspension sway
      for (const mv of movingVehicles) {
        const t = (elapsed * mv.speed + mv.offset) % 1;
        const lookT = (t + 0.012) % 1;
        mainRouteCurve.getPointAt(t, _vec3A);
        mainRouteCurve.getPointAt(lookT, _vec3B);
        mv.mesh.position.copy(_vec3A);
        mv.mesh.lookAt(_vec3B);

        const wheels = mv.mesh.userData.wheels as THREE.Object3D[] | undefined;
        if (wheels) {
          const spin = elapsed * mv.speed * 185;
          for (const w of wheels) {
            w.rotation.x = spin;
          }
        }
        const bodyRoot = mv.mesh.userData.bodyRoot as THREE.Group | undefined;
        if (bodyRoot) {
          bodyRoot.position.y = Math.sin(elapsed * 8.5 + mv.offset * 24) * 0.018;
          bodyRoot.rotation.z = Math.cos(elapsed * 4.2 + mv.offset * 12) * 0.012;
        }
      }

      // Seedance forklift shuttling + pallet lift choreography
      forkliftA.position.z = Math.sin(elapsed * 0.7) * 3.4;
      forkliftA.rotation.y = Math.cos(elapsed * 0.7) >= 0 ? 0 : Math.PI;
      const carriageA = forkliftA.userData.forkCarriage as THREE.Group | undefined;
      if (carriageA) {
        carriageA.position.y = 0.28 + (0.5 + 0.5 * Math.sin(elapsed * 1.15)) * 0.85;
      }

      forkliftB.position.z = -Math.sin(elapsed * 0.55) * 3.2;
      forkliftB.rotation.y = Math.cos(elapsed * 0.55) >= 0 ? Math.PI : 0;
      const carriageB = forkliftB.userData.forkCarriage as THREE.Group | undefined;
      if (carriageB) {
        carriageB.position.y = 0.28 + (0.5 + 0.5 * Math.cos(elapsed * 0.95)) * 0.78;
      }

      // Coastal Cilegon breeze swaying tropical palm fronds & shade tree canopies
      for (let i = 0; i < palms.length; i++) {
        const crownGroup = palms[i].userData.crownGroup as THREE.Group | undefined;
        if (crownGroup) {
          crownGroup.rotation.z = Math.sin(elapsed * 1.2 + i * 0.9) * 0.045;
          crownGroup.rotation.x = Math.cos(elapsed * 0.9 + i * 0.6) * 0.03;
        }
      }
      for (let i = 0; i < shadeTrees.length; i++) {
        const canopyGroup = shadeTrees[i].userData.canopyGroup as THREE.Group | undefined;
        if (canopyGroup) {
          canopyGroup.rotation.z = Math.sin(elapsed * 0.8 + i * 1.1) * 0.018;
        }
      }

      // Smooth cutaway roof lift for Scene 2
      currentRoofLift = THREE.MathUtils.damp(currentRoofLift, desiredRoofLift, 6, dt);
      roofGroup.position.y = currentRoofLift * 7.2;
      roofGroup.visible = currentRoofLift < 0.92;

      controls.autoRotate = false;

      // Smooth camera transition
      if (cameraAnimating) {
        camera.position.x = THREE.MathUtils.damp(camera.position.x, desiredCamPos.x, 4.5, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, desiredCamPos.y, 4.5, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, desiredCamPos.z, 4.5, dt);

        controls.target.x = THREE.MathUtils.damp(controls.target.x, desiredTarget.x, 4.5, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, desiredTarget.y, 4.5, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, desiredTarget.z, 4.5, dt);

        if (
          camera.position.distanceTo(desiredCamPos) < 0.08 &&
          controls.target.distanceTo(desiredTarget) < 0.08
        ) {
          cameraAnimating = false;
        }
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      controls.dispose();
      renderer.dispose();
    };
  }, []);

  const currentPreset = SCENE_PRESETS.find((p) => p.id === activeScene) ?? SCENE_PRESETS[0];
  const spotlightOrder =
    orders.find((o) => o.stage === currentPreset.stageKey) ?? orders[0];

  const surfaceCard = effectiveNight
    ? 'bg-[#0B1626]/95 border-white/15 text-slate-100'
    : 'bg-white/95 border-slate-200/90 text-slate-900';

  const mutedText = effectiveNight ? 'text-slate-400' : 'text-slate-600';
  const secondaryBtn = effectiveNight
    ? 'text-slate-100 bg-white/10 hover:bg-white/15 border-white/15'
    : 'text-slate-800 bg-slate-100 hover:bg-slate-200 border-slate-200';

  return (
    <div
      className={`relative w-full h-screen overflow-hidden select-none transition-colors duration-500 ${
        effectiveNight ? 'bg-[#050B16]' : 'bg-[#E8EEF5]'
      }`}
      data-testid="world-3d-root"
      data-scene={activeScene}
      data-lighting={effectiveNight ? 'night' : 'day'}
    >
      {/* Top Bar Contract: Informa Cilegon Center Mall */}
      <header
        className={`relative z-20 flex items-center justify-between gap-8 px-6 lg:px-10 h-16 border-b transition-colors duration-500 ${
          effectiveNight
            ? 'bg-[#0B1626]/95 border-white/12 text-slate-100'
            : 'bg-white/95 border-slate-200/80 text-slate-900'
        }`}
      >
        <button
          type="button"
          onClick={() => onSelectScene(1)}
          className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#13447C] rounded-md"
        >
          <span className="inline-flex items-center justify-center w-8 h-8 rounded-md bg-[#13447C] text-white font-display font-bold text-xs">
            IN
          </span>
          <span className="text-lg font-display font-bold tracking-tight">
            Informa Cilegon
          </span>
        </button>

        <nav
          aria-label="Navigasi Utama"
          className={`hidden md:flex items-center gap-7 text-sm font-medium ${
            effectiveNight ? 'text-slate-300' : 'text-slate-600'
          }`}
        >
          <button
            type="button"
            onClick={() => onSelectScene(1)}
            className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
              activeScene === 1
                ? effectiveNight
                  ? 'border-sky-400 text-white font-semibold'
                  : 'border-[#13447C] text-slate-900 font-semibold'
                : 'border-transparent hover:text-sky-500'
            }`}
          >
            Loading Store
          </button>
          <button
            type="button"
            onClick={() => onSelectScene(2)}
            className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
              activeScene === 2
                ? effectiveNight
                  ? 'border-sky-400 text-white font-semibold'
                  : 'border-[#13447C] text-slate-900 font-semibold'
                : 'border-transparent hover:text-sky-500'
            }`}
          >
            Gudang Koli
          </button>
          <button
            type="button"
            onClick={() => onOpenDashboard('map')}
            className="whitespace-nowrap shrink-0 py-1 border-b-2 border-transparent hover:text-sky-500 transition-colors cursor-pointer"
          >
            Peta Rute
          </button>
          <button
            type="button"
            onClick={() => onOpenDashboard('recap')}
            className="whitespace-nowrap shrink-0 py-1 border-b-2 border-transparent hover:text-sky-500 transition-colors cursor-pointer"
          >
            Rekap Wilayah
          </button>
          <button
            type="button"
            onClick={() => onOpenDashboard('whatsapp')}
            className="whitespace-nowrap shrink-0 py-1 border-b-2 border-transparent hover:text-sky-500 transition-colors cursor-pointer"
          >
            Notifikasi WA
          </button>
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          {onOpenDrivePicker && (
            <button
              type="button"
              onClick={onOpenDrivePicker}
              className={`hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${secondaryBtn}`}
            >
              <FolderOpen className="w-3.5 h-3.5" />
              <span>{activeTabTitle ? `Sheet: ${activeTabTitle}` : 'Pilih Sheet'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onOpenDashboard('overview')}
            className="px-4 py-2 text-xs font-semibold text-white bg-[#13447C] hover:bg-[#0F3562] rounded-md transition-colors whitespace-nowrap shrink-0 shadow-sm cursor-pointer"
          >
            Buka Dashboard OS
          </button>
          {onSignOut && (
            <button
              type="button"
              onClick={onSignOut}
              title={userEmail ? `Keluar (${userEmail})` : 'Keluar Google'}
              aria-label="Keluar dari akun Google"
              className={`p-2 border rounded-md transition-colors shrink-0 cursor-pointer ${secondaryBtn}`}
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </header>

      {/* Isolated 3D WebGL Mount Container */}
      <div
        ref={mountRef}
        data-testid="three-canvas-container"
        className="absolute inset-x-0 top-16 bottom-0 z-0"
      />

      {webglFallback && (
        <div className="absolute inset-x-0 top-16 bottom-0 z-0 flex items-center justify-center bg-[#E8EEF5] p-8">
          <div className="max-w-md rounded-xl bg-white p-6 border border-slate-200 text-center">
            <Truck className="w-10 h-10 text-[#13447C] mx-auto mb-3" />
            <h2 className="text-lg font-display font-bold text-slate-900">
              Pratinjau 3D Memerlukan WebGL
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Anda tetap dapat memantau seluruh {stats.totalDo} Delivery Order secara langsung di Dashboard OS &amp; Peta Interaktif.
            </p>
            <button
              type="button"
              onClick={() => onOpenDashboard('overview')}
              className="mt-4 px-4 py-2 text-xs font-semibold text-white bg-[#13447C] rounded-md cursor-pointer"
            >
              Masuk ke Dashboard OS
            </button>
          </div>
        </div>
      )}

      {/* Left Hero Block (zero backdrop-blur over WebGL) */}
      <section
        aria-label="Ringkasan Monitoring"
        className={`pointer-events-auto absolute z-10 left-6 lg:left-10 top-22 lg:top-24 max-w-[380px] border rounded-xl p-5 shadow-sm transition-colors duration-500 ${surfaceCard}`}
      >
        <p
          className={`text-xs font-semibold tracking-tight truncate ${
            effectiveNight ? 'text-sky-300' : 'text-[#13447C]'
          }`}
        >
          Informa Cilegon Center Mall ·{' '}
          {activePeriodLabel
            ? activePeriodLabel
            : activeSheetTitle
              ? activeSheetTitle
              : syncSource === 'google-sheets-live'
                ? 'Live Google Sheet'
                : 'Google Sheets Monitor'}
        </p>
        <h1 className="mt-2 text-2xl lg:text-3xl font-display font-bold leading-tight text-balance">
          Monitoring Delivery Order Store dari Gudang hingga Customer
        </h1>
        <p className={`mt-3 text-sm leading-relaxed ${mutedText}`}>
          Armada container Informa, jalur kota Banten, terminal flagship, dan perumahan cluster dengan sinkronisasi Google Sheets API secara real-time.
        </p>

        {loadingSheet && (
          <div
            role="status"
            className={`mt-3 flex items-center gap-2 rounded-lg px-3 py-2 text-xs ${
              effectiveNight
                ? 'bg-sky-500/15 text-sky-200 border border-sky-400/25'
                : 'bg-sky-50 text-[#13447C] border border-sky-200'
            }`}
          >
            <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" />
            <span>Memuat data Google Sheets...</span>
          </div>
        )}

        {sheetError && (
          <div
            role="alert"
            className="mt-3 rounded-lg bg-red-500/15 border border-red-400/35 px-3 py-2 text-xs text-red-700 dark:text-red-200 flex items-center justify-between gap-2"
          >
            <span className={effectiveNight ? 'text-red-200' : 'text-red-700'}>
              {sheetError}
            </span>
            {onRetrySheet && (
              <button
                type="button"
                onClick={onRetrySheet}
                className="px-2 py-1 rounded bg-red-600 text-white text-[11px] font-semibold shrink-0 cursor-pointer"
              >
                Coba Lagi
              </button>
            )}
          </div>
        )}

        <div
          className={`mt-4 pt-3.5 border-t flex items-center gap-4 text-xs font-medium tabular-nums ${
            effectiveNight
              ? 'border-white/12 text-slate-300'
              : 'border-slate-200/80 text-slate-700'
          }`}
        >
          <span>
            <strong
              className={`font-mono ${effectiveNight ? 'text-white' : 'text-slate-900'}`}
            >
              {stats.totalDo}
            </strong>{' '}
            DO Aktif
          </span>
          <span aria-hidden="true" className="opacity-40">
            ·
          </span>
          <span>
            <strong
              className={`font-mono ${effectiveNight ? 'text-white' : 'text-slate-900'}`}
            >
              {stats.totalKoli}
            </strong>{' '}
            Total Koli
          </span>
          <span aria-hidden="true" className="opacity-40">
            ·
          </span>
          <span>
            <strong
              className={`font-mono ${
                effectiveNight ? 'text-emerald-300' : 'text-emerald-700'
              }`}
            >
              {stats.completionRate}%
            </strong>{' '}
            Diterima
          </span>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onOpenDashboard('overview')}
            className="px-4 py-2.5 text-xs font-semibold text-white bg-[#13447C] hover:bg-[#0F3562] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Buka Dashboard OS
          </button>
          <button
            type="button"
            onClick={() => onOpenDashboard('recap')}
            className={`px-4 py-2.5 text-xs font-semibold border rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${secondaryBtn}`}
          >
            Rekap Wilayah &amp; Export
          </button>
        </div>
      </section>

      {/* Active 3D Zone Spotlight Card (Bottom-Right above zoom controls) */}
      {spotlightOrder && (
        <aside
          aria-label="Sorotan Zona 3D"
          className={`hidden sm:block pointer-events-auto absolute z-10 right-6 lg:right-10 bottom-24 w-72 border rounded-xl p-4 shadow-sm transition-colors duration-500 ${surfaceCard}`}
        >
          <div className={`flex items-center justify-between gap-2 text-xs ${mutedText}`}>
            <span
              className={`font-semibold truncate ${
                effectiveNight ? 'text-white' : 'text-slate-900'
              }`}
            >
              {hoveredHotspot || currentPreset.label}
            </span>
            <span
              className={`font-mono shrink-0 ${
                effectiveNight ? 'text-sky-300' : 'text-[#13447C]'
              }`}
            >
              {stats.counts[currentPreset.stageKey]} DO
            </span>
          </div>
          <div
            className={`mt-2 pt-2 border-t ${
              effectiveNight ? 'border-white/10' : 'border-slate-100'
            }`}
          >
            <p className="text-xs font-mono font-semibold text-sky-500 truncate">
              {spotlightOrder.noDo}
            </p>
            <p className="text-sm font-medium truncate mt-0.5">
              {spotlightOrder.customerName}
            </p>
            <p className={`text-xs truncate mt-0.5 ${mutedText}`}>
              {spotlightOrder.koli} Koli · {spotlightOrder.cityCategory}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onSelectOrderFrom3D(spotlightOrder)}
            className={`mt-3 w-full py-1.5 px-3 text-xs font-semibold border rounded-md transition-colors cursor-pointer ${secondaryBtn}`}
          >
            Inspeksi DO di Dashboard
          </button>
        </aside>
      )}

      {/* Bottom Collapsible 3D Scene + Time-of-Day Lighting Dock */}
      <div className="pointer-events-auto absolute z-20 bottom-5 left-6 lg:left-10 flex flex-col items-start gap-2">
        <button
          type="button"
          onClick={() => setDockCollapsed((v) => !v)}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border rounded-md shadow-sm cursor-pointer ${surfaceCard}`}
        >
          {dockCollapsed ? (
            <>
              <ChevronUp className="w-3.5 h-3.5" />
              <span>Tampilkan Kontrol 3D</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5" />
              <span>Sembunyikan Kontrol</span>
            </>
          )}
        </button>

        {!dockCollapsed && (
          <div
            className={`flex flex-wrap items-center gap-2 p-1.5 border rounded-lg shadow-sm max-w-[92vw] transition-colors duration-500 ${surfaceCard}`}
          >
            <div
              role="tablist"
              aria-label="Pilih Zona 3D"
              className="flex items-center gap-1 overflow-x-auto"
            >
              {SCENE_PRESETS.map((preset) => {
                const active = preset.id === activeScene;
                const Icon =
                  preset.id === 1
                    ? Truck
                    : preset.id === 2
                      ? Warehouse
                      : preset.id === 3
                        ? Compass
                        : preset.id === 4
                          ? Building2
                          : Home;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => onSelectScene(preset.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-[#13447C] text-white'
                        : effectiveNight
                          ? 'text-slate-300 hover:bg-white/10'
                          : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{preset.shortLabel}</span>
                  </button>
                );
              })}
            </div>

            <div
              aria-label="Mode Pencahayaan Pagi dan Malam"
              className={`flex items-center gap-1 pl-2 border-l ${
                effectiveNight ? 'border-white/15' : 'border-slate-200'
              }`}
            >
              {(
                [
                  { id: 'auto', label: 'Auto', Icon: SunMoon },
                  { id: 'day', label: 'Pagi', Icon: Sun },
                  { id: 'night', label: 'Malam', Icon: Moon },
                ] as const
              ).map(({ id, label, Icon }) => {
                const active = lightingMode === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setLightingMode(id)}
                    aria-pressed={active}
                    title={
                      id === 'auto'
                        ? `Otomatis (${effectiveNight ? 'Malam Aktif' : 'Pagi Terang'})`
                        : `Mode ${label}`
                    }
                    className={`inline-flex items-center gap-1 px-2.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-[#13447C] text-white'
                        : effectiveNight
                          ? 'text-slate-300 hover:bg-white/10'
                          : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Bottom-Right Zoom & Reset Camera Controls */}
      <div
        className={`pointer-events-auto absolute z-20 bottom-5 right-6 lg:right-10 flex items-center gap-1.5 border rounded-lg p-1 shadow-sm transition-colors duration-500 ${surfaceCard}`}
      >
        <button
          type="button"
          aria-label="Perbesar Kamera 3D"
          onClick={() => cameraActionRef.current?.zoomBy(0.82)}
          className={`w-9 h-9 inline-flex items-center justify-center rounded-md cursor-pointer ${
            effectiveNight ? 'hover:bg-white/10' : 'hover:bg-slate-100'
          }`}
        >
          <Plus className="w-4 h-4" />
        </button>
        <button
          type="button"
          aria-label="Perkecil Kamera 3D"
          onClick={() => cameraActionRef.current?.zoomBy(1.2)}
          className={`w-9 h-9 inline-flex items-center justify-center rounded-md cursor-pointer ${
            effectiveNight ? 'hover:bg-white/10' : 'hover:bg-slate-100'
          }`}
        >
          <Minus className="w-4 h-4" />
        </button>
        <button
          type="button"
          aria-label="Reset Kamera 3D"
          onClick={() => cameraActionRef.current?.resetView()}
          className={`w-9 h-9 inline-flex items-center justify-center rounded-md cursor-pointer ${
            effectiveNight ? 'hover:bg-white/10' : 'hover:bg-slate-100'
          }`}
        >
          <RotateCcw className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
