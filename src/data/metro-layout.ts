export type Point = [number, number];
type Marker = [number, number, number, number, ("start" | "end" | "middle")?];
type Diagram = {
  width: number;
  markers: Record<string, Marker>;
  // Additional bends before the named destination on the indicated line.
  bends: Record<string, Point[]>;
  badges: Point[];
};

// Stop coordinates followed by label offsets. The narrow layout has the same
// routes, but different bends so all interchanges fit on a phone.
export const wide: Diagram = {
  width: 1000,
  markers: {
    solitude: [300, 94, -17, -6, "end"],
    dragon_bridge: [216, 178, -22, -3, "end"],
    karthwasten: [114, 280, 15, 6],
    markarth: [90, 355, 27, 29],
    soljunds_sinkhole: [212, 444, 0, 31, "middle"],
    falkreath: [343, 512, 0, 36, "middle"],
    morthal: [380, 178, 37, 25],
    stonehills: [450, 108, -14, -16, "end"],
    dawnstar: [560, 108, 0, -23, "middle"],
    winterhold: [736, 108, 0, -23, "middle"],
    windhelm: [850, 248, 20, 6],
    whiterun: [535, 355, 21, -18],
    pelagia_farm: [535, 410, -17, 6, "end"],
    riverwood: [535, 461, -20, 6, "end"],
    helgen: [535, 512, 0, 36, "middle"],
    rorikstead: [343, 355, 0, -20, "middle"],
    kynesgrove: [850, 322, -16, 6, "end"],
    shors_stone: [889, 409, 13, -6],
    riften: [889, 512, 20, 6],
    ivarstead: [675, 461, 10, 29, "middle"],
    darkwater_crossing: [768, 409, 12, -21, "middle"],
  },
  bends: {
    "1:markarth": [[90, 304]],
    "1:soljunds_sinkhole": [
      [90, 385],
      [149, 444],
    ],
    "1:falkreath": [[275, 444]],
    "2:windhelm": [
      [777, 108],
      [850, 181],
    ],
    "3:whiterun": [[380, 200]],
    "4:windhelm": [
      [679, 355],
      [786, 248],
    ],
    "5:shors_stone": [[889, 361]],
    "6:riften": [
      [660, 512],
      [700, 552],
      [849, 552],
    ],
    "7:darkwater_crossing": [[716, 461]],
  },
  badges: [
    [162, 232],
    [648, 108],
    [421, 241],
    [235, 355],
    [889, 458],
    [433, 512],
    [611, 461],
  ],
};
export const narrow: Diagram = {
  width: 410,
  markers: {
    solitude: [94, 75, -9, -17, "middle"],
    dragon_bridge: [59, 156, 12, -11],
    karthwasten: [34, 247, 13, 4],
    markarth: [34, 336, 10, -22],
    soljunds_sinkhole: [68, 412, -50, 54],
    falkreath: [133, 512, 0, 27, "middle"],
    morthal: [155, 156, 13, 18],
    stonehills: [184, 107, -11, -10, "end"],
    dawnstar: [222, 69, 0, -15, "middle"],
    winterhold: [313, 69, 0, -15, "middle"],
    windhelm: [334, 205, 0, -17, "middle"],
    whiterun: [217, 336, 12, -16],
    pelagia_farm: [217, 384, -13, 0, "end"],
    riverwood: [217, 454, -13, 4, "end"],
    helgen: [217, 512, 0, 25, "middle"],
    rorikstead: [133, 336, 8, -15, "middle"],
    kynesgrove: [334, 275, 12, -7],
    shors_stone: [374, 379, -12, -14, "end"],
    riften: [374, 512, -14, -6, "end"],
    ivarstead: [289, 454, 0, 21, "middle"],
    darkwater_crossing: [317, 394, -10, 11, "end"],
  },
  bends: {
    "1:dragon_bridge": [[59, 110]],
    "1:karthwasten": [
      [59, 200],
      [34, 225],
    ],
    "1:soljunds_sinkhole": [[34, 378]],
    "1:falkreath": [[133, 477]],
    "2:stonehills": [[155, 136]],
    "2:windhelm": [[334, 90]],
    "3:morthal": [
      [135, 116],
      [135, 136],
    ],
    "3:whiterun": [
      [155, 224],
      [217, 286],
    ],
    "4:windhelm": [
      [250, 336],
      [324, 262],
      [324, 215],
    ],
    "5:shors_stone": [
      [334, 309],
      [374, 349],
    ],
    "6:riften": [
      [252, 512],
      [292, 552],
      [334, 552],
    ],
    "7:darkwater_crossing": [[317, 426]],
    "7:shors_stone": [[332, 379]],
  },
  badges: [
    [59, 184],
    [267, 69],
    [155, 203],
    [88, 336],
    [374, 432],
    [174, 512],
    [255, 454],
  ],
};

