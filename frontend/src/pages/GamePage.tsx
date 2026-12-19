import { useSocket } from "@/hooks/useSocket";
import { INIT_GAME, MOVE, OPPONENT_LEFT } from "@/types/socket";
import React, { useEffect, useLayoutEffect, useState, useCallback, useRef, useMemo } from "react";
import ChessBoard from "@/components/3d/chessBoard";
import { Canvas, useThree } from "@react-three/fiber";
import { PerspectiveCamera } from "three";
import GameStatusPanel from "@/components/GameStatusPanel";
import SiteHeader from "@/components/layout/SiteHeader";
import { useSearchParams } from "react-router-dom";
import { getArena, playableArenas } from "@/lib/arenas";
import { Chess, type Move, type Square } from "chess.js";
import type { ChessMove, GameStatus, SocketMessage } from "@/types/type";




function BoardFraming() {
  const camera = useThree((state) => state.camera);
  const { width, height } = useThree((state) => state.size);

  useLayoutEffect(() => {
    if (camera instanceof PerspectiveCamera && height > 0) {
      camera.zoom = Math.min(1, width / height / 1.45);
      camera.updateProjectionMatrix();
    }
  }, [camera, width, height]);

  return null;
}

function describeMove(move: Move): ChessMove {
  return {
    from: move.from,
    to: move.to,
    piece: move.piece,
    captured: move.captured,
    capturedAt: move.isEnPassant() ? `${move.to[0]}${move.from[1]}` as Square : undefined,
  };
}

const GamePage: React.FC = () => {
  const [params, setParams] = useSearchParams();
  const arena = getArena(params.get("arena"));
  const { socket, send, isConnected } = useSocket(import.meta.env.VITE_CHESS_WS_URL ?? "https://threed-chess-hcan.onrender.com");
  const [gameStatus, setGameStatus] = useState<GameStatus>("not-started");
  const [playerColor, setPlayerColor] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const [bannerMessage, setBannerMessage] = useState<string | null>(null);

  const gameRef = useRef(new Chess());
  const [lastFen, setLastFen] = useState(gameRef.current.fen());
  const [lastMove, setLastMove] = useState<ChessMove | null>(null);

  const board = useMemo(() => gameRef.current.board(), [lastFen]);

  const handleSocketMessage = useCallback((event: MessageEvent) => {
    try {
      const data: SocketMessage = JSON.parse(event.data);
      switch (data.type) {
        case MOVE:
          if (data.payload?.from && data.payload?.to) {
            const moveResult = gameRef.current.move({ 
              from: data.payload.from as Square, 
              to: data.payload.to as Square 
            });
            if (moveResult) {
              setLastMove(describeMove(moveResult));
              setLastFen(gameRef.current.fen());
            }
          }
          break;
        case INIT_GAME:
          setGameStatus("started");
          setPlayerColor(data.payload?.color ?? null);
          break;
        case OPPONENT_LEFT:
          setGameStatus("not-started");
          setMessage("Your opponent left the table.");
          setPlayerColor(null);
          break;
        default:
          break;
      }
    } catch (e) {
      console.error("Invalid socket message", e);
    }
  }, []);

  useEffect(() => {
    if (gameRef.current.isCheckmate()) {
      setBannerMessage("Checkmate");

      return;
    } else if (gameRef.current.isCheck()) {
      setBannerMessage("Check");
      const timeout = setTimeout(() => {
        setBannerMessage(null);
      }, 2000);
      return () => clearTimeout(timeout);
    } else {
      setBannerMessage(null);
    }
  }, [lastFen, gameStatus]);


  useEffect(() => {
    if (!socket) return;
    socket.addEventListener("message", handleSocketMessage);
    return () => {
      socket.removeEventListener("message", handleSocketMessage);
    };
  }, [socket, handleSocketMessage]);

  useEffect(() => {
    if (!isConnected) {
      setGameStatus("not-started");
      setPlayerColor(null);
      setMessage(null);
    }
  }, [isConnected]);

  const handleStartGame = () => {
    if (socket && isConnected) {
      gameRef.current.reset();
      setLastFen(gameRef.current.fen());
      setLastMove(null);
      send(JSON.stringify({ type: INIT_GAME }));
      setMessage(null);
      setGameStatus("waiting-opponent");
    }
  };

  const handleLocalMove = (move: { from: string; to: string }) => {
    const moveResult = gameRef.current.move({
        from: move.from as Square,
        to: move.to as Square,
        promotion: 'q'
    });
    
    if (moveResult) {
        setLastMove(describeMove(moveResult));
        setLastFen(gameRef.current.fen());
        if (socket) {
            socket.send(JSON.stringify({ 
                type: MOVE, 
                payload: { 
                    from: move.from, 
                    to: move.to,
                    captured: moveResult.captured
                } 
            }));
        }
    }
};
  const getLegalMoves = (square: Square): Square[] => {
    const moves = gameRef.current.moves({ square, verbose: true });
    return moves.map(move => move.to);
  };
  const turn = gameRef.current.turn(); 

  return (
    <div className="relative h-svh bg-ink">
      <SiteHeader variant="game">
        <select
          aria-label="Arena"
          className="pointer-events-auto max-w-44 rounded-md border border-ivory/15 bg-ink/90 px-3 py-2 text-sm text-ivory focus-visible:outline-2 focus-visible:outline-maple"
          value={arena}
          onChange={(event) => {
            const next = new URLSearchParams(params);
            if (event.target.value === "classic") next.set("arena", "classic");
            else next.delete("arena");
            setLastMove(null);
            setParams(next, { replace: true });
          }}
        >
          {Object.entries(playableArenas).map(([id, option]) => (
            <option key={id} value={id}>{option.name}</option>
          ))}
        </select>
      </SiteHeader>

      {bannerMessage && (
        <div
          role="status"
          className="game-banner pointer-events-none fixed left-1/2 top-20 z-50 -translate-x-1/2 rounded-full border border-ivory/12 bg-ink/70 px-5 py-2 font-display text-lg tracking-tight text-ivory shadow-[0_12px_40px_-16px_rgb(0_0_0/0.7)] backdrop-blur-xl"
        >
          {bannerMessage}
        </div>
      )}

      <GameStatusPanel
        isConnected={isConnected}
        message={message}
        gameStatus={gameStatus}
        playerColor={playerColor}
        handleStartGame={handleStartGame}
        turn={turn}
      />

      <Canvas
        shadows
        className="bg-ink"
        camera={{ position: [18.5, 18.5, 18.5], fov: 20 }}
        style={{
          position: "fixed",
          top: 0,
          left: 0,
          width: "100%",
          height: "100%",
        }}
      >
        <BoardFraming />
        <ChessBoard arena={arena} board={board} onMove={handleLocalMove} getLegalMoves={getLegalMoves} gameStatus={gameStatus} playerColor={playerColor}  lastMove={lastMove}/>
      </Canvas>
    </div>
  );
};

export default GamePage;
