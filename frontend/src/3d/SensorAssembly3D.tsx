import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { HARDWARE_COMPONENTS, AssemblyLayer, HardwareComponentSpec } from '../hardware/componentCatalog';

export type AssemblyViewMode =
  | 'Complete Assembly'
  | 'Exploded Assembly'
  | 'Cross-Section'
  | 'Internal Electronics'
  | 'Sensing Coil Assembly'
  | 'Battery and Power Assembly'
  | 'Mechanical Structure'
  | 'Connector and Cable Assembly';

export const ASSEMBLY_VIEW_MODES: AssemblyViewMode[] = [
  'Complete Assembly',
  'Exploded Assembly',
  'Cross-Section',
  'Internal Electronics',
  'Sensing Coil Assembly',
  'Battery and Power Assembly',
  'Mechanical Structure',
  'Connector and Cable Assembly',
];

interface Props {
  selectedId: string;
  onSelectComponent: (spec: HardwareComponentSpec) => void;
  viewMode: AssemblyViewMode;
  showLabels: boolean;
  housingTransparent: boolean;
  visibleLayers: Record<AssemblyLayer, boolean>;
  txPulsePreview: boolean;
  fitSignal: number;
  resetCamSignal: number;
}

interface PerimeterLabel {
  id: string;
  markerNum: number;
  label: string;
  markerX: number;
  markerY: number;
  pillX: number;
  pillY: number;
  side: 'left' | 'right';
}

