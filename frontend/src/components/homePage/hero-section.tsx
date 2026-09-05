import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import SiteHeader from "@/components/layout/SiteHeader";
import HeroBoard from "./hero-board";

const HeroSection = () => {
  return (
    <section className="relative isolate min-h-svh w-full overflow-x-clip">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(70%_50%_at_70%_40%,rgb(93_153_72/0.16),transparent_55%)]" />
      <SiteHeader />

      <div className="relative mx-auto grid min-h-svh max-w-6xl items-center gap-10 px-5 pb-16 pt-24 sm:px-8 lg:grid-cols-[1fr_1.05fr] lg:gap-8 lg:pb-8 lg:pt-16">
        <div className="flex max-w-xl flex-col items-center text-center lg:items-start lg:text-left">
          <p className="reveal reveal-1 text-[11px] font-medium uppercase tracking-[0.22em] text-ivory-dim">
            Real-time · 3D · Multiplayer
          </p>
          <h1 className="reveal reveal-2 mt-4 max-w-full font-display text-[2.35rem] leading-[1.08] tracking-tight text-ivory sm:text-6xl lg:text-[4.35rem] lg:leading-[0.98]">
            Chess you can
            <span className="italic text-ivory/80"> walk around.</span>
          </h1>
          <p className="reveal reveal-3 mt-5 max-w-md text-pretty text-base leading-relaxed text-ivory-dim sm:text-lg">
            Sit down, get matched, and play live on a 3D board. No account. No
            download.
          </p>
          <div className="reveal reveal-4 mt-8 flex flex-wrap items-center justify-center gap-3 lg:justify-start">
            <Button asChild size="lg">
              <Link to="/game">Play now</Link>
            </Button>
            <Button asChild variant="outline" size="lg">
              <a href="#how-it-works">How it works</a>
            </Button>
          </div>
        </div>

        <div className="reveal reveal-5 w-full lg:translate-y-6">
          <HeroBoard />
        </div>
      </div>
    </section>
  );
};

export default HeroSection;
