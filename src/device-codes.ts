/** What can follow each device code (SPEC.md §5.2). `needsDetail` marks a device that means nothing without it. */
export interface DeviceCode {
  material?: true;
  count?: true;
  text?: true;
  needsDetail?: true;
}

export const DEVICE_CODES = new Map<string, DeviceCode>([
  ['st',   { material: true, count: true }],
  ['stc',  { material: true, count: true }],
  ['olc',  { material: true, count: true }],
  ['hg',   { material: true, count: true }],
  ['knt',  { material: true, count: true }],
  ['vd',   {}],
  ['cd',   {}],
  ['rd',   {}],
  ['od',   {}],
  ['md',   {}],
  ['num',  { count: true, text: true, needsDetail: true }],
  ['dsk',  { count: true, text: true, needsDetail: true }],
  ['arr',  {}],
  ['clsp', { material: true, text: true, needsDetail: true }],
  ['ros',  { material: true, count: true }],
  ['mid',  {}],
  ['mbr',  { count: true }],
]);
