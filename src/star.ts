/** Points of an upright 5-pointed star polygon */
export function starPoints(cx: number, cy: number, r: number): string {
  const inner = r * 0.382; // ratio for a regular 5-pointed star
  const points: string[] = [];
  for (let i = 0; i < 5; i++) {
    const outerAngle = (i * 72 - 90) * (Math.PI / 180);
    const innerAngle = outerAngle + 36 * (Math.PI / 180);
    points.push(`${(cx + r * Math.cos(outerAngle)).toFixed(2)},${(cy + r * Math.sin(outerAngle)).toFixed(2)}`);
    points.push(`${(cx + inner * Math.cos(innerAngle)).toFixed(2)},${(cy + inner * Math.sin(innerAngle)).toFixed(2)}`);
  }
  return points.join(' ');
}
