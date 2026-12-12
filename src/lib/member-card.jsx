// Server-only: draws a member's shareable membership card as a 1080×1350 PNG (Facebook / Instagram portrait size).
// next/og (Satori) lays out the JSX below: flexbox only, every element with 2+ children needs display: flex.
//
// Background: put an image at public/member-card/background.png (or .jpg), 1080×1350. Without one, a dark red
// gradient is drawn. Keep the middle of the image calm: the photo, name and details are printed on top of it.
import fs from 'node:fs/promises';
import path from 'node:path';
import { ImageResponse } from 'next/og';
import { siteConfig } from '@/config/site';

export const CARD_WIDTH = 1080;
export const CARD_HEIGHT = 1350;

const ORANGE = '#f97316';
const PUBLIC = path.join(process.cwd(), 'public');

const fileCache = new Map();
async function readPublic(rel) {
  if (!fileCache.has(rel)) fileCache.set(rel, await fs.readFile(path.join(PUBLIC, rel)).catch(() => null));
  return fileCache.get(rel);
}

const dataUrl = (data, type) => `data:${type};base64,${data.toString('base64')}`;

async function background() {
  for (const [file, type] of [['member-card/background.png', 'image/png'], ['member-card/background.jpg', 'image/jpeg']]) {
    const data = await readPublic(file);
    if (data) return dataUrl(data, type);
  }
  return null;
}

// Satori draws JPEG and PNG. A WebP photo is converted with sharp when the server can run it, else left out.
async function photoUrl(photo) {
  if (!photo?.data) return null;
  if (photo.contentType === 'image/jpeg' || photo.contentType === 'image/png') return dataUrl(photo.data, photo.contentType);
  try {
    const { default: sharp } = await import('sharp');
    return dataUrl(await sharp(photo.data).jpeg({ quality: 90 }).toBuffer(), 'image/jpeg');
  } catch {
    return null;
  }
}

async function fonts() {
  const list = [['Regular', 400], ['SemiBold', 600], ['Bold', 700]];
  const files = await Promise.all(list.map(([w]) => readPublic(`fonts/Poppins-${w}.ttf`)));
  return list.flatMap(([, weight], i) => (files[i] ? [{ name: 'Poppins', data: files[i], weight, style: 'normal' }] : []));
}

const formatDate = (d) => (d ? new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Dhaka' }) : '—');

function Field({ label, value, wide }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', width: wide ? '100%' : '50%', padding: '14px 20px' }}>
      <div style={{ fontSize: 22, letterSpacing: 3, color: '#fdba74', textTransform: 'uppercase' }}>{label}</div>
      <div style={{ fontSize: 34, fontWeight: 600, color: '#ffffff', marginTop: 4 }}>{value || '—'}</div>
    </div>
  );
}

function Card({ m, bg, photo, logo }) {
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        position: 'relative',
        fontFamily: 'Poppins',
        color: '#fff',
        background: 'linear-gradient(160deg, #0a0a0a 0%, #171717 45%, #450a0a 80%, #7f1d1d 100%)',
      }}
    >
      {bg ? (
        // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text -- drawn into a PNG, not a web page
        <img src={bg} width={CARD_WIDTH} height={CARD_HEIGHT} style={{ position: 'absolute', top: 0, left: 0, objectFit: 'cover' }} />
      ) : (
        <>
          <div style={{ position: 'absolute', top: -220, right: -220, width: 620, height: 620, borderRadius: 9999, background: 'rgba(249,115,22,0.18)', display: 'flex' }} />
          <div style={{ position: 'absolute', bottom: -260, left: -200, width: 640, height: 640, borderRadius: 9999, background: 'rgba(220,38,38,0.22)', display: 'flex' }} />
        </>
      )}

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', marginTop: 70, gap: 24 }}>
        {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
        {logo && <img src={logo} width={110} height={102} />}
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ fontSize: 44, fontWeight: 700, letterSpacing: 1 }}>{siteConfig.certificateName.toUpperCase()}</div>
          <div style={{ fontSize: 26, color: '#d4d4d4' }}>University of South Asia</div>
        </div>
      </div>

      <div style={{ display: 'flex', marginTop: 44, padding: '10px 34px', borderRadius: 9999, background: ORANGE, fontSize: 28, fontWeight: 700, letterSpacing: 6 }}>
        OFFICIAL MEMBER
      </div>

      {/* Photo */}
      <div style={{ display: 'flex', marginTop: 46, padding: 10, borderRadius: 9999, background: `linear-gradient(135deg, ${ORANGE}, #dc2626)` }}>
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
          <img src={photo} width={340} height={340} style={{ borderRadius: 9999, objectFit: 'cover', border: '8px solid #0a0a0a' }} />
        ) : (
          <div style={{ width: 340, height: 340, borderRadius: 9999, border: '8px solid #0a0a0a', background: '#262626', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 160, fontWeight: 700 }}>
            {m.name.charAt(0).toUpperCase()}
          </div>
        )}
      </div>

      <div style={{ display: 'flex', marginTop: 34, fontSize: m.name.length > 24 ? 50 : 62, fontWeight: 700, textAlign: 'center', maxWidth: 940, lineHeight: 1.15 }}>{m.name}</div>
      {m.memberId && <div style={{ display: 'flex', marginTop: 10, fontSize: 32, fontWeight: 600, color: '#fdba74', letterSpacing: 2 }}>{m.memberId}</div>}

      {/* Details */}
      <div style={{ display: 'flex', flexWrap: 'wrap', width: 900, marginTop: 34, padding: '16px 10px', borderRadius: 28, background: 'rgba(0,0,0,0.45)', border: '2px solid rgba(255,255,255,0.12)' }}>
        <Field label="Student ID" value={m.studentId} />
        <Field label="Batch" value={[m.batch, m.shift].filter(Boolean).join(' · ')} />
        <Field label="Department" value={m.department} wide />
        <Field label="Member since" value={formatDate(m.joinedAt)} />
        <Field label={m.expired ? 'Expired on' : 'Valid until'} value={formatDate(m.expiresAt)} />
      </div>

      <div style={{ display: 'flex', position: 'absolute', bottom: 46, fontSize: 26, color: '#a3a3a3' }}>
        {siteConfig.url.replace(/^https?:\/\//, '').replace(/\/$/, '')}
      </div>
    </div>
  );
}

// m: { name, memberId, studentId, department, batch, shift, joinedAt, expiresAt, expired, photo: { data, contentType } | null }
export async function memberCardResponse(m, { download = false } = {}) {
  const [bg, photo, logoData, fontList] = await Promise.all([background(), photoUrl(m.photo), readPublic('logo.png'), fonts()]);
  const fileName = `${m.name.replace(/[^\w-]+/g, '-').replace(/^-|-$/g, '') || 'member'}-membership-card.png`;
  return new ImageResponse(<Card m={m} bg={bg} photo={photo} logo={logoData ? dataUrl(logoData, 'image/png') : null} />, {
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
    fonts: fontList,
    headers: {
      'Cache-Control': 'private, no-store',
      'Content-Disposition': `${download ? 'attachment' : 'inline'}; filename="${fileName}"`,
    },
  });
}
