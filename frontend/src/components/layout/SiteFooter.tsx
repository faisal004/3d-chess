const SiteFooter = () => {
  return (
    <footer className="border-t border-ivory/8 px-5 py-8 sm:px-8">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 text-sm text-ivory-dim sm:flex-row">
        <p className="font-display text-base text-ivory/80">3D Chess</p>
        <p>Live matchmaking on a three-dimensional board.</p>
        <a
          href="https://github.com/faisal004/3d-chess"
          target="_blank"
          rel="noreferrer"
          className="pressable rounded-md px-1.5 py-0.5 hover:text-ivory"
        >
          GitHub
        </a>
      </div>
    </footer>
  );
};

export default SiteFooter;
