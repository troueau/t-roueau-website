import { useEffect, useMemo, useRef, useState } from "react";
import AsciiCanvas from "@/components/AsciiCanvas";
import { useImageSource, useImageSources } from "@/lib/asciiSources";
import { useLanguage } from "@/hooks/useLanguage";
import AboutCorner from "@/components/AboutCorner";
import type { TranslationKey } from "@/lib/i18n";

const CDN = "https://ddrrqia38iv2z.cloudfront.net/projects/";

type Project = {
  title: string;
  href: string;
  shot?: string;
  site?: string;
  year?: string;
  type?: string;
  desc?: TranslationKey;
};
const PROJECTS: Project[] = [
  {
    title: "REVERSE TAPES",
    href: "https://reversetapes.fr",
    shot: "/projects/reversetapes.webp",
    site: "reversetapes.fr",
    year: "2026",
    type: "Website",
    desc: "projects.reversetapes.long",
  },
  {
    title: "LA TURCANE",
    href: "https://la-turcane.fr",
    shot: CDN + "la-turcane.webp",
    site: "la-turcane.fr",
    year: "2026",
    type: "Website",
    desc: "projects.turcane.long",
  },
  {
    title: "FLAVIE HERBRETEAU",
    href: "https://flavieherbreteau.com",
    shot: CDN + "flavie-website-screenshot.webp",
    site: "flavieherbreteau.com",
    year: "2025",
    type: "Portfolio",
    desc: "projects.flavie.long",
  },
  {
    title: "MARTIN ADELINE",
    href: "https://martinadeline.com",
    shot: CDN + "martin-website-screenshot.webp",
    site: "martinadeline.com",
    year: "2024",
    type: "Portfolio",
    desc: "projects.martin.long",
  },
  { title: "GITHUB", href: "https://github.com/troueau" },
];
const SHOTS = PROJECTS.flatMap((p) => (p.shot ? [p.shot] : []));

const FILM = "/film/plant.mp4";
const POSTER = "/film/plant-poster.jpg";

