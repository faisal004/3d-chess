import { Line } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import { finishShader } from "./rajasthan-finishes";
import { Color, DoubleSide, Float32BufferAttribute, PlaneGeometry } from "three";

type Point = [number, number, number];

const linenShader = finishShader("linen");
const GOLD = new Color("#bc804d");
const SEAM = new Color("#532a20");
const EAVE = 1.29;
const RADIUS = 1.16;
const FACET = Math.PI / 4;
const pegs: Point[] = [[-1.5, 0.035, 1.04], [1.51, 0.035, 1.07], [-1.52, 0.035, -0.92], [1.46, 0.035, -1.03]];
const stakes: Point[] = [[-0.86, EAVE, 0.76], [0.86, EAVE, 0.76], [-0.86, EAVE, -0.76], [0.86, EAVE, -0.76]];

function pavilionRadius(theta: number) {
  const face = (theta + Math.PI * 4) % FACET - FACET / 2;
  return RADIUS * Math.cos(FACET / 2) / Math.cos(face);
}

function shadeCloth(geometry: PlaneGeometry, color: string, hem: boolean) {
  const uv = geometry.getAttribute("uv");
  const dyed = new Color(color);
  const colorAt = new Color();
  const colors = new Float32Array(uv.count * 3);

  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i);
    const v = uv.getY(i);
    const patch = Math.cos(u * 104 + Math.sin(v * 34) * 0.8) * Math.sin(v * 39 + u * 11);
    const seam = Math.abs(u * 8 - Math.round(u * 8));
    colorAt.copy(dyed).multiplyScalar(0.89 + 0.14 * Math.sin(u * 42) + patch * 0.055);
    if (seam < 0.074) colorAt.lerp(SEAM, 0.42);
    if (hem && (v > 0.93 || v < 0.065)) colorAt.lerp(GOLD, 0.69);
    colorAt.toArray(colors, i * 3);
  }
  geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
  return geometry;
}

function Lantern({ position }: { position: Point }) {
  return (
    <group position={position}>
      <mesh>
        <cylinderGeometry args={[0.027, 0.034, 0.084, 6]} />
        <meshStandardMaterial color="#f39039" emissive="#e57d22" emissiveIntensity={2.25} roughness={0.58} />
      </mesh>
      {[-0.055, 0.054].map((y) => (
        <mesh key={y} position={[0, y, 0]}>
          <cylinderGeometry args={[0.043, 0.042, 0.019, 6]} />
          <meshStandardMaterial color="#6c452a" metalness={0.55} roughness={0.39} />
        </mesh>
      ))}
      <pointLight args={["#ff9e49", 0.55, 2.6, 1.8]} />
    </group>
  );
}

