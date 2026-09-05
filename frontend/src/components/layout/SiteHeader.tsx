import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";

type SiteHeaderProps = {
  variant?: "landing" | "game";
};

const GitHubIcon = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="size-4">
    <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.531 1.032 1.531 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.56 9.56 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.02 10.02 0 0 0 22 12.017C22 6.484 17.522 2 12 2Z" />
  </svg>
);

const LogoMark = () => (
  <span className="grid size-6 grid-cols-2 overflow-hidden rounded-[5px] ring-1 ring-ivory/12">
    <span className="bg-maple" />
    <span className="bg-forest" />
    <span className="bg-forest" />
    <span className="bg-maple" />
  </span>
);

const SiteHeader = ({ variant = "landing" }: SiteHeaderProps) => {
  const isGame = variant === "game";

  return (
    <header
      className={
        isGame
          ? "pointer-events-none fixed inset-x-0 top-0 z-40 flex items-center justify-between px-4 py-4 sm:px-6"
          : "absolute inset-x-0 top-0 z-40"
      }
    >
      <div
        className={
          isGame
            ? "pointer-events-auto"
            : "mx-auto flex h-20 w-full max-w-6xl items-center justify-between px-5 sm:px-8"
        }
      >
        <Link
          to="/"
          className="pressable inline-flex items-center gap-2.5 text-ivory"
          aria-label="3D Chess home"
        >
          <LogoMark />
          <span className="font-display text-[1.15rem] leading-none tracking-tight">
            3D Chess
          </span>
        </Link>

        {!isGame && (
          <nav className="flex items-center gap-1.5 rounded-xl border border-ivory/8 bg-ink/55 p-1 shadow-lg backdrop-blur-md">
            <Button variant="ghost" size="icon" asChild>
              <a
                href="https://github.com/faisal004/3d-chess"
                target="_blank"
                rel="noreferrer"
                aria-label="GitHub repository"
              >
                <GitHubIcon />
              </a>
            </Button>
            <Button asChild size="sm" className="rounded-lg px-4">
              <Link to="/game">Play now</Link>
            </Button>
          </nav>
        )}
      </div>
    </header>
  );
};

export default SiteHeader;
