import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import { DataTexture, RGBAFormat, Sprite } from "three";

type Position = [number, number, number];

const size = 48;
const pixels = new Uint8Array(size * size * 4);
for (let y = 0; y < size; y++) {
  for (let x = 0; x < size; x++) {
    const distance = Math.hypot((x + 0.5) / size * 2 - 1, (y + 0.5) / size * 2 - 1);
    const texture = 0.82 + 0.18 * Math.sin(x * 0.65 + Math.sin(y * 0.69) * 2);
    const index = (y * size + x) * 4;
    pixels.set([255, 255, 255, 255 * Math.max(0, 1 - distance) ** 1.55 * texture], index);
  }
}

const dust = new DataTexture(pixels, size, size, RGBAFormat);
dust.needsUpdate = true;
const WIND = [0.9, -0.35] as const;
const drift = Array.from({ length: 18 }, (_, i) => ({
  x: Math.sin(i * 7.163) * 10,
  z: Math.cos(i * 3.731) * 8,
  offset: (i * 0.618) % 1,
  size: 1.5 + i % 5 * 0.48,
}));
const trail = Array.from({ length: 12 }, (_, index) => ({
  offset: index / 14,
  side: Math.sin(index * 7.73),
  lift: 0.1 + (index % 4) * 0.028,
}));

export function WindDust({ heightAt }: { heightAt: (x: number, z: number) => number }) {
  const puffs = useRef<(Sprite | null)[]>([]);

  useFrame(({ clock }) => {
    drift.forEach((seed, index) => {
      const puff = puffs.current[index];
      if (!puff) return;

      const phase = (clock.elapsedTime * 0.12 + seed.offset) % 1;
      const x = seed.x + WIND[0] * phase * 5;
      const z = seed.z + WIND[1] * phase * 5;
      puff.position.set(x, heightAt(x, z) + 0.19 + phase * 0.17, z);
      puff.scale.set(seed.size * (0.75 + phase), 0.34 + phase * 0.18, 1);
      puff.material.opacity = Math.sin(Math.PI * phase) ** 2 * 0.23;
    });
  });

  return (
    <group name="wind dust">
      {drift.map((_, index) => (
        <sprite key={index} ref={(sprite) => { puffs.current[index] = sprite; }}>
          <spriteMaterial map={dust} color="#ffdfad" opacity={0} transparent depthWrite={false} />
        </sprite>
      ))}
    </group>
  );
}

export function MoveDust({ from, to, duration = 0.34 }: { from: Position; to: Position; duration?: number }) {
  const start = useRef<number>(null);
  const puffs = useRef<(Sprite | null)[]>([]);
  const dx = to[0] - from[0];
  const dz = to[2] - from[2];
  const length = Math.hypot(dx, dz);

  useFrame(({ clock }) => {
    start.current ??= clock.elapsedTime;
    const elapsed = clock.elapsedTime - start.current;
    if (elapsed > duration + 0.57) {
      puffs.current.forEach((puff) => { if (puff) puff.visible = false; });
      return;
    }

    trail.forEach(({ offset, side, lift }, index) => {
      const puff = puffs.current[index];
      if (!puff) return;

      const age = (elapsed - duration * offset) / 0.53;
      puff.visible = age >= 0 && age < 1;
      if (!puff.visible) return;

      const progress = offset * offset * (3 - 2 * offset);
      const sideways = side * (0.21 + age * 0.23);
      puff.position.set(
        from[0] + dx * progress - dz / length * sideways + WIND[0] * age * 0.21,
        from[1] + lift * age,
        from[2] + dz * progress + dx / length * sideways + WIND[1] * age * 0.21,
      );
      puff.scale.set(0.19 + age * 0.43, 0.12 + age * 0.24, 1);
      puff.material.opacity = 0.6 * Math.sin(Math.PI * age) ** 0.85;
    });
  });

  return (
    <group name="move dust">
      {trail.map((_, index) => (
        <sprite key={index} ref={(sprite) => { puffs.current[index] = sprite; }} visible={false}>
          <spriteMaterial map={dust} color="#eac592" opacity={0} transparent depthWrite={false} />
        </sprite>
      ))}
    </group>
  );
}
