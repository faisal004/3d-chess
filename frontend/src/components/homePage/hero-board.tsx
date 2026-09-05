import { useRef, type MouseEvent } from "react";
import { motion, useMotionValue, useSpring, useTransform } from "motion/react";

type PieceKey = "K" | "Q" | "R" | "B" | "N" | "P" | "k" | "q" | "r" | "b" | "n" | "p";

const STARTING: (PieceKey | null)[][] = [
  ["r", "n", "b", "q", "k", "b", "n", "r"],
  ["p", "p", "p", "p", "p", "p", "p", "p"],
  [null, null, null, null, null, null, null, null],
  [null, null, null, null, null, null, null, null],
  [null, null, null, null, null, null, null, null],
  [null, null, null, null, null, null, null, null],
  ["P", "P", "P", "P", "P", "P", "P", "P"],
  ["R", "N", "B", "Q", "K", "B", "N", "R"],
];

const GLYPHS: Record<PieceKey, string> = {
  K: "♔",
  Q: "♕",
  R: "♖",
  B: "♗",
  N: "♘",
  P: "♙",
  k: "♚",
  q: "♛",
  r: "♜",
  b: "♝",
  n: "♞",
  p: "♟",
};

const PieceGlyph = ({ piece }: { piece: PieceKey }) => {
  const isWhite = piece === piece.toUpperCase();

  return (
    <span
      className="select-none text-[clamp(1.05rem,4.6vw,1.85rem)] leading-none"
      style={{
        color: isWhite ? "#f7f3e8" : "#161410",
        textShadow: isWhite
          ? "0 1px 0 rgb(0 0 0 / 0.25), 0 8px 12px rgb(0 0 0 / 0.28)"
          : "0 8px 12px rgb(0 0 0 / 0.3)",
      }}
      aria-hidden="true"
    >
      {GLYPHS[piece]}
    </span>
  );
};

const HeroBoard = () => {
  const stageRef = useRef<HTMLDivElement>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const springX = useSpring(x, { stiffness: 120, damping: 18, mass: 0.4 });
  const springY = useSpring(y, { stiffness: 120, damping: 18, mass: 0.4 });
  const rotateY = useTransform(springX, [-0.5, 0.5], [-7, 7]);
  const rotateX = useTransform(springY, [-0.5, 0.5], [5, -5]);

  const onMove = (event: MouseEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    x.set((event.clientX - rect.left) / rect.width - 0.5);
    y.set((event.clientY - rect.top) / rect.height - 0.5);
  };

  const onLeave = () => {
    x.set(0);
    y.set(0);
  };

  return (
    <div
      ref={stageRef}
      className="hero-stage relative mx-auto w-full max-w-[420px] lg:max-w-[520px]"
      onMouseMove={onMove}
      onMouseLeave={onLeave}
    >
      <div className="pointer-events-none absolute left-1/2 top-1/2 h-[70%] w-[80%] -translate-x-1/2 -translate-y-[40%] rounded-full bg-forest/25 blur-3xl" />
      <motion.div style={{ rotateX, rotateY }} className="relative">
        <div className="hero-board relative aspect-square w-full rounded-[6px] bg-[#2a2418] p-[3.2%] shadow-[0_40px_80px_-20px_rgb(0_0_0/0.7)]">
          <div className="grid h-full w-full grid-cols-8 grid-rows-8 overflow-hidden rounded-[3px]">
            {STARTING.map((row, rowIndex) =>
              row.map((piece, colIndex) => {
                const isLight = (rowIndex + colIndex) % 2 === 0;
                return (
                  <div
                    key={`${rowIndex}-${colIndex}`}
                    className="relative flex items-center justify-center"
                    style={{
                      background: isLight ? "var(--color-maple)" : "var(--color-felt)",
                    }}
                  >
                    {piece && <PieceGlyph piece={piece} />}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
};

export default HeroBoard;