function useFrame() {
  const get = () => {
    const W = window.innerWidth, H = window.innerHeight;
    if (W > H) {
      const x0 = 0.57, x1 = 0.95;

      const h = Math.min(0.55, ((x1 - x0) * W * 0.62) / H);
      return { x0, x1, y0: 0.44 - h / 2, y1: 0.44 + h / 2 };
    }
    const x0 = 0.06, x1 = 0.94;
    const line = W < 640 ? W * 0.091 : Math.min(H * 0.07, W * 0.044) * 1.12;
    const y0 = Math.max(0.36, 0.1 + (PROJECTS.length * line + 14) / H);
    const room = Math.max(0.16, 1 - y0 - 225 / H);
    const h = Math.min(0.3, ((x1 - x0) * W * 0.7) / H, room);
    return { x0, x1, y0, y1: y0 + h };
  };
  const [frame, setFrame] = useState(get);
  useEffect(() => {
    const on = () => setFrame(get());
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  return frame;
}

function useReducedMotion() {
  const q = "(prefers-reduced-motion: reduce)";
  const [reduced, setReduced] = useState(() => window.matchMedia(q).matches);
  useEffect(() => {
    const m = window.matchMedia(q);
    const on = () => setReduced(m.matches);
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, []);
  return reduced;
}

function useBaseFontSize() {
  const get = () => (window.innerWidth < 640 ? 5 : window.innerWidth < 1024 ? 6 : 8);
  const [size, setSize] = useState(get);
  useEffect(() => {
    const on = () => setSize(get());
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  return size;
}

const Home = () => {
  const { t, language, toggleLanguage } = useLanguage();
  const reduced = useReducedMotion();
  const filmEl = useRef<HTMLVideoElement>(null);
  const poster = useImageSource(POSTER);
  const [videoReady, setVideoReady] = useState(false);
  const fontSize = useBaseFontSize();
  const burnAtRef = useRef(false);
  const burntRef = useRef(false);

  useEffect(() => {
    const v = filmEl.current;
    if (!v) return;
    const ready = () => setVideoReady(true);
    if (v.readyState >= 2) ready();
    v.addEventListener("loadeddata", ready);
    if (reduced) v.pause();
    else if (!burnAtRef.current || burntRef.current) v.play().catch(() => {});
    return () => v.removeEventListener("loadeddata", ready);
  }, [reduced]);

  const film = videoReady ? filmEl.current : poster;

  const shots = useImageSources(SHOTS);
  const [active, setActive] = useState<string | null>(null);
  const [aboutOpen, setAboutOpen] = useState(false);
  const showProject = (key: string | null) => {
    setActive(key);
    if (key) setAboutOpen(false);
  };
  const showAbout = (open: boolean) => {
    setAboutOpen(open);
    if (open) setActive(null);
  };

  const [burnt, setBurnt] = useState(false);
  burntRef.current = burnt;
  const shot = active && burnt ? shots[active] : undefined;
  const frame = useFrame();
  const inset = useMemo(() => (shot ? { img: shot, ...frame } : null), [shot, frame]);
  const project = PROJECTS.find((p) => p.shot === active);
  const lastPointer = useRef("mouse");

  const [burnAt, setBurnAt] = useState<{ x: number; y: number } | null>(null);
  burnAtRef.current = burnAt !== null;
  const [titleRoot, setTitleRoot] = useState<HTMLElement | null>(null);
  const reducedRef = useRef(reduced);
  reducedRef.current = reduced;
  const burnTimer = useRef(0);
  useEffect(() => () => clearTimeout(burnTimer.current), []);
  const startBurn = (x: number, y: number) => {
    const v = filmEl.current;
    v?.pause();
    setBurnAt({ x, y });

    burnTimer.current = window.setTimeout(() => {
      setBurnt(true);
      if (!v || reducedRef.current) return;
      v.playbackRate = 0.3;
      v.play().catch(() => {});
    }, 2600);
  };
  const onPointerDown = (e: React.PointerEvent) => {
    lastPointer.current = e.pointerType;
    if (burnAt) {
      if (!(e.target as HTMLElement).closest("a, button")) setActive(null);
      return;
    }
    startBurn(e.clientX, e.clientY);
  };

  useEffect(() => {
    if (burnAt) return;
    const on = (e: KeyboardEvent) => {
      if (e.key !== "Tab" && e.key !== "Enter" && e.key !== " ") return;
      startBurn(window.innerWidth / 2, window.innerHeight / 2);
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, [burnAt]);

  return (
    <main className="relative h-[100svh] overflow-hidden bg-background" onPointerDown={onPointerDown}>
      <video
        ref={filmEl}
        src={FILM}
        poster={POSTER}
        muted
        loop
        playsInline
        autoPlay={!reduced}
        preload="auto"
        aria-hidden
        tabIndex={-1}
        className="fixed top-0 left-0 w-px h-px opacity-0 pointer-events-none"
      />
      <AsciiCanvas
        source={film}
        inset={inset}
        reveal={1800}
        fontSize={fontSize}
        titleSub={fontSize < 6 ? 4 : 2}
        grain={reduced ? 0 : 0.06}
        flicker={reduced ? 0 : 0.05}
        projection={{
          text: "TOM\nROUSSEAU",
          font: '"Archivo Black", "Arial Black", sans-serif',
          width: 0.62,
          x: 0.4,
          y: 0.58,
          depth: 1.06,
          lamp: { x: -0.35, y: 1.6 },
        }}
        burnAt={burnAt}
        titleRoot={titleRoot}
        titleDepth={1.018}
        label={t("home.hero.alt")}
        className="absolute inset-0"
      />

      {burnAt && (
        <div ref={setTitleRoot} className="contents">
        <nav
          aria-label="Projects"
          className="absolute left-[6vw] top-1/2 -translate-y-1/2 portrait:top-[10%] portrait:translate-y-0 flex flex-col items-start">
          {PROJECTS.map((p) => {
            const key = p.shot ?? p.href;
            const props = {
              "data-projected": true,
              className:
                "whitespace-nowrap text-transparent selection:bg-transparent leading-[1.12] py-[1.4vw] sm:py-0 text-[5.6vw] sm:text-[min(7vh,4.4vw)] outline-none tracking-normal",
              style: { fontFamily: '"Archivo Black", "Arial Black", sans-serif' },

              onMouseEnter: () => lastPointer.current !== "touch" && showProject(p.shot ?? null),
              onMouseLeave: () => lastPointer.current !== "touch" && showProject(null),
              onFocus: (e: React.FocusEvent) =>
                e.currentTarget.matches(":focus-visible") && showProject(p.shot ?? null),
              onBlur: () => lastPointer.current !== "touch" && showProject(null),

              onClick: (e: React.MouseEvent) => {
                if (!burnt) return e.preventDefault();
                if (lastPointer.current === "touch" && p.shot && shots[p.shot] && active !== p.shot) {
                  e.preventDefault();
                  showProject(p.shot);
                }
              },
            };
            return (
              <a key={key} href={p.href} target="_blank" rel="noopener noreferrer" {...props}>
                {p.title}
              </a>
            );
          })}
        </nav>
          <AboutCorner open={aboutOpen && burnt} onOpenChange={showAbout} />
          <button
            data-projected
            data-no-fuse
            data-fine
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => burnt && toggleLanguage()}
            lang={language === "en" ? "fr" : "en"}
            className="absolute top-5 right-5 sm:top-7 sm:right-8 whitespace-nowrap uppercase text-transparent selection:bg-transparent leading-[1.12] text-[3.6vw] sm:text-[min(2.8vh,1.9vw)] outline-none tracking-normal"
            style={{ fontFamily: '"Archivo Black", "Arial Black", sans-serif' }}>
            {language === "en" ? "fr" : "en"}
          </button>
        </div>
      )}

      {inset && project && (
        <div
          aria-hidden
          className="absolute pointer-events-none font-mono text-[hsl(48_45%_92%)]"
          style={{
            left: `${frame.x0 * 100}%`,
            width: `${(frame.x1 - frame.x0) * 100}%`,
            top: `calc(${frame.y1 * 100}% + 12px)`,
          }}>
          <p className="uppercase tracking-[0.18em] text-[11px] text-[hsl(46_20%_60%)]">
            {project.site} · {project.year} · {project.type}
          </p>
          {project.desc && <p className="mt-2 text-[12px] leading-relaxed">{t(project.desc)}</p>}
        </div>
      )}
    </main>
  );
};

export default Home;
