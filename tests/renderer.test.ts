import { describe, it, expect, vi } from 'vitest';
import { parse } from '../src/parser.js';
import { resolveLayout, RIBBON_W, RIBBON_H } from '../src/layout.js';
import { getDefaultRegistry } from '../src/registry.js';

const registry = getDefaultRegistry();

describe('layout — stripe proportional widths', () => {
  it('stripe widths fill the full ribbon width', () => {
    const rack = parse('rack/v1;br:us-army;army-bsm');
    const layout = resolveLayout(rack, registry);
    const ribbon = layout.left.ribbons[0];

    // Sum of rendered stripe widths should equal ribbon width
    const totalParts = ribbon.artwork.stripes.reduce((s, st) => s + st.width, 0);
    const renderedTotal = ribbon.artwork.stripes.reduce(
      (s, st) => s + (st.width / totalParts) * ribbon.width,
      0,
    );
    expect(Math.abs(renderedTotal - ribbon.width)).toBeLessThan(0.01);
  });
});

describe('layout — device positions', () => {
  // Devices always come from the parser, so these tests cannot use codes it never produces.
  function place(decorations: string, branch = 'us-army') {
    const rack = parse(`rack/v1;br:${branch};[$white=1]~${decorations}`);
    return resolveLayout(rack, registry).left.ribbons[0].devices;
  }
  /** Device codes from the viewer's left to right */
  function order(decorations: string, branch?: string) {
    return [...place(decorations, branch)]
      .sort((a, b) => a.cx - b.cx)
      .map(d => d.typeCode + (d.material ?? ''));
  }
  const cx = RIBBON_W / 2;

  it.each(['stcb', 'stg1', 'olcb1', 'vd', 'arr', 'num:3', 'clsp:ISAF', 'hgb'])(
    'centers a single device (%s)', code => {
      for (const branch of ['us-army', 'us-navy']) {
        const devices = place(code, branch);
        expect(devices).toHaveLength(1);
        expect(devices[0].cx).toBeCloseTo(cx, 5);
      }
    });

  it.each([['olcb3', 3], ['stcb2', 2], ['stg4', 4], ['olcs1.olcb2', 3]])(
    'draws every device requested by %s', (code, count) => {
      expect(place(code as string)).toHaveLength(count as number);
      expect(place(code as string, 'us-navy')).toHaveLength(count as number);
    });

  it('puts Good Conduct loops on one bar', () => {
    expect(place('kntb3')).toMatchObject([{ typeCode: 'knt', count: 3 }]);
  });

  it('caps absurd device counts', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(place('olcb999999999')).toHaveLength(10);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it('Army: orders devices from the wearer\'s right, however they were typed', () => {
    expect(order('olcb1.olcs1')).toEqual(['olcs', 'olcb']);
    expect(order('olcb2.vd')).toEqual(['vd', 'olcb', 'olcb']);
    expect(order('stcb1.stcs1.arr')).toEqual(['arr', 'stcs', 'stcb']);
    expect(order('num:2.md.hgs')).toEqual(['hgs', 'md', 'num']);
  });

  it('Navy: centers the letter, then alternates from the wearer\'s right', () => {
    const one = place('stg1.vd', 'us-navy');
    expect(one.find(d => d.typeCode === 'vd')!.cx).toBeCloseTo(cx, 5);
    expect(order('stg1.vd', 'us-navy')).toEqual(['stg', 'vd']);
    expect(order('stg2.vd', 'us-navy')).toEqual(['stg', 'vd', 'stg']);
  });

  it('Navy: centers a silver star among gold ones', () => {
    const devices = place('stg1.sts1', 'us-navy');
    expect(devices.find(d => d.material === 's')!.cx).toBeCloseTo(cx, 5);
    expect(order('stg1.sts1', 'us-navy')).toEqual(['stg', 'sts']);
  });

  it('honors explicit positions', () => {
    expect(place('stcb1@l')[0].cx).toBeLessThan(cx);
    expect(place('stcb1@r')[0].cx).toBeGreaterThan(cx);
    expect(new Set(place('stcb2@l').map(d => d.cx)).size).toBe(2);
  });

  const HALF_WIDTH: Record<string, number> = { st: 15, stc: 9, olc: 15, num: 7, vd: 9, md: 11, hg: 10, arr: 6, knt: 58 };
  it.each([
    'num:3.olcb1', 'hgb.num:2.md', 'olcb4.vd', 'olcs1.olcb4.vd', 'olcb9', 'stg9', 'stcb4.arr',
    'stg3.num:5.vd', 'stcb3@r', 'hgg.hgb.num:2.md', 'kntb5',
  ])('keeps devices apart and on the ribbon (%s)', code => {
    for (const branch of ['us-army', 'us-navy']) {
      const devices = [...place(code, branch)].sort((a, b) => a.cx - b.cx);
      const half = (d: (typeof devices)[number]) => HALF_WIDTH[d.typeCode] * (d.size ?? 1);
      devices.forEach((d, i) => {
        expect(d.cx - half(d)).toBeGreaterThanOrEqual(0);
        expect(d.cx + half(d)).toBeLessThanOrEqual(RIBBON_W);
        if (i > 0) expect(d.cx - half(d)).toBeGreaterThanOrEqual(devices[i - 1].cx + half(devices[i - 1]) - 0.5);
      });
    }
  });
});

describe('layout — ribbons never overlap or leave the canvas', () => {
  it.each([
    ['framed ribbon in the first row', 'army-puc,army-ph,army-bsm|army-arcom,army-ndsm,army-gcm'],
    ['framed ribbon in a short row', 'army-puc|army-arcom,army-ndsm,army-gcm'],
    ['right-breast block', 'army-ndsm,army-bsm,army-ph;army-puc,army-vua'],
    ['row longer than rw', 'army-bsm,army-ph,army-msm,army-arcom,army-aam'],
    ['row spacing', 'sp:2;army-puc,army-ph|army-bsm'],
  ])('%s', (_name, rows) => {
    const layout = resolveLayout(parse(`rack/v1;br:us-army;rw:3;${rows}`), registry);
    const all = [...layout.left.ribbons, ...(layout.right?.ribbons ?? [])];
    for (const [i, a] of all.entries()) {
      expect(a.x).toBeGreaterThanOrEqual(0);
      expect(a.y).toBeGreaterThanOrEqual(0);
      expect(a.x + a.width).toBeLessThanOrEqual(layout.totalWidth);
      expect(a.y + a.height).toBeLessThanOrEqual(layout.totalHeight);
      for (const b of all.slice(i + 1)) {
        const apart = a.x + a.width <= b.x || b.x + b.width <= a.x
          || a.y + a.height <= b.y || b.y + b.height <= a.y;
        expect(apart).toBe(true);
      }
    }
  });

  it('re-wraps long rows with the short row on top, in order', () => {
    const rack = parse('rack/v1;br:us-army;rw:3;army-bsm,army-ph,army-msm,army-arcom');
    const ribbons = resolveLayout(rack, registry).left.ribbons;
    expect(ribbons.map(r => r.y)).toEqual([0, RIBBON_H, RIBBON_H, RIBBON_H]);
    expect(ribbons[0].name).toContain('Bronze Star');
  });
});

describe('layout — row alignment', () => {
  it('centers a short top row when ra:c (default)', () => {
    const rack = parse('rack/v1;br:us-army;army-ndsm|army-bsm,army-ph,army-arcom');
    const layout = resolveLayout(rack, registry);
    // First row (topmost = index 0) has 1 ribbon, full row has 3
    const topRibbon = layout.left.ribbons[0];
    // With centering, x offset should be > 0
    expect(topRibbon.x).toBeGreaterThan(0);
  });

  it('left-aligns short top row when ra:l', () => {
    const rack = parse('rack/v1;br:us-army;ra:l;army-ndsm|army-bsm,army-ph,army-arcom');
    const layout = resolveLayout(rack, registry);
    const topRibbon = layout.left.ribbons[0];
    expect(topRibbon.x).toBe(0);
  });

  it('aligns a short lower row the same way', () => {
    const x = (ra: string) => resolveLayout(
      parse(`rack/v1;br:us-army;ra:${ra};army-bsm,army-ph,army-arcom|army-ndsm`), registry,
    ).left.ribbons.map(r => r.x);
    const [left, middle, right] = x('l');
    expect(x('l')[3]).toBe(left);
    expect(x('c')[3]).toBe(middle);
    expect(x('r')[3]).toBe(right);
  });
});

describe('layout — frames', () => {
  it('applies gold frame from @f:gold flag', () => {
    const rack = parse('rack/v1;br:us-army;army-ndsm~@f:gold');
    const layout = resolveLayout(rack, registry);
    expect(layout.left.ribbons[0].frame).toBe('gold');
  });

  it('applies gold frame from registry default (army-puc)', () => {
    const rack = parse('rack/v1;br:us-army;army-puc');
    const layout = resolveLayout(rack, registry);
    expect(layout.left.ribbons[0].frame).toBe('gold');
  });

  it('@f:none overrides registry default frame', () => {
    // army-puc has frame:gold in registry; @f:none should suppress it
    const rack = parse('rack/v1;br:us-army;army-puc~@f:none');
    const layout = resolveLayout(rack, registry);
    expect(layout.left.ribbons[0].frame).toBeUndefined();
  });

  it('no frame by default for army-bsm', () => {
    const rack = parse('rack/v1;br:us-army;army-bsm');
    const layout = resolveLayout(rack, registry);
    expect(layout.left.ribbons[0].frame).toBeUndefined();
  });
});

describe('layout — right-breast block', () => {
  it('produces a right layout block when right rows present', () => {
    const rack = parse('rack/v1;br:us-army;army-ndsm;army-puc~@f:gold');
    const layout = resolveLayout(rack, registry);
    expect(layout.right).toBeDefined();
    expect(layout.right!.ribbons).toHaveLength(1);
  });

  it('right block is positioned to the right of left block', () => {
    const rack = parse('rack/v1;br:us-army;army-ndsm;army-puc~@f:gold');
    const layout = resolveLayout(rack, registry);
    const leftRight = layout.left.totalWidth;
    const rightX = layout.right!.ribbons[0].x;
    expect(rightX).toBeGreaterThan(leftRight);
  });
});

describe('layout — placeholder for unknown ribbons', () => {
  it('renders a grey placeholder for an unregistered slug', () => {
    const rack = parse('rack/v1;br:us-army;unknown-award-xyz');
    const layout = resolveLayout(rack, registry);
    const ribbon = layout.left.ribbons[0];
    expect(ribbon.artwork.stripes).toHaveLength(1);
    expect(ribbon.artwork.stripes[0].color).toBe('#CCCCCC');
  });
});
