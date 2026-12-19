/// <reference types="@react-three/fiber" />
import { useFrame } from '@react-three/fiber';
import { Vector2 } from 'three';
import { OrbitControls } from '@react-three/drei';
import Lights from './lights';
import ClassicPiece from './classic-piece';
import type { Arena } from '@/lib/arenas';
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
const DESERT_SURFACE = -0.019;
const CLASSIC_SURFACE = 0.1;
const MOVE_DURATION = 0.34;
const gridLines = Array.from({ length: 9 }, (_, index) => index - 4);
const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const squareToPosition = (square: Square, surface: number): [number, number, number] => {
    const file = square[0];
    const rank = square[1];
    const col = FILES.indexOf(file);
    const row = 8 - parseInt(rank);
    return [col - 3.5, surface, row - 3.5];
};
const getSquare = (row: number, col: number): Square => {
    return (FILES[col] + (8 - row)) as Square;
};
const AnimatedPiece = ({ from, to, sweep, surface, children }: AnimatedPieceProps & { sweep: SandSweep | null; surface: number }) => {
    const fromPos = useMemo(() => squareToPosition(from, surface), [from, surface]);
    const toPos = useMemo(() => squareToPosition(to, surface), [to, surface]);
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
            {sweep && <MoveDust from={fromPos} to={toPos} duration={MOVE_DURATION} />}
        </>
    );
};
const ChessBoard: React.FC<ChessBoardProps & { arena: Arena }> = ({ board, onMove, getLegalMoves, gameStatus, playerColor, lastMove, arena }) => {
    const desert = arena === 'desert';
    const surface = desert ? DESERT_SURFACE : CLASSIC_SURFACE;
    const [selectedSquare, setSelectedSquare] = useState<Square | null>(null);
    const sweep = useMemo(() => {
        if (!desert || !lastMove) return null;
        const [x, , z] = squareToPosition(lastMove.from, surface);
        const [endX, , endZ] = squareToPosition(lastMove.to, surface);
        const width = lastMove.piece === 'r' ? 0.42 : lastMove.piece === 'p' ? 0.29 : 0.35;
        return {
            start: new Vector2(x, z),
            tip: new Vector2(x, z),
            destination: new Vector2(endX, endZ),
            width,
        };
    }, [desert, lastMove, surface]);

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
                const squarePos = squareToPosition(square, surface);
                const highlight = isSelected(row, col);
                const canMoveTo = isValidMove(row, col);
                const squareColor = highlight
                    ? '#ffcc5c'
                    : canMoveTo
                        ? piece ? '#f78162' : '#fff0b5'
                        : (row + col) % 2 === 0 ? '#5d9948' : '#fffff0';
                const move = lastMove?.to === square ? lastMove : null;

                const model = piece && (
                    desert ? <group
                        name="facing"
                        rotation={[0, (piece.color === 'w' ? Math.PI : 0) + (piece.type === 'n' ? -0.22 : 0), 0]}
                    >
                        <RajasthanModel type={piece.type} color={piece.color} />
                    </group> : <ClassicPiece piece={piece} />
                );

                return (
                    <group key={square} name={square} onClick={(event) => {
                        event.stopPropagation();
                        handleSquareClick(row, col);
                    }}>
                        {desert ? (
                            <mesh key="desert-square" name="square surface" position={squarePos} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
                                <planeGeometry args={[1, 1]} />
                                <meshStandardMaterial color={squareColor} roughness={1} visible={highlight || canMoveTo} />
                            </mesh>
                        ) : (
                            <mesh key="classic-square" name="square surface" position={[squarePos[0], 0, squarePos[2]]} receiveShadow>
                                <boxGeometry args={[1, CLASSIC_SURFACE * 2, 1]} />
                                <meshStandardMaterial color={squareColor} roughness={0.82} />
                            </mesh>
                        )}

                        {piece && (
                            <group>
                                <Suspense fallback={null}>
                                    {desert && move?.piece === 'p' && move.captured ? (
                                        <PawnCapture
                                            key={move.from}
                                            from={squareToPosition(move.from, surface)}
                                            to={squarePos}
                                            targetPosition={move.capturedAt ? squareToPosition(move.capturedAt, surface) : squarePos}
                                            color={piece.color}
                                            captured={move.captured}
                                            sweep={sweep}
                                        >
                                            {model}
                                        </PawnCapture>
                                    ) : move ? (
                                        <AnimatedPiece key={move.from} from={move.from} to={move.to} surface={surface} sweep={sweep}>
                                            {model}
                                        </AnimatedPiece>
                                    ) : (
                                        <group position={squarePos}>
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
    }, [board, desert, lastMove, surface, sweep, isSelected, handleSquareClick, isValidMove]);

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
            <Lights desert={desert} />
            {desert ? (
                <>
                    <DesertField />
                    <ArenaDust surface={DESERT_SURFACE} sweep={sweep} />
                    <group rotation={[-Math.PI / 2, 0, 0]} position={[0, DESERT_SURFACE - 0.002, 0]}>
                        {gridLines.map((line) => (
                            <group key={line}>
                                <mesh position={[line, 0, 0]}>
                                    <planeGeometry args={[0.014, 8]} />
                                    <meshBasicMaterial color="#9e7651" transparent opacity={0.56} depthWrite={false} />
                                </mesh>
                                <mesh position={[0, line, 0]}>
                                    <planeGeometry args={[8, 0.014]} />
                                    <meshBasicMaterial color="#9e7651" transparent opacity={0.56} depthWrite={false} />
                                </mesh>
                            </group>
                        ))}
                    </group>
                </>
            ) : (
                <mesh receiveShadow position={[0, -0.16, 0]}>
                    <boxGeometry args={[8.8, 0.3, 8.8]} />
                    <meshStandardMaterial color="#1a1818" />
                </mesh>
            )}
            {boardElements}
        </>
    );
};

export default ChessBoard;