function CanvasTent({ position, heading, scale, canvas, phase }: {
  position: Point;
  heading: number;
  scale: number;
  canvas: string;
  phase: number;
}) {
  const fabric = useMemo(() => ({
    roof: shadeCloth(new PlaneGeometry(1, 1, 80, 14), canvas, true),
    walls: shadeCloth(new PlaneGeometry(1, 1, 60, 11), "#713e2c", true),
    fringe: shadeCloth(new PlaneGeometry(1, 1, 112, 4), "#83462d", true),
    left: shadeCloth(new PlaneGeometry(1, 1, 17, 18), canvas, true),
    right: shadeCloth(new PlaneGeometry(1, 1, 17, 18), canvas, true),
  }), [canvas]);
  useEffect(() => () => Object.values(fabric).forEach((panel) => panel.dispose()), [fabric]);

  useFrame(({ clock }) => {
    const time = clock.elapsedTime * 1.55 + phase;
    const update = (panel: PlaneGeometry, transform: (u: number, v: number, index: number) => void) => {
      const uv = panel.getAttribute("uv");
      for (let i = 0; i < uv.count; i++) transform(uv.getX(i), uv.getY(i), i);
      panel.getAttribute("position").needsUpdate = true;
      panel.computeVertexNormals();
    };

    const roof = fabric.roof.getAttribute("position");
    update(fabric.roof, (u, v, i) => {
      const theta = u * Math.PI * 2;
      const slack = Math.sin(Math.PI * v);
      const ripple = Math.sin(theta * 32 + v * 2.6) * 0.025 + Math.sin(time - theta * 6 + v * 3) * 0.043;
      const radius = 0.013 + v * pavilionRadius(theta);
      roof.setXYZ(i, Math.cos(theta) * radius, EAVE + 0.63 * (1 - v) ** 1.26 + slack * (ripple - 0.067), Math.sin(theta) * radius);
    });

    const walls = fabric.walls.getAttribute("position");
    update(fabric.walls, (u, v, i) => {
      const theta = Math.PI * (0.675 + u * 1.65);
      const radius = pavilionRadius(theta) - 0.055
        + Math.sin(v * Math.PI) * (0.038 * Math.sin(theta * 32) + 0.02 * Math.sin(time + theta * 5));
      walls.setXYZ(i, Math.cos(theta) * radius, 0.023 + v * (EAVE - 0.03), Math.sin(theta) * radius);
    });

    const trim = fabric.fringe.getAttribute("position");
    update(fabric.fringe, (u, v, i) => {
      const theta = u * Math.PI * 2;
      const radius = pavilionRadius(theta) + 0.012 + v * (0.023 + Math.sin(theta * 19 + time) * 0.015);
      const scallop = 0.061 + 0.062 * Math.sin(theta * 24) ** 2;
      trim.setXYZ(i, Math.cos(theta) * radius, EAVE - v * scallop, Math.sin(theta) * radius);
    });

    [fabric.left, fabric.right].forEach((panel, index) => {
      const side = index === 0 ? -1 : 1;
      const curtain = panel.getAttribute("position");
      update(panel, (u, v, i) => {
        const fold = Math.sin(u * 29 + v * 1.9) * (0.015 + v * 0.025);
        const wind = Math.sin(time * 1.35 + v * 7.2 - u * 2.9 + index) * 0.082 * v;
        const gathered = 0.22 * Math.sin(v * Math.PI) ** 1.2;
        const inside = 0.17 + u * (0.52 - gathered) + gathered + v * v * 0.09;
        curtain.setXYZ(i, side * inside, EAVE - v * (1.23 + u * 0.045), 0.89 + fold + wind + v * 0.102 - u * 0.065);
      });
    });
  });

  return (
    <group position={position} rotation={[0, heading, 0]} scale={scale}>
      {Object.entries(fabric).map(([part, geometry]) => (
        <mesh key={part} name={part === "left" ? "tent entrance flap" : `pavilion ${part}`}
          geometry={geometry} frustumCulled={false} castShadow receiveShadow>
          <meshStandardMaterial vertexColors roughness={0.9} side={DoubleSide} onBeforeCompile={linenShader} />
        </mesh>
      ))}
      <mesh position={[0, 1.93, 0]} castShadow>
        <cylinderGeometry args={[0.007, 0.03, 0.16, 6]} />
        <meshStandardMaterial color="#c18a52" metalness={0.26} roughness={0.56} />
      </mesh>
      {pegs.map((peg, i) => (
        <group key={i}>
          <Line points={[stakes[i], peg]} color="#8f6849" lineWidth={1.35} />
          <mesh position={peg} rotation={[0.22, 0, -0.21]}>
            <cylinderGeometry args={[0.018, 0.024, 0.13, 6]} />
            <meshStandardMaterial color="#503025" roughness={1} />
          </mesh>
          <mesh position={[stakes[i][0], 0.64, stakes[i][2]]} castShadow>
            <cylinderGeometry args={[0.019, 0.023, EAVE, 7]} />
            <meshStandardMaterial color="#5c3928" roughness={0.92} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 0.018, 0.375]} receiveShadow>
        <boxGeometry args={[1.12, 0.013, 1.55]} />
        <meshStandardMaterial color="#563026" roughness={1} />
      </mesh>
      <Lantern position={[0.47, 0.18, 0.59]} />
      <Lantern position={[-0.54, 0.22, 0.45]} />
    </group>
  );
}

const tents = [
  { x: -7.02, z: 0.62, heading: 0.53, scale: 1.02, canvas: "#995138" },
  { x: -8.10, z: -2.3, heading: 0.64, scale: 0.77, canvas: "#885039" },
  { x: 6.4, z: -5.5, heading: -0.46, scale: 0.77, canvas: "#835339" },
];

export default function DesertCamp({ heightAt }: { heightAt: (x: number, z: number) => number }) {
  return (
    <group name="desert settlement">
      {tents.map(({ x, z, heading, scale, canvas }, index) => (
        <CanvasTent key={x} position={[x, heightAt(x, z), z]} heading={heading} scale={scale} canvas={canvas} phase={index * 1.82} />
      ))}
    </group>
  );
}
