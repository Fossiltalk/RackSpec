/**
 * Oak leaf artwork. The cluster is "a bronze or silver twig of four oak leaves with three
 * acorns on the stem" (32 CFR 578.61), worn with the stem to the wearer's right, which is the
 * viewer's left.
 *
 * Everything is drawn once around 0,0 and then scaled into place.
 */

interface Metal {
  fill: string;
  stroke: string;
  highlight: string;
}

/** Width of the drawing below, outline included */
const CLUSTER_WIDTH = 30;

/**
 * The lobes along one side of a leaf that runs from x=0 to x=1, as Bézier curves:
 * two control points, then the notch where the lobe ends.
 */
const LOBES = [
  [[0.06, 0.27], [0.30, 0.33], [0.30, 0.10]],
  [[0.30, 0.42], [0.60, 0.44], [0.56, 0.11]],
  [[0.58, 0.38], [0.84, 0.36], [0.80, 0.10]],
];
const LEAF_START = [0, 0.03];

const n = (value: number) => String(Number(value.toFixed(2)));

function drawLeaf(x: number, y: number, degrees: number, length: number, { fill, stroke }: Metal): string {
  const angle = (degrees * Math.PI) / 180;
  const at = ([along, across]: number[]) =>
    `${n(x + length * (along * Math.cos(angle) - across * Math.sin(angle)))},` +
    `${n(y + length * (along * Math.sin(angle) + across * Math.cos(angle)))}`;
  const mirror = ([along, across]: number[]) => [along, -across];
  const curve = (points: number[][]) => `C${points.map(at).join(' ')}`;

  const back = LOBES.map(([control1, control2], i) =>
    curve([control2, control1, i === 0 ? LEAF_START : LOBES[i - 1][2]].map(mirror))).reverse();
  const outline = [
    `M${at(LEAF_START)}`,
    ...LOBES.map(curve),
    curve([[1.07, 0.2], [1.07, -0.2], mirror(LOBES[LOBES.length - 1][2])]), // tip
    ...back,
    'Z',
  ].join('');
  return `<path d="${outline}" fill="${fill}" stroke="${stroke}" stroke-width="0.7" stroke-linejoin="round"/>` +
    `<path d="M${at([0.02, 0])}L${at([0.86, 0])}" fill="none" stroke="${stroke}" stroke-width="0.6"/>`;
}

function drawAcorn(x: number, y: number, degrees: number, { stroke, highlight }: Metal): string {
  return `<g transform="translate(${x} ${y}) rotate(${degrees})">` +
    `<ellipse cx="1.2" cy="0" rx="2.1" ry="1.5" fill="${highlight}" stroke="${stroke}" stroke-width="0.6"/>` +
    `<path d="M-0.6,-1.9A1.9,1.9 0 0 0 -0.6,1.9Z" fill="${stroke}"/></g>`;
}

const place = (cx: number, cy: number, scale: number, drawing: string) =>
  `<g transform="translate(${n(cx)} ${n(cy)}) scale(${scale.toFixed(4)})">${drawing}</g>`;

/** An oak leaf cluster centered on cx,cy */
export function drawOakLeafCluster(cx: number, cy: number, width: number, metal: Metal): string {
  return place(cx, cy, width / CLUSTER_WIDTH, [
    `<path d="M-14.25,2.4Q-10,1.4 -5,0.2" fill="none" stroke="${metal.stroke}" stroke-width="1.5" stroke-linecap="round"/>`,
    // Three leaves show from behind the largest one
    drawLeaf(-6, -0.4, -34, 14.5, metal),
    drawLeaf(-6, 0.6, 38, 13.5, metal),
    drawLeaf(-3, -1, -17, 17, metal),
    drawLeaf(-7, 0, 5, 21.5, metal),
    drawAcorn(-11.2, -2.2, 235, metal),
    drawAcorn(-7.9, -3, 255, metal),
    drawAcorn(-8.6, 3.6, 130, metal),
  ].join(''));
}

/** A single oak leaf centered on cx,cy, with its stem to the viewer's left */
export function drawOakLeaf(cx: number, cy: number, width: number, metal: Metal): string {
  return place(cx, cy, width / CLUSTER_WIDTH, [
    `<path d="M-14.25,0H-10" stroke="${metal.stroke}" stroke-width="1.5" stroke-linecap="round"/>`,
    drawLeaf(-10.5, 0, 0, 24.6, metal),
  ].join(''));
}
