import type { LayoutDevice } from './layout.js';
import { STAR_PERSONAL_D, STAR_CAMPAIGN_D, OLC_SIZE, HOURGLASS_W, HOURGLASS_H, CLASP_W, CLASP_H, DISK_D } from './layout.js';
import { drawOakLeaf, drawOakLeafCluster } from './oakleaf.js';
import { starPoints } from './star.js';
import type { LoadedDevice } from './collections.js';
import { escapeXml } from './escape.js';
import { resolveStripeColor } from './registry.js';
import { warn } from './warnings.js';

// ─── Material colors ───────────────────────────────────────────────────────────

interface MaterialColors {
  fill: string;
  stroke: string;
  /** For small raised details */
  highlight: string;
}

const MATERIAL_COLORS: Record<string, MaterialColors> = {
  b: { fill: '#8B5A2B', stroke: '#5C3A1A', highlight: '#C98F55' },   // bronze
  s: { fill: '#A8A9AD', stroke: '#707070', highlight: '#E6E7EA' },   // silver
  g: { fill: '#C5A028', stroke: '#8B6914', highlight: '#F0D878' },   // gold
  w: { fill: '#FFFFFF', stroke: '#AAAAAA', highlight: '#FFFFFF' },   // white/enamel
};

function matColor(material: string | undefined, defaultMat: string): MaterialColors {
  return MATERIAL_COLORS[material ?? defaultMat] ?? MATERIAL_COLORS[defaultMat]!;
}

function renderStar(d: LayoutDevice, diameter: number, defaultMat: string): string {
  const r = diameter / 2;
  const { fill, stroke } = matColor(d.material, defaultMat);
  const pts = starPoints(d.cx, d.cy, r);
  return `<polygon points="${pts}" fill="${fill}" stroke="${stroke}" stroke-width="1"/>`;
}

// ─── Hourglass ────────────────────────────────────────────────────────────────

/** A framed hourglass: the solid plate worn on the Armed Forces Reserve Medal */
function renderHourglass(d: LayoutDevice, scaleFactor: number): string {
  const { fill, stroke, highlight } = matColor(d.material, 'b');
  const w = HOURGLASS_W, h = HOURGLASS_H;
  return `<g transform="translate(${d.cx.toFixed(2)} ${d.cy.toFixed(2)}) scale(${scaleFactor.toFixed(4)})">` +
    `<rect x="${-w / 2 + 0.5}" y="${-h / 2 + 0.5}" width="${w - 1}" height="${h - 1}" rx="1.5" fill="${fill}" stroke="${stroke}" stroke-width="1"/>` +
    `<rect x="${-w / 2 + 3}" y="${-h / 2 + 3.5}" width="${w - 6}" height="${h - 7}" fill="${stroke}"/>` +
    `<path d="M${-w / 2 + 3.5},${-h / 2 + 4}H${w / 2 - 3.5}L1,0L${w / 2 - 3.5},${h / 2 - 4}H${-w / 2 + 3.5}L-1,0Z" fill="${fill}" stroke="${highlight}" stroke-width="0.8" stroke-linejoin="round"/></g>`;
}

// ─── Arrowhead ────────────────────────────────────────────────────────────────

function renderArrowhead(d: LayoutDevice, scaleFactor: number): string {
  const w = Math.round(12 * scaleFactor);
  const h = Math.round(14 * scaleFactor);
  const x = d.cx;
  const y = d.cy;
  // Upward-pointing
  const pts = `${x.toFixed(1)},${(y - h / 2).toFixed(1)} ${(x + w / 2).toFixed(1)},${(y + h / 2).toFixed(1)} ${(x - w / 2).toFixed(1)},${(y + h / 2).toFixed(1)}`;
  return `<polygon points="${pts}" fill="#8B5A2B" stroke="#5C3A1A" stroke-width="1"/>`;
}

// ─── Letter device (V, C, R, O, M) ───────────────────────────────────────────

const LETTER_MAP: Record<string, string> = {
  vd: 'V',
  cd: 'C',
  rd: 'R',
  od: 'O',
  md: 'M',
};

function renderLetterDevice(d: LayoutDevice, ribbonH: number, scaleFactor: number): string {
  const letter = LETTER_MAP[d.typeCode] ?? d.typeCode.toUpperCase();
  const fontSize = Math.round(ribbonH * 0.65);
  const { fill, stroke } = matColor(undefined, d.typeCode === 'md' ? 'b' : 'g');
  return `<text x="${d.cx.toFixed(2)}" y="${(d.cy + fontSize * 0.35).toFixed(2)}" font-family="serif" font-size="${fontSize}" font-weight="bold" fill="${fill}" stroke="${stroke}" stroke-width="0.5" text-anchor="middle">${escapeXml(letter)}</text>`;
}

// ─── Numeral device ───────────────────────────────────────────────────────────

