import { Link } from "react-router-dom";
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

const HowDoesWork = () => {
  return (
    <section
      id="how-it-works"
      className="relative w-full scroll-mt-8 border-t border-ivory/8 px-5 py-24 sm:px-8 sm:py-28"
    >
      <div className="mx-auto max-w-6xl">
        <div className="max-w-xl">
          <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-ivory-dim">
            The table
          </p>
          <h2 className="mt-3 font-display text-4xl tracking-tight text-ivory sm:text-5xl">
            How a game begins
          </h2>
          <p className="mt-4 text-pretty text-lg leading-relaxed text-ivory-dim">
            A short queue, a real opponent, a board you can turn in your hands.
          </p>
        </div>

        <ol className="mt-14 grid gap-px overflow-hidden rounded-2xl border border-ivory/10 bg-ivory/10 sm:grid-cols-3">
          {steps.map((step) => (
            <li
              key={step.n}
              className="bg-ink-raised px-7 py-8 sm:px-8 sm:py-10"
            >
              <span className="font-display text-3xl text-forest">{step.n}</span>
              <h3 className="mt-5 font-display text-2xl tracking-tight text-ivory">
                {step.title}
              </h3>
              <p className="mt-2 text-[15px] leading-relaxed text-ivory-dim">
                {step.body}
              </p>
            </li>
          ))}
        </ol>

        <div className="mt-16 grid gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:items-start">
          <div className="rounded-2xl border border-ivory/10 bg-ink-raised p-8 sm:p-10">
            <h3 className="font-display text-2xl tracking-tight text-ivory">
              The queue
            </h3>
            <div className="mt-8 grid gap-8 sm:grid-cols-2">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-forest">
                  Someone waiting
                </p>
                <p className="mt-2 text-[15px] leading-relaxed text-ivory-dim">
                  You’re paired immediately. White and black are assigned, and
                  the board is live.
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-ivory-dim">
                  Empty table
                </p>
                <p className="mt-2 text-[15px] leading-relaxed text-ivory-dim">
                  You hold the seat. The next player who sits down is yours.
                </p>
              </div>
            </div>
          </div>

          <ul className="grid gap-3">
            {[
              "WebSocket moves — no refresh, no lag theater",
              "Shared player pool for faster pairing",
              "Reconnects if the line drops",
            ].map((item) => (
              <li
                key={item}
                className="flex items-start gap-3 rounded-xl border border-ivory/8 bg-ink-raised px-5 py-4 text-[15px] leading-snug text-ivory/85"
              >
                <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-forest" />
                {item}
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-16 flex justify-center">
          <Button asChild size="lg">
            <Link to="/game">Take a seat</Link>
          </Button>
        </div>
      </div>
    </section>
  );
};

export default HowDoesWork;
