import { ArrowDown, ArrowUpRight } from "lucide-react";
import { Link } from "react-router-dom";
import { playableArenas } from "@/lib/arenas";
import { Button } from "@/components/ui/button";

const HeroSection = () => (
  <section className="relative isolate overflow-hidden bg-[#18120f] lg:grid lg:min-h-[clamp(32rem,40vw,43rem)] lg:items-center">
    <img
      src={`${import.meta.env.BASE_URL}picture/rajasthan-dusk.jpg`}
      alt=""
      width="1983"
      height="793"
      fetchPriority="high"
      className="aspect-[1.6] w-full object-cover object-right sm:aspect-[2.2] lg:absolute lg:inset-0 lg:-z-10 lg:aspect-auto lg:h-full"
    />
    <div className="mx-auto w-full max-w-7xl px-6 pb-11 pt-7 sm:px-10 lg:py-16">
      <div className="max-w-md">
        <h1 className="font-display text-6xl leading-[0.94] text-[#e9d8be] sm:text-7xl xl:text-8xl">
          Play chess
          <span className="block italic text-[#d8a664]">in 3D.</span>
        </h1>
        <p className="mt-5 max-w-xs text-pretty text-base leading-relaxed text-[#c4ae97] sm:max-w-sm sm:text-lg">
          Play a live opponent in the Rajasthan desert or on the original Classic board.
        </p>
        <div className="mt-7 flex flex-wrap items-center gap-3 sm:mt-8">
          <Button asChild size="lg" className="bg-[#d8a664] text-[#22160e] shadow-none hover:bg-[#e5b77c] focus-visible:ring-maple">
            <Link to={playableArenas.desert.href}>Play now <ArrowUpRight aria-hidden="true" /></Link>
          </Button>
          <Button asChild size="lg" variant="outline" className="border-[#a68b6d]/45 text-[#e9d8be] hover:border-[#a68b6d]/80 focus-visible:ring-maple">
            <a href="#arenas">Explore arenas <ArrowDown aria-hidden="true" /></a>
          </Button>
        </div>
      </div>
    </div>
    <p className="absolute right-6 top-4 rounded-sm bg-[#18120f]/85 px-2 py-1 text-xs text-[#ddc9ae] sm:right-10 lg:bottom-5 lg:top-auto">
      Rajasthan Desert artwork
    </p>
  </section>
);

export default HeroSection;
