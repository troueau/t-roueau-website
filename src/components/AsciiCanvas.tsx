import { useEffect, useRef } from "react";
import { AsciiRenderer, AsciiOptions, AsciiSource, Inset, ProjectedText } from "@/lib/ascii";

type Props = Partial<AsciiOptions> & {
  source: AsciiSource | null;

  reveal?: number;
  className?: string;
  label?: string;

  projection?: ProjectedText | null;

  burnAt?: { x: number; y: number } | null;

  titleRoot?: HTMLElement | null;

  inset?: Inset | null;

  titleDepth?: number;
};

const AsciiCanvas = ({
  source,
  reveal = 0,
  className,
  label,
  projection = null,
  burnAt = null,
  titleRoot = null,
  titleDepth = 1.06,
  inset = null,
  ...opts
}: Props) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const r = useRef<AsciiRenderer | null>(null);

  useEffect(() => {
    const canvas = ref.current!;
    const renderer = new AsciiRenderer(canvas, opts);
    r.current = renderer;
    renderer.start();
    return () => renderer.destroy();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const { fontSize, lineHeight, charset, grain, flicker, gamma, fps, titleSub } = opts;
  useEffect(() => {
    const o: Partial<AsciiOptions> = { fontSize, lineHeight, charset, grain, flicker, gamma, fps, titleSub };
    (Object.keys(o) as (keyof AsciiOptions)[]).forEach((k) => o[k] === undefined && delete o[k]);
    r.current?.set(o);
  }, [fontSize, lineHeight, charset, grain, flicker, gamma, fps, titleSub]);

  const pKey = JSON.stringify(projection);
  useEffect(() => {
    r.current?.setProjection(projection);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pKey]);

  useEffect(() => {
    r.current?.setTitleRoot(titleRoot, titleDepth);
  }, [titleRoot, titleDepth]);

  useEffect(() => {
    if (burnAt) r.current?.burn(burnAt.x, burnAt.y);
  }, [burnAt]);

  useEffect(() => {
    r.current?.setSource(source, reveal);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [source]);

  useEffect(() => {
    r.current?.setInset(inset);
  }, [inset]);

  return (
    <div className={className ?? "relative"}>
      <canvas
        ref={ref}
        role={label ? "img" : undefined}
        aria-label={label}
        aria-hidden={label ? undefined : true}
        className="absolute inset-0 w-full h-full"
      />
    </div>
  );
};

export default AsciiCanvas;
