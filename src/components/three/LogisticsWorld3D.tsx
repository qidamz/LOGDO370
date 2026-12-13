import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  Box,
  ChevronDown,
  ChevronUp,
  Compass,
  MapPin,
  Minus,
  Plus,
  RotateCcw,
  Truck,
  Warehouse,
} from 'lucide-react';
import type { DashboardStats, DeliveryOrder, Scene3DId } from '../../types/delivery';
import {
  buildDeliveryTruck,
  buildForklift,
  buildGantryCrane,
  buildModernStoreBuilding,
  buildTree,
  buildWarehouseRack,
  createRoadStripeTexture,
  createSharedMaterials,
  createTruckLiveryTexture,
} from './logisticsAssets';

interface LogisticsWorld3DProps {
  orders: DeliveryOrder[];
  stats: DashboardStats;
  activeScene: Scene3DId;
  onSelectScene: (scene: Scene3DId) => void;
  onOpenDashboard: (tab?: 'overview' | 'map' | 'logbook' | 'whatsapp' | 'team', stageFilter?: string) => void;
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
    label: 'Loading Dock Store',
    shortLabel: '01 Loading',
    stageKey: 'siap_kirim',
    pos: [-1, 17, 29],
    target: [-23, 1.5, 6],
    roofLift: 0,
  },
  {
    id: 2,
    label: 'Interior Gudang & Koli',
    shortLabel: '02 Gudang',
    stageKey: 'persiapan',
    pos: [-7, 13.5, 20],
    target: [-28, 2.2, 6],
    roofLift: 1,
  },
  {
    id: 3,
    label: 'Jaringan Rute Pengiriman',
    shortLabel: '03 Rute Tol',
    stageKey: 'dalam_pengiriman',
    pos: [2, 23, 30],
    target: [0, 0.5, 2],
    roofLift: 0,
  },
  {
    id: 4,
    label: 'Terminal Hub & Ekspedisi',
    shortLabel: '04 Terminal',
    stageKey: 'siap_kirim',
    pos: [45, 19, 13],
    target: [26, 2.5, -8],
    roofLift: 0,
  },
  {
    id: 5,
    label: 'Zona Pengiriman Customer',
    shortLabel: '05 Customer',
    stageKey: 'diterima',
    pos: [42, 16, 36],
    target: [23, 3.0, 18],
    roofLift: 0,
  },
];

const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();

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

