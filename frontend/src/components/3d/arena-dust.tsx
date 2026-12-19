import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { Color, Vector2, Vector4 } from "three";

export type SandSweep = {
  start: Vector2;
  tip: Vector2;
  destination: Vector2;
  width: number;
};

const vertexShader = `
  varying vec2 arena;
  void main() {
    arena = uv * 8.0 - 4.0;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragmentShader = `
  varying vec2 arena;
  uniform vec4 paths[4];
  uniform vec2 dustState[4];
  uniform vec3 sand;
  uniform vec3 berm;
  float grain(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }
  void main() {
    vec2 p = vec2(arena.x, -arena.y);
    float specks = grain(floor(p * 99.0));
    float pockets = grain(floor(p * 38.0));
    float remaining = 1.0;
    float displaced = 0.0;
    for (int i = 0; i < 4; i++) {
      vec2 line = paths[i].zw - paths[i].xy;
      float lengthSquared = dot(line, line);
      float progress = clamp(dot(p - paths[i].xy, line) / max(lengthSquared, 0.001), 0.0, 1.0);
      float radius = dustState[i].x + (pockets - 0.5) * 0.047;
      float distanceToPath = length(p - (paths[i].xy + line * progress));
      float strength = dustState[i].y * smoothstep(0.001, 0.028, lengthSquared);
      float cleared = 1.0 - smoothstep(radius - 0.04, radius + 0.04, distanceToPath);
      float piled = smoothstep(radius - 0.015, radius + 0.022, distanceToPath)
        * (1.0 - smoothstep(radius + 0.034, radius + 0.125, distanceToPath));
      remaining *= 1.0 - cleared * strength;
      displaced += piled * strength * (0.25 + 0.75 * specks);
    }
    float edge = 1.0 - smoothstep(3.57, 4.0, max(abs(p.x), abs(p.y)));
    float wisps = 0.5 + 0.5 * sin(p.x * 4.8 + p.y * 3.1 + sin(p.x * 3.6) * 1.6);
    float density = 0.14 + 0.13 * wisps + 0.10 * pockets + 0.11 * step(0.94, specks);
    float alpha = edge * clamp(remaining * density + displaced * 0.18, 0.0, 0.49);
    gl_FragColor = vec4(mix(sand, berm, min(0.75, displaced)) * (0.94 + 0.1 * specks), alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const LAYERS = 4;

export default function ArenaDust({ surface, sweep }: { surface: number; sweep: SandSweep | null }) {
  const history = useRef<{ sweep: SandSweep; settledAt?: number }[]>([]);
  const uniforms = useMemo(() => ({
    paths: { value: Array.from({ length: LAYERS }, () => new Vector4()) },
    dustState: { value: Array.from({ length: LAYERS }, () => new Vector2()) },
    sand: { value: new Color("#ae7c51") },
    berm: { value: new Color("#cc9a67") },
  }), []);

  useFrame(({ clock }) => {
    const now = clock.elapsedTime;
    const traces = history.current;
    if (sweep && traces[0]?.sweep !== sweep) {
      if (traces[0]) traces[0].settledAt ??= now;
      traces.unshift({ sweep });
      traces.splice(LAYERS);
    }

    traces.forEach((trace, index) => {
      const { start, tip, destination, width } = trace.sweep;
      if (tip.distanceToSquared(destination) < 0.0009) trace.settledAt ??= now;
      const age = trace.settledAt === undefined ? 0 : now - trace.settledAt;
      const strength = Math.min(1, Math.max(0, 1 - (age - 0.37) / 1.5));
      uniforms.paths.value[index].set(start.x, start.y, tip.x, tip.y);
      uniforms.dustState.value[index].set(width, strength);
    });
  });

  return (
    <mesh name="arena loose sand" position={[0, surface - 0.003, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[8, 8]} />
      <shaderMaterial
        uniforms={uniforms}
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
        transparent
        depthWrite={false}
        polygonOffset
        polygonOffsetFactor={-1}
      />
    </mesh>
  );
}
