'use client';
import { useEffect, useState } from 'react';
import WinterScene from './WinterScene';
import WinterContent from './WinterContent';

const BLUR_AT_MS = 200;       // the drive is shown sharp this long, then starts to soften (the speed of the softening is in the CSS)
const CONTENT_AT_MS = 1800;   // the content starts to fade in once the blur is well on its way

export default function WinterHome() {
  const [blurred, setBlurred] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const blur = window.setTimeout(() => setBlurred(true), BLUR_AT_MS);
    const content = window.setTimeout(() => setReady(true), CONTENT_AT_MS);
    return () => { window.clearTimeout(blur); window.clearTimeout(content); };
  }, []);

  return (
    <div style={{ '--accent': '#9fd8ff', '--accent2': '#bfe5ff', '--accent3': '#dcf1ff', '--glow': 'rgba(159, 216, 255, 0.18)' } as React.CSSProperties}>
      <WinterScene blurred={blurred} />
      {ready && <WinterContent />}
    </div>
  );
}
