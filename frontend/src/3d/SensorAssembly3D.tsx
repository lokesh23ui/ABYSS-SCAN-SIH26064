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
}

interface LabelPos {
  id: string;
  label: string;
  x: number;
  y: number;
  visible: boolean;
}

export const SensorAssembly3D: React.FC<Props> = ({
  selectedId,
  onSelectComponent,
  viewMode,
  showLabels,
  housingTransparent,
  visibleLayers,
  txPulsePreview,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const [labelPositions, setLabelPositions] = useState<LabelPos[]>([]);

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

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#040d1a');
    scene.fog = new THREE.FogExp2('#040d1a', 0.14);

    const camera = new THREE.PerspectiveCamera(42, container.clientWidth / Math.max(container.clientHeight, 1), 0.05, 30);
    camera.position.set(0.62, 0.54, 0.78);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.target.set(0, 0.34, 0);
    controls.minDistance = 0.22;
    controls.maxDistance = 2.6;

    // Studio & Ocean Instrumentation Lighting
    scene.add(new THREE.AmbientLight('#7dd3fc', 0.65));
    const keyLight = new THREE.DirectionalLight('#ffffff', 2.0);
    keyLight.position.set(1.5, 2.2, 1.4);
    keyLight.castShadow = true;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#06b6d4', 1.2);
    rimLight.position.set(-1.6, 0.8, -1.2);
    scene.add(rimLight);

    const fillLight = new THREE.PointLight('#38bdf8', 0.8, 3);
    fillLight.position.set(0, 0.15, 0.7);
    scene.add(fillLight);

    // Engineering grid floor
    const grid = new THREE.GridHelper(1.6, 16, '#0e7490', '#0c2742');
    grid.position.y = 0;
    scene.add(grid);

    // Scale: 1 Three.js unit = 1 meter (sensor total height = 0.68 m)
    const root = new THREE.Group();
    scene.add(root);

    interface PartEntry {
      compId: string;
      layer: AssemblyLayer;
      group: THREE.Group;
      basePos: THREE.Vector3;
      explodeOffset: THREE.Vector3;
      meshes: THREE.Mesh[];
      isOuterShell?: boolean;
      cutawaySwap?: { full: THREE.Mesh; cut: THREE.Mesh };
    }

    const partEntries: PartEntry[] = [];
    const clickableMeshes: THREE.Mesh[] = [];

    const registerPart = (
      compId: string,
      layer: AssemblyLayer,
      group: THREE.Group,
      explodeOffset: THREE.Vector3,
      isOuterShell = false,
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
        meshes,
        isOuterShell,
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

    // 1. PRESSURE HOUSING & END CAPS & SEALS
    const housingGrp = new THREE.Group();
    const cylGeoFull = new THREE.CylinderGeometry(0.084, 0.084, 0.36, 48, 1, true);
    const cylGeoCut = new THREE.CylinderGeometry(0.084, 0.084, 0.36, 36, 1, true, 0, Math.PI * 1.15);
    const cylMat = matAlu.clone();
    cylMat.transparent = true;
    const cylFull = new THREE.Mesh(cylGeoFull, cylMat);
    cylFull.position.y = 0.427;
    const cylCut = new THREE.Mesh(cylGeoCut, cylMat);
    cylCut.position.y = 0.427;
    cylCut.visible = false;
    housingGrp.add(cylFull, cylCut);

    // Top & Bottom End Caps + Viton O-rings + Bolts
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

    // Recovery Bail + SubConn MCBH6M Bulkhead
    const bailBase = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.014, 24), matSS);
    bailBase.position.y = 0.635;
    const bailRing = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.0055, 16, 36), matSS);
    bailRing.position.y = 0.658;
    const subconn = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.036, 20), matSubConn);
    subconn.position.set(0.036, 0.638, 0);
    // Suspension tether segment
    const tether = new THREE.Mesh(new THREE.CylinderGeometry(0.0025, 0.0025, 0.14, 12), matSS);
    tether.position.y = 0.748;
    housingGrp.add(bailBase, bailRing, subconn, tether);

    registerPart('PRESSURE_HOUSING', 'mechanical', housingGrp, new THREE.Vector3(0, 0.16, 0), true, {
      full: cylFull,
      cut: cylCut,
    });

    // 2. INTERNAL CHASSIS + MAIN PCB + ESP32-S3
    const espGrp = new THREE.Group();
    const pcbMesh = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.003, 0.095), matPCB);
    pcbMesh.position.set(0, 0.485, 0);
    const espBody = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.009, 0.0254), matESP);
    espBody.position.set(-0.015, 0.491, -0.022);
    const rfCan = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.004, 0.018), matSS);
    rfCan.position.set(-0.032, 0.496, -0.022);
    // Internal tie rods
    const rod1 = new THREE.Mesh(new THREE.CylinderGeometry(0.0025, 0.0025, 0.32, 12), matSS);
    rod1.position.set(-0.056, 0.425, 0);
    const rod2 = new THREE.Mesh(new THREE.CylinderGeometry(0.0025, 0.0025, 0.32, 12), matSS);
    rod2.position.set(0.056, 0.425, 0);
    espGrp.add(pcbMesh, espBody, rfCan, rod1, rod2);
    registerPart('ESP32_S3', 'electronics', espGrp, new THREE.Vector3(0, 0.24, 0.09));

    // 3. TX MOSFET DRIVER STAGE
    const txDrvGrp = new THREE.Group();
    const txBoard = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.012, 0.028), matCopper);
    txBoard.position.set(0.03, 0.493, -0.022);
    const mosfet1 = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.018, 0.005), matSS);
    mosfet1.position.set(0.025, 0.502, -0.028);
    const mosfet2 = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.018, 0.005), matSS);
    mosfet2.position.set(0.039, 0.502, -0.028);
    txDrvGrp.add(txBoard, mosfet1, mosfet2);
    registerPart('TX_DRIVER', 'electronics', txDrvGrp, new THREE.Vector3(0.14, 0.24, -0.06));

    // 4. RX AFE + ADS1256 24-bit ADC
    const rxAfeGrp = new THREE.Group();
    const afeCan = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.011, 0.034), matGold);
    afeCan.position.set(0.025, 0.492, 0.022);
    rxAfeGrp.add(afeCan);
    registerPart('RX_AFE', 'electronics', rxAfeGrp, new THREE.Vector3(0.14, 0.24, 0.08));

    // 5. DATA LOGGER (MicroSD + DS3231 RTC)
    const logGrp = new THREE.Group();
    const sdSlot = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.006, 0.016), matLogger);
    sdSlot.position.set(-0.035, 0.49, 0.025);
    const rtcCoin = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.004, 20), matSS);
    rtcCoin.position.set(-0.012, 0.489, 0.025);
    logGrp.add(sdSlot, rtcCoin);
    registerPart('DATA_LOGGER', 'electronics', logGrp, new THREE.Vector3(-0.14, 0.24, 0.08));

    // 6. 4S2P LiFePO4 BATTERY PACK (8 cylindrical 26650 cells + tray)
    const battGrp = new THREE.Group();
    const battBox = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.14, 0.068), matBatt);
    battBox.position.set(0, 0.382, 0);
    const battTray = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.004, 0.082), matSS);
    battTray.position.set(0, 0.31, 0);
    battGrp.add(battBox, battTray);
    registerPart('BATTERY', 'power', battGrp, new THREE.Vector3(-0.15, 0.06, 0));

    // 7. POM-C ISOLATION BOOM + RM3100 MAGNETOMETER
    const magGrp = new THREE.Group();
    const boomMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.112, 32, 1, true), matPOM.clone());
    (boomMesh.material as THREE.MeshStandardMaterial).transparent = true;
    (boomMesh.material as THREE.MeshStandardMaterial).opacity = 0.45;
    boomMesh.position.y = 0.169;
    const rm3100 = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.007, 0.028), matMag);
    rm3100.position.y = 0.195;
    magGrp.add(boomMesh, rm3100);
    registerPart('MAG_RM3100', 'sensing', magGrp, new THREE.Vector3(0, -0.08, 0));

    // 8. KELLER 7LD PRESSURE & DS18B20 TEMP TRANSDUCERS
    const pressGrp = new THREE.Group();
    const keller = new THREE.Mesh(new THREE.CylinderGeometry(0.0095, 0.0095, 0.042, 24), matKeller);
    keller.position.set(-0.038, 0.21, 0);
    const ds18b20 = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.036, 16), matSS);
    ds18b20.position.set(0.036, 0.21, 0);
    pressGrp.add(keller, ds18b20);
    registerPart('PRESSURE_KELLER', 'sensing', pressGrp, new THREE.Vector3(-0.12, -0.05, 0));

    // 9. EM TRANSMITTER COIL (160mm OD)
    const txCoilGrp = new THREE.Group();
    const txTorus = new THREE.Mesh(new THREE.TorusGeometry(0.074, 0.011, 20, 64), matCopper);
    txTorus.rotation.x = Math.PI / 2;
    txTorus.position.y = 0.086;
    const podShell = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.048, 48, 1, true), matPOM.clone());
    (podShell.material as THREE.MeshStandardMaterial).transparent = true;
    (podShell.material as THREE.MeshStandardMaterial).opacity = 0.35;
    podShell.position.y = 0.086;
    txCoilGrp.add(txTorus, podShell);
    registerPart('TX_COIL', 'sensing', txCoilGrp, new THREE.Vector3(0, -0.22, 0));

    // 10. EM RECEIVER COIL (110mm OD)
    const rxCoilGrp = new THREE.Group();
    const rxTorus = new THREE.Mesh(new THREE.TorusGeometry(0.050, 0.009, 20, 64), matGold);
    rxTorus.rotation.x = Math.PI / 2;
    rxTorus.position.y = 0.086;
    rxCoilGrp.add(rxTorus);
    registerPart('RX_COIL', 'sensing', rxCoilGrp, new THREE.Vector3(0, -0.32, 0));

    // Animated EM Pulse Ring around TX coil
    const emFieldRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.11, 0.0025, 12, 64),
      new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.7 }),
    );
    emFieldRing.rotation.x = Math.PI / 2;
    emFieldRing.position.y = 0.086;
    emFieldRing.visible = false;
    root.add(emFieldRing);

    // 11. 3-LEGGED SS316 SEABED LANDING SKID & HDPE BUMPER RING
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
    registerPart('LANDING_SKID', 'mechanical', skidGrp, new THREE.Vector3(0, -0.14, 0));

    // Raycaster for component clicks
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
      camera.aspect = container.clientWidth / Math.max(container.clientHeight, 1);
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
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
        // View-mode visibility filtering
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

        // Smooth explode interpolation
        const targetPos = isExploded ? entry.basePos.clone().add(entry.explodeOffset) : entry.basePos;
        entry.group.position.lerp(targetPos, 0.1);

        // Cutaway & transparency for outer pressure cylinder
        if (entry.cutawaySwap) {
          entry.cutawaySwap.full.visible = !isCutaway;
          entry.cutawaySwap.cut.visible = isCutaway;
          const m = entry.cutawaySwap.full.material as THREE.MeshStandardMaterial;
          m.opacity = st.housingTransparent || isCutaway ? 0.25 : 1.0;
        }

        // Highlight selected component
        const isSelected = entry.compId === st.selectedId;
        for (const m of entry.meshes) {
          const mat = m.material as THREE.MeshStandardMaterial;
          if (mat && 'emissive' in mat) {
            mat.emissive.setHex(isSelected ? 0x0ea5e9 : 0x000000);
            mat.emissiveIntensity = isSelected ? 0.35 + 0.15 * Math.sin(t * 4) : 0.0;
          }
        }
      }

      // EM TX Pulse preview wave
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

      // Update projected 2D component labels
      if (st.showLabels) {
        const w = container.clientWidth;
        const h = container.clientHeight;
        const labels: LabelPos[] = [];
        for (const entry of partEntries) {
          if (!entry.group.visible) continue;
          const box = new THREE.Box3().setFromObject(entry.group);
          const center = box.getCenter(new THREE.Vector3());
          center.project(camera);
          const spec = HARDWARE_COMPONENTS.find((c) => c.id === entry.compId);
          if (!spec) continue;
          labels.push({
            id: entry.compId,
            label: `${spec.bomRef}: ${spec.label}`,
            x: (center.x * 0.5 + 0.5) * w,
            y: (-center.y * 0.5 + 0.5) * h,
            visible: center.z < 1.0,
          });
        }
        setLabelPositions(labels);
      } else {
        setLabelPositions((prev) => (prev.length ? [] : prev));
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
    <div className="relative w-full h-full min-h-[460px] rounded-xl overflow-hidden border border-cyan-900/50 bg-[#040d1a]">
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />
      {showLabels &&
        labelPositions.map(
          (lbl) =>
            lbl.visible && (
              <button
                key={lbl.id}
                onClick={() => {
                  const spec = HARDWARE_COMPONENTS.find((c) => c.id === lbl.id);
                  if (spec) onSelectComponent(spec);
                }}
                style={{ left: `${lbl.x}px`, top: `${lbl.y}px` }}
                className={`absolute -translate-x-1/2 -translate-y-1/2 px-2 py-0.5 rounded text-[10px] font-mono whitespace-nowrap transition border ${
                  lbl.id === selectedId
                    ? 'bg-cyan-500 text-slate-950 font-semibold border-white shadow-lg shadow-cyan-500/40 z-20'
                    : 'bg-slate-950/85 text-cyan-200 border-cyan-700/60 hover:border-cyan-400 z-10'
                }`}
              >
                {lbl.label}
              </button>
            ),
        )}
    </div>
  );
};
