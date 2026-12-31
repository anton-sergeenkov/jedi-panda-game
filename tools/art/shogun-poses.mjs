// Позы сёгуна: кадры всех анимаций босса по порядку. Из каких частей собрана фигура, как она
// держит меч и гнёт суставы — в shogun.mjs. Координаты — от середины фигуры: x вправо, y вниз,
// 0 — подошвы

/*
 * Поля позы:
 *   tag, ms            анимация и длительность кадра
 *   body, chest, head  сдвиг таза от стойки, груди от таза, головы от груди: [x, y]
 *   turn               поворот груди, px: + ближнее плечо вперёд, − назад
 *   eyes, flicker      огонь в глазницах, см. EYES; flicker — ещё и языки на клинке
 *   sway, phase, flow  куда отнесло гриву и полы, сдвиг складок, куда отнесло плащ
 *   hem, soar          до какой высоты висит плащ; soar — в падении он летит вверх
 *   sword              меч: grip — точка хвата, angle — куда смотрит клинок, near и far — где на
 *                      рукояти кулаки, px от хвата; нет — эта рука меч не держит. short — ракурс,
 *                      burn — огонь на клинке, behind — меч за корпусом
 *   near, far          рука: angles — углы плеча и предплечья от вертикали вниз, + вперёд, если
 *                      она без меча; elbow — куда выгнут локоть; hand — форма кисти из FISTS;
 *                      fire — огненный шар в ладони, радиус
 *   lift               насколько подняты наплечники: { near, far }
 *   nearFoot, farFoot  щиколотка [x, y] и положение стопы из FEET
 *   trail              след клинка, см. bladeTrail в figure.mjs
 *   souls              огненные шары поверх фигуры: [[x, y, радиус], …]
 *   dissolve           доля фигуры, сгоревшей в призрачном огне, 0…1
 *   heap               пустые доспехи падают: насколько они осели, px
 */
const pose = (fields) => ({
  body: [0, 0],
  chest: [0, 0],
  head: [0, 0],
  turn: 0,
  eyes: "calm",
  flicker: 0,
  sway: 0,
  phase: 0,
  flow: -4,
  lift: {},
  nearFoot: [-10, -4, "flat"],
  farFoot: [11, -4, "flat"],
  ...fields,
})
const CYCLE = Math.PI * 2

/** Меч на плече — так сёгун стоит и ходит */
const shouldered = (y = 0) => ({ grip: [-2, -36 + y], angle: 139, near: -3 })

// Стойка: меч на плече, в дальней ладони — огонь. Дышит тяжело, плащ и грива колышутся
const IDLE_FRAMES = 8
const idle = Array.from({ length: IDLE_FRAMES }, (_, i) => {
  const wave = (i / IDLE_FRAMES) * CYCLE
  const breath = 0.5 - 0.5 * Math.cos(wave)
  return pose({
    tag: "idle",
    ms: 140,
    chest: [0, -breath],
    head: [0.3, 0.4 * breath],
    flicker: i,
    sway: 1.6 * Math.sin(wave - 0.6),
    phase: i / IDLE_FRAMES,
    flow: -4 + 2.4 * Math.sin(wave - 0.4),
    sword: shouldered(-breath),
    far: { angles: [22, 92], hand: "palm", fire: 3 },
  })
})

// Шаг: тяжёлый, вразвалку. Опорная стопа уходит назад на 4,5 px за кадр
const STEP = [
  [9, -4, "flat"],
  [4.5, -4, "flat"],
  [0, -4, "flat"],
  [-4.5, -4, "flat"],
  [-9, -5, "push"],
  [-8, -9, "push"],
  [0, -10, "hang"],
  [7, -7, "hang"],
]
const stepAt = (i, x) => {
  const [dx, y, foot] = STEP[i % STEP.length]
  return [x + dx, y, foot]
}
const walk = STEP.map((_, i) => {
  const wave = (i / STEP.length) * CYCLE
  // ниже всего — когда обе стопы на земле, дважды за цикл
  const dip = 1.6 + 1.2 * Math.cos(wave * 2)
  return pose({
    tag: "walk",
    ms: 110,
    body: [0, dip],
    chest: [1.5, -0.4 * dip],
    head: [0.6, 0],
    turn: -1.5 * Math.cos(wave),
    flicker: i,
    sway: -1.5 + 1.4 * Math.sin(wave * 2),
    phase: i / STEP.length,
    flow: -8 + 1.6 * Math.sin(wave * 2 - 0.6),
    sword: shouldered(dip * 0.6),
    far: { angles: [14 - 12 * Math.cos(wave), 74 - 14 * Math.cos(wave)] },
    nearFoot: stepAt(i, -5),
    farFoot: stepAt(i + 4, 6),
  })
})

