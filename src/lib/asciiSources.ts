import { useEffect, useState } from "react";

export function useImageSource(url?: string) {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  useEffect(() => {
    if (!url) return setImg(null);
    let alive = true;
    const i = new Image();
    i.crossOrigin = "anonymous";
    i.decoding = "async";
    i.onload = () => alive && setImg(i);
    i.src = url;
    return () => {
      alive = false;
    };
  }, [url]);
  return img;
}

export function useImageSources(urls: string[]) {
  const [imgs, setImgs] = useState<Record<string, HTMLImageElement>>({});
  const key = urls.join("|");
  useEffect(() => {
    let alive = true;
    urls.forEach((url) => {
      const i = new Image();
      i.crossOrigin = "anonymous";
      i.decoding = "async";
      i.onload = () => alive && setImgs((m) => ({ ...m, [url]: i }));
      i.src = url;
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return imgs;
}
