import { Instance, Instances, Line } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { Suspense, useMemo, useRef } from "react";
import { CircleGeometry, Color, Float32BufferAttribute, Group, PlaneGeometry, Shape, Vector2 } from "three";
import DesertPalms from "./desert-palms";
import DesertCamp from "./desert-camp";
import { WindDust } from "./desert-dust";
import RajasthanModel from "./rajasthan-model";

const pond = new Vector2(0.7, -6.65);
const dunes = [
  // x, z, height, length, depth, bearing
  [-7.7, -5.65, 1.85, 3.4, 1.22, -0.58],
  [-2.9, -8.9, 1.95, 3.8, 1.33, -0.14],
  [3.45, -9.12, 1.65, 3.5, 1.12, 0.25],
  [-7.65, 3.8, 1.42, 3.2, 1.27, -1.06],
  [4.45, 6.7, 1.24, 3.5, 1.52, 0.38],
  [-11.5, -9.8, 2.8, 5.1, 1.9, -0.45],
  [-7.4, -12.5, 2.3, 5.4, 1.9, -0.39],
  [4, -12.3, 3.0, 6.2, 2.1, 0.12],
  [10.7, -9.1, 2.8, 5.2, 1.7, 0.72],
  [-12.4, -0.2, 2.3, 4.2, 1.7, -0.99],
  [12.4, 0.2, 2.3, 4.9, 2.2, 1.15],
  [10.2, 11.4, 2.6, 5.3, 2.2, 0.77],
  [-8, 11.9, 2.2, 6.1, 2.1, -0.35],
];

function terrainHeight(x: number, z: number) {
  const distance = Math.max(Math.abs(x), Math.abs(z));
  const rise = Math.min(1, Math.max(0, (distance - 4.15) / 3.8));
  const drift = dunes.reduce((height, [cx, cz, peak, length, depth, angle]) => {
    const u = (x - cx) * Math.cos(angle) + (z - cz) * Math.sin(angle);
    const v = (z - cz) * Math.cos(angle) - (x - cx) * Math.sin(angle);
    const leeSide = v < 0 ? 1.4 : 0.82;
    return height + peak * Math.exp(-((u / length) ** 2) - (v / (depth * leeSide)) ** 2);
  }, 0);
  const hollow = Math.exp(-(((x - pond.x) / 1.4) ** 2 + ((z - pond.y) / 0.77) ** 2) * 1.5);
  return -0.023 + rise * (drift + 0.038 * Math.sin(x * 0.6 + z * 0.4)) - hollow * 0.19;
}

function Sand() {
  const geometry = useMemo(() => {
    const mesh = new PlaneGeometry(84, 84, 208, 208);
    mesh.rotateX(-Math.PI / 2);
    const positions = mesh.getAttribute("position");
    const colors = new Float32Array(positions.count * 3);
    const low = new Color("#af7c4e");
    const high = new Color("#d7aa70");
    const color = new Color();

    for (let index = 0; index < positions.count; index++) {
      const x = positions.getX(index);
      const z = positions.getZ(index);
      const y = terrainHeight(x, z);
      positions.setY(index, y);

      const bands = Math.sin(x * 0.47 + z * 0.9 + Math.sin(x * 0.28) * 1.9);
      const grains = Math.sin(x * 18.67 + z * 13.87) * Math.sin(z * 15.71 - x * 3.22);
      color.lerpColors(low, high, 0.45 + Math.min(0.32, y * 0.2) + 0.14 * bands + 0.038 * grains);
      color.toArray(colors, index * 3);
    }
    mesh.setAttribute("color", new Float32BufferAttribute(colors, 3));
    mesh.computeVertexNormals();
    return mesh;
  }, []);

  return (
    <mesh name="sand terrain" geometry={geometry} receiveShadow>
      <meshStandardMaterial vertexColors roughness={1} />
    </mesh>
  );
}

