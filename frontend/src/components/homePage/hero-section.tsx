import { Link } from "react-router-dom";
import { ArrowRight, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import SiteHeader from "@/components/layout/SiteHeader";
import HeroBoard from "./hero-board";

const HeroSection = () => {
  return (
    <section className="hero-shell relative isolate min-h-svh w-full overflow-x-clip">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_65%_55%_at_74%_42%,rgb(93_153_72/0.18),transparent_68%)]" />
      <div className="hero-grid pointer-events-none absolute inset-0 opacity-35" />
      <SiteHeader />

      <div className="relative mx-auto grid min-h-svh max-w-6xl items-center gap-8 px-5 pb-14 pt-28 sm:px-8 lg:grid-cols-[0.92fr_1.08fr] lg:gap-4 lg:pb-12 lg:pt-24">
        <div className="flex max-w-xl flex-col items-center text-center lg:items-start lg:text-left">
          <div className="reveal reveal-1 inline-flex items-center gap-2 rounded-full border border-ivory/10 bg-ivory/[0.035] px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-ivory-dim shadow-[0_1px_0_rgb(255_255_255/0.04)_inset]">
            <span className="relative flex size-1.5">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-forest opacity-50 motion-reduce:animate-none" />
              <span className="relative inline-flex size-1.5 rounded-full bg-forest" />
            </span>
            Live tables open
          </div>
          <h1 className="reveal reveal-2 mt-5 max-w-full font-display text-[2.7rem] leading-[1.01] tracking-[-0.035em] text-ivory sm:text-6xl lg:text-[4.6rem] lg:leading-[0.94]">
            The board has
            <span className="block italic text-maple">a new dimension.</span>
          </h1>
          <p className="reveal reveal-3 mt-6 max-w-[31rem] text-pretty text-base leading-relaxed text-ivory-dim sm:text-[1.08rem]">
            Face a real opponent across a board you can orbit, study, and command.
            One click puts you at the table.
          </p>
          <div className="reveal reveal-4 mt-8 flex flex-wrap items-center justify-center gap-3 lg:justify-start">
            <Button asChild size="lg" className="group h-12 rounded-lg px-6 shadow-[0_12px_32px_-12px_rgb(93_153_72/0.75)]">
              <Link to="/game">
                Take a seat
                <ArrowRight className="transition-transform duration-200 group-hover:translate-x-0.5" />
              </Link>
            </Button>
            <Button asChild variant="outline" size="lg" className="h-12 rounded-lg px-6">
              <a href="#how-it-works">See how it works</a>
            </Button>
          </div>

          <div className="reveal reveal-5 mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-ivory-dim lg:justify-start">
            {["No account", "No download", "Instant pairing"].map((item) => (
              <span key={item} className="inline-flex items-center gap-1.5">
                <Check className="size-3.5 text-forest" strokeWidth={2.5} />
                {item}
              </span>
            ))}
          </div>
        </div>

        <div className="reveal reveal-6 w-full">
          <HeroBoard />
        </div>
      </div>
    </section>
  );
};

export default HeroSection;
