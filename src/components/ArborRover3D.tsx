import { useEffect, useRef, useState } from 'react';
import {
  AmbientLight,
  DirectionalLight,
  NeutralToneMapping,
  PerspectiveCamera,
  Scene,
  SRGBColorSpace,
  WebGLRenderer,
  type MeshBasicMaterial,
} from 'three';
import { clearanceColor, motorOmega, tiltRadians, buildRover } from '@/lib/roverModel';
import { usePrefersReducedMotion } from '@/lib/usePrefersReducedMotion';
import { useRobotStore } from '@/store/useRobotStore';

function hasWebGL() {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

function RoverFallback() {
  return (
    <svg viewBox="0 0 640 420" className="h-full w-full" role="img" aria-label="ARBOR rover">
      <ellipse cx="320" cy="300" rx="180" ry="28" fill="rgba(0,0,0,0.35)" />
      <circle cx="320" cy="300" r="150" fill="none" stroke="rgba(255,255,255,0.12)" />
      <circle cx="320" cy="300" r="100" fill="none" stroke="rgba(255,255,255,0.1)" />
      <g transform="translate(320 214)">
        <rect x="-78" y="-18" width="28" height="52" rx="8" fill="#1b1d20" />
        <rect x="50" y="-18" width="28" height="52" rx="8" fill="#1b1d20" />
        <rect x="-70" y="-8" width="16" height="32" rx="4" fill="#facc15" />
        <rect x="54" y="-8" width="16" height="32" rx="4" fill="#facc15" />
        <rect x="-62" y="-36" width="124" height="16" rx="6" fill="#5c6168" />
        <rect x="-54" y="-58" width="108" height="14" rx="5" fill="#5c6168" />
        <rect x="-70" y="-78" width="140" height="12" rx="6" fill="#6a7078" />
        <rect x="-18" y="-108" width="36" height="28" rx="4" fill="#2563eb" />
        <rect x="-8" y="-132" width="22" height="16" rx="2" fill="#15803d" />
        <circle cx="3" cy="-124" r="4" fill="#111" />
        <path d="M8 -118 C 28 -100 18 -88 4 -80" fill="none" stroke="#ea580c" strokeWidth="3" />
      </g>
    </svg>
  );
}

export function ArborRover3D({ active }: { active: boolean }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [webgl] = useState(hasWebGL);
  const reduce = usePrefersReducedMotion();
  const reduceRef = useRef(reduce);
  const activeRef = useRef(active);
  const controlRef = useRef<{ start: () => void; stop: () => void } | null>(null);

  useEffect(() => {
    reduceRef.current = reduce;
  }, [reduce]);

  useEffect(() => {
    activeRef.current = active;
    if (!controlRef.current) return;
    if (active) controlRef.current.start();
    else controlRef.current.stop();
  }, [active]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host || !webgl) return;

    const renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.outputColorSpace = SRGBColorSpace;
    renderer.toneMapping = NeutralToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    host.appendChild(renderer.domElement);
    renderer.domElement.className = 'h-full w-full touch-none';
    renderer.domElement.setAttribute('aria-label', 'Interactive ARBOR rover');

    const scene = new Scene();
    const camera = new PerspectiveCamera(30, 1, 0.1, 40);
    const look = { x: 0, y: 0.58, z: 0 };
    scene.add(new AmbientLight(0xb7c3d1, 0.72));
    const key = new DirectionalLight(0xfff6ec, 2.6);
    key.position.set(2.4, 5.2, 3.1);
    scene.add(key);
    const fill = new DirectionalLight(0x8ea6c2, 1.15);
    fill.position.set(-4.2, 2.2, 1.4);
    scene.add(fill);
    const rim = new DirectionalLight(0xf0c79a, 1.35);
    rim.position.set(-1.6, 2.4, -4.2);
    scene.add(rim);

    const rover = buildRover();
    scene.add(rover.root);

    let yaw = 0.62;
    let pitch = 0.4;
    let radius = 5.35;
    let targetYaw = yaw;
    let targetPitch = pitch;
    let targetRadius = radius;
    let dragging = false;
    let idleFor = 0;
    let last = performance.now();
    const pointers = new Map<number, { x: number; y: number }>();

    const resize = () => {
      const width = host.clientWidth || 1;
      const height = host.clientHeight || 1;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    resize();

    const onPointerDown = (event: PointerEvent) => {
      dragging = true;
      idleFor = 0;
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      renderer.domElement.setPointerCapture(event.pointerId);
    };
    const onPointerMove = (event: PointerEvent) => {
      const prev = pointers.get(event.pointerId);
      if (!prev) return;
      if (pointers.size >= 2) {
        const pts = [...pointers.values()];
        const next = { x: event.clientX, y: event.clientY };
        pointers.set(event.pointerId, next);
        const a = pts[0];
        const b = pts[1] === prev ? next : pts[1];
        const before = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        const after = Math.hypot((pts[0] === prev ? next.x : a.x) - b.x, (pts[0] === prev ? next.y : a.y) - b.y);
        if (before > 0) targetRadius = Math.min(8, Math.max(3.3, targetRadius * (before / after)));
        return;
      }
      const dx = event.clientX - prev.x;
      const dy = event.clientY - prev.y;
      prev.x = event.clientX;
      prev.y = event.clientY;
      targetYaw -= dx * 0.006;
      targetPitch = Math.max(0.18, Math.min(1.15, targetPitch + dy * 0.004));
    };
    const onPointerUp = (event: PointerEvent) => {
      pointers.delete(event.pointerId);
      if (pointers.size === 0) dragging = false;
    };
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      targetRadius = Math.min(8, Math.max(3.3, targetRadius + event.deltaY * 0.004));
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointercancel', onPointerUp);
    renderer.domElement.addEventListener('wheel', onWheel, { passive: false });

    let raf = 0;
    let running = false;
    const frame = (now: number) => {
      if (!running || !activeRef.current || document.visibilityState === 'hidden') return;
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!dragging && !reduceRef.current) {
        idleFor += dt;
        if (idleFor > 1.4) targetYaw += dt * 0.08;
      } else {
        idleFor = 0;
      }
      const blend = 1 - Math.exp(-dt * 6);
      yaw += (targetYaw - yaw) * blend;
      pitch += (targetPitch - pitch) * blend;
      radius += (targetRadius - radius) * blend;
      const portrait = camera.aspect < 0.85;
      const framed = radius * (portrait ? 1.95 : 1);
      const aimY = portrait ? 0.15 : look.y;
      const cp = Math.cos(pitch);
      camera.position.set(look.x + framed * cp * Math.sin(yaw), aimY + framed * Math.sin(pitch), look.z + framed * cp * Math.cos(yaw));
      camera.lookAt(look.x, aimY, look.z);

      const state = useRobotStore.getState();
      const has = state.lastTelemetryAt != null;
      rover.body.rotation.z = tiltRadians(state.imu.roll);
      rover.body.rotation.x = tiltRadians(state.imu.pitch);
      const limit = state.maxSpeed;
      const left = motorOmega(state.motors.left, limit);
      const right = motorOmega(state.motors.right, limit);
      for (const wheel of rover.wheels.left) wheel.rotation.y += left * dt;
      for (const wheel of rover.wheels.right) wheel.rotation.y += right * dt;
      const ranges = {
        front: state.ultrasonics.front,
        rear: state.ultrasonics.rear,
        left: state.ultrasonics.left,
        right: state.ultrasonics.right,
      };
      (Object.keys(ranges) as (keyof typeof ranges)[]).forEach((side) => {
        (rover.arcs[side].material as MeshBasicMaterial).color.setHex(clearanceColor(ranges[side], has));
      });
      renderer.render(scene, camera);
    };
    const start = () => {
      if (running || !activeRef.current || document.visibilityState === 'hidden') return;
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    };
    const stop = () => {
      running = false;
      cancelAnimationFrame(raf);
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') stop();
      else start();
    };
    document.addEventListener('visibilitychange', onVisibility);
    controlRef.current = { start, stop };
    start();

    return () => {
      controlRef.current = null;
      stop();
      document.removeEventListener('visibilitychange', onVisibility);
      observer.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointercancel', onPointerUp);
      renderer.domElement.removeEventListener('wheel', onWheel);
      rover.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [webgl]);

  if (!webgl) {
    return (
      <div ref={hostRef} className="absolute inset-0">
        <RoverFallback />
      </div>
    );
  }

  return <div ref={hostRef} className="absolute inset-0" data-testid="rover-canvas" />;
}
