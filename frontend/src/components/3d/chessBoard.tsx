/// <reference types="@react-three/fiber" />
import { useFrame } from '@react-three/fiber';
import { Vector2 } from 'three';
import { OrbitControls } from '@react-three/drei';
import Lights from './lights';
import DesertField from './desert-field';
import type { Square } from 'chess.js';
import React, { useState, useMemo, useCallback, Suspense } from 'react';
import type { AnimatedPieceProps, ChessBoardProps } from '@/types/type';
import RajasthanModel from './rajasthan-model';
import { useSpring } from '@react-spring/core'
import { a } from '@react-spring/three'
import { MoveDust } from './desert-dust';
import PawnCapture from './pawn-capture';
import ArenaDust, { type SandSweep } from './arena-dust';
const SQUARE_TOP = -0.019;
const MOVE_DURATION = 0.34;
const gridLines = Array.from({ length: 9 }, (_, index) => index - 4);
const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const squareToPosition = (square: Square): [number, number, number] => {
    const file = square[0];
    const rank = square[1];
    const col = FILES.indexOf(file);
    const row = 8 - parseInt(rank);
    return [col - 3.5, SQUARE_TOP, row - 3.5];
};
const getSquare = (row: number, col: number): Square => {
    return (FILES[col] + (8 - row)) as Square;
};
const AnimatedPiece = ({ from, to, sweep, children }: AnimatedPieceProps & { sweep: SandSweep | null }) => {
    const fromPos = useMemo(() => squareToPosition(from), [from]);
    const toPos = useMemo(() => squareToPosition(to), [to]);
    const { position } = useSpring({
        from: { position: fromPos },
        to: { position: toPos },
        config: { duration: MOVE_DURATION * 1000, easing: (t) => t * t * (3 - 2 * t) },
    });

    useFrame(() => {
        const [x, , z] = position.get();
        sweep?.tip.set(x, z);
    });

    return (
        <>
            <a.group position={position}>{children}</a.group>
            <MoveDust from={fromPos} to={toPos} duration={MOVE_DURATION} />
        </>
    );
};
const ChessBoard: React.FC<ChessBoardProps> = ({ board, onMove, getLegalMoves, gameStatus, playerColor, lastMove }) => {
    const [selectedSquare, setSelectedSquare] = useState<Square | null>(null);
    const sweep = useMemo(() => {
        if (!lastMove) return null;
        const [x, , z] = squareToPosition(lastMove.from);
        const [endX, , endZ] = squareToPosition(lastMove.to);
        const width = lastMove.piece === 'r' ? 0.42 : lastMove.piece === 'p' ? 0.29 : 0.35;
        return {
            start: new Vector2(x, z),
            tip: new Vector2(x, z),
            destination: new Vector2(endX, endZ),
            width,
        };
    }, [lastMove]);

    const validMoves = useMemo(() => {
        if (!selectedSquare) return [];
        return getLegalMoves(selectedSquare);
    }, [selectedSquare, getLegalMoves]);

    const isSelected = useCallback((row: number, col: number) => {
        return selectedSquare === getSquare(row, col);
    }, [selectedSquare]);

    const isValidMove = useCallback((row: number, col: number) => {
        const square = getSquare(row, col);
        return validMoves.includes(square);
    }, [validMoves]);

    const handleSquareClick = useCallback((row: number, col: number) => {

        if (gameStatus == "waiting-opponent") {
            alert("Game has not started yet.");
            return;
        }

        const clickedSquare = getSquare(row, col);
        const piece = board[row][col];
        if (!selectedSquare) {
            if (piece && piece.color !== playerColor?.[0] && gameStatus === "started") {
                alert("You cannot select your opponent’s pieces.");
                return;
            }
            if (piece) {
                setSelectedSquare(clickedSquare);
            }
            return;
        }

        if (selectedSquare === clickedSquare) {
            setSelectedSquare(null);
            return;
        }

        const move = { from: selectedSquare, to: clickedSquare };
        onMove(move);
        setSelectedSquare(null);
    }, [selectedSquare, board, onMove, gameStatus, playerColor]);



    const boardElements = useMemo(() => {
        return board.map((rowArr, row) =>
            rowArr.map((piece, col) => {
                const square = getSquare(row, col);
                const squarePos = squareToPosition(square);
                const highlight = isSelected(row, col);
                const canMoveTo = isValidMove(row, col);
                const squareColor = highlight ? '#ffcc5c' : piece ? '#f78162' : '#fff0b5';
                const move = lastMove?.to === square ? lastMove : null;

                const model = piece && (
                    <group
                        name="facing"
                        rotation={[0, (piece.color === 'w' ? Math.PI : 0) + (piece.type === 'n' ? -0.22 : 0), 0]}
                    >
                        <RajasthanModel type={piece.type} color={piece.color} />
                    </group>
                );

                return (
                    <group key={square} name={square} onClick={(event) => {
                        event.stopPropagation();
                        handleSquareClick(row, col);
                    }}>
                        <mesh name="square surface" position={squarePos} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
                            <planeGeometry args={[1, 1]} />
                            <meshStandardMaterial color={squareColor} roughness={1} visible={highlight || canMoveTo} />
                        </mesh>

                        {piece && (
                            <group>
                                <Suspense fallback={null}>
                                    {move?.piece === 'p' && move.captured ? (
                                        <PawnCapture
                                            key={move.from}
                                            from={squareToPosition(move.from)}
                                            to={squarePos}
                                            targetPosition={move.capturedAt ? squareToPosition(move.capturedAt) : squarePos}
                                            color={piece.color}
                                            captured={move.captured}
                                            sweep={sweep}
                                        >
                                            {model}
                                        </PawnCapture>
                                    ) : move ? (
                                        <AnimatedPiece key={move.from} from={move.from} to={move.to} sweep={sweep}>
                                            {model}
                                        </AnimatedPiece>
                                    ) : (
                                        <group position={squareToPosition(square)}>
                                            {model}
                                        </group>
                                    )}
                                </Suspense>
                                {highlight && (
                                    <>

                                        <pointLight
                                            position={[col - 3.5, 0.5, row - 3.5]}
                                            color={piece.color === 'w' ? '#ffffaa' : '#ffaaff'}
                                            intensity={8}
                                            distance={5}
                                            decay={1.5}
                                        />
                                    </>
                                )}
                            </group>
                        )}
                        
                    </group>
                );
            })
        );
    }, [board, lastMove, sweep, isSelected, handleSquareClick, isValidMove]);

    return (
        <>
            <OrbitControls
                makeDefault
                enablePan={false}
                minDistance={8}
                maxDistance={48}
                minPolarAngle={0.14}
                maxPolarAngle={Math.PI * 0.325}
            />
            <Lights />
            <DesertField />
            <ArenaDust surface={SQUARE_TOP} sweep={sweep} />
            <group rotation={[-Math.PI / 2, 0, 0]} position={[0, SQUARE_TOP - 0.002, 0]}>
                {gridLines.map((line) => (
                    <group key={line}>
                        <mesh position={[line, 0, 0]}>
                            <planeGeometry args={[0.014, 8]} />
                            <meshBasicMaterial color="#8b6547" transparent opacity={0.43} depthWrite={false} />
                        </mesh>
                        <mesh position={[0, line, 0]}>
                            <planeGeometry args={[8, 0.014]} />
                            <meshBasicMaterial color="#8b6547" transparent opacity={0.43} depthWrite={false} />
                        </mesh>
                    </group>
                ))}
            </group>
            {boardElements}
        </>
    );
};

export default ChessBoard;