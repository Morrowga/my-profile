'use client';
import { RefObject, useEffect, useRef } from 'react';
import styles from './WinterScene.module.css';

interface Particle { x: number; y: number; vx: number; vy: number; r: number; life: number; max: number; }
interface Props {
  /** the tip of the cigarette */
  smokeAt: RefObject<HTMLSpanElement | null>;
  /** where the two tyres touch the road */
  tyresAt: RefObject<HTMLSpanElement | null>[];
}

const random = (min: number, max: number) => min + Math.random() * (max - min);

/** A soft round dot, drawn once and then stamped: much cheaper than a new gradient for every particle. */
function softDot(colour: string) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const fill = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  fill.addColorStop(0, `rgba(${colour},1)`);
  fill.addColorStop(0.45, `rgba(${colour},0.7)`);
  fill.addColorStop(1, `rgba(${colour},0)`);
  g.fillStyle = fill;
  g.fillRect(0, 0, 64, 64);
  return c;
}

/** Falling snow, cigarette smoke and the snow thrown up by the tyres, all on one canvas above the scene. */
export default function Weather({ smokeAt, tyresAt }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const white = softDot('255,255,255');
    const grey = softDot('214,218,224');
    let width = 0, height = 0, car = 0;
    let snow: Particle[] = [];
    let smoke: Particle[] = [];
    let spray: Particle[] = [];

    // depth: near flakes are bigger, faster and blown back harder
    const flake = (x: number, y: number): Particle => {
      const depth = Math.random() ** 2;
      return { x, y, r: 1 + depth * 4, vx: -(60 + depth * 260), vy: 35 + depth * 90, life: random(0, 6), max: 0 };
    };

    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.clientWidth; height = canvas.clientHeight;
      canvas.width = width * ratio; canvas.height = height * ratio;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      car = width / height < 0.75 ? width * 1.08 : Math.min(width * 0.52, height);
      const count = Math.min(420, Math.round((width * height) / 4500));
      snow = Array.from({ length: count }, () => flake(random(0, width), random(0, height)));
    };

    const draw = (dot: HTMLCanvasElement, p: Particle, r: number, alpha: number) => {
      ctx.globalAlpha = alpha;
      ctx.drawImage(dot, p.x - r, p.y - r, r * 2, r * 2);
    };
    const move = (p: Particle, dt: number) => { p.x += p.vx * dt; p.y += p.vy * dt; p.life += dt; };

    let frame = 0, last = performance.now(), smokeDue = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      ctx.clearRect(0, 0, width, height);

      // tyre spray: thrown backwards and slightly up, then falls
      for (const ref of tyresAt) {
        const at = ref.current?.getBoundingClientRect();
        if (!at) continue;
        for (let i = 0; i < 2; i++) {
          spray.push({
            x: at.left - random(0, car * 0.04), y: at.top - random(0, car * 0.008),
            vx: -random(car * 0.5, car * 1.1), vy: -random(0, car * 0.14),
            r: random(car * 0.003, car * 0.01), life: 0, max: random(0.25, 0.6),
          });
        }
      }
      spray = spray.filter(p => p.life < p.max);
      for (const p of spray) {
        move(p, dt);
        p.vy += car * 0.4 * dt;
        const age = p.life / p.max;
        draw(white, p, p.r * (1 + age * 2.5), 0.45 * (1 - age));
      }

      // smoke: leaves the cigarette, is pulled back by the wind and spreads out
      const tip = smokeAt.current?.getBoundingClientRect();
      smokeDue += dt;
      while (tip && smokeDue > 0.035) {
        smokeDue -= 0.035;
        smoke.push({ x: tip.left, y: tip.top, vx: -random(car * 0.02, car * 0.06), vy: -random(car * 0.03, car * 0.06), r: car * 0.0035, life: 0, max: random(0.9, 1.5) });
      }
      smoke = smoke.filter(p => p.life < p.max);
      for (const p of smoke) {
        p.vx -= car * 0.45 * dt;
        p.vy += random(-car * 0.12, car * 0.11) * dt;
        move(p, dt);
        const age = p.life / p.max;
        draw(grey, p, p.r * (1 + age * 6), 0.5 * (1 - age));
      }

      for (const p of snow) {
        move(p, dt);
        p.x += Math.sin(p.life * 1.7) * 14 * dt;
        if (p.y > height + 8) { p.y = -8; p.x = random(0, width * 1.4); }
        if (p.x < -8) { p.x = width + 8; p.y = random(-height * 0.2, height); }
        draw(white, p, p.r, 0.5 + p.r * 0.09);
      }

      ctx.globalAlpha = 1;
      frame = requestAnimationFrame(tick);
    };

    resize();
    window.addEventListener('resize', resize);
    frame = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(frame); window.removeEventListener('resize', resize); };
  }, [smokeAt, tyresAt]);

  return <canvas ref={ref} className={styles.weather} aria-hidden />;
}
