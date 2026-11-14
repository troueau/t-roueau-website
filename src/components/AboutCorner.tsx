import { useRef, useState } from "react";
import { useLanguage } from "@/hooks/useLanguage";

const EMAIL = "bonjour@tomrousseau.com";
const BIRTH_DATE = new Date(2000, 7, 28);

function getAge() {
  const today = new Date();
  let age = today.getFullYear() - BIRTH_DATE.getFullYear();
  const passed =
    today.getMonth() > BIRTH_DATE.getMonth() ||
    (today.getMonth() === BIRTH_DATE.getMonth() && today.getDate() >= BIRTH_DATE.getDate());
  if (!passed) age--;
  return age;
}

const AboutCorner = ({ ready }: { ready: boolean }) => {
  const { t } = useLanguage();
  const [isOpen, setOpen] = useState(false);
  const open = isOpen && ready;
  const pointer = useRef("mouse");
  const hover = (v: boolean) => (e: React.PointerEvent) => e.pointerType !== "touch" && setOpen(v);

  return (
    <div
      className="absolute bottom-5 right-5 sm:bottom-7 sm:right-8 flex flex-col items-end font-mono text-[hsl(48_45%_92%)]"
      onPointerDown={(e) => (pointer.current = e.pointerType)}
      onPointerEnter={hover(true)}
      onPointerLeave={hover(false)}
      onFocus={(e) => e.target.matches(":focus-visible") && setOpen(true)}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}>
      {open && (
        <div className="mb-3 w-[min(470px,calc(100vw-2.5rem))] text-right text-[12px] leading-relaxed space-y-3">
          <p className="whitespace-nowrap uppercase tracking-[0.15em] text-[11px] text-[hsl(46_20%_60%)]">
            {t("about.job.label")} · Paris · {getAge()} {t("about.years_old")}
          </p>
          <p>{t("about.p1")}</p>
          <p>
            <a href={`mailto:${EMAIL}`} className="underline-offset-4 hover:underline">
              {EMAIL}
            </a>
          </p>
        </div>
      )}

      <button
        data-projected

        onClick={() => (pointer.current === "touch" ? setOpen((o) => !o) : setOpen(true))}
        aria-expanded={open}
        className="whitespace-nowrap uppercase text-transparent selection:bg-transparent leading-[1.12] text-[4.4vw] sm:text-[min(3.4vh,2.2vw)] outline-none tracking-normal"
        style={{ fontFamily: '"Archivo Black", "Arial Black", sans-serif' }}>
        Tom Rousseau
      </button>
    </div>
  );
};

export default AboutCorner;
