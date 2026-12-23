'use client';
/* eslint-disable @next/next/no-img-element -- plain images: they are already WebP and are stacked and animated by hand */
import { useMemo, useRef } from 'react';
import Weather from './Weather';
import styles from './WinterScene.module.css';

/** The winter road trip: the car stays in the middle and the world moves past it. Images: scripts/build-winter-assets.mjs */
export default function WinterScene({ blurred = false }: { blurred?: boolean }) {
  const smoke = useRef<HTMLSpanElement>(null);
  const rearTyre = useRef<HTMLSpanElement>(null);
  const frontTyre = useRef<HTMLSpanElement>(null);
  const tyres = useMemo(() => [rearTyre, frontTyre], []);

  return (
    <div className={styles.scene} role="img" aria-label="A black sedan driving along a snowy mountain highway">
      <div className={`${styles.world} ${blurred ? styles.blurred : ''}`}>
      <div className={`${styles.layer} ${styles.sky}`} />
      <div className={`${styles.layer} ${styles.mountains}`} />
      <div className={styles.haze} />
      <div className={`${styles.layer} ${styles.forest}`} />
      <div className={`${styles.layer} ${styles.road}`} />
      <div className={`${styles.layer} ${styles.guardrail}`} />

      <div className={styles.carBox}>
        <img src="/winter/car.webp" alt="" className={styles.mirror} />
        <div className={styles.shadow} />
        <div className={styles.body}>
          <img src="/winter/car.webp" alt="" />
          <div className={styles.gloss}><div /></div>
          <span className={styles.headlight} />
          <span className={styles.taillight} />
          <img src="/winter/wheel-rear.webp" alt="" className={`${styles.wheel} ${styles.rear}`} />
          <img src="/winter/wheel-front.webp" alt="" className={`${styles.wheel} ${styles.front}`} />
          <span ref={smoke} className={styles.point} style={{ left: '59.7%', top: '49.2%' }} />
          <span ref={rearTyre} className={styles.point} style={{ left: '17%', top: '78%' }} />
          <span ref={frontTyre} className={styles.point} style={{ left: '78%', top: '78%' }} />
        </div>
      </div>

      <Weather smokeAt={smoke} tyresAt={tyres} />
      </div>
      {/* darkens the blurred picture so white text stays readable */}
      <div className={`${styles.dim} ${blurred ? styles.dimOn : ''}`} />
      <div className={styles.noise} aria-hidden />
    </div>
  );
}
