import { Line } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import { Color, DoubleSide, Float32BufferAttribute, PlaneGeometry, Shape } from "three";

type Point = [number, number, number];
const entrance = new Shape()
  .moveTo(-0.83, 0.045).lineTo(0, 1.15).lineTo(0.83, 0.045)
  .lineTo(0.39, 0.045).quadraticCurveTo(0.22, 0.32, 0.02, 0.81)
  .quadraticCurveTo(-0.24, 0.34, -0.42, 0.045).closePath();
const rear = new Shape().moveTo(-0.83, 0.045).lineTo(0, 1.15).lineTo(0.83, 0.045).closePath();

function CanvasTent({ position, heading, scale, canvas, phase }: {
  position: Point;
  heading: number;
  scale: number;
  canvas: string;
  phase: number;
}) {
  const { panels, flap } = useMemo(() => {
    const ground = new Color(canvas);
    const trim = new Color("#8b654f");
    const shade = new Color();
    const panels = Array.from({ length: 2 }, () => {
      const fabric = new PlaneGeometry(1, 1, 28, 21);
      const uv = fabric.getAttribute("uv");
      const colors = new Float32Array(uv.count * 3);
      for (let i = 0; i < uv.count; i++) {
        const u = uv.getX(i);
        const v = uv.getY(i);
        const seam = Math.min(u, 1 - u, Math.abs(u - 0.5));
        shade.copy(ground).multiplyScalar(0.95 + 0.045 * Math.sin(u * 51 + v * 5));
        if (v > 0.905) shade.lerp(trim, v < 0.956 ? 0.69 : 0.85);
        else if (seam < 0.035) shade.lerp(trim, 0.26);
        shade.toArray(colors, i * 3);
      }
      fabric.setAttribute("color", new Float32BufferAttribute(colors, 3));
      return fabric;
    });
    return { panels, flap: new PlaneGeometry(1, 1, 10, 12) };
  }, [canvas]);
  useEffect(() => () => {
    panels.forEach((geometry) => geometry.dispose());
    flap.dispose();
  }, [panels, flap]);

  useFrame(({ clock }) => {
    const time = clock.elapsedTime * 1.7 + phase;
    panels.forEach((panel, index) => {
      const position = panel.getAttribute("position");
      const uv = panel.getAttribute("uv");
      const side = index === 0 ? -1 : 1;
      for (let i = 0; i < position.count; i++) {
        const along = uv.getX(i);
        const fall = uv.getY(i);
        const slack = Math.sin(fall * Math.PI) * Math.sin(along * Math.PI);
        const ripple = 0.097 * Math.sin(time - along * 9 + fall * 4)
          + 0.023 * Math.cos(time * 1.7 + along * 13 + phase);
        position.setXYZ(i, side * fall * 0.85, 1.17 - fall * 1.15 + slack * (ripple - 0.073), along * 2.1 - 1.05);
      }
      position.needsUpdate = true;
      panel.computeVertexNormals();
    });

    const positions = flap.getAttribute("position");
    const uv = flap.getAttribute("uv");
    for (let i = 0; i < positions.count; i++) {
      const u = uv.getX(i);
      const drop = uv.getY(i);
      const bell = drop ** 1.4;
      const billow = 0.10 + Math.sin(time * 1.3 + drop * 3.8 - u * 2.7) * 0.1;
      positions.setXYZ(i, -0.045 + (u - 0.5) * 0.29 + bell * 0.27,
        0.843 - drop * 0.44, 1.04 + bell * (0.12 + billow));
    }
    positions.needsUpdate = true;
    flap.computeVertexNormals();
  });

  return (
    <group position={position} rotation={[0, heading, 0]} scale={scale}>
      {panels.map((geometry, index) => (
        <mesh key={index} name="tent roof cloth" geometry={geometry} frustumCulled={false} castShadow receiveShadow>
          <meshStandardMaterial vertexColors roughness={0.99} side={DoubleSide} />
        </mesh>
      ))}
      <mesh position={[0, 0, 1.025]} castShadow receiveShadow>
        <shapeGeometry args={[entrance]} />
        <meshStandardMaterial color={canvas} roughness={0.99} side={DoubleSide} />
      </mesh>
      <mesh name="tent entrance flap" geometry={flap} frustumCulled={false} castShadow receiveShadow>
        <meshStandardMaterial color="#9f785b" roughness={0.98} side={DoubleSide} />
      </mesh>
      <mesh position={[0, 0, -1.025]} castShadow receiveShadow>
        <shapeGeometry args={[rear]} />
        <meshStandardMaterial color="#725644" roughness={1} side={DoubleSide} />
      </mesh>
      <Line points={[[0, 1.17, -1.05], [0, 1.17, 1.05]]} color="#b29469" lineWidth={1} />
      <Line points={[[-0.83, 0.045, 1.03], [0, 1.16, 1.03], [0.83, 0.045, 1.03]]} color="#866d54" lineWidth={1.3} />
      {[-1, 1].map((side) => (
        <group key={side}>
          <mesh position={[0, 0.56, side * 1.035]} castShadow>
            <cylinderGeometry args={[0.022, 0.026, 1.15, 7]} />
            <meshStandardMaterial color="#65503e" roughness={0.93} />
          </mesh>
          <Line points={[[side * 0.84, 0.12, -0.75], [side * 1.2, 0.015, -0.97]]} color="#775f48" lineWidth={1} />
          <Line points={[[side * 0.84, 0.12, 0.75], [side * 1.21, 0.015, 1.01]]} color="#775f48" lineWidth={1} />
          <Line points={[[0, 1.15, side * 1.03], [0, 0.11, side * 1.66]]} color="#775f48" lineWidth={1} />
          <mesh position={[0, 0.06, side * 1.59]} rotation={[side * 0.3, 0, 0]}>
            <cylinderGeometry args={[0.021, 0.027, 0.21, 6]} />
            <meshStandardMaterial color="#5d4735" roughness={0.9} />
          </mesh>
          <mesh position={[side * 0.63, 0.1, 1.24]} rotation={[0, side * 0.27, 0]} castShadow>
            <boxGeometry args={[0.32, 0.2, 0.24]} />
            <meshStandardMaterial color="#866746" roughness={0.87} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

const tents = [
  { x: -7.5, z: 0.41, heading: 0.46, scale: 1.0, canvas: "#c1aa84" },
  { x: -8.25, z: -2.25, heading: 0.71, scale: 0.82, canvas: "#b29474" },
  { x: 6.1, z: -5.4, heading: -0.47, scale: 0.88, canvas: "#c1a98a" },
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
