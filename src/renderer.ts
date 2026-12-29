import type { RackSpec, RenderOptions, RibbonArtwork } from './types.js';
import { type RackLayout, type LayoutBlock, type LayoutRibbon, FRAME_BAND } from './layout.js';
import { resolveLayout } from './layout.js';
import { addCollections, getDefaultRegistry, mergeRegistry } from './registry.js';
import { loadCollection } from './collections.js';
import { warn, withWarnings } from './warnings.js';
import { ARRANGE_BY_DEFAULT, arrangeWith, warnGroupLimits, warnOutOfOrder } from './arrange.js';
import { drawArtwork } from './artwork.js';
import { renderDevice, renderFrame } from './devices.js';
import { escapeXml } from './escape.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

// ─── Main renderer ────────────────────────────────────────────────────────────

export function renderLayout(rack: RackSpec, options: RenderOptions = {}): string {
  const scale = options.scale ?? 96;
  const scaleFactor = scale / 96;

  let registry = getDefaultRegistry();
  if (options.collections && options.collections.length > 0) {
    registry = addCollections(registry, options.collections);
  }
  if (options.registry && options.registry.length > 0) {
    registry = mergeRegistry(registry, options.registry);
  }

  return withWarnings(options.onWarning, () => {
    for (const { id, unknown } of (options.collections ?? []).map(loadCollection)) {
      for (const message of unknown) warn('UNKNOWN_COLLECTION_PART', `Collection "${id}": ${message}`);
    }
    let drawn = rack;
    if (options.arrange ?? ARRANGE_BY_DEFAULT) drawn = arrangeWith(rack, registry);
    else warnOutOfOrder(rack, registry);
    warnGroupLimits(rack, registry);
    return emitSVG(resolveLayout(drawn, registry, scale), scaleFactor, rack.header.tx === 'grille');
  });
}

// ─── SVG emitter ──────────────────────────────────────────────────────────────

function emitSVG(layout: RackLayout, scaleFactor: number, texture: boolean): string {
  const pad = Math.round(4 * scaleFactor);
  const totalW = layout.totalWidth + pad * 2;
  const totalH = layout.totalHeight + pad * 2;

  // Ribbon coordinates from the layout already include the right block's offset
  const blocks = [layout.left, layout.right]
    .filter((b): b is LayoutBlock => b !== undefined)
    .map(b => b.ribbons.map(r => emitRibbon(r, pad, pad, scaleFactor, texture)).join('\n'));

  return [
    `<svg xmlns="${SVG_NS}" viewBox="0 0 ${totalW} ${totalH}" width="${totalW}" height="${totalH}" role="img">`,
    ...blocks,
    '</svg>',
  ].join('\n');
}

function emitRibbon(r: LayoutRibbon, offsetX: number, offsetY: number, scaleFactor: number, texture: boolean): string {
  const x = r.x + offsetX;
  const y = r.y + offsetY;
  const parts: string[] = [];

  const label = r.name ? ` aria-label="${escapeXml(r.name)}"` : '';
  parts.push(`<g${label}>`);

  // Stripes fill the area inside the frame, if there is one
  const band = r.frame ? FRAME_BAND * scaleFactor : 0;
  parts.push(emitStripes(x + band, y + band, r.width - band * 2, r.height - band * 2, r.artwork, scaleFactor, texture));
  if (r.frame) {
    parts.push(renderFrame(x, y, r.width, r.height, r.frame, band));
  }

  // Devices (positioned in ribbon-local space, so add ribbon offset)
  for (const device of r.devices) {
    const svgDevice = renderDevice(
      { ...device, cx: device.cx + x, cy: device.cy + y },
      r.width,
      r.height,
      r.deviceScale,
    );
    if (svgDevice) parts.push(svgDevice);
  }

  parts.push('</g>');
  return parts.join('\n');
}

function emitStripes(
  x: number,
  y: number,
  totalW: number,
  totalH: number,
  artwork: RibbonArtwork,
  scaleFactor: number,
  texture: boolean,
): string {
  const parts = [drawArtwork(artwork, x, y, totalW, totalH)];

  // Woven rib texture: two dashed vertical strokes as wide as the ribbon, which leave
  // alternating light and dark lines. This avoids <pattern>, whose document-wide ID
  // breaks when several racks share a page.
  if (texture) {
    const midX = (x + totalW / 2).toFixed(2);
    const rib = (stroke: string, offset: number) =>
      `<line x1="${midX}" y1="${y}" x2="${midX}" y2="${y + totalH}" stroke="${stroke}" stroke-width="${totalW}" stroke-dasharray="${scaleFactor}" stroke-dashoffset="${offset}"/>`;
    parts.push(rib('rgba(255,255,255,0.22)', 0), rib('rgba(0,0,0,0.18)', scaleFactor));
  }
  // Subtle top/bottom edge
  parts.push(`<line x1="${x.toFixed(2)}" y1="${y}" x2="${(x + totalW).toFixed(2)}" y2="${y}" stroke="rgba(0,0,0,0.30)" stroke-width="0.75"/>`);
  parts.push(`<line x1="${x.toFixed(2)}" y1="${y + totalH}" x2="${(x + totalW).toFixed(2)}" y2="${y + totalH}" stroke="rgba(0,0,0,0.30)" stroke-width="0.75"/>`);

  return parts.join('');
}
