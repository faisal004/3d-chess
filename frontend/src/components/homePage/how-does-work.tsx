import { Link } from "react-router-dom";
import { ArrowRight, RefreshCw, Users, Wifi } from "lucide-react";
import { Button } from "@/components/ui/button";

const steps = [
  {
    n: "01",
    title: "Sit down",
    body: "Hit play and join the queue. One click. You’re in.",
  },
  {
    n: "02",
    title: "Get matched",
    body: "If someone is waiting, the game starts. If not, you wait — briefly.",
  },
  {
    n: "03",
    title: "Play live",
    body: "Moves land on both boards at once. Orbit the table. Take the piece.",
  },
];

const features = [
  {
    icon: Wifi,
    title: "Moves, instantly",
    body: "Every move lands on both boards in real time.",
  },
  {
    icon: Users,
    title: "One shared table",
    body: "A single player pool keeps matchmaking quick.",
  },
  {
    icon: RefreshCw,
    title: "Built to reconnect",
    body: "A dropped line doesn’t have to end the game.",
  },
];

const HowDoesWork = () => {
  return (
    <section
      id="how-it-works"
      className="relative w-full scroll-mt-8 border-t border-ivory/8 px-5 py-24 sm:px-8 sm:py-32"
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 mx-auto h-px max-w-2xl bg-gradient-to-r from-transparent via-forest/50 to-transparent" />
      <div className="mx-auto max-w-6xl">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-ivory-dim">
            From queue to checkmate
          </p>
          <h2 className="mt-4 font-display text-4xl tracking-[-0.025em] text-ivory sm:text-[3.4rem] sm:leading-none">
            Your next game is three moves away
          </h2>
          <p className="mx-auto mt-5 max-w-xl text-pretty text-base leading-relaxed text-ivory-dim sm:text-lg">
            No lobby to configure and no profile to complete. Just take a seat.
          </p>
        </div>

        <div className="relative mt-16">
          <div
            className="absolute left-[16.67%] right-[16.67%] top-7 hidden border-t border-dashed border-ivory/15 sm:block"
            aria-hidden="true"
          />
          <ol className="grid gap-4 sm:grid-cols-3">
            {steps.map((step) => (
              <li
                key={step.n}
                className="group relative rounded-2xl border border-ivory/10 bg-ink-raised/70 px-7 py-8 shadow-[0_20px_60px_-40px_rgb(0_0_0/0.9)] transition-[transform,border-color,background-color] duration-200 ease-out hover:-translate-y-1 hover:border-ivory/20 hover:bg-ink-raised sm:px-8 sm:py-9"
              >
                <span className="relative z-10 grid size-14 place-items-center rounded-full border border-forest/35 bg-ink text-xs font-semibold tracking-[0.16em] text-forest shadow-[0_0_0_8px_var(--color-ink)]">
                  {step.n}
                </span>
                <h3 className="mt-8 font-display text-2xl tracking-tight text-ivory">
                  {step.title}
                </h3>
                <p className="mt-2 text-[15px] leading-relaxed text-ivory-dim">
                  {step.body}
                </p>
              </li>
            ))}
          </ol>
        </div>

        <ul className="mt-24 grid gap-10 border-y border-ivory/8 py-12 sm:grid-cols-3 sm:gap-6">
          {features.map(({ icon: Icon, title, body }) => (
            <li key={title} className="flex gap-4">
                <span className="grid size-10 shrink-0 place-items-center rounded-lg border border-ivory/10 bg-ivory/[0.035] text-forest">
                  <Icon className="size-4" />
                </span>
                <div>
                  <h3 className="font-medium text-ivory">{title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-ivory-dim">
                    {body}
                  </p>
                </div>
            </li>
          ))}
        </ul>

        <div className="relative mt-24 overflow-hidden rounded-3xl border border-ivory/10 bg-ink-raised px-6 py-14 text-center shadow-[0_30px_100px_-50px_rgb(93_153_72/0.45)] sm:px-12 sm:py-16">
          <div className="pointer-events-none absolute left-1/2 top-0 h-48 w-96 -translate-x-1/2 -translate-y-1/2 rounded-full bg-forest/20 blur-3xl" />
          <p className="relative text-[11px] font-semibold uppercase tracking-[0.22em] text-forest">
            Your move
          </p>
          <h2 className="relative mt-4 font-display text-4xl tracking-tight text-ivory sm:text-5xl">
            There’s a seat at the table.
          </h2>
          <p className="relative mx-auto mt-4 max-w-md text-pretty text-ivory-dim">
            Enter the queue and meet your next opponent. No account needed.
          </p>
          <Button asChild size="lg" className="group relative mt-8 h-12 rounded-lg px-6">
            <Link to="/game">
              Play 3D chess
              <ArrowRight className="transition-transform duration-200 group-hover:translate-x-0.5" />
            </Link>
          </Button>
        </div>
      </div>
    </section>
  );
};

export default HowDoesWork;
