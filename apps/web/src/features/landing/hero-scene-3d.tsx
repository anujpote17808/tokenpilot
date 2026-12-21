"use client";

import * as React from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Line } from "@react-three/drei";
import * as THREE from "three";
import { HeroSceneFallback } from "./hero-scene-fallback";

const PROVIDER_POSITIONS: Array<[number, number, number]> = [
  [-2.15, 1.05, 0.35],
  [2.1, 1.1, -0.25],
  [2.55, -0.15, 0.55],
  [1.65, -1.45, -0.35],
  [-1.7, -1.35, 0.45],
  [-2.5, -0.05, -0.45],
];

const CENTER: [number, number, number] = [0, 0, 0];

function TokenPackets({ positions }: { positions: Array<[number, number, number]> }) {
  const refs = React.useRef<Array<THREE.Mesh | null>>([]);
  const temp = React.useMemo(() => new THREE.Vector3(), []);
  const start = React.useMemo(() => new THREE.Vector3(), []);
  const end = React.useMemo(() => new THREE.Vector3(0, 0, 0), []);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    positions.forEach((pos, idx) => {
      const mesh = refs.current[idx];
      if (!mesh) return;
      const phase = (t * (0.28 + idx * 0.03) + idx * 0.17) % 1;
      start.set(pos[0], pos[1], pos[2]);
      temp.lerpVectors(start, end, phase);
      mesh.position.copy(temp);
    });
  });

  return (
    <>
      {positions.map((_, idx) => (
        <mesh
          key={`packet-${idx}`}
          ref={(el) => {
            refs.current[idx] = el;
          }}
        >
          <octahedronGeometry args={[0.085, 0]} />
          <meshStandardMaterial
            color={idx % 2 === 0 ? "#2DD4BF" : "#10B981"}
            emissive={idx % 2 === 0 ? "#14B8A6" : "#059669"}
            emissiveIntensity={0.75}
            roughness={0.3}
            metalness={0.6}
          />
        </mesh>
      ))}
    </>
  );
}

function NetworkRig() {
  const groupRef = React.useRef<THREE.Group>(null);
  const coreRef = React.useRef<THREE.Mesh>(null);

  useFrame(({ clock, pointer }) => {
    const t = clock.getElapsedTime();
    if (groupRef.current) {
      groupRef.current.rotation.y = Math.sin(t * 0.16) * 0.22 + pointer.x * 0.14;
      groupRef.current.rotation.x = Math.cos(t * 0.12) * 0.08 - pointer.y * 0.08;
    }
    if (coreRef.current) {
      coreRef.current.rotation.y = t * 0.25;
      coreRef.current.rotation.x = t * 0.12;
    }
  });

  return (
    <group ref={groupRef}>
      {/* Central TokenPilot optimization core */}
      <mesh ref={coreRef} position={CENTER}>
        <icosahedronGeometry args={[0.58, 1]} />
        <meshStandardMaterial
          color="#0C2A25"
          emissive="#14B8A6"
          emissiveIntensity={0.28}
          wireframe
          roughness={0.35}
          metalness={0.7}
        />
      </mesh>
      <mesh position={CENTER}>
        <sphereGeometry args={[0.32, 20, 20]} />
        <meshStandardMaterial
          color="#0A221D"
          emissive="#2DD4BF"
          emissiveIntensity={0.32}
          roughness={0.4}
          metalness={0.8}
        />
      </mesh>

      {/* Outer orbital ring */}
      <mesh rotation={[Math.PI / 2.25, 0.2, 0]}>
        <torusGeometry args={[2.35, 0.012, 12, 96]} />
        <meshBasicMaterial color="#2DD4BF" transparent opacity={0.18} />
      </mesh>

      {/* Edges & Provider Nodes */}
      {PROVIDER_POSITIONS.map((pos, idx) => (
        <group key={`node-${idx}`}>
          <Line
            points={[CENTER, pos]}
            color={idx % 2 === 0 ? "#2DD4BF" : "#10B981"}
            lineWidth={1.1}
            transparent
            opacity={0.38}
          />
          <mesh position={pos}>
            <dodecahedronGeometry args={[0.24, 0]} />
            <meshStandardMaterial
              color="#0C1B24"
              emissive={idx % 2 === 0 ? "#2DD4BF" : "#10B981"}
              emissiveIntensity={0.38}
              roughness={0.32}
              metalness={0.78}
            />
          </mesh>
          <mesh position={pos}>
            <sphereGeometry args={[0.34, 14, 14]} />
            <meshBasicMaterial
              color={idx % 2 === 0 ? "#2DD4BF" : "#10B981"}
              transparent
              opacity={0.08}
            />
          </mesh>
        </group>
      ))}

      {/* Subtle drifting token packets */}
      <TokenPackets positions={PROVIDER_POSITIONS} />
    </group>
  );
}

class SceneErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  override render() {
    if (this.state.hasError) {
      return <HeroSceneFallback />;
    }
    return this.props.children;
  }
}

function subscribeReducedMotion(callback: () => void) {
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", callback);
  return () => mq.removeEventListener("change", callback);
}

function getReducedMotionSnapshot() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

let cachedWebglSupport: boolean | null = null;
function getWebglSupportSnapshot() {
  if (cachedWebglSupport !== null) return cachedWebglSupport;
  try {
    const canvas = document.createElement("canvas");
    cachedWebglSupport = Boolean(canvas.getContext("webgl2") || canvas.getContext("webgl"));
  } catch {
    cachedWebglSupport = false;
  }
  return cachedWebglSupport;
}

const emptySubscribe = () => () => {};

export default function HeroScene3D() {
  const reducedMotion = React.useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    () => false
  );
  const webglReady = React.useSyncExternalStore(
    emptySubscribe,
    getWebglSupportSnapshot,
    () => true
  );

  if (reducedMotion || !webglReady) {
    return <HeroSceneFallback />;
  }

  return (
    <SceneErrorBoundary>
      <div
        className="relative h-full w-full rounded-2xl border border-line bg-[#08151f] overflow-hidden"
        aria-label="Interactive 3D visualization of six connected AI provider nodes routed through TokenPilot"
        role="img"
      >
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(circle at 50% 48%, rgba(45,212,191,0.12), transparent 62%)",
          }}
        />
        <Canvas
          camera={{ position: [0, 0.25, 6.4], fov: 40 }}
          dpr={[1, 1.5]}
          gl={{ antialias: true, powerPreference: "low-power", alpha: true }}
        >
          <ambientLight intensity={0.65} />
          <directionalLight position={[4, 5, 5]} intensity={1.15} color="#D8F8F3" />
          <pointLight position={[-4, -3, 3]} intensity={0.55} color="#10B981" />
          <NetworkRig />
        </Canvas>
        <div className="pointer-events-none absolute bottom-3 left-3 right-3 flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.12em] text-ink-muted">
          <span>6 provider categories</span>
          <span className="text-teal-accent/90">deterministic routing</span>
        </div>
      </div>
    </SceneErrorBoundary>
  );
}
