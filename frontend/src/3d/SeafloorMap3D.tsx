import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

export interface TerrainPoint {
  x_m: number;
  y_m: number;
  depth_m: number;
}

export interface SurveyTrackPoint {
  sample_idx: number;
  x_m: number;
  y_m: number;
  depth_m: number;
  em_apparent_cond: number;
  anomaly_score: number;
}

export interface AnomalyMarker {
  sample_idx: number;
  x_m: number;
  y_m: number;
  depth_m: number;
  em_amplitude_mv: number;
  apparent_conductivity_sm: number;
  mag_anomaly_nt: number;
  anomaly_score: number;
  interpretation: {
    candidate_target: string;
    primary_interpretation: string;
    model_confidence_index: number;
    anomaly_category: string;
    suggested_next_investigation: string;
  };
}

interface Props {
  terrain: TerrainPoint[];
  records: SurveyTrackPoint[];
  anomalies: AnomalyMarker[];
  verticalExaggeration: number;
  showGrid: boolean;
  showTrack: boolean;
  showAnomalies: boolean;
  onSelectAnomaly: (a: AnomalyMarker) => void;
}

export const SeafloorMap3D: React.FC<Props> = ({
  terrain,
  records,
  anomalies,
  verticalExaggeration,
  showGrid,
  showTrack,
  showAnomalies,
  onSelectAnomaly,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const selectRef = useRef(onSelectAnomaly);
  selectRef.current = onSelectAnomaly;

  useEffect(() => {
    const container = mountRef.current;
    if (!container || terrain.length === 0) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#020a14');

    const camera = new THREE.PerspectiveCamera(45, container.clientWidth / Math.max(container.clientHeight, 1), 0.5, 500);
    camera.position.set(115, 78, 120);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.target.set(50, 0, 50);

    scene.add(new THREE.AmbientLight('#7dd3fc', 0.7));
    const sun = new THREE.DirectionalLight('#ffffff', 1.6);
    sun.position.set(90, 120, 60);
    scene.add(sun);

    const depths = terrain.map((p) => p.depth_m);
    const minD = Math.min(...depths);
    const maxD = Math.max(...depths);
    const midD = (minD + maxD) / 2;

    // Build 21x21 bathymetry surface mesh
    const side = Math.round(Math.sqrt(terrain.length));
    const geom = new THREE.PlaneGeometry(100, 100, side - 1, side - 1);
    geom.rotateX(-Math.PI / 2);
    const pos = geom.attributes.position;
    const colors: number[] = [];

    for (let i = 0; i < pos.count && i < terrain.length; i++) {
      const tp = terrain[i];
      const elev = (midD - tp.depth_m) * verticalExaggeration;
      pos.setXYZ(i, tp.x_m, elev, tp.y_m);

      // Color ramp from deep navy -> teal -> shallow amber ridge
      const norm = (tp.depth_m - minD) / Math.max(maxD - minD, 0.1);
      const col = new THREE.Color().setHSL(0.52 + norm * 0.12, 0.75, 0.55 - norm * 0.32);
      colors.push(col.r, col.g, col.b);
    }
    geom.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geom.computeVertexNormals();

    const terrainMesh = new THREE.Mesh(
      geom,
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.1, side: THREE.DoubleSide }),
    );
    scene.add(terrainMesh);

    if (showGrid) {
      const wire = new THREE.Mesh(
        geom,
        new THREE.MeshBasicMaterial({ color: '#0ea5e9', wireframe: true, transparent: true, opacity: 0.16 }),
      );
      wire.position.y = 0.08;
      scene.add(wire);
    }

    // Survey track line + sample nodes
    if (showTrack && records.length > 1) {
      const pts = records.map((r) => new THREE.Vector3(r.x_m, (midD - r.depth_m) * verticalExaggeration + 1.2, r.y_m));
      const lineGeom = new THREE.BufferGeometry().setFromPoints(pts);
      const line = new THREE.Line(lineGeom, new THREE.LineBasicMaterial({ color: '#22d3ee' }));
      scene.add(line);
    }

    // Anomaly markers
    const markerMeshes: THREE.Mesh[] = [];
    if (showAnomalies) {
      anomalies.forEach((anom) => {
        const y = (midD - anom.depth_m) * verticalExaggeration + 2.5;
        const sphere = new THREE.Mesh(
          new THREE.SphereGeometry(2.2, 20, 20),
          new THREE.MeshStandardMaterial({
            color: anom.anomaly_score >= 0.65 ? '#f97316' : '#eab308',
            emissive: anom.anomaly_score >= 0.65 ? '#ea580c' : '#ca8a04',
            emissiveIntensity: 0.5,
          }),
        );
        sphere.position.set(anom.x_m, y, anom.y_m);
        sphere.userData.anomaly = anom;
        scene.add(sphere);
        markerMeshes.push(sphere);

        const beacon = new THREE.Mesh(
          new THREE.CylinderGeometry(0.25, 0.25, 8, 8),
          new THREE.MeshBasicMaterial({ color: '#fb923c', transparent: true, opacity: 0.65 }),
        );
        beacon.position.set(anom.x_m, y + 4, anom.y_m);
        scene.add(beacon);
      });
    }

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const onClick = (e: MouseEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(markerMeshes, false);
      if (hits.length > 0 && hits[0].object.userData.anomaly) {
        selectRef.current(hits[0].object.userData.anomaly as AnomalyMarker);
      }
    };
    renderer.domElement.addEventListener('click', onClick);

    let rafId = 0;
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      renderer.domElement.removeEventListener('click', onClick);
      controls.dispose();
      renderer.dispose();
      if (container.contains(renderer.domElement)) container.removeChild(renderer.domElement);
    };
  }, [terrain, records, anomalies, verticalExaggeration, showGrid, showTrack, showAnomalies]);

  return <div ref={mountRef} className="w-full h-[460px] rounded-xl overflow-hidden border border-cyan-900/50 bg-[#020a14]" />;
};
