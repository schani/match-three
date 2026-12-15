export const asset = (path) => globalThis.faultAssets?.[path] ?? path

// The standalone build packs the same regions into smaller textures.
export const grain = globalThis.faultAssets?.grain ?? [150, 156, 162, 133]
export const faces = globalThis.faultAssets?.faces ?? [
  [[801, 588], [210, 713], [685, 1078], [89, 1197]],
  [[326, 585], [89, 712], [687, 710], [447, 833]],
  [[446, 592], [327, 714], [686, 837], [805, 1081]],
  [[207, 586], [564, 712], [810, 834], [446, 1199]],
  [[90, 587], [566, 586], [445, 715], [569, 834]],
]

export const gains = {
  dirge: 0.24,
  grind: 0.44,
  land: 0.53,
  fracture: 0.61,
  scree: 0.24,
  drum: 0.69,
  rupture: 0.46,
  horn: 0.7,
}
