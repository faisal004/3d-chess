const SiteFooter = () => {
  return (
    <footer className="px-5 py-8 sm:px-8">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 border-t border-ivory/8 pt-8 text-sm text-ivory-dim sm:flex-row">
        <p className="font-display text-lg text-ivory/85">3D Chess</p>
        <p className="text-center">A familiar game, seen from a new angle.</p>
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
