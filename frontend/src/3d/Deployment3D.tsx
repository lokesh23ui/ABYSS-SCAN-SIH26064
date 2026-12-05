import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

interface Props {
  phase: string;
  depthM: number;
  maxDepthM: number;
  progressPct: number;
  sensorOffsetX: number;
}

export const Deployment3D: React.FC<Props> = ({ phase, depthM, maxDepthM, progressPct, sensorOffsetX }) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef({ phase, depthM, maxDepthM, progressPct, sensorOffsetX });
  stateRef.current = { phase, depthM, maxDepthM, progressPct, sensorOffsetX };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#030d1a');

    const camera = new THREE.PerspectiveCamera(44, container.clientWidth / Math.max(container.clientHeight, 1), 0.1, 100);
    camera.position.set(0, 1.5, 13.5);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.appendChild(renderer.domElement);

    scene.add(new THREE.AmbientLight('#7dd3fc', 0.8));
    const dir = new THREE.DirectionalLight('#ffffff', 1.4);
    dir.position.set(5, 10, 8);
    scene.add(dir);

    // Ocean surface (y = +4.2) and Seabed (y = -4.2)
    const waterPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(18, 8),
      new THREE.MeshBasicMaterial({ color: '#0ea5e9', transparent: true, opacity: 0.18, side: THREE.DoubleSide }),
    );
    waterPlane.rotation.x = Math.PI / 2;
    waterPlane.position.y = 4.0;
    scene.add(waterPlane);

    const waterColumn = new THREE.Mesh(
      new THREE.BoxGeometry(16, 8.0, 4),
      new THREE.MeshBasicMaterial({ color: '#0369a1', transparent: true, opacity: 0.12 }),
    );
    waterColumn.position.y = 0;
    scene.add(waterColumn);

    const seabed = new THREE.Mesh(
      new THREE.BoxGeometry(18, 0.8, 6),
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.9 }),
    );
    seabed.position.y = -4.4;
    scene.add(seabed);

    // Research Vessel (Surface)
    const vessel = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.65, 1.1), new THREE.MeshStandardMaterial({ color: '#e2e8f0' }));
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.75, 0.85), new THREE.MeshStandardMaterial({ color: '#0ea5e9' }));
    bridge.position.set(-0.6, 0.65, 0);
    const aFrame = new THREE.Mesh(new THREE.BoxGeometry(0.15, 1.1, 0.7), new THREE.MeshStandardMaterial({ color: '#f97316' }));
    aFrame.position.set(1.5, 0.5, 0);
    vessel.add(hull, bridge, aFrame);
    vessel.position.set(0, 4.35, 0);
    scene.add(vessel);

    // ABYSS-SCAN Sensor Pod
    const sensorPod = new THREE.Group();
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.95, 24), new THREE.MeshStandardMaterial({ color: '#1e4e79', metalness: 0.6, roughness: 0.3 }));
    const coil = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.05, 12, 32), new THREE.MeshStandardMaterial({ color: '#f97316' }));
    coil.rotation.x = Math.PI / 2;
    coil.position.y = -0.55;
    const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 0.35, 12, 1, true), new THREE.MeshStandardMaterial({ color: '#94a3b8', wireframe: true }));
    skid.position.y = -0.58;
    sensorPod.add(cyl, coil, skid);
    scene.add(sensorPod);

    // Deployment Cable
    const cableGeom = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(1.5, 4.8, 0), new THREE.Vector3(0, 3.8, 0)]);
    const cable = new THREE.Line(cableGeom, new THREE.LineBasicMaterial({ color: '#94a3b8' }));
    scene.add(cable);

    // Acoustic USBL Pings
    const pingRing = new THREE.Mesh(
      new THREE.RingGeometry(0.2, 0.25, 32),
      new THREE.MeshBasicMaterial({ color: '#22d3ee', transparent: true, opacity: 0.7, side: THREE.DoubleSide }),
    );
    scene.add(pingRing);

    let rafId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();
      const st = stateRef.current;

      const frac = Math.min(1, Math.max(0, st.depthM / Math.max(st.maxDepthM, 1)));
      const sensorY = 3.6 - frac * 6.95; // 3.6 (surface) -> -3.35 (seabed)
      const sensorX = st.sensorOffsetX;

      sensorPod.position.set(sensorX, sensorY, 0);
      vessel.position.x = sensorX * 0.4;
      vessel.position.y = 4.35 + Math.sin(t * 1.4) * 0.05;

      const cPos = cable.geometry.attributes.position as THREE.BufferAttribute;
      cPos.setXYZ(0, vessel.position.x + 1.5, vessel.position.y + 0.5, 0);
      cPos.setXYZ(1, sensorX, sensorY + 0.5, 0);
      cPos.needsUpdate = true;

      const pScale = 1 + ((t * 1.5) % 1) * 5;
      pingRing.position.set(sensorX, sensorY + 0.5, 0);
      pingRing.scale.set(pScale, pScale, 1);
      (pingRing.material as THREE.MeshBasicMaterial).opacity = 1 - ((t * 1.5) % 1);

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      renderer.dispose();
      if (container.contains(renderer.domElement)) container.removeChild(renderer.domElement);
    };
  }, []);

  return <div ref={mountRef} className="w-full h-[380px] rounded-xl overflow-hidden border border-cyan-900/50 bg-[#030d1a]" />;
};
