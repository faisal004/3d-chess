import { useState } from "react";
import { motion, AnimatePresence } from "motion/react";

type GameStatus = "not-started" | "waiting-opponent" | "started";

type GameStatusPanelProps = {
  isConnected: boolean;
  message: string | null;
  gameStatus: GameStatus;
  playerColor: string | null;
  handleStartGame: () => void;
  turn: string;
};

const GameStatusPanel = ({
  isConnected,
  message,
  gameStatus,
  playerColor,
  handleStartGame,
  turn,
}: GameStatusPanelProps) => {
  const [open, setOpen] = useState(true);

  const headline =
    gameStatus === "started"
      ? turn === playerColor?.[0]
        ? "Your turn"
        : "Their turn"
      : gameStatus === "waiting-opponent"
        ? "Finding a seat"
        : "The table is open";

  return (
    <div className="fixed bottom-5 right-5 z-20 sm:bottom-8 sm:right-8">
      <motion.div
        className="w-[min(22rem,calc(100vw-2.5rem))] overflow-hidden rounded-2xl border border-ivory/12 bg-ink/70 shadow-[0_20px_50px_-20px_rgb(0_0_0/0.7)] backdrop-blur-xl"
        animate={{ height: open ? "auto" : 64 }}
        transition={{ type: "spring", duration: 0.42, bounce: 0.12 }}
        layout
      >
        <button
          className="pressable flex w-full items-center justify-between px-5 py-4 text-left"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          aria-label={open ? "Collapse status panel" : "Expand status panel"}
        >
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-ivory">{headline}</p>
            <p className="mt-0.5 flex items-center gap-1.5 text-xs text-ivory-dim">
              <span
                className={`size-1.5 rounded-full ${
                  isConnected ? "bg-forest" : "bg-red-400"
                }`}
              />
              {isConnected ? "Connected" : "Disconnected"}
            </p>
          </div>
          <svg
            className={`size-4 shrink-0 text-ivory/50 transition-transform duration-200 ease-[var(--ease-out)] ${
              open ? "rotate-180" : ""
            }`}
            fill="none"
            stroke="currentColor"
            strokeWidth={1.8}
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 9l6 6 6-6" />
          </svg>
        </button>

        <AnimatePresence initial={false}>
          {open && (
            <motion.div
              key="panel"
              initial={{ opacity: 0, transform: "translateY(8px) scale(0.98)" }}
              animate={{ opacity: 1, transform: "translateY(0) scale(1)" }}
              exit={{ opacity: 0, transform: "translateY(6px) scale(0.98)" }}
              transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
              className="px-5 pb-5"
            >
              {message && (
                <p className="mb-4 rounded-xl border border-red-400/20 bg-red-500/10 px-3 py-2.5 text-center text-sm leading-relaxed text-red-200">
                  {message}
                </p>
              )}

              {gameStatus === "not-started" && (
                <div className="mb-5 text-center">
                  <p className="font-display text-xl text-ivory">Ready when you are</p>
                  <p className="mt-1 text-sm text-ivory-dim">
                    Join the queue and wait for the other chair.
                  </p>
                </div>
              )}

              {gameStatus === "waiting-opponent" && (
                <div className="mb-5 text-center">
                  <div className="mx-auto mb-3 size-8 rounded-full border-2 border-ivory/15 border-t-forest spin-fast" />
                  <p className="font-display text-xl text-ivory">Holding your seat</p>
                  <p className="mt-1 text-sm text-ivory-dim">
                    The next player who sits down is yours.
                  </p>
                </div>
              )}

              {gameStatus === "started" && playerColor && (
                <div className="mb-5 text-center">
                  <p className="font-display text-xl text-ivory">In play</p>
                  <p className="mt-2 inline-flex items-center gap-2 rounded-full border border-ivory/12 bg-ivory/6 px-3 py-1 text-sm text-ivory/90">
                    <span
                      className={`size-2.5 rounded-full ring-1 ring-ivory/20 ${
                        playerColor === "White" ? "bg-ivory" : "bg-[#1a1a16]"
                      }`}
                    />
                    Playing {playerColor.toLowerCase()}
                  </p>
                </div>
              )}

              <button
                onClick={handleStartGame}
                disabled={!isConnected || gameStatus !== "not-started"}
                className="pressable w-full rounded-xl bg-forest px-5 py-3 text-sm font-medium text-ivory shadow-[0_1px_0_rgb(255_255_255/0.12)_inset] disabled:cursor-not-allowed disabled:bg-ivory/8 disabled:text-ivory/35 disabled:shadow-none"
              >
                {gameStatus === "not-started" ? "Start game" : "Game in progress"}
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
};

export default GameStatusPanel;
