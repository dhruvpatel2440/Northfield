// Live 3D Northfield Core. Loaded lazily by CoreStage only in the browser, so three.js
// stays out of the main bundle. Procedural geometry: no model download.
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type MutableRefObject } from "react";
import * as THREE from "three";

export type CoreSceneProps = {
  progress: MutableRefObject<number>;
  pointer: MutableRefObject<{ x: number; y: number }>;
  touchOrbit: MutableRefObject<{ angle: number; active: boolean }>;
  active: boolean;
  variant: "hero" | "converge";
  quality: "high" | "low";
  onReady: () => void;
};

function starGeometry() {
  const tip = 1.72, waist = 0.34, depth = 0.56;
  const rim: THREE.Vector3[] = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 2;
    const r = i % 2 === 0 ? tip : waist * Math.SQRT2;
    rim.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0));
  }
  const front = new THREE.Vector3(0, 0, depth), back = new THREE.Vector3(0, 0, -depth);
  const pos: number[] = [];
  for (let i = 0; i < 8; i++) {
    const a = rim[i]!, b = rim[(i + 1) % 8]!;
    pos.push(front.x, front.y, front.z, a.x, a.y, a.z, b.x, b.y, b.z);
    pos.push(back.x, back.y, back.z, b.x, b.y, b.z, a.x, a.y, a.z);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

function ringGeometry(radius: number, width: number, depth: number, segments: number) {
  const halfDepth = depth / 2 + 0.018;
  const halfWidth = width / 2 + 0.018;
  const bevel = Math.min(0.03, halfWidth * 0.7, halfDepth * 0.7);
  const corners = [
    [radius + halfWidth - bevel, -halfDepth + bevel, -Math.PI / 2],
    [radius + halfWidth - bevel, halfDepth - bevel, 0],
    [radius - halfWidth + bevel, halfDepth - bevel, Math.PI / 2],
    [radius - halfWidth + bevel, -halfDepth + bevel, Math.PI],
  ] as const;
  const profile = [new THREE.Vector2(radius, -halfDepth)];
  for (const [centerRadius, centerDepth, start] of corners) {
    for (let step = 0; step <= 5; step++) {
      const angle = start + step * Math.PI / 10;
      profile.push(new THREE.Vector2(centerRadius + Math.cos(angle) * bevel, centerDepth + Math.sin(angle) * bevel));
    }
  }
  profile.push(new THREE.Vector2(radius, -halfDepth));
  return new THREE.LatheGeometry(profile, segments).rotateX(Math.PI / 2);
}

const heroRings = [
  { radius: 2.26, width: 0.20, depth: 0.095, x: 0.92, y: -0.55, z: 0.4 },
  { radius: 2.51, width: 0.16, depth: 0.09, x: -0.59, y: 0.76, z: -0.64 },
  { radius: 2.76, width: 0.045, depth: 0.045, x: 0.96, y: 0.52, z: -0.27 },
];
const compactRings = [
  { ...heroRings[0]!, radius: 2.06 },
  { ...heroRings[1]!, radius: 2.25 },
  { ...heroRings[2]!, radius: 2.49 },
];

// Bake the studio softboxes into a reflection map once, separate from the transparent hero canvas.
const softboxes = [
  { position: [-4.5, 4, 7], size: [5.4, 7.2], color: "#fff8eb", intensity: 6 },
  { position: [5, 1, -6], size: [3.2, 8], color: "#c7bbff", intensity: 5 },
  { position: [0, 7, -1], size: [8, 2], color: "#ffffff", intensity: 7 },
  { position: [1, -6, 3], size: [6.5, 3], color: "#d5f891", intensity: 1.7 },
  { position: [7, 2, 4], size: [3, 5], color: "#ecf1ff", intensity: 2.3 },
] as const;

function Environment({ quality }: Pick<CoreSceneProps, "quality">) {
  const { gl, scene } = useThree();
  useEffect(() => {
    gl.transmissionResolutionScale = quality === "high" ? 0.65 : 0.43;
    const pm = new THREE.PMREMGenerator(gl);
    const studio = new THREE.Scene();
    studio.background = new THREE.Color("#484c54");
    const panelGeometry = new THREE.PlaneGeometry();
    const panels = softboxes.map(({position, size, color, intensity}) => {
      const material = new THREE.MeshBasicMaterial({
        color: new THREE.Color(color).multiplyScalar(intensity),
        toneMapped: false,
      });
      const panel = new THREE.Mesh(panelGeometry, material);
      panel.position.set(position[0], position[1], position[2]);
      panel.scale.set(size[0], size[1], 1);
      panel.lookAt(0, 0, 0);
      studio.add(panel);
      return panel;
    });
    const target = pm.fromScene(studio, 0.035, 0.1, 40, { size: quality === "high" ? 256 : 128 });
    panelGeometry.dispose();
    for (const panel of panels) panel.material.dispose();
    scene.environment = target.texture;
    return () => {
      if (scene.environment === target.texture) scene.environment = null;
      target.dispose();
      pm.dispose();
    };
  }, [gl, scene, quality]);
  return null;
}

const ease = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);

