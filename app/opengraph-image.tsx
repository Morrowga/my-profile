import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { ImageResponse } from 'next/og';
import { SITE_HOST } from '@/lib/site';

// No `runtime = 'edge'` here: without it the picture is made once when the site is built and then served from the cache,
// which is faster and safer for the crawlers of WhatsApp, LinkedIn and the others (they give up quickly).
export const alt = 'THIHA AUNG — Software Engineer';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default async function OGImage() {
  // The winter scene is prepared by scripts/build-winter-assets.mjs; only the words are added here.
  const read = (name: string) => readFile(path.join(process.cwd(), 'assets', name));
  const scene = `data:image/jpeg;base64,${(await read('og-winter.jpg')).toString('base64')}`;
  const font = await read('Fondamento-Regular.ttf');

  return new ImageResponse(
    <div style={{ width: '100%', height: '100%', position: 'relative', display: 'flex' }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={scene} width={1200} height={630} alt="" style={{ position: 'absolute', left: 0, top: 0 }} />
      {/* darker sky so the white words stay readable, also on a small thumbnail */}
      <div style={{ position: 'absolute', left: 0, top: 0, width: 1200, height: 420, display: 'flex', background: 'linear-gradient(to bottom, rgba(8,12,22,0.86) 0%, rgba(8,12,22,0.62) 60%, rgba(8,12,22,0) 100%)' }} />
      <div style={{ position: 'absolute', left: 0, top: 44, width: 1200, display: 'flex', flexDirection: 'column', alignItems: 'center', fontFamily: 'Fondamento', color: '#fff' }}>
        <p style={{ fontSize: 120, margin: 0, lineHeight: 1.05 }}>THIHA AUNG</p>
        <p style={{ fontSize: 34, margin: 0, letterSpacing: 8, color: '#bfe5ff' }}>SOFTWARE ENGINEER</p>
        <p style={{ fontSize: 26, margin: 0, marginTop: 12, color: 'rgba(255,255,255,0.75)' }}>{SITE_HOST}</p>
      </div>
    </div>,
    { ...size, fonts: [{ name: 'Fondamento', data: font, style: 'normal', weight: 400 }] },
  );
}
