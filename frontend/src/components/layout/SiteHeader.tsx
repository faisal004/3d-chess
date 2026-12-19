import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { playableArenas } from "@/lib/arenas";
import { cn } from "@/lib/utils";

type SiteHeaderProps = {
  variant?: "landing" | "game";
  children?: ReactNode;
};

const LogoMark = ({ classic }: { classic: boolean }) => (
  <span aria-hidden="true" className="grid size-6 grid-cols-2 overflow-hidden rounded-sm ring-1 ring-ivory/20">
    <span className="bg-maple" />
    <span className={classic ? "bg-forest" : "bg-[#815941]"} />
    <span className={classic ? "bg-forest" : "bg-[#815941]"} />
    <span className="bg-maple" />
  </span>
);

const SiteHeader = ({ variant = "landing", children }: SiteHeaderProps) => {
  const isGame = variant === "game";

  return (
    <header
      className={cn(
        isGame
          ? "pointer-events-none fixed inset-x-0 top-0 z-40 pt-[env(safe-area-inset-top)]"
          : "border-b border-maple/12",
      )}
    >
      <div className={cn("flex items-center justify-between gap-3", isGame
        ? "px-4 py-4 sm:px-6"
        : "mx-auto h-16 max-w-7xl px-6 sm:px-10")}>
        <Link
          to="/"
          className={cn(
            "inline-flex items-center gap-2.5 rounded-md text-ivory focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-maple",
            isGame && "pointer-events-auto bg-ink/85 px-3 py-2",
          )}
          aria-label="3D Chess home"
        >
          <LogoMark classic={isGame} />
          <span className="font-display text-xl leading-none">3D Chess</span>
        </Link>

        {isGame ? children : (
          <nav aria-label="Main" className="flex items-center gap-4 sm:gap-6">
            <a href="#arenas" className="rounded-sm text-sm text-[#c4ae97] hover:text-ivory focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-maple">
              Arenas
            </a>
            <Button asChild variant="outline" size="sm" className="border-maple/25 text-[#e9d8be] hover:border-maple/50 focus-visible:ring-maple">
              <Link to={playableArenas.desert.href}>Play now</Link>
            </Button>
          </nav>
        )}
      </div>
    </header>
  );
};

export default SiteHeader;