// До боя: на одном колене, склонив голову, опирается на меч, вонзённый в землю.
// Глазницы пусты — издали это только доспехи
const kneeling = (fields) =>
  pose({
    body: [0, 11],
    chest: [2, 1],
    head: [3, 4],
    nearFoot: [-16, -4, "push"],
    farFoot: [15, -4, "flat"],
    hem: -3,
    sword: { grip: [21, -33], angle: -90, far: -5 },
    near: { angles: [2, 62] },
    ...fields,
  })
const SIT_FRAMES = 4
const sit = Array.from({ length: SIT_FRAMES }, (_, i) => {
  const wave = (i / SIT_FRAMES) * CYCLE
  return kneeling({
    tag: "sit",
    ms: 220,
    eyes: "out",
    sway: 0.9 * Math.sin(wave),
    phase: i / SIT_FRAMES,
    flow: -4 + 1.6 * Math.sin(wave - 0.5),
  })
})

// Огонь возвращается в глазницы, сёгун встаёт и поднимает меч к луне
const planted = { grip: [13, -37], angle: -90, near: -6, far: 0 }
const wake = [
  kneeling({ ms: 320, eyes: "dim" }),
  kneeling({ ms: 200, eyes: "calm", head: [2, 2] }),
  kneeling({ ms: 260, eyes: "flare", head: [0, -1], flicker: 1 }),
  pose({
    ms: 130,
    eyes: "flare",
    body: [0, 6],
    chest: [2, 1],
    head: [0, 0],
    sword: { grip: [17, -34], angle: -90, far: -6 },
    near: { angles: [-4, 34] },
    nearFoot: [-12, -4, "flat"],
    farFoot: [13, -4, "flat"],
  }),
  pose({ ms: 150, eyes: "flare", flicker: 1, chest: [1, 0], sword: planted }),
  pose({
    ms: 120,
    eyes: "flare",
    chest: [0, -1],
    sword: { grip: [9, -44], angle: 66, near: -5, burn: 0.4 },
    far: { angles: [16, 60] },
    lift: { near: 2 },
    sway: -2,
  }),
  ...[0, 1, 2, 3].map((i) =>
    pose({
      ms: 130,
      eyes: "flare",
      flicker: i,
      chest: [-1, -2],
      head: [-1, -1],
      sword: { grip: [-18, -59], angle: 94, near: -4, burn: 1 },
      near: { elbow: 1 },
      far: { angles: [30, 100], hand: "palm", fire: 4 },
      lift: { near: 6 },
      sway: 2 - (i % 2),
      phase: i / 4,
      flow: -7 + (i % 2) * 2,
    }),
  ),
  pose({
    ms: 110,
    chest: [0, -1],
    sword: { grip: [-10, -46], angle: 122, near: -3 },
    far: { angles: [22, 92], hand: "palm", fire: 3 },
    lift: { near: 2 },
  }),
].map((p) => ({ ...p, tag: "wake" }))

// Широкий взмах. Замах: корпус закручен назад, клинок горизонтально за спиной. Пока сёгун ждёт,
// на клинке горит огонь (sweepCharge)
const coiled = (fields) =>
  pose({
    tag: "sweepWindup",
    eyes: "flare",
    body: [-2, 3],
    chest: [-2, 1],
    turn: -3,
    sword: { grip: [-15, -33], angle: 190, near: 3, far: -7, flip: true },
    nearFoot: [-14, -4, "flat"],
    farFoot: [14, -4, "flat"],
    ...fields,
  })
const sweepWindup = [
  coiled({
    ms: 110,
    eyes: "calm",
    body: [-1, 1],
    sword: { grip: [-9, -38], angle: 158, near: -3, far: -8 },
  }),
  ...[0, 1].map((i) =>
    coiled({
      tag: "sweepCharge",
      ms: 110,
      flicker: i,
      sway: 2 - i,
      flow: -2 + i,
      sword: { ...coiled().sword, burn: 0.55 },
    }),
  ),
]
// Удар: клинок проходит перед зрителем и вытягивается вперёд на высоте груди
const lunging = (fields) =>
  pose({
    tag: "sweep",
    eyes: "flare",
    body: [3, 4],
    chest: [2, 1],
    turn: 5,
    nearFoot: [-14, -5, "push"],
    farFoot: [17, -4, "flat"],
    sway: -3,
    flow: -9,
    ...fields,
  })
