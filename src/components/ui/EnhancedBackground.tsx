import { useEffect, useRef } from "react";

const BG_SRC = "/images/bg-content-enhanced.jpg";
const DIM = 0.34;
const LIGHTS = [0, 0.5, 1] as const;

interface Mote {
  x: number;
  y: number;
  r: number;
  v: number;
  p: number;
}

/**
 * Animated canvas background adapted from bg-image-content-enhanced.html.
 * Renders wet floor ripples, passing ironwork light, soft volumetric beams,
 * drifting mist, floating emerald embers with subtle pointer parallax, and a
 * darkening vignette behind all public pages.
 */
export function EnhancedBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const c = cv.getContext("2d");
    if (!c) return;

    const motes: Mote[] = Array.from({ length: 60 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: Math.random() * 1.6 + 0.5,
      v: Math.random() * 0.012 + 0.004,
      p: Math.random() * 7,
    }));

    const img = new Image();
    let W = window.innerWidth;
    let H = window.innerHeight;
    let mx = 0;
    let px = 0;
    let rafId = 0;
    let disposed = false;

    const glow = (
      x: number,
      y: number,
      r: number,
      col: string,
      a: number,
    ) => {
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(${col},${a})`);
      g.addColorStop(1, `rgba(${col},0)`);
      c.fillStyle = g;
      c.fillRect(x - r, y - r, r * 2, r * 2);
    };

    const beam = (
      x: number,
      y: number,
      a: number,
      len: number,
      w: number,
      al: number,
    ) => {
      const g = c.createLinearGradient(
        x,
        y,
        x + Math.sin(a) * len,
        y + Math.cos(a) * len,
      );
      g.addColorStop(0, `rgba(190,255,160,${al})`);
      g.addColorStop(1, "rgba(90,200,100,0)");
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + Math.sin(a - w) * len, y + Math.cos(a - w) * len);
      c.lineTo(x + Math.sin(a + w) * len, y + Math.cos(a + w) * len);
      c.fill();
    };

    const draw = (t: number) => {
      if (!img.width || !img.height) return;
      const iw = img.width;
      const ih = img.height;
      px += (mx - px) * 0.04;

      const s = Math.max(W / iw, H / ih) * (1.05 + Math.sin(t * 0.1) * 0.012);
      const ox = (W - iw * s) / 2 - px * 16;
      const oy = (H - ih * s) / 2;

      c.globalCompositeOperation = "source-over";
      c.save();
      c.translate(ox, oy);
      c.scale(s, s);
      c.drawImage(img, 0, 0);

      // Wet floor ripple
      const top = ih * 0.76;
      for (let y = top; y < ih; y += 2) {
        const d = (y - top) / (ih - top);
        c.drawImage(
          img,
          0,
          y,
          iw,
          2,
          Math.sin(y * 0.16 + t * 1.4) * d * 4 +
            Math.sin(y * 0.05 - t * 0.7) * d * 3,
          y,
          iw,
          2,
        );
      }

      // Light passing behind the ironwork
      c.globalCompositeOperation = "color-dodge";
      const sx = (((t * 0.055) % 1.8) - 0.4) * iw;
      const sw = iw * 0.18;
      const sweep = c.createLinearGradient(sx - sw, 0, sx + sw, 0);
      sweep.addColorStop(0, "rgba(80,200,110,0)");
      sweep.addColorStop(0.5, "rgba(80,200,110,.38)");
      sweep.addColorStop(1, "rgba(80,200,110,0)");
      c.fillStyle = sweep;
      c.fillRect(sx - sw, 0, sw * 2, top);

      // Volumetric rays and matching floor shine
      c.globalCompositeOperation = "screen";
      LIGHTS.forEach((u, n) => {
        const x = iw * u;
        const y = ih * 0.25;
        const b = Math.sin(t * 0.7 + n * 2.1) * 0.5 + 0.5;
        for (let i = -3; i <= 3; i++) {
          beam(
            x,
            y,
            i * 0.27 + Math.sin(t * 0.18 + i * 1.7 + n) * 0.09,
            ih * 0.85,
            0.045,
            0.035 + 0.045 * (Math.sin(t * 0.5 + i + n * 3) * 0.5 + 0.5),
          );
        }
        glow(x, y, ih * (0.3 + b * 0.06), "100,220,100", 0.08 + b * 0.14);
        glow(x, y, ih * 0.07, "230,255,200", 0.12 + b * 0.2);
        glow(x, ih * 0.84, ih * 0.16, "110,220,110", 0.05 + b * 0.1);
      });

      // Two layers of mist
      for (let i = 0; i < 10; i++) {
        const far = i % 2;
        glow(
          (((i * 0.137 + t * (far ? 0.008 : 0.018)) % 1.3) - 0.15) * iw +
            px * (far ? 10 : 30),
          ih * ((far ? 0.69 : 0.8) + Math.sin(t * 0.22 + i * 2) * 0.025),
          ih * (far ? 0.17 : 0.25),
          "55,135,75",
          far ? 0.11 : 0.08,
        );
      }
      c.restore();

      // Embers with depth
      for (const m of motes) {
        const y = (((m.y - t * m.v * (0.4 + m.r * 0.4)) % 1) + 1) % 1;
        const x = m.x * W + Math.sin(t * 0.5 + m.p) * 24 - px * m.r * 30;
        const a =
          (0.3 + 0.5 * (Math.sin(t * 1.2 + m.p) * 0.5 + 0.5)) *
          Math.sin(y * Math.PI);
        glow(x, y * H, m.r * 5, "90,255,140", a * 0.4);
        glow(x, y * H, m.r * 1.4, "225,255,215", a);
      }

      // Darkening dim & vignette
      c.globalCompositeOperation = "source-over";
      c.fillStyle = `rgba(0,6,3,${DIM})`;
      c.fillRect(0, 0, W, H);
      const v = c.createRadialGradient(
        W / 2,
        H * 0.45,
        Math.min(W, H) * 0.25,
        W / 2,
        H / 2,
        Math.hypot(W, H) * 0.6,
      );
      v.addColorStop(0, "rgba(0,4,2,.18)");
      v.addColorStop(0.45, "rgba(0,4,2,0)");
      v.addColorStop(1, "rgba(0,2,1,.8)");
      c.fillStyle = v;
      c.fillRect(0, 0, W, H);
    };

    const size = () => {
      const D = Math.min(window.devicePixelRatio || 1, 1.5);
      W = window.innerWidth;
      H = window.innerHeight;
      cv.width = W * D;
      cv.height = H * D;
      c.setTransform(D, 0, 0, D, 0, 0);
      draw(0);
    };

    const onPointerMove = (e: PointerEvent) => {
      mx = e.clientX / window.innerWidth - 0.5;
    };

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    img.onload = () => {
      if (disposed) return;
      window.addEventListener("resize", size);
      size();
      if (!reducedMotion.matches) {
        const loop = (ts: number) => {
          if (disposed) return;
          draw(ts / 1000);
          rafId = requestAnimationFrame(loop);
        };
        rafId = requestAnimationFrame(loop);
      }
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    img.src = BG_SRC;

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", size);
      window.removeEventListener("pointermove", onPointerMove);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 h-full w-full"
    />
  );
}
