import type { CSSProperties } from "react";
import { useEffect, useRef, useState } from "react";

interface ParticleSpec {
  x: number;
  y: number;
  dx: number;
  dy: number;
  size: number;
  delay: number;
  color: string;
}

const PARTICLES: ReadonlyArray<ParticleSpec> = [
  { x: 24, y: 78, dx: -16, dy: -12, size: 3.5, delay: 120, color: "#c5171a" },
  { x: 46, y: 80, dx: -10, dy: -20, size: 3, delay: 160, color: "#d1d5db" },
  { x: 74, y: 80, dx: 12, dy: -18, size: 3, delay: 190, color: "#c5171a" },
  { x: 96, y: 78, dx: 18, dy: -10, size: 3.5, delay: 140, color: "#d1d5db" },
  { x: 52, y: 50, dx: -18, dy: -16, size: 2.5, delay: 230, color: "#c5171a" },
  { x: 68, y: 50, dx: 20, dy: -14, size: 2.5, delay: 240, color: "#d1d5db" },
  { x: 30, y: 42, dx: -22, dy: -8, size: 3, delay: 290, color: "#d1d5db" },
  { x: 90, y: 42, dx: 24, dy: -10, size: 3, delay: 300, color: "#c5171a" },
  { x: 60, y: 18, dx: -12, dy: -18, size: 2.8, delay: 310, color: "#c5171a" },
  { x: 64, y: 18, dx: 14, dy: -20, size: 2.8, delay: 320, color: "#d1d5db" },
];

interface StartupSplashProps {
  ready: boolean;
  onFinish: () => void;
}

export function StartupSplash({ ready, onFinish }: StartupSplashProps) {
  const [exiting, setExiting] = useState(false);
  const [minElapsed, setMinElapsed] = useState(false);
  const [parallax, setParallax] = useState({ x: 0, y: 0 });
  const finishedRef = useRef(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setMinElapsed(true), 820);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (ready && minElapsed && !exiting) {
      setExiting(true);
    }
  }, [ready, minElapsed, exiting]);

  useEffect(() => {
    if (!exiting || finishedRef.current) {
      return;
    }
    const timer = window.setTimeout(() => {
      if (!finishedRef.current) {
        finishedRef.current = true;
        onFinish();
      }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [exiting, onFinish]);

  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape" && !finishedRef.current) {
        finishedRef.current = true;
        onFinish();
      }
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onFinish]);

  function handleSkip() {
    if (!finishedRef.current) {
      finishedRef.current = true;
      onFinish();
    }
  }

  function handleMouseMove(event: React.MouseEvent<HTMLOutputElement>) {
    const cx = window.innerWidth / 2;
    const cy = window.innerHeight / 2;
    const dx = Math.max(-4, Math.min(4, ((event.clientX - cx) / Math.max(cx, 1)) * 4));
    const dy = Math.max(-3, Math.min(3, ((event.clientY - cy) / Math.max(cy, 1)) * 3));
    setParallax({ x: dx, y: dy });
  }

  return (
    <output
      aria-label="Iniciando Pedemonte Materiales"
      onClick={handleSkip}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          handleSkip();
        }
      }}
      onMouseMove={handleMouseMove}
      className={`fixed inset-0 z-50 flex cursor-pointer flex-col items-center justify-center bg-white select-none ${
        exiting ? "anim-splash-exit pointer-events-none" : ""
      }`}
    >
      <div
        className="flex items-center gap-5 transition-transform duration-150 ease-out"
        style={{ transform: `translate(${parallax.x}px, ${parallax.y}px)` }}
      >
        <svg
          viewBox="0 0 120 96"
          className="h-20 w-24 overflow-visible"
          role="img"
          aria-label="Isologo Pedemonte Materiales"
        >
          <g fill="#c5171a">
            <rect className="anim-brick-1" x="16" y="66" width="42" height="20" rx="2" />
            <rect className="anim-brick-2" x="62" y="66" width="42" height="20" rx="2" />
            <rect className="anim-brick-3" x="40" y="42" width="40" height="20" rx="2" />
            <path className="anim-roof" d="M60 12L6 54h16l38-30 38 30h16L94 38.4V14H78v12L60 12z" />
          </g>
          <g>
            {PARTICLES.map((p) => {
              const style = {
                "--dx": `${p.dx}px`,
                "--dy": `${p.dy}px`,
                "--delay": `${p.delay}ms`,
              } as CSSProperties;
              return (
                <circle
                  key={`${p.x}-${p.y}-${p.dx}`}
                  cx={p.x}
                  cy={p.y}
                  r={p.size}
                  fill={p.color}
                  className="anim-particle"
                  style={style}
                />
              );
            })}
          </g>
        </svg>

        <div className="anim-wordmark leading-none">
          <p className="text-2xl font-bold tracking-[0.06em] text-[#c5171a]">PEDEMONTE</p>
          <p className="mt-1 text-sm font-medium tracking-[0.26em] text-[#1f2937]">MATERIALES</p>
        </div>
      </div>

      <p className="mt-8 text-xs text-[#6b7280]">
        {ready ? "Listo para trabajar" : "Conectando con el servidor local..."}
      </p>
    </output>
  );
}