const SWEEP_TRAIL = { radius: 70, width: 26, squash: 0.2 }
const sweep = [
  lunging({
    ms: 40,
    body: [1, 4],
    turn: 1,
    sword: {
      grip: [4, -32],
      angle: -28,
      short: 0.5,
      near: -6,
      far: 3,
      flip: true,
    },
    trail: { ...SWEEP_TRAIL, radius: 40, sweep: -120, width: 18, squash: 0.36 },
  }),
  lunging({
    ms: 60,
    sword: {
      grip: [19, -36],
      angle: 0,
      near: -6,
      far: 2,
      flip: true,
      burn: 0.5,
    },
    trail: { ...SWEEP_TRAIL, sweep: -165 },
  }),
  lunging({
    ms: 60,
    sword: {
      grip: [19, -36],
      angle: 3,
      short: 0.97,
      near: -6,
      far: 2,
      flip: true,
    },
    trail: { ...SWEEP_TRAIL, sweep: -110, width: 18, fade: 1 },
  }),
  lunging({
    ms: 90,
    body: [2, 3],
    turn: 3,
    sword: {
      grip: [17, -37],
      angle: 12,
      short: 0.86,
      near: -6,
      far: 2,
      flip: true,
    },
  }),
]

// Удар сверху. Замах: меч за головой, клинок горит (slamCharge). impact — клинок врезался в землю
const raised = (fields) =>
  pose({
    tag: "slamWindup",
    eyes: "flare",
    body: [-1, 1],
    chest: [-3, -2],
    head: [1, 0],
    sword: { grip: [-9, -65], angle: 116, near: 3, far: -7, behind: true },
    near: { elbow: 1 },
    far: { elbow: 1 },
    lift: { near: 7, far: 5 },
    nearFoot: [-14, -4, "flat"],
    farFoot: [12, -4, "flat"],
    sway: 1,
    flow: -1,
    ...fields,
  })
const slamWindup = [
  raised({
    ms: 100,
    eyes: "calm",
    chest: [-1, -1],
    lift: { near: 2, far: 1 },
    sword: { grip: [-4, -46], angle: 132, near: 1, far: -8, behind: true },
    near: {},
    far: {},
  }),
  ...[0, 1].map((i) =>
    raised({
      tag: "slamCharge",
      ms: 100,
      flicker: i,
      sway: 1 + i,
      flow: -1 - i,
      sword: { ...raised().sword, burn: 1 },
    }),
  ),
]
const chopped = (fields) =>
  pose({
    tag: "slam",
    eyes: "flare",
    body: [4, 8],
    chest: [5, 4],
    head: [1, 2],
    turn: 6,
    sword: { grip: [23, -14], angle: -9, near: -6, far: 2, burn: 0.7 },
    nearFoot: [-13, -5, "push"],
    farFoot: [20, -4, "flat"],
    hem: -5,
    sway: -3,
    flow: -8,
    ...fields,
  })
const SLAM_TRAIL = { radius: 80, width: 30 }
const slam = [
  chopped({
    ms: 40,
    body: [1, 3],
    chest: [2, 0],
    head: [0, 0],
    turn: 4,
    sword: { grip: [15, -58], angle: 48, near: -6, far: 2, burn: 1 },
    lift: { near: 5, far: 4 },
    near: { elbow: 1 },
    trail: { ...SLAM_TRAIL, radius: 60, sweep: 62 },
  }),
  chopped({ tag: "impact", ms: 60, trail: { ...SLAM_TRAIL, sweep: 118 } }),
  chopped({
    tag: "impact",
    ms: 70,
    flicker: 1,
    trail: { ...SLAM_TRAIL, sweep: 80, width: 22, fade: 1 },
  }),
]

// Клинок застрял в земле: сёгун тянет его и не защищается
const stuck = [0, 1, 2, 3].map((i) =>
  chopped({
    tag: "stuck",
    ms: 120,
    eyes: "calm",
    flicker: i,
    body: [4 - (i % 2), 8 - (i % 2)],
    chest: [5 - (i % 2) * 1.4, 4 - (i % 2)],
    sway: i % 2 ? 1 : -1,
    phase: i / 4,
    flow: -5,
    sword: { grip: [23, -14], angle: -9, near: -6, far: 2 },
  }),
)

// Меч возвращается на плечо
const recover = [
  pose({
    ms: 90,
    body: [1, 4],
    chest: [2, 1],
    turn: 3,
    sword: { grip: [15, -34], angle: 38, near: -5, far: 2 },
    nearFoot: [-12, -4, "flat"],
    farFoot: [14, -4, "flat"],
  }),
  pose({
    ms: 90,
    body: [0, 1],
    sword: { grip: [5, -44], angle: 96, near: -4 },
    far: { angles: [18, 80], hand: "palm" },
    lift: { near: 2 },
  }),
].map((p) => ({ ...p, tag: "recover" }))

