import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { BufferGeometry, DoubleSide, Float32BufferAttribute, Group, Vector3 } from "three";

function palmLeaf() {
  const points: number[] = [];
  const colors: number[] = [];
  const sections = 13;
  const vein = (t: number) => new Vector3(1.29 * t, Math.sin(t * Math.PI * 0.91) * 0.27 - t * t * 0.44, 0);
  const triangle = (a: Vector3, b: Vector3, c: Vector3, light: number) => {
    points.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    colors.push(0.14 * light, 0.23 * light, 0.073 * light, 0.105 * light, 0.18 * light, 0.055 * light,
      0.21 * light, 0.32 * light, 0.098 * light);
  };

  for (let i = 0; i < sections; i++) {
    const t = i / sections;
    const center = vein(t);
    const next = vein((i + 1) / sections);
    const span = 0.06 + Math.sin(t * Math.PI) * 0.205;
    for (const side of [-1, 1]) {
      const tip = center.clone().add(new Vector3(0.19 - t * 0.08, -0.036 - t * 0.067, side * span));
      const edge = center.clone().add(new Vector3(0.072, 0.008, side * span * 0.56));
      triangle(center, edge, tip, side === 1 ? 1.03 : 0.85);
      triangle(center, tip, next, side === 1 ? 0.88 : 1);
    }
  }

  const leaf = new BufferGeometry();
  leaf.setAttribute("position", new Float32BufferAttribute(points, 3));
  leaf.setAttribute("color", new Float32BufferAttribute(colors, 3));
  leaf.computeVertexNormals();
  return leaf;
}

const palms = [
  { x: 1.44, z: -7.66, scale: 0.98, angle: 0.15 },
  { x: 2.06, z: -7.57, scale: 0.76, angle: -0.83 },
  { x: -0.83, z: -7.32, scale: 0.67, angle: 2.2 },
];

function DatePalm({ position, scale, angle }: { position: [number, number, number]; scale: number; angle: number }) {
  const leaf = useMemo(palmLeaf, []);
  useEffect(() => () => leaf.dispose(), [leaf]);
  const crown = useRef<Group>(null);
  const trunk = Array.from({ length: 13 }, (_, index) => {
    const t = index / 12;
    return { x: t * t * 0.35, y: 1.86 * t, z: Math.sin(t * Math.PI / 2) * 0.175, radius: 0.12 - t * 0.049 };
  });

  useFrame(({ clock }) => {
    if (!crown.current) return;
    const gust = clock.elapsedTime * 1.68 + angle;
    crown.current.rotation.z = Math.sin(gust) * 0.052;
    crown.current.children.forEach((frond, index) => {
      frond.rotation.z = -0.25 + Math.sin(gust - index * 0.6) * 0.13 + (index % 3) * 0.15;
    });
  });

  return (
    <group position={position} scale={scale} rotation={[0, angle, 0]}>
      {trunk.slice(0, -1).map((joint, i) => {
        const next = trunk[i + 1];
        const axis = new Vector3(next.x - joint.x, next.y - joint.y, next.z - joint.z);
        return (
          <group key={i} position={[(joint.x + next.x) / 2, (joint.y + next.y) / 2, (joint.z + next.z) / 2]}
            rotation={[Math.atan2(axis.z, axis.y), 0, -Math.atan2(axis.x, axis.y)]}
          >
            <mesh castShadow receiveShadow>
              <cylinderGeometry args={[next.radius, joint.radius, axis.length() + 0.014, 9]} />
              <meshStandardMaterial color={i % 2 ? "#987454" : "#a2815c"} roughness={0.96} />
            </mesh>
            <mesh position={[0, -0.033, 0]} castShadow>
              <cylinderGeometry args={[joint.radius + 0.014, joint.radius + 0.009, 0.026, 9]} />
              <meshStandardMaterial color="#775c45" roughness={1} />
            </mesh>
          </group>
        );
      })}
      <group ref={crown} position={[0.35, 1.86, 0.175]}>
        {Array.from({ length: 11 }, (_, index) => (
          <group key={index} rotation={[0, index * 2.39996, -0.25]}>
            <mesh geometry={leaf} scale={0.72 + (index % 4) * 0.11} receiveShadow castShadow>
              <meshStandardMaterial vertexColors side={DoubleSide} roughness={0.84} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
}

export default function DesertPalms({ heightAt }: { heightAt: (x: number, z: number) => number }) {
  return (
    <group name="oasis date palms">
      {palms.map(({ x, z, scale, angle }) => (
        <DatePalm key={x} position={[x, heightAt(x, z), z]} scale={scale} angle={angle} />
      ))}
    </group>
  );
}