// Local economies have their own coordinates, independent of their nearest
// travel stop. Each entry holds a wide point followed by a portrait point.
const locals: Record<string, [number, number, number, number]> = {
  hold_haafingar: [365, 68, 128, 45],
  angelines: [252, 65, 69, 52],
  bits_and_pieces: [303, 58, 97, 35],
  solitude_sawmill: [212, 120, 32, 92],
  katlas_farm: [260, 158, 85, 118],
  east_empire_warehouse: [305, 141, 123, 133],
  east_empire: [358, 116, 154, 76],
  imperial_legion: [191, 77, 39, 47],
  thalmor: [133, 112, 18, 69],
  bandits_haafingar: [114, 182, 24, 166],
  hold_hjaalmarch: [461, 184, 194, 163],
  bandits_hjaalmarch: [306, 237, 104, 202],
  hold_pale: [535, 61, 217, 30],
  iron_breaker_mine: [527, 155, 214, 118],
  quicksilver_mine: [607, 71, 254, 40],
  bandits_pale: [592, 206, 240, 194],
  hold_winterhold: [780, 61, 327, 28],
  frozen_hearth: [709, 155, 284, 110],
  college: [697, 61, 286, 38],
  bandits_winterhold: [811, 192, 372, 137],
  hold_eastmarch: [925, 202, 370, 180],
  brandy_mug_farm: [797, 299, 298, 237],
  hlaalu_farm: [901, 291, 359, 246],
  hollyfrost_farm: [950, 266, 391, 243],
  windhelm_docks: [896, 242, 377, 212],
  stormcloaks: [757, 208, 297, 174],
  bandits_eastmarch: [957, 333, 381, 304],
  hold_whiterun: [528, 240, 227, 240],
  belethors: [487, 370, 183, 349],
  warmaidens: [579, 390, 249, 367],
  honningbrew: [610, 430, 270, 400],
  companions: [580, 302, 253, 296],
  battleborn_farm: [650, 305, 281, 266],
  chillfurrow_farm: [655, 395, 283, 351],
  bandits_whiterun: [706, 252, 280, 211],
  cowflop_farm: [299, 307, 104, 301],
  riverwood_mill: [566, 431, 244, 431],
  riverwood_trader: [478, 470, 181, 431],
  hold_falkreath: [288, 495, 94, 495],
  falkreath_lumber_mill: [373, 456, 145, 446],
  corpselight_farm: [397, 558, 167, 555],
  dark_brotherhood: [238, 536, 62, 527],
  bandits_falkreath: [470, 561, 209, 574],
  hold_reach: [56, 276, 21, 209],
  cidhna_mine: [42, 365, 15, 302],
  sanuarach_mine: [179, 266, 68, 259],
  rockwallow_mine: [472, 65, 180, 66],
  bandits_reach: [72, 457, 20, 437],
  forsworn: [190, 390, 89, 377],
  hold_rift: [946, 488, 391, 475],
  blackbriar_meadery: [838, 488, 336, 486],
  snow_shod_farm: [936, 551, 378, 558],
  redbelly_mine: [945, 384, 387, 347],
  thieves_guild: [800, 524, 304, 514],
  bandits_rift: [748, 495, 256, 550],
  khajiit_caravans: [428, 407, 134, 388],
};

for (const [id, [x, y, nx, ny]] of Object.entries(locals)) {
  wide.markers[id] = [x, y, 0, 0];
  narrow.markers[id] = [nx, ny, 0, 0];
}