// Призрачный огонь. Высокий — с уровня груди, низкий — из-под колен: по руке видно,
// пригнуться или прыгнуть
const conjuring = (fields) =>
  pose({
    eyes: "flare",
    body: [-1, 1],
    chest: [-2, 0],
    turn: -2,
    sword: { grip: [-8, -34], angle: 150, near: -3 },
    far: { angles: [30, 112], hand: "palm", fire: 6 },
    lift: { far: 2 },
    ...fields,
  })
const highWindup = [2.6, 4.2, 5.4, 6.4].map((fire, i) =>
  conjuring({
    tag: "highWindup",
    ms: 100,
    flicker: i,
    sway: 1 - (i % 2),
    far: { angles: [26 + i, 104 + i * 3], hand: "palm", fire },
  }),
)
const high = [
  { ms: 60, far: { angles: [72, 86], hand: "palm" } },
  { ms: 110, far: { angles: [66, 88], hand: "palm" } },
  { ms: 110, far: { angles: [48, 90], hand: "palm" }, chest: [1, 0] },
].map((fields) =>
  conjuring({
    tag: "high",
    body: [2, 2],
    chest: [2, 0],
    turn: 2,
    sway: -2,
    flow: -7,
    farFoot: [14, -4, "flat"],
    ...fields,
  }),
)
const crouching = (fields) =>
  conjuring({
    body: [0, 9],
    chest: [5, 4],
    head: [1, 1],
    hem: -4,
    nearFoot: [-15, -5, "push"],
    farFoot: [16, -4, "flat"],
    sword: { grip: [-6, -26], angle: 158, near: -3 },
    ...fields,
  })
const lowWindup = [2.6, 4.2, 5.4, 6.4].map((fire, i) =>
  crouching({
    tag: "lowWindup",
    ms: 100,
    flicker: i,
    sway: 1 - (i % 2),
    far: { angles: [8 + i, 58 + i * 2], hand: "palm", fire },
  }),
)
const low = [
  { ms: 60, far: { angles: [46, 58], hand: "palm" } },
  { ms: 110, far: { angles: [42, 60], hand: "palm" } },
  { ms: 110, far: { angles: [28, 66], hand: "palm" }, chest: [4, 3] },
].map((fields) => crouching({ tag: "low", sway: -2, flow: -7, ...fields }))

// Щит: меч вонзён в землю, руки на рукояти. Плащ поднимает жар призрачного огня
const GUARD_FRAMES = 6
const guard = Array.from({ length: GUARD_FRAMES }, (_, i) => {
  const wave = (i / GUARD_FRAMES) * CYCLE
  return pose({
    tag: "guard",
    ms: 100,
    eyes: "flare",
    flicker: i,
    body: [0, 1],
    chest: [1, -0.5 + 0.5 * Math.cos(wave)],
    turn: 1,
    sway: -2 + 2 * Math.sin(wave),
    phase: i / GUARD_FRAMES,
    flow: -11 + 3 * Math.sin(wave - 0.6),
    hem: -12 + 1.5 * Math.sin(wave),
    sword: { ...planted, burn: 0.8 },
    nearFoot: [-13, -4, "flat"],
    farFoot: [12, -4, "flat"],
  })
})

// Щит погас, или отбитый огонь вернулся: на колене, опёрся на меч, глаза едва тлеют
const HURT_FRAMES = 4
const hurt = Array.from({ length: HURT_FRAMES }, (_, i) => {
  const wave = (i / HURT_FRAMES) * CYCLE
  const breath = 1 - Math.cos(wave)
  return kneeling({
    tag: "hurt",
    ms: 130,
    eyes: "dim",
    chest: [2, 1.5 - breath * 0.8],
    head: [3, 3 - breath * 0.4],
    sway: 0.8 * Math.sin(wave),
    phase: i / HURT_FRAMES,
    flow: -4 + Math.sin(wave),
  })
})

// Сгорает в призрачном огне снизу вверх; появляется — те же кадры задом наперёд
const VANISH_FRAMES = 7
const vanish = Array.from({ length: VANISH_FRAMES }, (_, i) =>
  pose({
    tag: "vanish",
    ms: 60,
    eyes: "flare",
    flicker: i,
    body: [0, 1],
    chest: [1, 0],
    turn: 1,
    sway: 2,
    flow: -7,
    phase: i / VANISH_FRAMES,
    sword: { ...planted, burn: 0.8 },
    dissolve: (i + 1) / VANISH_FRAMES,
  }),
)

