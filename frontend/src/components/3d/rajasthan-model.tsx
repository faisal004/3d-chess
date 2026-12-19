import { useGLTF } from "@react-three/drei";
import type { Color, PieceSymbol } from "chess.js";
import { useEffect, useMemo } from "react";
import { Mesh, MeshStandardMaterial } from "three";

const models: Record<PieceSymbol, string> = {
  r: "rook",
  n: "knight",
  b: "bishop",
  q: "queen",
  k: "king",
  p: "pawn",
};

const darkFinishes: Record<string, string> = {
  "Rajasthan Side Body": "#214a4e",
  "Rajasthan Side Shade": "#172a36",
  "Rajasthan Side Cloth": "#286966",
};

type Model = PieceSymbol | "camel" | "fighter";

export default function RajasthanModel({ type, color }: { type: Model; color?: Color }) {
  const name = type === "camel" || type === "fighter" ? type : models[type];
  const { scene } = useGLTF(`${import.meta.env.BASE_URL}rajasthan/${name}.glb`);
  const { piece, finishes } = useMemo(() => {
    const piece = scene.clone();
    const finishes = new Map<MeshStandardMaterial, MeshStandardMaterial>();

    piece.traverse((object) => {
      if (!(object instanceof Mesh)) return;

      const colorMaterial = (material: MeshStandardMaterial) => {
        const finish = color === "b" ? darkFinishes[material.name] : undefined;
        if (!finish) return material;

        const existing = finishes.get(material);
        if (existing) return existing;

        const tinted = material.clone();
        tinted.color.set(finish);
        finishes.set(material, tinted);
        return tinted;
      };

      object.material = Array.isArray(object.material)
        ? object.material.map(colorMaterial)
        : colorMaterial(object.material);
      object.castShadow = true;
      object.receiveShadow = true;
    });

    return { piece, finishes };
  }, [scene, color]);

  useEffect(() => () => finishes.forEach((material) => material.dispose()), [finishes]);

  return <primitive object={piece} name={`rajasthan-model-${name}`} />;
}
