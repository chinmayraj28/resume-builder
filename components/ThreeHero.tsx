'use client';

import { useEffect, useRef } from 'react';
import * as THREE from 'three';

export default function ThreeHero() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    // ── Renderer ───────────────────────────────────────────
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setClearColor(0x000000, 0);

    // ── Scene / Camera ─────────────────────────────────────
    const scene  = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 100);
    camera.position.set(0, 0, 7);

    // ── Lights ─────────────────────────────────────────────
    scene.add(new THREE.AmbientLight(0xaab8ff, 0.5));
    const dir = new THREE.DirectionalLight(0xffffff, 1.4);
    dir.position.set(5, 8, 5);
    scene.add(dir);
    const fill = new THREE.PointLight(0x4f76f6, 0.8, 20);
    fill.position.set(-4, -3, 2);
    scene.add(fill);

    // ── Floating document planes ───────────────────────────
    interface DocCard { mesh: THREE.Mesh; baseY: number; speed: number; phase: number }
    const docs: DocCard[] = [];
    const docGeo = new THREE.PlaneGeometry(1.55, 2.0); // A4 ratio

    for (let i = 0; i < 14; i++) {
      const opacity = 0.04 + Math.random() * 0.1;
      const mat = new THREE.MeshStandardMaterial({
        color: 0xfaf8f4,
        roughness: 0.55,
        metalness: 0.05,
        transparent: true,
        opacity,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(docGeo, mat);
      const x = (Math.random() - 0.5) * 14;
      const y = (Math.random() - 0.5) * 9;
      const z = -3 - Math.random() * 9;
      mesh.position.set(x, y, z);
      mesh.rotation.set(
        (Math.random() - 0.5) * 0.7,
        (Math.random() - 0.5) * 0.7,
        (Math.random() - 0.5) * 0.4,
      );
      scene.add(mesh);
      docs.push({ mesh, baseY: y, speed: 0.3 + Math.random() * 0.4, phase: Math.random() * Math.PI * 2 });
    }

    // ── Particle field ─────────────────────────────────────
    const COUNT = 2800;
    const positions = new Float32Array(COUNT * 3);
    for (let i = 0; i < COUNT; i++) {
      const phi   = Math.acos(2 * Math.random() - 1);
      const theta = Math.random() * Math.PI * 2;
      const r     = 4 + Math.random() * 8;
      positions[i * 3]     = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      positions[i * 3 + 2] = r * Math.cos(phi) - 5;
    }
    const partGeo = new THREE.BufferGeometry();
    partGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const partMat = new THREE.PointsMaterial({
      color: 0x5b84ff,
      size: 0.018,
      transparent: true,
      opacity: 0.45,
      sizeAttenuation: true,
    });
    const particles = new THREE.Points(partGeo, partMat);
    scene.add(particles);

    // ── Mouse parallax ─────────────────────────────────────
    let mx = 0, my = 0, tx = 0, ty = 0;
    const onMouse = (e: MouseEvent) => {
      mx = (e.clientX / window.innerWidth  - 0.5) * 2;
      my = (e.clientY / window.innerHeight - 0.5) * 2;
    };
    window.addEventListener('mousemove', onMouse);

    // ── Animation loop ─────────────────────────────────────
    let rafId: number;
    let elapsed = 0;
    let last = performance.now();

    const tick = () => {
      rafId = requestAnimationFrame(tick);
      const now = performance.now();
      const dt  = Math.min((now - last) / 1000, 0.05);
      last = now;
      elapsed += dt;

      // Smooth camera to mouse
      tx += (mx * 0.45 - tx) * 0.055;
      ty += (-my * 0.28 - ty) * 0.055;
      camera.position.x = tx;
      camera.position.y = ty;
      camera.lookAt(0, 0, 0);

      // Float documents
      docs.forEach(({ mesh, baseY, speed, phase }) => {
        mesh.position.y = baseY + Math.sin(elapsed * speed + phase) * 0.18;
        mesh.rotation.z += 0.00015;
      });

      // Rotate particle cloud
      particles.rotation.y = elapsed * 0.025;
      particles.rotation.x = elapsed * 0.008;

      renderer.render(scene, camera);
    };
    tick();

    // ── Resize ─────────────────────────────────────────────
    const onResize = () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    };
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('mousemove', onMouse);
      window.removeEventListener('resize', onResize);
      renderer.dispose();
      docGeo.dispose();
      partGeo.dispose();
      partMat.dispose();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 w-full h-full"
      style={{ zIndex: 0, pointerEvents: 'none' }}
    />
  );
}