function renderNumeral(d: LayoutDevice, ribbonH: number, scaleFactor: number): string {
  const n = d.param ?? String(d.count ?? '?');
  const fontSize = Math.round(ribbonH * 0.7);
  const { fill, stroke } = matColor(undefined, 'b');
  return `<text x="${d.cx.toFixed(2)}" y="${(d.cy + fontSize * 0.35).toFixed(2)}" font-family="sans-serif" font-size="${fontSize}" font-weight="bold" fill="${fill}" stroke="${stroke}" stroke-width="0.5" text-anchor="middle">${escapeXml(n)}</text>`;
}

// ─── Numbered disk ────────────────────────────────────────────────────────────

function renderDisk(d: LayoutDevice, scaleFactor: number): string {
  const { fill, stroke, highlight } = matColor(undefined, 'b');
  const label = d.param ?? String(d.count ?? '?');
  const r = (DISK_D * scaleFactor) / 2;
  const fontSize = r * (label.length > 2 ? 0.8 : 1.05);
  return `<circle cx="${d.cx.toFixed(2)}" cy="${d.cy.toFixed(2)}" r="${(r * 0.95).toFixed(2)}" fill="${stroke}" stroke="${fill}" stroke-width="${(r * 0.1).toFixed(2)}"/>` +
    `<text x="${d.cx.toFixed(2)}" y="${(d.cy + fontSize * 0.36).toFixed(2)}" font-family="sans-serif" font-size="${fontSize.toFixed(2)}" font-weight="bold" fill="${highlight}" text-anchor="middle">${escapeXml(label)}</text>`;
}

// ─── Good Conduct clasp ───────────────────────────────────────────────────────

/** One bar, with a loop for each period of service */
function renderKnotClasp(d: LayoutDevice, scaleFactor: number): string {
  const { fill, stroke, highlight } = matColor(d.material, 'b');
  const w = CLASP_W, h = CLASP_H;
  const bar = `M${-w / 2 + 3},${-h / 2 + 1.5}H${w / 2 - 3}L${w / 2 - 0.5},0L${w / 2 - 3},${h / 2 - 1.5}H${-w / 2 + 3}L${-w / 2 + 0.5},0Z`;
  const loops = d.count ?? 1;
  const loop = (i: number) => {
    const x = Number((((i + 1) / (loops + 1) - 0.5) * w).toFixed(2));
    const strand = `M${x - 2.5},${-h / 2 + 1.8}Q${x + 3},-1 ${x - 1},1.5Q${x - 1.5},3.5 ${x + 2.5},${h / 2 - 1.8}`;
    return `<path d="${strand}" fill="none" stroke="${stroke}" stroke-width="3.6" stroke-linecap="round"/>` +
      `<path d="${strand}" fill="none" stroke="${highlight}" stroke-width="1.8" stroke-linecap="round"/>`;
  };
  return `<g transform="translate(${d.cx.toFixed(2)} ${d.cy.toFixed(2)}) scale(${scaleFactor.toFixed(4)})">` +
    `<path d="${bar}" fill="${fill}" stroke="${stroke}" stroke-width="1" stroke-linejoin="round"/>` +
    `<path d="M${-w / 2 + 3},0H${w / 2 - 3}" stroke="${stroke}" stroke-width="0.8"/>` +
    Array.from({ length: loops }, (_, i) => loop(i)).join('') + '</g>';
}

// ─── Clasp device ─────────────────────────────────────────────────────────────

function renderClasp(d: LayoutDevice, ribbonW: number, ribbonH: number, scaleFactor: number): string {
  const label = d.param ?? '';
  const { fill, stroke } = matColor(d.material, 'g');
  const h = Math.round(ribbonH * 0.6);
  const w = Math.round(ribbonW * 0.75);
  const x = d.cx - w / 2;
  const y = d.cy - h / 2;
  // Long text shrinks to fit the plate
  const fontSize = Number(Math.min(Math.round(h * 0.55), (w * 0.95) / (label.length * 0.7)).toFixed(2));
  return [
    `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w}" height="${h}" rx="2" fill="${fill}" stroke="${stroke}" stroke-width="1"/>`,
    `<text x="${d.cx.toFixed(1)}" y="${(d.cy + fontSize * 0.3).toFixed(1)}" font-family="sans-serif" font-size="${fontSize}" fill="#000000" text-anchor="middle">${escapeXml(label)}</text>`,
  ].join('');
}

// ─── Rosette ──────────────────────────────────────────────────────────────────

function renderRosette(d: LayoutDevice, scaleFactor: number): string {
  const r = Math.round(10 * scaleFactor);
  const { fill, stroke } = matColor(d.material, 'g');
  const innerR = Math.round(r * 0.5);
  return [
    `<circle cx="${d.cx.toFixed(1)}" cy="${d.cy.toFixed(1)}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="1"/>`,
    `<circle cx="${d.cx.toFixed(1)}" cy="${d.cy.toFixed(1)}" r="${innerR}" fill="${stroke}" stroke="${stroke}" stroke-width="0.5"/>`,
  ].join('');
}

