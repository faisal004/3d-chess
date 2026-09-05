import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";

type PieceKey =
  | "K"
  | "Q"
  | "R"
  | "B"
  | "N"
  | "P"
  | "k"
  | "q"
  | "r"
  | "b"
  | "n"
  | "p";

type BoardPiece = {
  id: string;
  piece: PieceKey;
  row: number;
  col: number;
};

type DemoMove = {
  from: [number, number];
  to: [number, number];
  notation: string;
  player: "White" | "Black";
};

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

const INITIAL_PIECES: BoardPiece[] = STARTING.flatMap((row, rowIndex) =>
  row.flatMap((piece, colIndex) =>
    piece
      ? [
          {
            id: `${piece}-${rowIndex}-${colIndex}`,
            piece,
            row: rowIndex,
            col: colIndex,
          },
        ]
      : [],
  ),
);

const DEMO_MOVES: DemoMove[] = [
  { from: [6, 4], to: [4, 4], notation: "1. e4", player: "White" },
  { from: [1, 4], to: [3, 4], notation: "… e5", player: "Black" },
  { from: [7, 5], to: [4, 2], notation: "2. Bc4", player: "White" },
  { from: [0, 1], to: [2, 2], notation: "… Nc6", player: "Black" },
  { from: [7, 3], to: [3, 7], notation: "3. Qh5", player: "White" },
  { from: [0, 6], to: [2, 5], notation: "… Nf6", player: "Black" },
  { from: [3, 7], to: [1, 5], notation: "4. Qxf7#", player: "White" },
];

const GLYPHS: Record<PieceKey, string> = {
  K: "♚",
  Q: "♛",
  R: "♜",
  B: "♝",
  N: "♞",
  P: "♟",
  k: "♚",
  q: "♛",
  r: "♜",
  b: "♝",
  n: "♞",
  p: "♟",
};

const getPosition = (step: number) => {
  let pieces = INITIAL_PIECES.map((piece) => ({ ...piece }));

  DEMO_MOVES.slice(0, step).forEach((move) => {
    const movingPiece = pieces.find(
      (piece) => piece.row === move.from[0] && piece.col === move.from[1],
    );

    if (!movingPiece) return;

    pieces = pieces.filter(
      (piece) =>
        piece.id === movingPiece.id ||
        piece.row !== move.to[0] ||
        piece.col !== move.to[1],
    );

    const nextPiece = pieces.find((piece) => piece.id === movingPiece.id);
    if (nextPiece) {
      nextPiece.row = move.to[0];
      nextPiece.col = move.to[1];
    }
  });

  return pieces;
};

const HeroBoard = () => {
  const reduceMotion = useReducedMotion();
  const [step, setStep] = useState(0);
  const [isResetting, setIsResetting] = useState(false);
  const pieces = useMemo(() => getPosition(step), [step]);
  const currentMove = step > 0 ? DEMO_MOVES[step - 1] : null;
  const isCheckmate = step === DEMO_MOVES.length;

  useEffect(() => {
    if (reduceMotion) {
      setStep(DEMO_MOVES.length);
      return;
    }

    if (isResetting) return;

    const delay = step === 0 ? 800 : isCheckmate ? 2400 : 850;
    const timer = window.setTimeout(() => {
      if (isCheckmate) {
        setIsResetting(true);
      } else {
        setStep((current) => current + 1);
      }
    }, delay);

    return () => window.clearTimeout(timer);
  }, [isCheckmate, isResetting, reduceMotion, step]);

  useEffect(() => {
    if (!isResetting) return;

    let revealTimer: number | undefined;
    const resetTimer = window.setTimeout(() => {
      setStep(0);
      revealTimer = window.setTimeout(() => setIsResetting(false), 80);
    }, 220);

    return () => {
      window.clearTimeout(resetTimer);
      if (revealTimer) window.clearTimeout(revealTimer);
    };
  }, [isResetting]);

  return (
    <div className="relative mx-auto w-full max-w-[430px] lg:max-w-[500px]">
      <div className="aspect-square w-full rounded-xl border border-ivory/10 bg-[#30291c] p-[3.5%]">
        <div
          className={`relative grid h-full w-full grid-cols-8 grid-rows-8 overflow-hidden rounded-md ring-1 ring-black/25 transition-opacity duration-200 ${
            isResetting ? "opacity-0" : "opacity-100"
          }`}
          role="img"
          aria-label="An animated Scholar’s Mate chess game ending with White winning"
        >
          {STARTING.map((row, rowIndex) =>
            row.map((_, colIndex) => {
              const isLight = (rowIndex + colIndex) % 2 === 0;
              return (
                <div
                  key={`${rowIndex}-${colIndex}`}
                  className="relative"
                  style={{
                    background: isLight
                      ? "var(--color-maple)"
                      : "var(--color-felt)",
                  }}
                >
                  {rowIndex === 7 && (
                    <span className="absolute bottom-[3px] right-1 text-[clamp(5px,1vw,8px)] font-semibold uppercase text-black/35">
                      {String.fromCharCode(97 + colIndex)}
                    </span>
                  )}
                </div>
              );
            }),
          )}

          {currentMove && (
            <>
              <motion.span
                key={`from-${step}`}
                className="pointer-events-none absolute size-[12.5%] bg-ivory/15"
                style={{
                  left: `${currentMove.from[1] * 12.5}%`,
                  top: `${currentMove.from[0] * 12.5}%`,
                }}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
              />
              <motion.span
                key={`to-${step}`}
                className="pointer-events-none absolute size-[12.5%] bg-ivory/25"
                style={{
                  left: `${currentMove.to[1] * 12.5}%`,
                  top: `${currentMove.to[0] * 12.5}%`,
                }}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
              />
            </>
          )}

          <AnimatePresence initial={false}>
            {pieces.map(({ id, piece, row, col }) => {
              const isWhite = piece === piece.toUpperCase();
              return (
                <motion.span
                  key={id}
                  className="pointer-events-none absolute z-10 grid size-[12.5%] select-none place-items-center text-[clamp(1.05rem,4.6vw,1.85rem)] leading-none"
                  style={{
                    color: isWhite ? "#f7f3e8" : "#161410",
                    textShadow: isWhite
                      ? "0 1px 1px rgb(0 0 0 / 0.3)"
                      : "none",
                  }}
                  initial={false}
                  animate={{
                    left: `${col * 12.5}%`,
                    top: `${row * 12.5}%`,
                    opacity: 1,
                    scale: 1,
                  }}
                  exit={{ opacity: 0, scale: 0.88 }}
                  transition={
                    reduceMotion
                      ? { duration: 0 }
                      : { type: "spring", duration: 0.55, bounce: 0.08 }
                  }
                  aria-hidden="true"
                >
                  {GLYPHS[piece]}
                </motion.span>
              );
            })}
          </AnimatePresence>
        </div>
      </div>

      <div
        className="mt-4 flex min-h-5 items-center justify-center gap-2 text-xs text-ivory-dim"
        aria-live="polite"
      >
        <span
          className={`size-1.5 rounded-full ${
            isCheckmate ? "bg-maple" : "bg-forest"
          }`}
        />
        <span>
          {isCheckmate ? "Checkmate" : currentMove?.player ?? "Demo game"}
        </span>
        <span className="font-medium text-ivory/85">
          {isCheckmate
            ? "White wins · Qxf7#"
            : currentMove?.notation ?? "White to move"}
        </span>
      </div>
    </div>
  );
};

export default HeroBoard;
