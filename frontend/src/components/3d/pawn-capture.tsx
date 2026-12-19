import { useFrame } from "@react-three/fiber";
import type { Color, PieceSymbol } from "chess.js";
import { type ReactNode, useLayoutEffect, useRef, useState } from "react";
import { Box3, BufferGeometry, DoubleSide, Float32BufferAttribute, Group, Matrix3, Matrix4, Mesh, MeshBasicMaterial, Shape, Vector3 } from "three";
import type { SandSweep } from "./arena-dust";
import { MoveDust } from "./desert-dust";
import RajasthanModel from "./rajasthan-model";

type Position = [number, number, number];
const IMPACT = 0.77;
const FINISH = 1.59;
const blade = new Shape()
  .moveTo(-0.055, 0.09)
  .quadraticCurveTo(-0.068, 0.46, 0.113, 0.775)
  .quadraticCurveTo(0.063, 0.768, 0.03, 0.704)
  .quadraticCurveTo(-0.119, 0.402, -0.112, 0.09)
  .closePath();
const bladeOptions = { depth: 0.022, bevelEnabled: true, bevelSize: 0.011, bevelThickness: 0.01, bevelSegments: 2 };
const clamp = (t: number) => Math.min(1, Math.max(0, t));
const ease = (t: number) => {
  const x = clamp(t);
  return x * x * (3 - 2 * x);
};

function splitModel(target: Group) {
  target.updateWorldMatrix(true, true);
  const worldToLocal = new Matrix4().copy(target.matrixWorld).invert();
  const height = new Box3().setFromObject(target).getSize(new Vector3()).y;
  const chunks = Array.from({ length: 12 }, () => new Group());
  const matrix = new Matrix4();
  const normalMatrix = new Matrix3();
  const vertices = [new Vector3(), new Vector3(), new Vector3()];
  const normal = new Vector3();
  const center = new Vector3();

  target.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    const position = object.geometry.getAttribute("position");
    const normals = object.geometry.getAttribute("normal");
    const index = object.geometry.index;
    const parts = chunks.map(() => ({ positions: [] as number[], normals: [] as number[] }));
    matrix.multiplyMatrices(worldToLocal, object.matrixWorld);
    normalMatrix.getNormalMatrix(matrix);

    for (let triangle = 0; triangle < (index?.count ?? position.count); triangle += 3) {
      center.set(0, 0, 0);
      vertices.forEach((vertex, corner) => {
        const vertexIndex = index?.getX(triangle + corner) ?? triangle + corner;
        vertex.fromBufferAttribute(position, vertexIndex).applyMatrix4(matrix);
        center.add(vertex);
      });
      center.multiplyScalar(1 / 3);
      const layer = Math.max(0, Math.min(2, Math.floor(center.y / height * 3)));
      const quadrant = (center.x < 0 ? 0 : 1) + (center.z < 0 ? 0 : 2);
      const part = parts[layer * 4 + quadrant];

      vertices.forEach((vertex, corner) => {
        part.positions.push(vertex.x, vertex.y, vertex.z);
        if (normals) {
          normal.fromBufferAttribute(normals, index?.getX(triangle + corner) ?? triangle + corner)
            .applyNormalMatrix(normalMatrix);
          part.normals.push(normal.x, normal.y, normal.z);
        }
      });
    }

    parts.forEach(({ positions, normals }, partIndex) => {
      if (positions.length === 0) return;
      const geometry = new BufferGeometry();
      geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
      if (normals.length) geometry.setAttribute("normal", new Float32BufferAttribute(normals, 3));
      else geometry.computeVertexNormals();
      chunks[partIndex].add(new Mesh(geometry, object.material));
    });
  });

  return chunks.filter((chunk) => chunk.children.length).map((chunk, index) => {
    const pivot = new Box3().setFromObject(chunk).getCenter(new Vector3());
    const angle = Math.atan2(pivot.z, pivot.x) + Math.sin(index * 8) * 0.4;
    const speed = 0.95 + index % 4 * 0.17;
    chunk.children.forEach((mesh) => mesh.position.sub(pivot));
    chunk.position.copy(pivot);
    return {
      chunk,
      pivot,
      velocity: new Vector3(Math.cos(angle) * speed, 1.05 + index % 5 * 0.28, Math.sin(angle) * speed),
      spin: new Vector3(4 + index % 5, -4 + index % 7, 6 - index % 9),
    };
  });
}