// ─── Devices that collections add ─────────────────────────────────────────────

function renderShape(d: LayoutDevice, shape: LoadedDevice, scaleFactor: number): string {
  const [w, h] = shape.box;
  const scale = (shape.height * 96 * scaleFactor) / h;
  const material = shape.materials.find(m => m === d.material) ?? shape.materials[0];
  const { fill, stroke } = matColor(material, 'b');
  const paths = shape.layers.map(layer =>
    layer.fill
      ? `<path d="${layer.path}" fill="${resolveStripeColor(layer.fill)}"/>`
      : `<path d="${layer.path}" fill="${fill}" stroke="${stroke}" stroke-width="${(scaleFactor / scale).toFixed(3)}" stroke-linejoin="round"/>`);
  return `<g transform="translate(${d.cx.toFixed(2)} ${d.cy.toFixed(2)}) scale(${scale.toFixed(5)}) translate(${-w / 2} ${-h / 2})">${paths.join('')}</g>`;
}

// ─── Frame ────────────────────────────────────────────────────────────────────

export function renderFrame(
  x: number,
  y: number,
  w: number,
  h: number,
  style: 'gold' | 'silver',
  band: number,
): string {
  const color = style === 'gold' ? '#C5A028' : '#A8A9AD';
  // Inset by half the stroke so the frame stays inside its own box
  return `<rect x="${x + band / 2}" y="${y + band / 2}" width="${w - band}" height="${h - band}" fill="none" stroke="${color}" stroke-width="${band}"/>`;
}

// ─── Dispatch ─────────────────────────────────────────────────────────────────

export function renderDevice(
  d: LayoutDevice,
  ribbonW: number,
  ribbonH: number,
  rackScale: number,
): string {
  // Crowded ribbons shrink their devices
  const size = d.size ?? 1;
  const scaleFactor = rackScale * size;
  ribbonW *= size;
  ribbonH *= size;

  if (d.shape) return renderShape(d, d.shape, scaleFactor);

  switch (d.typeCode) {
    // Personal award stars — type code 'st', material g/s (SPEC.md §5.2)
    case 'st':
      return renderStar(d, STAR_PERSONAL_D * scaleFactor, d.material ?? 'g');

    // Campaign/service stars — type code 'stc', material b/s (SPEC.md §5.2)
    case 'stc':
      return renderStar(d, STAR_CAMPAIGN_D * scaleFactor, d.material ?? 'b');

    // Oak leaf clusters — type code 'olc', material b/s (SPEC.md §5.2)
    case 'olc':
      return drawOakLeafCluster(d.cx, d.cy, OLC_SIZE * scaleFactor, matColor(d.material, 'b'));

    // Hourglass — type code 'hg', material b/s/g (SPEC.md §5.2)
    case 'hg':
      return renderHourglass(d, scaleFactor);

    // Arrowhead
    case 'arr':
      return renderArrowhead(d, scaleFactor);

    // Letter devices
    case 'vd':
    case 'cd':
    case 'rd':
    case 'od':
    case 'md':
      return renderLetterDevice(d, ribbonH, scaleFactor);

    // Numeral
    case 'num':
      return renderNumeral(d, ribbonH, scaleFactor);

    // Good Conduct clasp — type code 'knt', material b (SPEC.md §5.2)
    case 'knt':
      return renderKnotClasp(d, scaleFactor);

    // Numbered disk
    case 'dsk':
      return renderDisk(d, scaleFactor);

    // Named clasp
    case 'clsp':
      return renderClasp(d, ribbonW, ribbonH, scaleFactor);

    // Rosette
    case 'ros':
      return renderRosette(d, scaleFactor);

    // MID oak leaf
    case 'mid':
      return drawOakLeaf(d.cx, d.cy, OLC_SIZE * 0.8 * scaleFactor, matColor('s', 's'));

    // MBR (mention in despatches bars)
    case 'mbr': {
      const n = d.count ?? 1;
      const bw = Math.round(ribbonW * 0.4);
      const bh = Math.round(ribbonH * 0.25);
      return Array.from({ length: n }, (_, i) =>
        `<rect x="${(d.cx - bw / 2).toFixed(1)}" y="${(d.cy - bh / 2 + i * (bh + 2)).toFixed(1)}" width="${bw}" height="${bh}" fill="#C5A028" stroke="#8B6914" stroke-width="0.5"/>`
      ).join('');
    }

    default:
      // SPEC.md §5.2 — unknown device type codes are skipped with a warning
      warn('UNKNOWN_DECORATION', `Unknown device type code "${d.typeCode}" — skipping.`);
      return '';
  }
}