export const SensorAssembly3D: React.FC<Props> = ({
  selectedId,
  onSelectComponent,
  viewMode,
  showLabels,
  housingTransparent,
  visibleLayers,
  txPulsePreview,
  fitSignal,
  resetCamSignal,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const [labels, setLabels] = useState<PerimeterLabel[]>([]);
  const [viewportSize, setViewportSize] = useState({ w: 800, h: 560 });

  const stateRef = useRef({
    selectedId,
    viewMode,
    showLabels,
    housingTransparent,
    visibleLayers,
    txPulsePreview,
  });
  stateRef.current = {
    selectedId,
    viewMode,
    showLabels,
    housingTransparent,
    visibleLayers,
    txPulsePreview,
  };

  const onSelectRef = useRef(onSelectComponent);
  onSelectRef.current = onSelectComponent;

  const cameraRef = useRef<{
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    root: THREE.Group;
  } | null>(null);

  useEffect(() => {
    if (!cameraRef.current || resetCamSignal === 0) return;
    const { camera, controls } = cameraRef.current;
    camera.position.set(0.76, 0.50, 0.96);
    controls.target.set(0, 0.34, 0);
    controls.update();
  }, [resetCamSignal]);

  useEffect(() => {
    if (!cameraRef.current || fitSignal === 0) return;
    const { camera, controls, root } = cameraRef.current;
    const box = new THREE.Box3();
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh && obj.visible && obj.parent?.visible) {
        box.expandByObject(obj);
      }
    });
    if (!box.isEmpty()) {
      const center = box.getCenter(new THREE.Vector3());
      const size = box.getSize(new THREE.Vector3());
      const maxDim = Math.max(size.x, size.y, size.z, 0.3);
      const dist = maxDim * 1.75;
      controls.target.copy(center);
      const dir = camera.position.clone().sub(center).normalize();
      if (dir.lengthSq() < 0.01) dir.set(0.6, 0.3, 0.8).normalize();
      camera.position.copy(center.clone().add(dir.multiplyScalar(dist)));
      controls.update();
    }
  }, [fitSignal]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#040d1a');
    scene.fog = new THREE.FogExp2('#040d1a', 0.11);

    const initW = Math.max(container.clientWidth, 400);
    const initH = Math.max(container.clientHeight, 480);
    setViewportSize({ w: initW, h: initH });

    const camera = new THREE.PerspectiveCamera(38, initW / initH, 0.05, 30);
    camera.position.set(0.76, 0.50, 0.96);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(initW, initH);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !reducedMotion;
    controls.dampingFactor = 0.07;
    controls.target.set(0, 0.34, 0);
    controls.minDistance = 0.28;
    controls.maxDistance = 2.8;

    scene.add(new THREE.AmbientLight('#7dd3fc', 0.72));
    const keyLight = new THREE.DirectionalLight('#ffffff', 2.0);
    keyLight.position.set(1.6, 2.3, 1.5);
    keyLight.castShadow = true;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#06b6d4', 1.25);
    rimLight.position.set(-1.6, 0.8, -1.2);
    scene.add(rimLight);

    const fillLight = new THREE.PointLight('#38bdf8', 0.85, 3.5);
    fillLight.position.set(0, 0.18, 0.75);
    scene.add(fillLight);

    const grid = new THREE.GridHelper(1.8, 18, '#0e7490', '#0c2742');
    grid.position.y = 0;
    scene.add(grid);

    const root = new THREE.Group();
    scene.add(root);
    cameraRef.current = { camera, controls, root };

    interface PartEntry {
      compId: string;
      layer: AssemblyLayer;
      group: THREE.Group;
      basePos: THREE.Vector3;
      explodeOffset: THREE.Vector3;
      anchorLocal: THREE.Vector3;
      meshes: THREE.Mesh[];
      cutawaySwap?: { full: THREE.Mesh; cut: THREE.Mesh };
    }

    const partEntries: PartEntry[] = [];
    const clickableMeshes: THREE.Mesh[] = [];

    const registerPart = (
      compId: string,
      layer: AssemblyLayer,
      group: THREE.Group,
      explodeOffset: THREE.Vector3,
      anchorLocal: THREE.Vector3,
      cutawaySwap?: { full: THREE.Mesh; cut: THREE.Mesh },
    ) => {
      const meshes: THREE.Mesh[] = [];
      group.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.userData.compId = compId;
          meshes.push(m);
          clickableMeshes.push(m);
        }
      });
      root.add(group);
      partEntries.push({
        compId,
        layer,
        group,
        basePos: group.position.clone(),
        explodeOffset,
        anchorLocal,
        meshes,
        cutawaySwap,
      });
    };

    // Materials
    const matAlu = new THREE.MeshStandardMaterial({ color: '#1e4e79', metalness: 0.72, roughness: 0.32, side: THREE.DoubleSide });
    const matCap = new THREE.MeshStandardMaterial({ color: '#336b99', metalness: 0.78, roughness: 0.25 });
    const matSS = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.88, roughness: 0.22 });
    const matViton = new THREE.MeshStandardMaterial({ color: '#22c55e', roughness: 0.45, metalness: 0.05 });
    const matPCB = new THREE.MeshStandardMaterial({ color: '#065f46', roughness: 0.4, metalness: 0.2 });
    const matESP = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.5, metalness: 0.3 });
    const matCopper = new THREE.MeshStandardMaterial({ color: '#ea580c', metalness: 0.85, roughness: 0.22 });
    const matGold = new THREE.MeshStandardMaterial({ color: '#eab308', metalness: 0.85, roughness: 0.2 });
    const matPOM = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.45, metalness: 0.1, side: THREE.DoubleSide });
    const matBatt = new THREE.MeshStandardMaterial({ color: '#2563eb', roughness: 0.35, metalness: 0.2 });
    const matSubConn = new THREE.MeshStandardMaterial({ color: '#f59e0b', metalness: 0.6, roughness: 0.3 });
    const matKeller = new THREE.MeshStandardMaterial({ color: '#06b6d4', metalness: 0.75, roughness: 0.25 });
    const matMag = new THREE.MeshStandardMaterial({ color: '#a855f7', metalness: 0.3, roughness: 0.4 });
    const matLogger = new THREE.MeshStandardMaterial({ color: '#3b82f6', metalness: 0.5, roughness: 0.3 });

    // 1. Pressure Housing, End-Caps, Viton O-Rings, Recovery Bail & SubConn
    const housingGrp = new THREE.Group();
    const cylMat = matAlu.clone();
    cylMat.transparent = true;
    const cylFull = new THREE.Mesh(new THREE.CylinderGeometry(0.084, 0.084, 0.36, 48, 1, true), cylMat);
    cylFull.position.y = 0.427;
    const cylCut = new THREE.Mesh(new THREE.CylinderGeometry(0.084, 0.084, 0.36, 36, 1, true, 0, Math.PI * 1.15), cylMat);
    cylCut.position.y = 0.427;
    cylCut.visible = false;
    housingGrp.add(cylFull, cylCut);

    const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.084, 0.084, 0.022, 48), matCap);
    topCap.position.y = 0.618;
    const botCap = new THREE.Mesh(new THREE.CylinderGeometry(0.084, 0.084, 0.022, 48), matCap);
    botCap.position.y = 0.236;
    housingGrp.add(topCap, botCap);

    for (const oy of [0.599, 0.593, 0.255, 0.261]) {
      const oring = new THREE.Mesh(new THREE.TorusGeometry(0.074, 0.0022, 12, 48), matViton);
      oring.rotation.x = Math.PI / 2;
      oring.position.y = oy;
      housingGrp.add(oring);
    }

    const bailBase = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.014, 24), matSS);
    bailBase.position.y = 0.635;
    const bailRing = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.0055, 16, 36), matSS);
    bailRing.position.y = 0.658;
    const subconn = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.036, 20), matSubConn);
    subconn.position.set(0.036, 0.638, 0);
    const tether = new THREE.Mesh(new THREE.CylinderGeometry(0.0025, 0.0025, 0.10, 12), matSS);
    tether.position.y = 0.728;
    housingGrp.add(bailBase, bailRing, subconn, tether);
    registerPart('PRESSURE_HOUSING', 'mechanical', housingGrp, new THREE.Vector3(0, 0.16, 0), new THREE.Vector3(0.084, 0.58, 0), { full: cylFull, cut: cylCut });

    // 2. Main PCB + ESP32-S3
    const espGrp = new THREE.Group();
    const pcbMesh = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.003, 0.095), matPCB);
    pcbMesh.position.set(0, 0.485, 0);
    const espBody = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.009, 0.0254), matESP);
    espBody.position.set(-0.015, 0.491, -0.022);
    const rfCan = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.004, 0.018), matSS);
    rfCan.position.set(-0.032, 0.496, -0.022);
    const rod1 = new THREE.Mesh(new THREE.CylinderGeometry(0.0025, 0.0025, 0.32, 12), matSS);
    rod1.position.set(-0.056, 0.425, 0);
    const rod2 = new THREE.Mesh(new THREE.CylinderGeometry(0.0025, 0.0025, 0.32, 12), matSS);
    rod2.position.set(0.056, 0.425, 0);
    espGrp.add(pcbMesh, espBody, rfCan, rod1, rod2);
    registerPart('ESP32_S3', 'electronics', espGrp, new THREE.Vector3(0, 0.24, 0.09), new THREE.Vector3(-0.02, 0.495, -0.02));

    // 3. TX Driver
    const txDrvGrp = new THREE.Group();
    const txBoard = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.012, 0.028), matCopper);
    txBoard.position.set(0.03, 0.493, -0.022);
    const mosfet1 = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.018, 0.005), matSS);
    mosfet1.position.set(0.025, 0.502, -0.028);
    const mosfet2 = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.018, 0.005), matSS);
    mosfet2.position.set(0.039, 0.502, -0.028);
    txDrvGrp.add(txBoard, mosfet1, mosfet2);
    registerPart('TX_DRIVER', 'electronics', txDrvGrp, new THREE.Vector3(0.14, 0.24, -0.06), new THREE.Vector3(0.035, 0.50, -0.025));

    // 4. RX AFE & ADS1256
    const rxAfeGrp = new THREE.Group();
    const afeCan = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.011, 0.034), matGold);
    afeCan.position.set(0.025, 0.492, 0.022);
    rxAfeGrp.add(afeCan);
    registerPart('RX_AFE', 'electronics', rxAfeGrp, new THREE.Vector3(0.14, 0.24, 0.08), new THREE.Vector3(0.03, 0.495, 0.025));

    // 5. MicroSD + DS3231 Logger
    const logGrp = new THREE.Group();
    const sdSlot = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.006, 0.016), matLogger);
    sdSlot.position.set(-0.035, 0.49, 0.025);
    const rtcCoin = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.004, 20), matSS);
    rtcCoin.position.set(-0.012, 0.489, 0.025);
    logGrp.add(sdSlot, rtcCoin);
    registerPart('DATA_LOGGER', 'electronics', logGrp, new THREE.Vector3(-0.14, 0.24, 0.08), new THREE.Vector3(-0.035, 0.495, 0.025));

    // 6. Battery Pack
    const battGrp = new THREE.Group();
    const battBox = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.14, 0.068), matBatt);
    battBox.position.set(0, 0.382, 0);
    const battTray = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.004, 0.082), matSS);
    battTray.position.set(0, 0.31, 0);
    battGrp.add(battBox, battTray);
    registerPart('BATTERY', 'power', battGrp, new THREE.Vector3(-0.15, 0.06, 0), new THREE.Vector3(-0.04, 0.38, 0));

    // 7. POM-C Boom + RM3100 Magnetometer
    const magGrp = new THREE.Group();
    const boomMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.112, 32, 1, true), matPOM.clone());
    (boomMesh.material as THREE.MeshStandardMaterial).transparent = true;
    (boomMesh.material as THREE.MeshStandardMaterial).opacity = 0.45;
    boomMesh.position.y = 0.169;
    const rm3100 = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.007, 0.028), matMag);
    rm3100.position.y = 0.195;
    magGrp.add(boomMesh, rm3100);
    registerPart('MAG_RM3100', 'sensing', magGrp, new THREE.Vector3(0, -0.08, 0), new THREE.Vector3(0, 0.195, 0.02));

    // 8. Keller 7LD + DS18B20
    const pressGrp = new THREE.Group();
    const keller = new THREE.Mesh(new THREE.CylinderGeometry(0.0095, 0.0095, 0.042, 24), matKeller);
    keller.position.set(-0.038, 0.21, 0);
    const ds18b20 = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.036, 16), matSS);
    ds18b20.position.set(0.036, 0.21, 0);
    pressGrp.add(keller, ds18b20);
    registerPart('PRESSURE_KELLER', 'sensing', pressGrp, new THREE.Vector3(-0.12, -0.05, 0), new THREE.Vector3(-0.038, 0.21, 0));

    // 9. TX Coil
    const txCoilGrp = new THREE.Group();
    const txTorus = new THREE.Mesh(new THREE.TorusGeometry(0.074, 0.011, 20, 64), matCopper);
    txTorus.rotation.x = Math.PI / 2;
    txTorus.position.y = 0.086;
    const podShell = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.048, 48, 1, true), matPOM.clone());
    (podShell.material as THREE.MeshStandardMaterial).transparent = true;
    (podShell.material as THREE.MeshStandardMaterial).opacity = 0.35;
    podShell.position.y = 0.086;
    txCoilGrp.add(txTorus, podShell);
    registerPart('TX_COIL', 'sensing', txCoilGrp, new THREE.Vector3(0, -0.22, 0), new THREE.Vector3(0.085, 0.086, 0));

    // 10. RX Coil
    const rxCoilGrp = new THREE.Group();
    const rxTorus = new THREE.Mesh(new THREE.TorusGeometry(0.050, 0.009, 20, 64), matGold);
    rxTorus.rotation.x = Math.PI / 2;
    rxTorus.position.y = 0.086;
    rxCoilGrp.add(rxTorus);
    registerPart('RX_COIL', 'sensing', rxCoilGrp, new THREE.Vector3(0, -0.32, 0), new THREE.Vector3(-0.055, 0.086, 0));

    const emFieldRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.11, 0.0025, 12, 64),
      new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.7 }),
    );
    emFieldRing.rotation.x = Math.PI / 2;
    emFieldRing.position.y = 0.086;
    emFieldRing.visible = false;
    root.add(emFieldRing);

    // 11. Landing Skid
    const skidGrp = new THREE.Group();
    const bumper = new THREE.Mesh(new THREE.TorusGeometry(0.204, 0.008, 14, 64), matPOM);
    bumper.rotation.x = Math.PI / 2;
    bumper.position.y = 0.018;
    skidGrp.add(bumper);
    for (let k = 0; k < 3; k++) {
      const ang = (k * 2 * Math.PI) / 3;
      const pTop = new THREE.Vector3(0.084 * Math.cos(ang), 0.236, 0.084 * Math.sin(ang));
      const pBot = new THREE.Vector3(0.204 * Math.cos(ang), 0.014, 0.204 * Math.sin(ang));
      const dir = pBot.clone().sub(pTop);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, dir.length(), 16), matSS);
      leg.position.copy(pTop.clone().add(pBot).multiplyScalar(0.5));
      leg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.026, 0.014, 24), matSS);
      foot.position.set(pBot.x, 0.007, pBot.z);
      skidGrp.add(leg, foot);
    }
    registerPart('LANDING_SKID', 'mechanical', skidGrp, new THREE.Vector3(0, -0.14, 0), new THREE.Vector3(-0.18, 0.05, 0.08));

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downPos = { x: 0, y: 0 };

    const onPointerDown = (e: PointerEvent) => {
      downPos = { x: e.clientX, y: e.clientY };
    };
    const onPointerUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableMeshes.filter((m) => m.visible && m.parent?.visible), false);
      if (hits.length > 0) {
        const compId = hits[0].object.userData.compId as string;
        const spec = HARDWARE_COMPONENTS.find((c) => c.id === compId);
        if (spec) onSelectRef.current(spec);
      }
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const onResize = () => {
      if (!container) return;
      const w = Math.max(container.clientWidth, 300);
      const h = Math.max(container.clientHeight, 440);
      setViewportSize({ w, h });
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    let rafId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();
      const st = stateRef.current;

      const isExploded = st.viewMode === 'Exploded Assembly';
      const isCutaway = st.viewMode === 'Cross-Section';

      for (const entry of partEntries) {
        let showInMode = true;
        if (st.viewMode === 'Internal Electronics') {
          showInMode = ['ESP32_S3', 'TX_DRIVER', 'RX_AFE', 'DATA_LOGGER', 'BATTERY'].includes(entry.compId);
        } else if (st.viewMode === 'Sensing Coil Assembly') {
          showInMode = ['TX_COIL', 'RX_COIL', 'MAG_RM3100', 'PRESSURE_KELLER'].includes(entry.compId);
        } else if (st.viewMode === 'Battery and Power Assembly') {
          showInMode = ['BATTERY', 'ESP32_S3', 'TX_DRIVER'].includes(entry.compId);
        } else if (st.viewMode === 'Mechanical Structure') {
          showInMode = ['PRESSURE_HOUSING', 'LANDING_SKID'].includes(entry.compId);
        } else if (st.viewMode === 'Connector and Cable Assembly') {
          showInMode = ['PRESSURE_HOUSING', 'PRESSURE_KELLER', 'TX_COIL', 'RX_COIL'].includes(entry.compId);
        }

        entry.group.visible = showInMode && st.visibleLayers[entry.layer];

        const targetPos = isExploded ? entry.basePos.clone().add(entry.explodeOffset) : entry.basePos;
        if (reducedMotion) {
          entry.group.position.copy(targetPos);
        } else {
          entry.group.position.lerp(targetPos, 0.12);
        }

        if (entry.cutawaySwap) {
          entry.cutawaySwap.full.visible = !isCutaway;
          entry.cutawaySwap.cut.visible = isCutaway;
          const m = entry.cutawaySwap.full.material as THREE.MeshStandardMaterial;
          m.opacity = st.housingTransparent || isCutaway ? 0.24 : 1.0;
        }

        const isSelected = entry.compId === st.selectedId;
        for (const m of entry.meshes) {
          const mat = m.material as THREE.MeshStandardMaterial;
          if (mat && 'emissive' in mat) {
            mat.emissive.setHex(isSelected ? 0x0ea5e9 : 0x000000);
            mat.emissiveIntensity = isSelected ? (reducedMotion ? 0.45 : 0.35 + 0.15 * Math.sin(t * 4)) : 0.0;
          }
        }
      }

      if (st.txPulsePreview) {
        emFieldRing.visible = true;
        const cycle = (t * 1.4) % 1.0;
        const s = 1.0 + cycle * 2.4;
        emFieldRing.scale.set(s, s, 1);
        (emFieldRing.material as THREE.MeshBasicMaterial).opacity = (1.0 - cycle) * 0.75;
      } else {
        emFieldRing.visible = false;
      }

      controls.update();
      renderer.render(scene, camera);

      // Compute Perimeter Non-Overlapping Labels with SVG Leader Lines
      if (st.showLabels) {
        const w = container.clientWidth;
        const h = container.clientHeight;
        const rawMarkers: Array<{ id: string; markerNum: number; label: string; mx: number; my: number }> = [];

        for (const entry of partEntries) {
          if (!entry.group.visible) continue;
          const spec = HARDWARE_COMPONENTS.find((c) => c.id === entry.compId);
          if (!spec) continue;
          const worldPt = entry.anchorLocal.clone().add(entry.group.position);
          worldPt.project(camera);
          if (worldPt.z >= 1.0) continue;
          const mx = (worldPt.x * 0.5 + 0.5) * w;
          const my = (-worldPt.y * 0.5 + 0.5) * h;
          rawMarkers.push({ id: spec.id, markerNum: spec.markerNum, label: spec.label, mx, my });
        }

        // Split cleanly into Left and Right perimeter columns
        const leftList = rawMarkers.filter((m) => m.mx < w * 0.5).sort((a, b) => a.my - b.my);
        const rightList = rawMarkers.filter((m) => m.mx >= w * 0.5).sort((a, b) => a.my - b.my);

        // Balance if one column is overcrowded
        while (leftList.length > 6 && rightList.length < 6) {
          const moved = leftList.pop();
          if (moved) rightList.push(moved);
        }
        while (rightList.length > 6 && leftList.length < 6) {
          const moved = rightList.pop();
          if (moved) leftList.push(moved);
        }

        const placeSide = (list: typeof rawMarkers, side: 'left' | 'right'): PerimeterLabel[] => {
          const minGap = 36;
          const maxItems = Math.max(1, Math.floor((h - 48) / minGap));
          // Always keep selected component if hiding secondary crowded labels
          const trimmed = list.length > maxItems
            ? list.filter((it, idx) => it.id === st.selectedId || idx < maxItems).slice(0, maxItems)
            : list;
          trimmed.sort((a, b) => a.my - b.my);

          const out: PerimeterLabel[] = [];
          let lastY = 24;
          for (const item of trimmed) {
            const desiredY = Math.max(28, Math.min(h - 28, item.my));
            const pillY = Math.max(lastY, desiredY);
            lastY = pillY + minGap;
            out.push({
              id: item.id,
              markerNum: item.markerNum,
              label: item.label,
              markerX: item.mx,
              markerY: item.my,
              pillX: side === 'left' ? 12 : w - 12,
              pillY,
              side,
            });
          }
          // Pull back upward if bottom overflowed
          for (let i = out.length - 1; i >= 0; i--) {
            const maxY = h - 22 - (out.length - 1 - i) * minGap;
            if (out[i].pillY > maxY) out[i].pillY = Math.max(24, maxY);
          }
          return out;
        };

        setLabels([...placeSide(leftList, 'left'), ...placeSide(rightList, 'right')]);
      } else {
        setLabels((prev) => (prev.length ? [] : prev));
      }
    };

    animate();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div className="relative w-full h-full min-h-[540px] rounded-xl overflow-hidden border border-cyan-900/50 bg-[#040d1a]">
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {/* SVG Leader Lines + Small Numbered Markers + Perimeter Labels */}
      {showLabels && labels.length > 0 && (
        <svg
          viewBox={`0 0 ${viewportSize.w} ${viewportSize.h}`}
          className="pointer-events-none absolute inset-0 w-full h-full z-10"
        >
          {labels.map((lbl) => {
            const isSel = lbl.id === selectedId;
            const anchorX = lbl.side === 'left' ? lbl.pillX + 132 : lbl.pillX - 132;
            const elbowX = lbl.side === 'left' ? anchorX + 18 : anchorX - 18;
            return (
              <g key={lbl.id}>
                <polyline
                  points={`${anchorX},${lbl.pillY} ${elbowX},${lbl.pillY} ${lbl.markerX},${lbl.markerY}`}
                  fill="none"
                  stroke={isSel ? '#22d3ee' : '#0ea5e9'}
                  strokeOpacity={isSel ? 0.95 : 0.45}
                  strokeWidth={isSel ? 1.8 : 1.1}
                  strokeDasharray={isSel ? undefined : '3,3'}
                />
                <circle
                  cx={lbl.markerX}
                  cy={lbl.markerY}
                  r={isSel ? 9 : 7.5}
                  fill={isSel ? '#22d3ee' : '#082f49'}
                  stroke={isSel ? '#ffffff' : '#38bdf8'}
                  strokeWidth={1.3}
                />
                <text
                  x={lbl.markerX}
                  y={lbl.markerY + 3.2}
                  textAnchor="middle"
                  fontSize="9"
                  fontWeight="bold"
                  fontFamily="JetBrains Mono, monospace"
                  fill={isSel ? '#020617' : '#e0f2fe'}
                >
                  {lbl.markerNum}
                </text>
              </g>
            );
          })}
        </svg>
      )}

      {/* Clickable Perimeter Pills (Zero overlap on center sensor) */}
      {showLabels &&
        labels.map((lbl) => {
          const isSel = lbl.id === selectedId;
          return (
            <button
              key={lbl.id}
              onClick={() => {
                const spec = HARDWARE_COMPONENTS.find((c) => c.id === lbl.id);
                if (spec) onSelectComponent(spec);
              }}
              style={{
                top: `${lbl.pillY}px`,
                left: lbl.side === 'left' ? '12px' : undefined,
                right: lbl.side === 'right' ? '12px' : undefined,
              }}
              className={`absolute -translate-y-1/2 w-[134px] px-2 py-1 rounded-md text-left text-[10.5px] font-medium transition border flex items-center gap-1.5 z-20 ${
                isSel
                  ? 'bg-cyan-500 text-slate-950 font-semibold border-white shadow-lg shadow-cyan-500/40'
                  : 'bg-slate-950/90 text-slate-200 border-cyan-800/70 hover:border-cyan-400'
              }`}
            >
              <span
                className={`w-4 h-4 rounded-full text-[9px] font-mono font-bold flex items-center justify-center shrink-0 ${
                  isSel ? 'bg-slate-950 text-cyan-300' : 'bg-cyan-950 text-cyan-300'
                }`}
              >
                {lbl.markerNum}
              </span>
              <span className="truncate">{lbl.label}</span>
            </button>
          );
        })}
    </div>
  );
};