export default function PawnCapture({ from, to, targetPosition, color, captured, sweep, children }: {
  from: Position;
  to: Position;
  targetPosition: Position;
  color: Color;
  captured: PieceSymbol;
  sweep: SandSweep | null;
  children: ReactNode;
}) {
  const [finished, setFinished] = useState(false);
  const elapsed = useRef(0);
  const attacker = useRef<Group>(null);
  const target = useRef<Group>(null);
  const sword = useRef<Group>(null);
  const debris = useRef<Group>(null);
  const flash = useRef<Group>(null);
  const arc = useRef<Mesh>(null);
  const shards = useRef<ReturnType<typeof splitModel>>([]);
  const dx = targetPosition[0] - from[0];
  const dz = targetPosition[2] - from[2];
  const reach = 0.43 / Math.hypot(dx, dz);
  const endX = to[0] - targetPosition[0];
  const endZ = to[2] - targetPosition[2];
  const bearing = Math.atan2(dx, dz);
  const facing = color === "w" ? Math.PI : 0;
  const opponentFacing = facing === 0 ? Math.PI : 0;
  const turn = Math.atan2(Math.sin(facing - bearing), Math.cos(facing - bearing));

  useLayoutEffect(() => {
    if (finished || !target.current || !debris.current) return;
    const container = debris.current;
    const fragments = splitModel(target.current);
    shards.current = fragments;
    container.add(...fragments.map(({ chunk }) => chunk));

    return () => {
      fragments.forEach(({ chunk }) => {
        container.remove(chunk);
        chunk.traverse((object) => {
          if (object instanceof Mesh) object.geometry.dispose();
        });
      });
      shards.current = [];
    };
  }, [finished]);

  useFrame((_, delta) => {
    if (finished || !attacker.current || !target.current || !sword.current || !debris.current || !flash.current || !arc.current) return;
    // Keep the draw and strike visible after an interrupted or unusually slow frame.
    elapsed.current += Math.min(delta, 0.08);
    const time = elapsed.current;
    if (time >= FINISH) {
      sweep?.tip.set(to[0], to[2]);
      setFinished(true);
      return;
    }

    const approach = ease(time / 0.29) * (1 - reach);
    const settle = ease((time - IMPACT - 0.13) / 0.24);
    const remaining = (1 - approach) * (1 - settle);
    const swing = ease((time - 0.55) / 0.36);
    const draw = ease((time - 0.12) / 0.23);
    const retract = ease((time - 1.05) / 0.17);

    attacker.current.position.set(endX * settle - dx * remaining, 0.018 * Math.sin(approach * Math.PI), endZ * settle - dz * remaining);
    sweep?.tip.set(attacker.current.position.x + targetPosition[0], attacker.current.position.z + targetPosition[2]);
    attacker.current.rotation.y = bearing + turn * (1 - ease(time / 0.22) + settle);
    attacker.current.rotation.x = 0.16 * Math.sin(swing * Math.PI);
    sword.current.visible = time > 0.12 && time < 1.22;
    sword.current.position.set(-0.168 - draw * 0.075 + swing * 0.16, 0.29 + draw * 0.21 - swing * 0.08, 0.057);
    sword.current.scale.setScalar(Math.max(0.001, draw * (1 - retract)));
    sword.current.rotation.set(-0.27 - draw * 0.36 + swing * 2.18, -0.29 + swing * 0.95, 0.69 - swing * 1.69);
    arc.current.visible = time > 0.63 && time < 0.92;
    if (arc.current.visible) {
      const material = arc.current.material as MeshBasicMaterial;
      material.opacity = Math.sin(Math.PI * clamp((time - 0.63) / 0.29)) * 0.67;
      arc.current.rotation.z = -0.4 - swing * 1.55;
    }

    const age = time - IMPACT;
    target.current.visible = age < 0;
    debris.current.visible = age >= 0;
    flash.current.visible = age >= -0.035 && age < 0.26;
    if (flash.current.visible) {
      const burst = ease((age + 0.035) / 0.26);
      flash.current.scale.setScalar(0.35 + burst * 0.9);
      flash.current.children.forEach((spark, index) => {
        const angle = index * 2.39996;
        spark.position.set(Math.cos(angle) * burst * 0.44, Math.sin(angle) * burst * 0.36, Math.sin(angle * 2) * burst * 0.31);
        spark.scale.setScalar(1 - burst);
      });
    }
    if (age < 0) return;

    for (const { chunk, pivot, velocity, spin } of shards.current) {
      chunk.position.copy(pivot).addScaledVector(velocity, age);
      chunk.position.y = Math.max(0.045, chunk.position.y - 3.6 * age * age);
      chunk.rotation.set(spin.x * age, spin.y * age, spin.z * age);
      chunk.scale.setScalar(1 - ease((age - 0.43) / 0.29));
    }
  });

  if (finished) return <group position={to}>{children}</group>;

  return (
    <>
      <MoveDust from={from} to={to} duration={0.62} />
      <group name="pawn capture" position={targetPosition}>
        <group ref={target} rotation={[0, opponentFacing, 0]}>
          <RajasthanModel type={captured} color={color === "w" ? "b" : "w"} />
        </group>
        <group ref={attacker} position={[-dx, 0, -dz]}>
          <RajasthanModel type="p" color={color} />
          <group name="pawn sword" ref={sword} position={[-0.146, 0.388, 0.014]} visible={false}>
            <mesh position={[0, 0.003, 0]}>
              <cylinderGeometry args={[0.016, 0.016, 0.13, 8]} />
              <meshStandardMaterial color="#492c1e" />
            </mesh>
            <mesh position={[0, 0.075, 0]}>
              <boxGeometry args={[0.16, 0.032, 0.041]} />
              <meshStandardMaterial color="#e6ab4b" metalness={0.54} roughness={0.25} />
            </mesh>
            <mesh position={[0.061, 0, -0.011]} castShadow>
              <extrudeGeometry args={[blade, bladeOptions]} />
              <meshStandardMaterial color="#fff8e5" metalness={0.36} roughness={0.23} emissive="#f0cc89" emissiveIntensity={0.7} />
            </mesh>
          </group>
        </group>
        <group position={[-dx * reach * 0.4, 0.51, -dz * reach * 0.4]} rotation={[-0.43, 0.71, 0]}>
          <mesh name="sword sweep" ref={arc} visible={false}>
            <ringGeometry args={[0.53, 0.61, 36, 1, 0.13, 1.43]} />
            <meshBasicMaterial color="#fff0ba" transparent opacity={0} side={DoubleSide} depthWrite={false} toneMapped={false} />
          </mesh>
        </group>
        <group name="captured piece fragments" rotation={[0, opponentFacing, 0]} ref={debris} visible={false} />
        <group name="capture sparks" ref={flash} position={[0, 0.44, 0]} visible={false}>
          {Array.from({ length: 14 }, (_, index) => (
            <mesh key={index} rotation={[index * 1.1, index * 0.91, index * 1.37]}>
              <octahedronGeometry args={[index % 3 === 0 ? 0.058 : 0.033]} />
              <meshBasicMaterial color={index % 3 === 0 ? "#fff6c0" : "#f6b65a"} toneMapped={false} />
            </mesh>
          ))}
        </group>
      </group>
    </>
  );
}