function shoreline(width: number, depth: number) {
  const shape = new Shape();
  for (let step = 0; step < 48; step++) {
    const angle = 2 * Math.PI * step / 48;
    const edge = 1 + 0.07 * Math.sin(3 * angle) + 0.04 * Math.cos(5 * angle);
    const x = Math.cos(angle) * width * edge;
    const z = Math.sin(angle) * depth * edge;
    if (step === 0) shape.moveTo(x, z);
    else shape.lineTo(x, z);
  }
  shape.closePath();
  return shape;
}

const shore = shoreline(1.69, 0.94);
const shallows = shoreline(1.57, 0.85);
const deepWaterGeometry = new CircleGeometry(1, 48);
const deepColor = new Color("#2b646e");
const shallowColor = new Color("#63988d");
const waterPosition = deepWaterGeometry.getAttribute("position");
const waterColors = new Float32Array(waterPosition.count * 3);
for (let index = 0; index < waterPosition.count; index++) {
  const x = waterPosition.getX(index);
  const y = waterPosition.getY(index);
  const angle = Math.atan2(y, x);
  const edge = 1 + 0.07 * Math.sin(3 * angle) + 0.04 * Math.cos(5 * angle);
  waterPosition.setXY(index, x * 1.515 * edge, y * 0.806 * edge);
  deepColor.clone().lerp(shallowColor, Math.hypot(x, y) * 0.82).toArray(waterColors, index * 3);
}
deepWaterGeometry.setAttribute("color", new Float32BufferAttribute(waterColors, 3));
const reeds = [[-1.3, 0.48], [-0.98, 0.67], [1.04, -0.66], [1.37, -0.48], [0.65, -0.76]];
const rocks = [[-6.2, 2.6], [-4.8, 4.2], [-4.7, -3.3], [-2.1, -6.7], [2.7, -6.9],
               [5.9, -3.2], [6.6, 1.2], [4.7, 4.5], [0.8, 5.5], [-6.45, -3.5]];

function PondRipples() {
  const ripples = useRef<Group>(null);
  useFrame(({ clock }) => {
    ripples.current?.children.forEach((ripple, index) => {
      const wave = (clock.elapsedTime * 0.47 + index * 0.32) % 1;
      ripple.scale.set((0.35 + wave * 0.67) * (1 - index * 0.08), 1, 0.45 + wave * 0.48);
      ripple.position.set(-0.53 + index * 0.44 + wave * 0.14, 0.023, -0.13 + index * 0.17);
      ripple.visible = wave > 0.09 && wave < 0.92;
    });
  });
  const curve = Array.from({ length: 18 }, (_, index): [number, number, number] => {
    const angle = index / 17 * Math.PI * 0.81;
    return [Math.cos(angle) * 0.47, 0, Math.sin(angle) * 0.17];
  });
  return (
    <group name="pond ripples" ref={ripples}>
      {[0, 1, 2].map((ripple) => (
        <group key={ripple}>
          <Line points={curve} color="#b4c3a1" lineWidth={1.15} transparent opacity={0.48} />
        </group>
      ))}
    </group>
  );
}