// Падает с неба остриём вниз: низ кадра — кончик клинка
const plunge = [0, 1].map((i) =>
  pose({
    tag: "plunge",
    ms: 60,
    eyes: "flare",
    flicker: i,
    body: [-2, -28],
    chest: [0, 1],
    head: [2, 1],
    sword: {
      grip: [10, -57],
      angle: -87,
      short: 0.9,
      near: -6,
      far: 1,
      burn: 1,
    },
    nearFoot: [-14, -39 - i, "hang"],
    farFoot: [6, -35 + i, "hang"],
    soar: true,
    sway: -3 + i,
    phase: i / 2,
    flow: -9 + i * 2,
  }),
)
const land = [
  { ms: 60, soar: true, eyes: "flare", burn: 1 },
  { ms: 80, hem: -18, flow: -14, eyes: "flare", burn: 0.7 },
  { ms: 90, hem: -8, flow: -8, eyes: "calm", burn: 0.3 },
  { ms: 120, hem: -4, flow: -5, eyes: "calm", burn: 0 },
].map(({ burn, ...fields }, i) =>
  pose({
    tag: "land",
    body: [-1, 11 - Math.min(i, 2)],
    chest: [3, 3 - Math.min(i, 2)],
    head: [2, 1],
    flicker: i,
    sword: {
      grip: [15, -24 - Math.min(i, 2)],
      angle: -90,
      near: -6,
      far: 1,
      burn,
    },
    nearFoot: [-17, -4, "push"],
    farFoot: [16, -4, "flat"],
    ...fields,
  }),
)

// Гибель: падает на колени, огонь вырывается из доспехов и уходит вверх, пустые латы оседают.
// Меч остаётся лежать рядом
export const DROPPED = { grip: [18, -2], angle: 0 }
const fallen = (fields) =>
  pose({
    body: [-2, 12],
    chest: [-1, 1],
    head: [-1, 0],
    hem: -3,
    nearFoot: [-17, -4, "push"],
    farFoot: [-4, -4, "push"],
    near: { angles: [4, 14] },
    far: { angles: [10, 24] },
    sword: DROPPED,
    ...fields,
  })
const die = [
  pose({
    ms: 200,
    eyes: "flare",
    chest: [-4, 0],
    head: [-3, -1],
    sword: { grip: [10, -40], angle: 26, near: -5 },
    far: { angles: [30, 70], hand: "palm" },
    sway: 3,
    flow: 2,
  }),
  pose({
    ms: 140,
    eyes: "flare",
    flicker: 1,
    body: [-2, 6],
    chest: [-2, 1],
    head: [-1, 1],
    sword: { grip: [20, -20], angle: 8 },
    near: { angles: [12, 40] },
    far: { angles: [22, 48], hand: "palm" },
    nearFoot: [-13, -5, "push"],
    farFoot: [8, -4, "flat"],
    sway: 2,
  }),
  fallen({ ms: 320, eyes: "calm", head: [2, 3] }),
  fallen({ ms: 100, eyes: "flare", souls: [[4, -44, 4]] }),
  fallen({
    ms: 90,
    eyes: "flare",
    flicker: 1,
    head: [-3, -1],
    souls: [
      [2, -48, 7],
      [-12, -26, 4],
      [10, -22, 3],
    ],
  }),
  fallen({
    ms: 90,
    eyes: "flare",
    head: [-3, -2],
    souls: [
      [1, -54, 10],
      [-13, -34, 5],
      [12, -32, 5],
      [0, -20, 4],
    ],
  }),
  fallen({
    ms: 90,
    eyes: "out",
    flicker: 1,
    head: [-1, 0],
    souls: [
      [0, -70, 11],
      [-12, -50, 6],
      [13, -48, 5],
    ],
  }),
  {
    heap: 10,
    ms: 80,
    flicker: 2,
    souls: [
      [-2, -92, 9],
      [10, -76, 5],
    ],
  },
  { heap: 4, ms: 80, flicker: 3, souls: [[-3, -108, 6]] },
  { heap: 0, ms: 90, flicker: 4, souls: [] },
  { heap: 0, ms: 200, flicker: 5, souls: [] },
].map((p) => ({ ...p, tag: "die" }))

export const POSES = [
  ...idle,
  ...walk,
  ...sit,
  ...wake,
  ...sweepWindup,
  ...sweep,
  ...slamWindup,
  ...slam,
  ...stuck,
  ...recover,
  ...highWindup,
  ...high,
  ...lowWindup,
  ...low,
  ...guard,
  ...hurt,
  ...vanish,
  ...plunge,
  ...land,
  ...die,
]
