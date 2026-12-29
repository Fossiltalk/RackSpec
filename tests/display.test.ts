import { describe, it, expect } from 'vitest';
import { renderSpec } from '../src/index.js';

const NINE = 'army-bsm,army-ph,army-msm|army-arcom,army-aam,army-gcm|army-ndsm,army-gwots,army-asr';

function draw(header: string, rows: string) {
  const warnings: string[] = [];
  const svg = renderSpec(`rack/v1;br:us-army;${header}${rows}`, { onWarning: w => warnings.push(w) });
  return { svg, warnings };
}

describe('display mode', () => {
  it('top3 draws only the first three main ribbons, in one row', () => {
    expect(draw('dm:top3;', NINE)).toEqual(draw('', 'army-bsm,army-ph,army-msm'));
  });

  it('top3 fills its row from the rows below', () => {
    expect(draw('dm:top3;', 'army-bsm|army-ph,army-msm,army-arcom')).toEqual(draw('', 'army-bsm,army-ph,army-msm'));
  });

  it('top3 ignores a long row that it does not draw in full', () => {
    expect(draw('dm:top3;', 'army-bsm,army-ph,army-msm,army-arcom').warnings).toEqual([]);
  });

  it('top3 keeps a rack of fewer than three, and the right breast', () => {
    expect(draw('dm:top3;', 'army-msm;army-puc')).toEqual(draw('', 'army-msm;army-puc'));
  });

  it('fav9 draws every ribbon and warns only above nine', () => {
    expect(draw('dm:fav9;', NINE)).toEqual(draw('', NINE));
    const ten = `army-lom|${NINE}`;
    expect(draw('dm:fav9;', ten)).toEqual({
      svg: draw('', ten).svg,
      warnings: ['dm:fav9 allows up to 9 ribbons, and this rack has 10.'],
    });
  });

  it.each(['mini', 'mini-full'])('%s draws ribbon bars and says so', mode => {
    const { svg, warnings } = draw(`dm:${mode};`, NINE);
    expect(svg).toBe(draw('', NINE).svg);
    expect(warnings).toEqual([expect.stringContaining('cannot be drawn yet')]);
  });
});

describe('uniform', () => {
  it.each(['service', 'dress', 'parade', 'digital'])('%s gives no warning', ut => {
    expect(draw(`ut:${ut};`, NINE).warnings).toEqual([]);
  });

  it('mess warns about ribbon bars, unless miniature medals are asked for', () => {
    expect(draw('ut:mess;', NINE).warnings).toEqual([expect.stringContaining('take miniature medals')]);
    expect(draw('ut:mess;dm:mini;', NINE).warnings).toEqual([expect.stringContaining('cannot be drawn yet')]);
  });

  it('working warns that ribbons are not worn', () => {
    expect(draw('ut:working;', NINE).warnings).toEqual([expect.stringContaining('not worn on working')]);
  });
});
