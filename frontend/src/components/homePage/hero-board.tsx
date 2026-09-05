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
        textShadow: isWhite ? "0 1px 1px rgb(0 0 0 / 0.3)" : "none",
      }}
      aria-hidden="true"
    >
      {GLYPHS[piece]}
    </span>
  );
};

const HeroBoard = () => {
  return (
    <div
      className="relative mx-auto w-full max-w-[430px] lg:max-w-[500px]"
      role="img"
      aria-label="A chess board set for a new match"
    >
      <div className="aspect-square w-full rounded-xl border border-ivory/10 bg-[#30291c] p-[3.5%]">
        <div className="grid h-full w-full grid-cols-8 grid-rows-8 overflow-hidden rounded-md ring-1 ring-black/25">
          {STARTING.map((row, rowIndex) =>
            row.map((piece, colIndex) => {
              const isLight = (rowIndex + colIndex) % 2 === 0;
              return (
                <div
                  key={`${rowIndex}-${colIndex}`}
                  className="relative flex items-center justify-center"
                  style={{
                    background: isLight
                      ? "var(--color-maple)"
                      : "var(--color-felt)",
                  }}
                >
                  {piece && <PieceGlyph piece={piece} />}
                  {rowIndex === 7 && (
                    <span className="absolute bottom-[3px] right-1 text-[clamp(5px,1vw,8px)] font-semibold uppercase text-black/35">
                      {String.fromCharCode(97 + colIndex)}
                    </span>
                  )}
                </div>
              );
            }),
          )}
        </div>
      </div>
    </div>
  );
};

export default HeroBoard;