export function LogisticsWorld3D({
  orders,
  stats,
  activeScene,
  onSelectScene,
  onOpenDashboard,
  onSelectOrderFrom3D,
}: LogisticsWorld3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [webglFallback, setWebglFallback] = useState(false);
  const [hoveredHotspot, setHoveredHotspot] = useState<string | null>(null);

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
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglFallback(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    const scene = new THREE.Scene();
    const bgColor = new THREE.Color(0xeef0f3);
    scene.background = bgColor;
    scene.fog = new THREE.Fog(0xeef0f3, 72, 165);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.5, 280);
    const initialPreset = SCENE_PRESETS.find((p) => p.id === sceneRef.current) ?? SCENE_PRESETS[0];
    camera.position.set(...initialPreset.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...initialPreset.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI * 0.46;
    controls.minPolarAngle = Math.PI * 0.14;
    controls.minDistance = 12;
    controls.maxDistance = 82;
    controls.update();

    // Warm sun + cool hemisphere fill
    const hemi = new THREE.HemisphereLight(0xf8fafc, 0xcbd5e1, 0.78);
    hemi.position.set(0, 45, 0);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 2.05);
    keyLight.position.set(34, 48, 28);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.left = -52;
      keyLight.shadow.camera.right = 52;
      keyLight.shadow.camera.top = 52;
      keyLight.shadow.camera.bottom = -52;
      keyLight.shadow.camera.near = 4;
      keyLight.shadow.camera.far = 140;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xe0f2fe, 0.65);
    rimLight.position.set(-36, 22, -30);
    scene.add(rimLight);

    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
    const mats = createSharedMaterials(maxAnisotropy);
    const redLiveryTex = createTruckLiveryTexture('ST CILEGON', 'DELIVERY ORDER', '#C81E1E');
    redLiveryTex.anisotropy = maxAnisotropy;
    const roadTex = createRoadStripeTexture();
    roadTex.anisotropy = maxAnisotropy;

    // Ground Terrain Base (y = 0)
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(260, 260),
      new THREE.MeshStandardMaterial({ color: 0xe6eae5, roughness: 0.94, metalness: 0.0 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    // Coastal bay water on east flank (Zone 4)
    const waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(66, 90), mats.water);
    waterMesh.rotation.x = -Math.PI / 2;
    waterMesh.position.set(54, 0.03, -12);
    scene.add(waterMesh);

    // Clickable Zone Hitboxes for raycasting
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
    // ZONE 1 & 2: ST CILEGON WAREHOUSE & LOADING DOCK (x = -26, z = 6)
    // =========================================================================
    const warehouseGroup = new THREE.Group();
    warehouseGroup.position.set(-26, 0, 6);
    scene.add(warehouseGroup);

    // Concrete loading yard apron (offset +0.025 to avoid z-fighting)
    const apron = new THREE.Mesh(new THREE.BoxGeometry(24, 0.08, 22), mats.concrete);
    apron.position.set(3, 0.04, 0);
    apron.receiveShadow = true;
    warehouseGroup.add(apron);

    // Warehouse interior floor
    const whFloor = new THREE.Mesh(
      new THREE.BoxGeometry(15.2, 0.12, 13.6),
      new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.78 })
    );
    whFloor.position.set(-1.5, 0.08, 0);
    whFloor.receiveShadow = true;
    warehouseGroup.add(whFloor);

    // Back and side walls (open front/right cutaway for Scene 2 visibility!)
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(15.4, 5.2, 0.35), mats.wallLight);
    backWall.position.set(-1.5, 2.6, -6.8);
    backWall.castShadow = true;
    warehouseGroup.add(backWall);

    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.35, 5.2, 13.8), mats.wallLight);
    leftWall.position.set(-9.1, 2.6, 0);
    leftWall.castShadow = true;
    warehouseGroup.add(leftWall);

    // Crimson fascia stripe on walls
    const backStripe = new THREE.Mesh(new THREE.BoxGeometry(15.5, 0.55, 0.4), mats.redPaint);
    backStripe.position.set(-1.5, 4.95, -6.8);
    warehouseGroup.add(backStripe);

    const leftStripe = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.55, 13.9), mats.redPaint);
    leftStripe.position.set(-9.1, 4.95, 0);
    warehouseGroup.add(leftStripe);

    // Loading dock bays on East wall (facing trucks)
    const dockWallTop = new THREE.Mesh(new THREE.BoxGeometry(0.35, 1.8, 13.8), mats.wallLight);
    dockWallTop.position.set(6.1, 4.3, 0);
    warehouseGroup.add(dockWallTop);

    for (const dz of [-4.2, 0, 4.2]) {
      const bayFrame = new THREE.Mesh(new THREE.BoxGeometry(0.42, 2.7, 2.6), mats.slateMetal);
      bayFrame.position.set(6.1, 1.45, dz);
      warehouseGroup.add(bayFrame);
      const bayRoll = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.9, 2.3), mats.redPaint);
      bayRoll.position.set(6.1, 2.35, dz);
      warehouseGroup.add(bayRoll);
    }

    // Retractable / Cutaway Roof Group (lifts smoothly in Scene 2!)
    const roofGroup = new THREE.Group();
    const mainRoof = new THREE.Mesh(new THREE.BoxGeometry(15.8, 0.28, 14.2), mats.wallLight);
    mainRoof.position.set(-1.5, 5.34, 0);
    mainRoof.castShadow = true;
    roofGroup.add(mainRoof);

    const roofCrimsonTrim = new THREE.Mesh(new THREE.BoxGeometry(16.0, 0.16, 14.4), mats.redPaint);
    roofCrimsonTrim.position.set(-1.5, 5.48, 0);
    roofGroup.add(roofCrimsonTrim);

    // Rooftop sign block
    const roofSign = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.75, 0.5), mats.redPaint);
    roofSign.position.set(-1.5, 5.95, 5.2);
    roofGroup.add(roofSign);
    warehouseGroup.add(roofGroup);

    // Interior Pallet Racks (4 racks with status-colored koli)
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

    // Interior Forklifts (animated along aisle)
    const forkliftA = buildForklift(mats);
    forkliftA.position.set(1.2, 0.14, -3.2);
    warehouseGroup.add(forkliftA);

    const forkliftB = buildForklift(mats);
    forkliftB.position.set(2.8, 0.14, 3.0);
    forkliftB.rotation.y = Math.PI;
    warehouseGroup.add(forkliftB);

    // Docked Delivery Trucks outside Loading Bays
    const dockedTruck1 = buildDeliveryTruck(mats, 'store-red', redLiveryTex);
    dockedTruck1.position.set(9.2, 0.08, -4.2);
    dockedTruck1.rotation.y = Math.PI / 2;
    warehouseGroup.add(dockedTruck1);

    const dockedTruck2 = buildDeliveryTruck(mats, 'store-red', redLiveryTex);
    dockedTruck2.position.set(9.2, 0.08, 0);
    dockedTruck2.rotation.y = Math.PI / 2;
    warehouseGroup.add(dockedTruck2);

    const dockedTruck3 = buildDeliveryTruck(mats, 'sewa-white');
    dockedTruck3.position.set(9.2, 0.08, 4.2);
    dockedTruck3.rotation.y = Math.PI / 2;
    warehouseGroup.add(dockedTruck3);

    registerHitbox(-24, 3, 6, 22, 7, 18, 2, 'Gudang ST Cilegon · Rak Koli');
    registerHitbox(-16, 2, 6, 8, 5, 14, 1, 'Loading Dock · Armada Siap Kirim');

    // =========================================================================
    // ZONE 3: CURVED ROAD NETWORK & ANIMATED FLEET (Center x=0, z=0)
    // =========================================================================
    const mainRouteCurve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(-12, 0.06, 12),
        new THREE.Vector3(-4, 0.06, 10),
        new THREE.Vector3(3, 0.06, 2),
        new THREE.Vector3(10, 0.06, -6),
        new THREE.Vector3(21, 0.06, -8),
        new THREE.Vector3(26, 0.06, 4),
        new THREE.Vector3(19, 0.06, 16),
        new THREE.Vector3(6, 0.06, 18),
        new THREE.Vector3(-6, 0.06, 16),
      ],
      true
    );

    const roadTubeGeo = new THREE.TubeGeometry(mainRouteCurve, 96, 1.85, 4, true);
    roadTubeGeo.scale(1, 0.03, 1);
    const roadMesh = new THREE.Mesh(
      roadTubeGeo,
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: roadTex,
        roughness: 0.85,
        metalness: 0.02,
      })
    );
    roadMesh.position.y = 0.06;
    roadMesh.receiveShadow = true;
    scene.add(roadMesh);

    // Connector spur from Warehouse Apron to Main Loop
    const spurRoad = new THREE.Mesh(
      new THREE.BoxGeometry(10, 0.05, 3.2),
      new THREE.MeshStandardMaterial({ color: 0xb8bec7, roughness: 0.85 })
    );
    spurRoad.position.set(-14, 0.05, 12);
    scene.add(spurRoad);

    // Moving Delivery Trucks along main route spline
    const movingTrucks: Array<{ mesh: THREE.Group; offset: number; speed: number }> = [
      { mesh: buildDeliveryTruck(mats, 'store-red', redLiveryTex), offset: 0.05, speed: 0.038 },
      { mesh: buildDeliveryTruck(mats, 'store-red', redLiveryTex), offset: 0.38, speed: 0.034 },
      { mesh: buildDeliveryTruck(mats, 'sewa-white'), offset: 0.72, speed: 0.031 },
    ];
    for (const mt of movingTrucks) {
      scene.add(mt.mesh);
    }

    registerHitbox(2, 2, 4, 18, 4, 18, 3, 'Koridor Rute Cilegon – Serang');

    // =========================================================================
    // ZONE 4: TERMINAL HUB & GANTRY CRANE (x = 26, z = -10)
    // =========================================================================
    const hubGroup = new THREE.Group();
    hubGroup.position.set(26, 0, -10);
    scene.add(hubGroup);

    const hubDeck = new THREE.Mesh(new THREE.BoxGeometry(24, 0.16, 20), mats.concrete);
    hubDeck.position.set(0, 0.08, 0);
    hubDeck.receiveShadow = true;
    hubGroup.add(hubDeck);

    const gantryCrane = buildGantryCrane(mats);
    gantryCrane.position.set(2, 0.16, 0);
    hubGroup.add(gantryCrane);

    // Container stacks
    const containerGeo = new THREE.BoxGeometry(4.0, 1.65, 1.75);
    const containerCoords: Array<[number, number, number, THREE.Material]> = [
      [-6.2, 0.98, -4.5, mats.redPaint],
      [-6.2, 2.63, -4.5, mats.whitePaint],
      [-6.2, 0.98, -2.2, mats.slateMetal],
      [-6.2, 0.98, 3.8, mats.redPaint],
      [-6.2, 0.98, 6.0, mats.statusReady],
    ];
    for (const [cx, cy, cz, cMat] of containerCoords) {
      const c = new THREE.Mesh(containerGeo, cMat);
      c.position.set(cx, cy, cz);
      c.castShadow = true;
      hubGroup.add(c);
    }

    const hubTruck = buildDeliveryTruck(mats, 'store-red', redLiveryTex);
    hubTruck.position.set(2, 0.16, 6.2);
    hubTruck.rotation.y = Math.PI / 2;
    hubGroup.add(hubTruck);

    registerHitbox(26, 4, -10, 22, 9, 18, 4, 'Terminal Hub & Armada Ekspedisi');

    // =========================================================================
    // ZONE 5: CUSTOMER & STORE DISTRICT (x = 23, z = 18)
    // =========================================================================
    const cityGroup = new THREE.Group();
    cityGroup.position.set(23, 0, 18);
    scene.add(cityGroup);

    const cityPlaza = new THREE.Mesh(new THREE.BoxGeometry(22, 0.12, 18), mats.concrete);
    cityPlaza.position.set(0, 0.06, 0);
    cityPlaza.receiveShadow = true;
    cityGroup.add(cityPlaza);

    const b1 = buildModernStoreBuilding(mats, 5.2, 8.2, 4.6, 'crimson-tower');
    b1.position.set(4.5, 0.12, -2.5);
    cityGroup.add(b1);

    const b2 = buildModernStoreBuilding(mats, 4.8, 4.8, 4.2, 'cream-store');
    b2.position.set(-2.5, 0.12, -2.8);
    cityGroup.add(b2);

    const b3 = buildModernStoreBuilding(mats, 4.4, 3.6, 3.8, 'glass-hub');
    b3.position.set(-4.2, 0.12, 3.6);
    cityGroup.add(b3);

    const customerTruck = buildDeliveryTruck(mats, 'store-red', redLiveryTex);
    customerTruck.position.set(2.5, 0.12, 4.6);
    customerTruck.rotation.y = -Math.PI / 3;
    cityGroup.add(customerTruck);

    registerHitbox(23, 4, 18, 20, 9, 16, 5, 'Zona Pengiriman Customer');

    // =========================================================================
    // LANDSCAPING TREES (Balanced Isometric Clusters)
    // =========================================================================
    const treeCoords: Array<[number, number, number]> = [
      [-37, -6, 1.05],
      [-38, 2, 0.9],
      [-36, 14, 1.15],
      [-14, -7, 0.95],
      [-6, -9, 1.1],
      [6, -13, 0.85],
      [11, 8, 1.0],
      [-2, 24, 1.15],
      [10, 24, 0.92],
      [35, 11, 1.05],
      [35, 25, 0.9],
      [12, -20, 1.1],
    ];
    for (const [tx, tz, ts] of treeCoords) {
      const tree = buildTree(mats, ts);
      tree.position.set(tx, 0, tz);
      scene.add(tree);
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
        const len = THREE.MathUtils.clamp(_vec3A.length() * factor, 12, 78);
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

    const craneTrolley = gantryCrane.getObjectByName('craneTrolley');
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

      // Animate moving trucks along spline
      for (const mt of movingTrucks) {
        const t = (elapsed * mt.speed + mt.offset) % 1;
        const lookT = (t + 0.012) % 1;
        mainRouteCurve.getPointAt(t, _vec3A);
        mainRouteCurve.getPointAt(lookT, _vec3B);
        mt.mesh.position.copy(_vec3A);
        mt.mesh.lookAt(_vec3B);
      }

      // Animate warehouse forklifts & gantry crane trolley
      forkliftA.position.z = Math.sin(elapsed * 0.7) * 3.4;
      forkliftA.rotation.y = Math.cos(elapsed * 0.7) >= 0 ? 0 : Math.PI;
      forkliftB.position.z = -Math.sin(elapsed * 0.55) * 3.2;

      if (craneTrolley) {
        craneTrolley.position.x = Math.sin(elapsed * 0.45) * 3.6;
      }

      // Smooth cutaway roof lift for Scene 2
      currentRoofLift = THREE.MathUtils.damp(currentRoofLift, desiredRoofLift, 6, dt);
      roofGroup.position.y = currentRoofLift * 6.5;
      roofGroup.visible = currentRoofLift < 0.92;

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

  return (
    <div
      className="relative w-full h-screen overflow-hidden bg-[#EEF0F3] select-none"
      data-testid="world-3d-root"
      data-scene={activeScene}
    >
      {/* Top Bar Contract: 3 clean zones matching Video 1 */}
      <header className="relative z-20 flex items-center justify-between gap-8 px-6 lg:px-10 h-16 bg-white/95 border-b border-slate-200/80">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => onSelectScene(1)}
          className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-red-600 rounded-md"
        >
          <span className="inline-flex items-center justify-center w-8 h-8 rounded-md bg-[#C81E1E] text-white font-display font-bold text-sm">
            CD
          </span>
          <span className="text-lg font-display font-bold tracking-tight text-slate-900">
            Cilegon DO
          </span>
        </button>

        {/* Zone 2: 4-5 concise single-line nav links */}
        <nav
          aria-label="Navigasi Utama"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
        >
          <button
            type="button"
            onClick={() => onSelectScene(1)}
            className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
              activeScene === 1
                ? 'border-[#C81E1E] text-slate-900 font-semibold'
                : 'border-transparent hover:text-slate-900'
            }`}
          >
            Loading Store
          </button>
          <button
            type="button"
            onClick={() => onSelectScene(2)}
            className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
              activeScene === 2
                ? 'border-[#C81E1E] text-slate-900 font-semibold'
                : 'border-transparent hover:text-slate-900'
            }`}
          >
            Gudang Koli
          </button>
          <button
            type="button"
            onClick={() => onOpenDashboard('map')}
            className="whitespace-nowrap shrink-0 py-1 border-b-2 border-transparent hover:text-slate-900 transition-colors cursor-pointer"
          >
            Peta Rute
          </button>
          <button
            type="button"
            onClick={() => onOpenDashboard('whatsapp')}
            className="whitespace-nowrap shrink-0 py-1 border-b-2 border-transparent hover:text-slate-900 transition-colors cursor-pointer"
          >
            Notifikasi WA
          </button>
          <button
            type="button"
            onClick={() => onOpenDashboard('logbook')}
            className="whitespace-nowrap shrink-0 py-1 border-b-2 border-transparent hover:text-slate-900 transition-colors cursor-pointer"
          >
            Logbook DO
          </button>
        </nav>

        {/* Zone 3: 1 primary CTA */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={() => onOpenDashboard('overview')}
            className="px-4 py-2 text-xs font-semibold text-white bg-[#C81E1E] hover:bg-[#A91818] rounded-md transition-colors whitespace-nowrap shrink-0 shadow-sm cursor-pointer"
          >
            Buka Dashboard OS
          </button>
        </div>
      </header>

      {/* Isolated 3D WebGL Mount Container */}
      <div
        ref={mountRef}
        data-testid="three-canvas-container"
        className="absolute inset-x-0 top-16 bottom-0 z-0"
      />

      {webglFallback && (
        <div className="absolute inset-x-0 top-16 bottom-0 z-0 flex items-center justify-center bg-[#EEF0F3] p-8">
          <div className="max-w-md rounded-xl bg-white p-6 border border-slate-200 text-center">
            <Truck className="w-10 h-10 text-[#C81E1E] mx-auto mb-3" />
            <h2 className="text-lg font-display font-bold text-slate-900">
              Pratinjau 3D Memerlukan WebGL
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Anda tetap dapat memantau seluruh 126 Delivery Order secara langsung di Dashboard OS & Peta Interaktif.
            </p>
            <button
              type="button"
              onClick={() => onOpenDashboard('overview')}
              className="mt-4 px-4 py-2 text-xs font-semibold text-white bg-[#C81E1E] rounded-md cursor-pointer"
            >
              Masuk ke Dashboard OS
            </button>
          </div>
        </div>
      )}

      {/* Left Hero Block matching Video 1 layout (solid/rgba surface, zero backdrop-blur over WebGL) */}
      <section
        aria-label="Ringkasan Monitoring"
        className="pointer-events-auto absolute z-10 left-6 lg:left-10 top-22 lg:top-24 max-w-[380px] bg-white/95 border border-slate-200/90 rounded-xl p-5 shadow-sm"
      >
        <p className="text-xs font-medium text-[#C81E1E] tracking-tight">
          ST Cilegon &amp; IE Cilegon · Real-Time Delivery Monitor
        </p>
        <h1 className="mt-2 text-2xl lg:text-3xl font-display font-bold text-slate-900 leading-tight text-balance">
          Monitoring Delivery Order Store dari Gudang hingga Customer
        </h1>
        <p className="mt-3 text-sm text-slate-600 leading-relaxed">
          Pantau kesiapan koli, alokasi RT armada, peta rute pengiriman Banten, serta notifikasi WhatsApp otomatis dalam satu sistem terpadu.
        </p>

        {/* Unboxed tabular summary line */}
        <div className="mt-4 pt-3.5 border-t border-slate-200/80 flex items-center gap-4 text-xs font-medium text-slate-700 tabular-nums">
          <span>
            <strong className="text-slate-900 font-mono">{stats.totalDo}</strong> DO Aktif
          </span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span>
            <strong className="text-slate-900 font-mono">{stats.totalKoli}</strong> Total Koli
          </span>
          <span aria-hidden="true" className="text-slate-300">
            ·
          </span>
          <span>
            <strong className="text-emerald-700 font-mono">{stats.completionRate}%</strong> Diterima
          </span>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onOpenDashboard('overview')}
            className="px-4 py-2.5 text-xs font-semibold text-white bg-[#C81E1E] hover:bg-[#A91818] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Buka Dashboard OS
          </button>
          <button
            type="button"
            onClick={() => onOpenDashboard('map')}
            className="px-4 py-2.5 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Lihat Peta Interaktif
          </button>
        </div>
      </section>

      {/* Active 3D Zone Spotlight Card (Bottom-Right above zoom controls) */}
      {spotlightOrder && (
        <aside
          aria-label="Sorotan Zona 3D"
          className="hidden sm:block pointer-events-auto absolute z-10 right-6 lg:right-10 bottom-24 w-72 bg-white/94 border border-slate-200/90 rounded-xl p-4 shadow-sm"
        >
          <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
            <span className="font-semibold text-slate-900 truncate">
              {hoveredHotspot || currentPreset.label}
            </span>
            <span className="font-mono text-[#C81E1E] shrink-0">
              {stats.counts[currentPreset.stageKey]} DO
            </span>
          </div>
          <div className="mt-2 pt-2 border-t border-slate-100">
            <p className="text-xs font-mono font-semibold text-slate-800 truncate">
              {spotlightOrder.noDo}
            </p>
            <p className="text-sm font-medium text-slate-900 truncate mt-0.5">
              {spotlightOrder.customerName}
            </p>
            <p className="text-xs text-slate-500 truncate mt-0.5">
              {spotlightOrder.koli} Koli · {spotlightOrder.region}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onSelectOrderFrom3D(spotlightOrder)}
            className="mt-3 w-full py-1.5 px-3 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors cursor-pointer"
          >
            Inspeksi DO di Dashboard
          </button>
        </aside>
      )}

      {/* Bottom Collapsible 3D Scene Dock (matching Video 1 switcher bar + Three.js skill dock) */}
      <div className="pointer-events-auto absolute z-20 bottom-5 left-6 lg:left-10 flex flex-col items-start gap-2">
        <button
          type="button"
          onClick={() => setDockCollapsed((v) => !v)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white/95 border border-slate-200 rounded-md shadow-sm hover:bg-slate-50 cursor-pointer"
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
            role="tablist"
            aria-label="Pilih Zona 3D"
            className="flex items-center gap-1.5 p-1.5 bg-white/95 border border-slate-200 rounded-lg shadow-sm overflow-x-auto max-w-[92vw]"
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
                        ? Box
                        : MapPin;
              return (
                <button
                  key={preset.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onSelectScene(preset.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#C81E1E] text-white'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{preset.shortLabel}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Bottom-Right Zoom & Reset Camera Controls (matching Video 1) */}
      <div className="pointer-events-auto absolute z-20 bottom-5 right-6 lg:right-10 flex items-center gap-1.5 bg-white/95 border border-slate-200 rounded-lg p-1 shadow-sm">
        <button
          type="button"
          aria-label="Perbesar Kamera 3D"
          onClick={() => cameraActionRef.current?.zoomBy(0.82)}
          className="w-9 h-9 inline-flex items-center justify-center rounded-md text-slate-700 hover:bg-slate-100 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
        </button>
        <button
          type="button"
          aria-label="Perkecil Kamera 3D"
          onClick={() => cameraActionRef.current?.zoomBy(1.2)}
          className="w-9 h-9 inline-flex items-center justify-center rounded-md text-slate-700 hover:bg-slate-100 cursor-pointer"
        >
          <Minus className="w-4 h-4" />
        </button>
        <button
          type="button"
          aria-label="Reset Kamera 3D"
          onClick={() => cameraActionRef.current?.resetView()}
          className="w-9 h-9 inline-flex items-center justify-center rounded-md text-slate-700 hover:bg-slate-100 cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
