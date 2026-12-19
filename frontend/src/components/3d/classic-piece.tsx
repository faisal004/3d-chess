import type { Piece } from "chess.js";
import { BishopModel, KingModel, KnightModel, PawnModel, QueenModel, RookModel } from "../models";

const pieces = {
  p: { Model: PawnModel, height: 0.18 },
  r: { Model: RookModel, height: 0.34 },
  n: { Model: KnightModel, height: 0.37 },
  b: { Model: BishopModel, height: 0.4 },
  q: { Model: QueenModel, height: 0.47 },
  k: { Model: KingModel, height: 1.05 },
};

export default function ClassicPiece({ piece }: { piece: Piece }) {
  const { Model, height } = pieces[piece.type];
  return (
    <group name={`classic-${piece.type}`}>
      <Model position={[0, height, 0]} color={piece.color === "w" ? "#e0e0e0" : "#222"} />
    </group>
  );
}
