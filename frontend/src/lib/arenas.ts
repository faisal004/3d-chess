export const playableArenas = {
  desert: { name: "Rajasthan Desert", href: "/game" },
  classic: { name: "Classic", href: "/game?arena=classic" },
} as const;

export type Arena = keyof typeof playableArenas;

export function getArena(value: string | null): Arena {
  return value === "classic" ? "classic" : "desert";
}
