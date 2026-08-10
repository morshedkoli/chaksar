import { ImageResponse } from 'next/og';

/**
 * Generated favicon — mirrors `public/logo.svg` so the browser tab icon and
 * the header mark are the same shape drawn twice, not two designs that can
 * drift apart.
 */
export const size = { width: 32, height: 32 };
export const contentType = 'image/png';

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'linear-gradient(135deg, #059669 0%, #115e59 100%)',
          borderRadius: 9,
        }}
      >
        <svg width={22} height={22} viewBox="0 0 44 44" fill="none" xmlns="http://www.w3.org/2000/svg">
          <polygon points="9,29 35,29 22,18" fill="#d1fae5" />
          <polygon points="11,21 33,21 22,11" fill="#d1fae5" />
          <polygon points="14,14 30,14 22,6" fill="#d1fae5" />
          <rect x={19.5} y={29} width={5} height={8} rx={1.2} fill="#d1fae5" />
        </svg>
      </div>
    ),
    { ...size }
  );
}
