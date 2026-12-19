import { ArrowUpRight } from "lucide-react";
import { Link } from "react-router-dom";
import { playableArenas } from "@/lib/arenas";

const arenas = [
  {
    ...playableArenas.desert,
    image: "rajasthan-arena.webp",
    description: "Armored Rajput pieces, shifting sand, and a desert oasis.",
  },
  {
    ...playableArenas.classic,
    image: "classic-arena.webp",
    description: "The original pieces on a green-and-ivory checkerboard.",
  },
  {
    name: "Arcane Hall",
    image: "arcane-hall.jpg",
    description: "A moonlit observatory for an original wizard-chess arena.",
  },
];

export default function ArenaCollection() {
  return (
    <section id="arenas" aria-labelledby="arenas-heading" className="scroll-mt-6 border-y border-maple/12 bg-[#211a15]">
      <div className="mx-auto max-w-7xl px-6 py-10 sm:px-10 sm:py-12">
        <h2 id="arenas-heading" className="text-balance font-display text-4xl text-[#e9d8be] sm:text-5xl">
          Choose an arena
        </h2>
        <ul className="mt-7 grid gap-4 sm:grid-cols-3 sm:gap-5">
          {arenas.map((arena) => {
            const playable = "href" in arena;
            const content = (
              <>
                <img
                  src={`${import.meta.env.BASE_URL}picture/${arena.image}`}
                  alt=""
                  width="700"
                  height="440"
                  loading="lazy"
                  className="aspect-[1.76] w-full border-b border-maple/10 object-cover brightness-90"
                />
                <div className="p-4 sm:p-5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-balance font-display text-2xl text-[#e9d8be] sm:text-3xl">{arena.name}</h3>
                    {playable ? (
                      <ArrowUpRight aria-hidden="true" className="size-4 shrink-0 text-maple transition-transform duration-150 ease-(--ease-out) motion-safe:pointer-fine:group-hover:-translate-y-0.5 motion-safe:pointer-fine:group-hover:translate-x-0.5" />
                    ) : (
                      <span className="shrink-0 rounded-md border border-ivory/15 px-2 py-1 text-xs text-[#d5cab8]">Planned</span>
                    )}
                  </div>
                  <p className="mt-1.5 text-pretty text-sm leading-relaxed text-[#c4ae97]">{arena.description}</p>
                </div>
              </>
            );

            return (
              <li key={arena.name} className="flex">
                {playable ? (
                  <Link
                    to={arena.href}
                    aria-label={`Play ${arena.name}`}
                    className="group block w-full overflow-hidden rounded-xl border border-maple/15 bg-[#1a1511] transition-colors duration-150 hover:border-maple/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-maple"
                  >
                    {content}
                  </Link>
                ) : (
                  <article className="w-full overflow-hidden rounded-xl border border-maple/15 bg-[#1a1511]">
                    {content}
                  </article>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
