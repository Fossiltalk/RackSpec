import { describe, it, expect } from 'vitest';
import { ALL_RIBBONS, renderSpec } from '../src/index.js';

/**
 * Whole racks compared with approved SVG files in tests/gallery/.
 * After an intended visual change, run `npx vitest run -u` and look at the changed files.
 */
const GALLERY: Record<string, string> = {
  'army-devices': 'rack/v1;br:us-army;rw:3;army-bsm~olcb3,army-ph~olcb1.olcs1,army-arcom~olcb2.vd|army-am~num:3.olcb1,army-afrm~hgb.num:2.md,army-gcm~kntb3|army-ndsm~stcb2,armed-forces-expeditionary~arr.stcb2,nato-medal~clsp:ISAF',
  'navy-devices': 'rack/v1;br:us-navy;rw:3;navy-bsm~vd,navy-commendation~stg1.vd,navy-achievement~stg2.vd|navy-lom~stg1.sts1,navy-am~stg1.num:3,vietnam-service~stcb4',
  'frames': 'rack/v1;br:us-army;rw:3;army-puc,army-ph,army-bsm|army-arcom,army-ndsm,army-gcm',
  'right-breast': 'rack/v1;br:us-army;rw:3;army-msm|army-bsm,army-ph,army-arcom;army-puc,army-vua,army-muc',
  'wrapped-row': 'rack/v1;br:us-army;rw:3;army-bsm,army-ph,army-msm,army-arcom,army-aam',
  'flat': 'rack/v1;br:us-army;tx:flat;army-bsm,army-ph,army-ndsm',
};

/** Every ribbon with its own artwork, so that no design can change without a visible diff */
const EVERY_RIBBON = 'rack/v1;br:us-army;rw:4;tx:flat;' +
  ALL_RIBBONS.filter(r => !r.aliasOf).map(r => r.id).join(',').replace(/((?:[^,]+,){3}[^,]+),/g, '$1|');

describe('gallery', () => {
  it('every ribbon', async () => {
    await expect(renderSpec(EVERY_RIBBON)).toMatchFileSnapshot('./gallery/every-ribbon.svg');
  });

  it.each(Object.entries(GALLERY))('%s', async (name, spec) => {
    await expect(renderSpec(spec)).toMatchFileSnapshot(`./gallery/${name}.svg`);
  });
});
