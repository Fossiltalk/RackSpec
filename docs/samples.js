/** Racks to start from, shown on the preview page and in the Designer. */
export const EXAMPLES = [
  {
    name: '3-ribbon service rack (Army)',
    spec: 'rack/v1;br:us-army;ut:service;rw:3;army-bsm,army-ph,army-arcom|army-ndsm,army-gwots,army-asr',
  },
  {
    name: 'With devices',
    spec: 'rack/v1;br:us-army;ut:service;rw:3;army-bsm~olcb1,army-ph~olcb1,army-arcom|army-gcm~knt1,army-ndsm,army-gwots',
  },
  {
    name: 'Short top row (centered)',
    spec: 'rack/v1;br:us-army;ut:service;rw:3;ra:c;army-bsm|army-ph,army-arcom,army-gcm|army-ndsm,army-gwots,army-asr',
  },
  {
    name: 'Unit citation with frame',
    spec: 'rack/v1;br:us-army;ut:service;rw:3;army-bsm,army-ph,army-arcom|army-gcm,army-ndsm,army-gwots;army-puc',
  },
  {
    name: 'Henry',
    spec: 'rack/v1;br:us-army;ut:service;rw:3;army-msm|army-arcom~olcb1,army-aam,army-gcm~kntb3|army-arcam~olcb1,army-ndsm,army-afrm~hgb|army-ncopdr~num:3,army-asr,army-osr|in-long-service~dsk:30',
  },
];

/** Racks of real people. `id` ties each one to its card on the preview page. */
export const REFERENCE_RACKS = [
  {
    id: 'mcchrystal',
    name: 'GEN Stanley A. McChrystal (Army, 2010)',
    spec: 'rack/v1;br:us-army;ut:service;rw:4;defense-distinguished-service~olcb1,army-dsm,defense-superior-service~olcb1,army-lom~olcb2|army-bsm~vd,defense-meritorious-service,army-msm~olcb3,army-arcom~vd.olcb1|army-aam,national-defense-service~stcb1,armed-forces-expeditionary,army-swasm~stcb2|afghanistan-campaign,iraq-campaign~stcb1,gwot-expeditionary,gwot-service|korea-defense-service,humanitarian-service,army-asr,army-osr',
  },
  {
    id: 'marcinko',
    name: 'CAPT Richard Marcinko (Navy, c. 1992)',
    spec: 'rack/v1;br:us-navy;ut:service;rw:3;silver-star,navy-lom,navy-bsm~vd|navy-commendation~vd,rvn-cross-gallantry,defense-meritorious-service|navy-puc~stcb1,navy-gcm~stcb1,national-defense-service|armed-forces-expeditionary,vietnam-service~stcb4,rvn-campaign',
  },
];
