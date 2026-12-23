'use client';
import { useEffect, useRef } from 'react';
import { drawSnowCaps, findCards } from './snowCaps';
import styles from './WinterContent.module.css';

interface Flake { x: number; y: number; vx: number; vy: number; r: number; life: number; max: number; }

const random = (min: number, max: number) => min + Math.random() * (max - min);

/** Snow in front of the content: it rests on the cards of the inner pages, and a click or tap drops a small puff of flakes. */
export default function SnowTouch() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let flakes: Flake[] = [];
    let cards: HTMLElement[] = [];
    let searched = 0;

    // Keeps the drawing surface the same size as the canvas on screen. Checked on every frame: if the two differ,
    // everything is drawn stretched and lands away from where it belongs (the styles can arrive after the first run).
    const fit = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.round(canvas.clientWidth * ratio), height = Math.round(canvas.clientHeight * ratio);
      if (canvas.width === width && canvas.height === height) return;
      canvas.width = width;
      canvas.height = height;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    };

    // a small cluster right at the pointer, which then drops
    const burst = (e: PointerEvent) => {
      if (still) return;
      const at = canvas.getBoundingClientRect();
      for (let i = 0; i < 22; i++) {
        flakes.push({
          x: e.clientX - at.left + random(-7, 7), y: e.clientY - at.top + random(-5, 5),
          vx: random(-45, 45), vy: random(0, 45),
          r: random(1.2, 3.4), life: 0, max: random(0.8, 1.6),
        });
      }
    };

    let frame = 0, last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      fit();
      const at = canvas.getBoundingClientRect();
      ctx.clearRect(0, 0, at.width, at.height);

      // pages and their cards appear as you go, so look again twice a second; drawing follows them on every frame
      if (now - searched > 500) { searched = now; cards = findCards(); }
      drawSnowCaps(ctx, cards, at);

      flakes = flakes.filter(f => f.life < f.max);
      ctx.fillStyle = '#fff';
      for (const f of flakes) {
        f.life += dt;
        f.vx *= 1 - 1.6 * dt;                                   // the air slows a thrown flake
        f.vy += (f.vy < 70 ? 130 : 0) * dt;                     // then it falls, up to a gentle top speed
        f.x += (f.vx + Math.sin(f.life * 5 + f.r * 4) * 9) * dt;
        f.y += f.vy * dt;
        ctx.globalAlpha = 0.95 * Math.min(1, (f.max - f.life) * 2.5);
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      frame = requestAnimationFrame(tick);
    };

    window.addEventListener('pointerdown', burst);
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointerdown', burst);
    };
  }, []);

  return <canvas ref={ref} className={styles.snow} aria-hidden />;
}