function Pond() {
  return (
    <group position={[pond.x, 0.01, pond.y]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <shapeGeometry args={[shore]} />
        <meshStandardMaterial color="#95734f" roughness={0.95} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.006, 0]} receiveShadow>
        <shapeGeometry args={[shallows]} />
        <meshStandardMaterial color="#749380" roughness={0.68} />
      </mesh>
      <mesh geometry={deepWaterGeometry} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]} receiveShadow>
        <meshStandardMaterial vertexColors roughness={0.34} metalness={0.11} />
      </mesh>
      <PondRipples />
      <Instances limit={8} castShadow receiveShadow>
        <dodecahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color="#9e7754" roughness={0.98} />
        {Array.from({ length: 8 }, (_, index) => {
          const angle = -0.35 + index * 0.41;
          return <Instance key={index} position={[1.48 * Math.cos(angle), 0.031, 0.79 * Math.sin(angle)]}
            rotation={[index * 0.7, index * 0.53, 0.28]} scale={[0.11 + index % 3 * 0.044, 0.053, 0.086]} />;
        })}
      </Instances>
      <Instances limit={35} castShadow receiveShadow>
        <coneGeometry args={[0.024, 1, 5]} />
        <meshStandardMaterial color="#68724a" roughness={0.96} />
        {reeds.flatMap(([x, z], cluster) => Array.from({ length: 7 }, (_, stem) => (
          <Instance
            key={`${cluster}-${stem}`}
            position={[x + Math.cos(stem * 2) * 0.12, 0.11, z + Math.sin(stem * 2) * 0.1]}
            rotation={[Math.cos(stem * 2) * 0.23, 0, Math.sin(stem * 2) * 0.25]}
            scale={[1, 0.22 + stem % 3 * 0.055, 1]}
          />
        )))}
      </Instances>
    </group>
  );
}

function FightingPair({ x, z, angle }: { x: number; z: number; angle: number }) {
  const first = useRef<Group>(null);
  const second = useRef<Group>(null);

  useFrame(({ clock }) => {
    const motion = Math.sin(clock.elapsedTime * 3.05 + x);
    if (first.current && second.current) {
      const counter = Math.sin(clock.elapsedTime * 3.05 + x - 0.92);
      first.current.rotation.x = motion * 0.13;
      first.current.rotation.y = 0.18 + motion * 0.17;
      second.current.rotation.x = counter * 0.09;
      second.current.rotation.y = Math.PI - 0.26 - counter * 0.2;
      first.current.position.z = -0.33 + motion * 0.052;
      second.current.position.z = 0.34 + counter * 0.028;
    }
  });

  return (
    <group position={[x, terrainHeight(x, z), z]} rotation={[0, angle, 0]} scale={0.76}>
      <group ref={first} position={[0, 0, -0.36]}>
        <RajasthanModel type="fighter" />
      </group>
      <group ref={second} position={[0, 0, 0.36]} rotation={[0, Math.PI, 0]}>
        <RajasthanModel type="fighter" color="b" />
      </group>
    </group>
  );
}

const camels = [
  { x: -4.75, z: -5.23, heading: 0.97, scale: 1 },
  { x: -6.31, z: -3.62, heading: 0.85, scale: 0.92 },
  { x: 3.1, z: -7.2, heading: -0.49, scale: 0.91 },
];

export default function DesertField() {
  return (
    <>
      <color attach="background" args={["#cba67e"]} />
      <fog attach="fog" args={["#d8b289", 31, 69]} />
      <Sand />
      <Pond />
      <DesertPalms heightAt={terrainHeight} />

      <DesertCamp heightAt={terrainHeight} />
      <WindDust heightAt={terrainHeight} />
      <Instances limit={rocks.length + 4} castShadow receiveShadow>
        <dodecahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color="#aa8058" roughness={0.94} />
        {rocks.map(([x, z], index) => (
          <Instance key={index} position={[x, terrainHeight(x, z) + 0.055, z]}
            rotation={[index * 0.37, index * 0.81, 0.4]} scale={[0.24 + index % 3 * 0.09, 0.11, 0.16]}
          />
        ))}
        {[-1, 1].flatMap((x) => [-1, 1].map((z) => (
          <Instance key={`${x}-${z}`} position={[x * 4.13, 0.04, z * 4.13]}
            rotation={[0.13, Math.PI / 4, 0.26]} scale={[0.16, 0.17, 0.17]}
          />
        )))}
      </Instances>

      <Suspense fallback={null}>
        {camels.map(({ x, z, heading, scale }) => (
          <group key={x} position={[x, terrainHeight(x, z), z]} rotation={[0, heading, 0]} scale={scale}>
            <RajasthanModel type="camel" />
          </group>
        ))}
        <FightingPair x={5.64} z={-2.56} angle={-0.79} />
      </Suspense>
    </>
  );
}