function Core({ progress, pointer, touchOrbit, variant, quality, onReady }: Omit<CoreSceneProps, "active">) {
  const assembly = useRef<THREE.Group>(null);
  const star = useRef<THREE.Mesh>(null);
  const rings = useRef<THREE.Group>(null);
  const bead = useRef<THREE.Mesh>(null);
  const elapsed = useRef(0);
  const spin = useRef(0);
  const smoothedScroll = useRef(0);
  const geo = useMemo(starGeometry, []);
  const ringDefs = variant === "hero" ? heroRings : compactRings;
  const segments = quality === "high" ? 160 : 96;
  const starSize = variant === "hero" ? 1.13 : 1.06;
  const bandGeometry = useMemo(() => ringDefs.map(({ radius, width, depth }) => ringGeometry(radius, width, depth, segments)), [ringDefs, segments]);
  const starMaterial = useMemo(() => new THREE.MeshPhysicalMaterial({
    color: "#daef86", emissive: "#6c9109", emissiveIntensity: 0.29,
    metalness: 0, roughness: 0.12, transmission: 0.84, ior: 1.5,
    thickness: 0.73, attenuationColor: new THREE.Color("#a4d714"), attenuationDistance: 1.15,
    clearcoat: 1, clearcoatRoughness: 0.09, specularIntensity: 1, flatShading: true,
  }), []);
  const chrome = useMemo(() => new THREE.MeshStandardMaterial({ color: "#bfc3cc", metalness: 1, roughness: 0.24, envMapIntensity: 1.1 }), []);
  const darkMetal = useMemo(() => new THREE.MeshStandardMaterial({ color: "#8f9586", metalness: 0.93, roughness: 0.28 }), []);
  const orbitLight = useMemo(() => new THREE.MeshStandardMaterial({
    color: "#d8fa35", emissive: "#a2c611", emissiveIntensity: 0.45, roughness: 0.22, metalness: 0.3,
  }), []);

  useEffect(() => { onReady(); }, [onReady]);

  useFrame((state, dt) => {
    // Discard long gaps on resume while keeping the turn rate independent of the screen refresh rate.
    const step = Math.min(dt, 1 / 15);
    elapsed.current += step;
    const t = elapsed.current;
    const intro = ease(t / 2.2);
    if (!touchOrbit.current.active) spin.current += step * 0.245;
    smoothedScroll.current = THREE.MathUtils.damp(smoothedScroll.current, progress.current, 5, step);
    const p = smoothedScroll.current;
    const mouse = pointer.current;
    if (assembly.current) {
      const pose = assembly.current.rotation;
      pose.x = THREE.MathUtils.damp(pose.x, -mouse.y * 0.36 + (p - 0.5) * 0.55, 6, step);
      pose.y = THREE.MathUtils.damp(pose.y, mouse.x * 0.46 + touchOrbit.current.angle + (p - 0.5) * 0.75, 7, step);
      pose.z = THREE.MathUtils.damp(pose.z, (p - 0.5) * 0.27 - mouse.x * 0.09, 5, step);
    }
    if (star.current) {
      star.current.rotation.x = -0.17 + Math.sin(t * 0.38) * 0.08;
      star.current.rotation.y = 0.18 + spin.current;
      star.current.rotation.z = -0.12 + Math.sin(t * 0.31) * 0.08;
      star.current.scale.setScalar(starSize * (0.94 + 0.06 * intro));
    }
    if (rings.current) {
      rings.current.children.forEach((c, i) => {
        const def = ringDefs[i]!;
        const spread = 1 + (1 - intro) * (0.07 + i * 0.02);
        c.scale.setScalar(spread);
        c.rotation.x = def.x + Math.sin(t * 0.42 + i) * 0.18;
        c.rotation.y = def.y + Math.sin(t * 0.32 + i) * 0.2;
        c.rotation.z = def.z + Math.sin(t * 0.23 + i) * 0.18;
      });
      rings.current.rotation.z = -0.08 + p * 0.25;
    }
    if (bead.current) {
      const a = t * 0.5 + 1.1;
      const radius = ringDefs[2]!.radius;
      bead.current.position.set(Math.cos(a) * radius, Math.sin(a) * radius, 0);
    }
    state.camera.position.x = THREE.MathUtils.damp(state.camera.position.x, -mouse.x * 0.45, 4, step);
    state.camera.position.y = THREE.MathUtils.damp(state.camera.position.y, mouse.y * 0.32, 4, step);
    const aspect = Math.min(state.size.width / state.size.height, 1.25);
    state.camera.position.z = 10.9 / Math.min(aspect, 1) - p * 0.6 + (1 - intro) * 0.6;
    state.camera.lookAt(0, 0, 0);
  });

  return (
    <group ref={assembly}>
      <mesh ref={star} geometry={geo} material={starMaterial} />
      <group ref={rings}>
        {ringDefs.map((ring, index) => (
          <group key={ring.radius}>
            <mesh geometry={bandGeometry[index]!} material={index === 2 ? darkMetal : chrome} />
            {index === 2 && <mesh ref={bead} material={orbitLight}>
              <sphereGeometry args={[0.08, 16, 16]} />
            </mesh>}
          </group>
        ))}
      </group>
    </group>
  );
}

export default function CoreScene(props: CoreSceneProps) {
  const maxDpr = props.quality === "high" ? 1.75 : 1.35;
  return (
    <Canvas
      frameloop={props.active ? "always" : "never"}
      dpr={[1, maxDpr]}
      gl={{ antialias: true, alpha: true, powerPreference: props.quality === "high" ? "high-performance" : "low-power" }}
      camera={{ fov: 34, position: [0, 0, 12] }}
      aria-hidden
      tabIndex={-1}
    >
      <Environment quality={props.quality} />
      <directionalLight position={[3, 4, 5]} intensity={0.75} />
      <directionalLight position={[-4, 2, -3]} intensity={0.5} color="#b8a0f3" />
      <Core progress={props.progress} pointer={props.pointer} touchOrbit={props.touchOrbit} variant={props.variant} quality={props.quality} onReady={props.onReady} />
    </Canvas>
  );
}
