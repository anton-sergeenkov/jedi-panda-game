// Три сцены ролика: силуэт под луной → крупный план, глаза открываются → загорается меч.
//
// Камера, облака и листья движутся каждый кадр, а панда — «по двенадцать», как рисованная:
// её картинка меняется 12 раз в секунду, а на вспышке — 30. У каждой сцены:
//   seconds — длительность;
//   poses — моменты, для которых считается фигура;
//   look — опорные моменты: по roots растёт шерсть, по каждому списку из palettes подбирается
//   палитра;
//   figure(t) — поза, камера и свет фигуры, use — какие из палитр сейчас в ходу;
//   compose(img, { t, figure, shown, palettes }) — кадр целиком: figure — готовая картинка
//   панды, shown — момент, для которого она посчитана, palettes — палитры сцены;
//   pad — на сколько картинка шире кадра с каждой стороны, чтобы при движении камеры не
//   показался её край
import { rng } from "../../tools/art/lib.mjs"
import { M, POSE, STAND, buildPanda } from "./panda.mjs"
import { FUR, LIGHT } from "./paint.mjs"
import { project } from "./render.mjs"
import {
  FLYING,
  buildSky,
  cloud,
  cloudBank,
  drawBlade,
  drawBurst,
  drawGlow,
  drawGrass,
  drawGrove,
  drawHill,
  drawLeaves,
  drawSparks,
  drawTufts,
  farLayers,
  foliage,
  moon,
  putLayer,
  shake,
  sky,
  stalk,
  stars,
} from "./scene.mjs"
import { clamp, lerp, smoothstep } from "./sdf.mjs"

export const FPS = 60
export const W = 640
export const H = 360

const POSE_FPS = 12
/** Моменты с шагом 1/fps от from до to */
const beat = (from, to, fps = POSE_FPS) => {
  const list = []
  for (let k = Math.ceil(from * fps - 1e-6); k / fps < to - 1e-6; k++)
    list.push(k / fps)
  return list
}
/** Доля пути из 0 в 1 между a и b, без сглаживания */
const part = (a, b, t) => clamp((t - a) / (b - a), 0, 1)
/** Время, округлённое вниз до шага: трава и листва движутся рывками, как рисованные */
const held = (t, fps = 10) => Math.floor(t * fps + 1e-6) / fps
/** Рябь ветра по шерсти: волна бежит слева направо */
const ripple =
  (t, power = 1) =>
  ([x, y]) =>
    power *
    (0.6 * Math.sin(t * 3.7 - x * 0.16 + y * 0.05) +
      0.4 * Math.sin(t * 6.1 - x * 0.31 - y * 0.11))

/** Гасит картинку: 0 — чёрная, 1 — как есть. Ступенями: у пиксельной графики цветов немного */
function fade(img, k) {
  const level = Math.round(clamp(k, 0, 1) * 12) / 12
  if (level === 1) return
  for (let i = 0; i < img.px.length; i += 4)
    for (let c = 0; c < 3; c++)
      img.px[i + c] = Math.round(img.px[i + c] * level)
}

// ---------- 1. Силуэт под луной ----------

const FEET = { x: 322, y: 293 }
const wide = {
  name: "силуэт",
  seconds: 5.4,
  /** На сколько камера выше конечного положения, px ближнего плана */
  lift: (t) => 240 * (1 - smoothstep(0, 1, part(0.35, 4.1, t) ** 0.92)),
}
wide.poses = beat(0, wide.seconds)
wide.look = { roots: [2], palettes: [[2]] }
wide.figure = (t) => ({
  pose: {
    ...STAND,
    blade: 0,
    wind: 1.05 + 0.5 * Math.sin(t * 2.1) + 0.22 * Math.sin(t * 5.3),
    wave: t * 5.2,
  },
  camera: {
    scale: 1.3,
    // точка между стопами — на гребне холма
    at: [(W / 2 - FEET.x) / 1.3, (FEET.y - H / 2) / 1.3],
    eye: [0, 40],
    distance: 420,
  },
  lights: {
    key: { dir: [-0.5, 0.62, 0.6] },
    rim: { dir: [-0.05, 0.55, -0.83] },
    saber: { reach: 19, bounce: 0.055 },
  },
  // против луны видна только тень, детали едва угадываются
  light: {
    ...LIGHT,
    sky: [0.0048, 0.0033, 0.0125],
    ground: [0.004, 0.0016, 0.0055],
    key: [0.0032, 0.0022, 0.0062],
    rim: [0.17, 0.1, 0.1],
    dusk: [0.008, 0.003, 0.006],
  },
  sizes: { [M.FUR]: 5, [M.CREAM]: 4, [M.JADE]: 4, [M.GOLD]: 4 },
  power: 0,
  ripple: ripple(t, 0.7),
})
wide.compose = (img, { t, figure }) => {
  const lift = wide.lift(t)
  const at = (depth) => Math.round(lift * depth)
  const drift = (speed) => Math.round(speed * t)
  sky(img, 330, at(0.3))
  stars(img, 560, 430, { dy: at(0.38) - 200, time: held(t) })
  moon(img, { x: 320, y: 150 + at(0.8), r: 137.6, halo: 74 })
  cloud(img, 575, 58 + at(0.82), 170, 5, "#241a3a", "#4b3560", 5.2, drift(3))
  cloud(img, 66, 98 + at(0.82), 170, 5, "#291c3f", "#54395f", 2.2, drift(3))
  const violet = { body: "#33203f", inner: "#4a2f4d", rim: "#a87a80" }
  const deep = { body: "#2b1b3a", inner: "#3d2747", rim: "#7f5670" }
  const bank = (x, y, length, thick, seed, tones, depth, speed) =>
    cloudBank(img, {
      x: x + drift(speed),
      y: y + at(depth),
      length,
      thick,
      seed,
      ...tones,
    })
  bank(196, 82, 150, 9, 5, violet, 0.84, 7)
  bank(500, 214, 230, 17, 12, deep, 0.86, 5)
  bank(118, 226, 260, 19, 31, deep, 0.88, 6)
  const { mountains, hills } = farLayers()
  putLayer(img, mountains, 250, 70 + at(0.9), 0.6, [30, 19, 48])
  putLayer(img, hills, 345, 58 + at(0.95), 0.46, [20, 13, 36])

  const hill = { center: FEET.x, top: FEET.y - 2, dy: at(1), time: held(t) }
  drawHill(img, hill)
  img.blit(figure, 0, at(1))
  drawTufts(img, hill)

  // ближний бамбук обрамляет кадр и проходит быстрее всего
  const near = ["#0b0812", "#120d1c", "#171124", "#221833"]
  stalk(img, -3, 14, 0.05, near, 11, at(1.35))
  stalk(img, 27, 8, 0.02, near, 4, at(1.35))
  stalk(img, 622, 13, -0.035, near, 21, at(1.35))
  const leaves = (list, seed) =>
    foliage(
      img,
      list.map(([x, y, ...rest]) => [x, y + at(1.35), ...rest]),
      ["#0b0812", "#171124"],
      seed,
      held(t),
    )
  leaves(
    [
      [14, -16, 9, -25],
      [30, 62, 6, -18],
      [16, -250, 9, -30],
      [34, -150, 6, -20],
    ],
    9,
  )
  leaves(
    [
      [628, 26, 9, 205],
      [620, -60, 8, 212],
      [630, -210, 9, 200],
    ],
    15,
  )
  drawLeaves(img, WIDE_LEAVES, { time: t, tones: ["#1a1226", "#3a2745"] })
  fade(img, part(0, 0.9, t))
}
const WIDE_LEAVES = [
  [60, 40, 200, 10],
  [180, 210, 160, 9],
  [300, 90, 215, 10],
  [420, 250, 190, 9],
  [520, 130, 170, 11],
  [250, 300, 205, 9],
  [-10, 150, 165, 10],
  [590, 20, 190, 9],
]

// ---------- 2. Крупный план ----------

const OPEN = 1.55
const face = { name: "глаза", seconds: 3.7, pad: 28 }
face.poses = [
  ...beat(0, OPEN),
  ...beat(OPEN, OPEN + 0.3, 30),
  ...beat(OPEN + 0.3, face.seconds),
]
face.look = { roots: [3], palettes: [[0, 3]] }
const FACE_SCALE = 16
/** Дыхание: голова ходит вверх-вниз на целые пиксели, иначе края шерсти ползли бы */
const bob = (t) => Math.round(1.6 * Math.sin(t * 2.2 - 0.6)) / FACE_SCALE
/** Веки: дрогнули, распахнулись чуть шире обычного и вернулись */
const lidsAt = (t) => {
  const s = t - OPEN
  if (s < 0) return 0
  if (s < 0.1) return 0.16 * (s / 0.1)
  return (
    lerp(0.16, 1.1, smoothstep(0.1, 0.24, s)) - 0.1 * smoothstep(0.3, 0.6, s)
  )
}
face.figure = (t) => ({
  pose: {
    ...POSE,
    closeUp: true,
    blade: 0,
    headYaw: 16,
    headPitch: 3,
    headLift: bob(t),
    breathe: bob(t + 0.25),
    lids: lidsAt(t),
    // сперва взгляд чуть опущен, потом поднимается на зрителя
    gaze: [0.06, lerp(-0.2, -0.04, smoothstep(0.2, 0.5, t - OPEN))],
    frown: lerp(0.2, 1, smoothstep(0.05, 0.4, t - OPEN)),
  },
  camera: {
    scale: FACE_SCALE,
    at: [4, 89],
    eye: [4, 89],
    distance: 300,
  },
  lights: {
    key: { dir: [-0.72, 0.5, 0.5] },
    rim: { dir: [0.3, 0.62, -0.72] },
    saber: { reach: 19, bounce: 0.055 },
  },
  light: {
    ...LIGHT,
    sky: [0.045, 0.036, 0.11],
    ground: [0.075, 0.028, 0.055],
    key: [0.2, 0.17, 0.26],
    rim: [1.1, 0.88, 0.7],
    dusk: [0.08, 0.03, 0.05],
  },
  power: 0,
  coat: { ...FUR, [M.PATCH]: { density: 0.2, width: 2, contrast: 0.6 } },
  sizes: { [M.EYE]: 8, [M.PATCH]: 7, [M.CREAM]: 13, [M.FUR]: 12 },
  ripple: ripple(t, 0.5),
})
face.compose = (img, { t, figure, shown, palettes }) => {
  // камера медленно плывёт влево: дальний план смещается меньше ближнего
  const slide = 24 * (part(0, face.seconds, t) - 0.5)
  const near = Math.round(slide)
  const far = Math.round(slide * 0.3)
  sky(img, 400, 0)
  stars(img, 230, 330, { time: held(t), seed: 7 })
  moon(img, { x: 622 + far, y: 44, r: 73.6, halo: 92 })
  cloudBank(img, {
    x: 612 + far + Math.round(t * 5),
    y: 128,
    length: 190,
    thick: 15,
    seed: 12,
    body: "#33203f",
    inner: "#4a2f4d",
    rim: "#a87a80",
  })
  img.blit(figure, near - face.pad, 0)

  // глаза вспыхивают, когда раскрылись, и дальше тихо светятся
  const s = t - OPEN
  if (s > 0.08) {
    const flare =
      smoothstep(0.08, 0.2, s) * (0.4 + Math.exp(-Math.max(0, s - 0.2) * 5))
    const tint = [0.012 * flare, 0.09 * flare, 0.032 * flare]
    const own = [M.EYE, M.SCLERA, M.PUPIL, M.GLINT].flatMap((m) =>
      palettes[0].get(m).map(({ rgb }) => rgb),
    )
    const { pose, camera } = face.figure(shown)
    for (const eye of buildPanda(pose).eyes) {
      const [x, y] = project(camera, W, H, eye)
      drawGlow(img, [Math.round(x) + near, Math.round(y)], 78, tint, own)
    }
  }
}

// ---------- 3. Меч ----------

const IGNITE = 1.05
const SABER_CAMERA = {
  scale: 4.2,
  at: [16, 69],
  eye: [10, 60],
  distance: 300,
}
const SABER_MOON = { x: 300, y: 100, r: 102 }
const saber = { name: "меч", seconds: 5.9 }
saber.poses = [
  ...beat(0, IGNITE),
  ...beat(IGNITE, IGNITE + 0.8, 30),
  ...beat(IGNITE + 0.8, saber.seconds),
]
// палитры: ночная, на пике вспышки и обычная с горящим мечом
saber.look = {
  roots: [3.4, 0.5, 5.5],
  palettes: [[0.5], [IGNITE + 0.27], [3.4, 5.5]],
}
/** Длина клинка: вырывается сразу, к концу чуть медленнее */
const lengthAt = (t) => {
  const k = part(IGNITE, IGNITE + 0.3, t)
  return POSE.blade * (1 - (1 - k) ** 2.2)
}
/** Сила света: растёт с клинком, на миг перехлёстывает и успокаивается */
const powerAt = (t) => {
  const s = t - IGNITE
  if (s <= 0) return 0
  const k = lengthAt(t) / POSE.blade
  return (
    Math.min(1, 0.25 + 0.75 * k) *
    (1 + 0.45 * Math.exp(-(((s - 0.26) / 0.13) ** 2)))
  )
}
/** Дрожь света: клинок гудит. В начале вспышки её нет */
const hum = (t) => {
  const random = rng(1 + Math.floor(t * 15 + 1e-6))
  random()
  return (random() - 0.5) * smoothstep(0.5, 1, t - IGNITE)
}
/** Толчок в момент вспышки: сила от 0 до 1 */
const kick = (t) => {
  const s = t - IGNITE
  return s < 0
    ? 0
    : smoothstep(0, 0.12, s) * Math.exp(-Math.max(0, s - 0.12) * 3.4)
}
const px = (v) => Math.round(v) / SABER_CAMERA.scale
/** До вспышки темнее, чем в пробном кадре: тогда свет меча заметнее */
const dim = (k) => ({
  ...LIGHT,
  sky: LIGHT.sky.map((v) => v * k),
  ground: LIGHT.ground.map((v) => v * k),
  key: LIGHT.key.map((v) => v * k),
  rim: LIGHT.rim.map((v) => v * (0.35 + 0.65 * k)),
  dusk: LIGHT.dusk.map((v) => v * k),
})
/** Под конец он переводит взгляд, а за ним и голову, на зрителя: 0 — ещё нет, 1 — смотрит */
const TURN = IGNITE + 2.55
const turnAt = (t) => smoothstep(0, 1, part(TURN, TURN + 0.62, t))
saber.pose = (t) => {
  const turn = turnAt(t)
  // до вспышки руки и голова чуть ниже, вместе с клинком он выпрямляется
  const rise = 1 - Math.exp(-Math.max(0, t - IGNITE) * 7)
  const lower = 1 - rise
  // грудь, голова и руки поднимаются на вдохе не разом
  const breath = (size, late) => px(size * Math.sin(t * 2.1 - 0.4 - late))
  return {
    ...POSE,
    breathe: breath(2.2, 0),
    headLift: breath(1.6, 0.35),
    gripLift: breath(1.2, 0.2),
    grip: [POSE.grip[0], POSE.grip[1] - px(6 * lower), POSE.grip[2]],
    saber: POSE.saber - 5 * lower,
    headPitch: POSE.headPitch + 4 * lower - 1.5 * turn,
    headYaw: lerp(POSE.headYaw, 12, turn),
    gaze: [lerp(0.06, -0.04, smoothstep(0, 0.6, turnAt(t + 0.17))), -0.06],
    blade: lengthAt(t),
    wind: 0.35 + 0.22 * Math.sin(t * 2.3) + 0.5 * kick(t),
    wave: t * 4,
  }
}
saber.figure = (t) => ({
  pose: saber.pose(t),
  camera: SABER_CAMERA,
  lights: {
    key: { dir: [-0.5, 0.62, 0.6] },
    rim: { dir: [-0.22, 0.62, -0.72] },
    saber: { reach: 19, bounce: 0.055 },
  },
  light: dim(lerp(0.46, 1, Math.min(1, powerAt(t)))),
  power: powerAt(t),
  use: t <= IGNITE ? [0] : t < IGNITE + 0.8 ? [0, 1, 2] : [2],
  ripple: ripple(t, 0.5 + 0.8 * kick(t)),
})
saber.compose = (img, { t, figure, shown }) => {
  const blade = buildPanda(saber.pose(shown)).blade.map((point) =>
    project(SABER_CAMERA, W, H, point),
  )
  const power = powerAt(t)
  const kicked = kick(t)
  const from = blade[0]
  img.px.set(buildSky(W, H, SABER_MOON, t).px)
  drawGrove(img, blade, { time: held(t), power })
  leavesAt(img, t, blade)
  img.blit(figure, 0, 0)
  if (power) {
    // ступенями: сетка дизеринга, которая перестраивается каждый кадр, рябит
    const flash = Math.max(0, powerAt(held(t, 20)) - 1)
    if (flash > 0.02)
      drawGlow(img, middle(blade), 330, [
        0.03 * flash,
        0.42 * flash,
        0.09 * flash,
      ])
    drawBlade(img, blade, {
      core: 1 + 0.5 * flash,
      glow: (0.6 + 0.4 * Math.min(1, power)) * (1 + 0.1 * hum(t)) + 1.6 * flash,
    })
    const s = t - IGNITE
    drawBurst(img, blade[0], 1 - part(0.03, 0.24, s), 0.35 + s * 1.5)
    drawSparks(img, blade, {
      time: t,
      reach: smoothstep(0.15, 0.7, t - IGNITE),
    })
  }
  drawGrass(img, blade, SABER_MOON.x, {
    power,
    time: held(t),
    push: (x) =>
      16 *
      kicked *
      Math.sign(x - from[0]) *
      Math.exp(-Math.abs(x - from[0]) / 240),
  })
  // толчок камеры: затухает за треть секунды
  const s = t - IGNITE
  if (s > 0 && s < 0.36) {
    const force = 3.4 * (1 - s / 0.36)
    const beatAt = Math.floor(s * 30 + 1e-6)
    shake(
      img,
      Math.round(force * Math.sin(beatAt * 2.4 + 1)),
      Math.round(force * Math.sin(beatAt * 3.7 + 2)),
    )
  }
}

const middle = ([a, b]) => a.map((v, i) => (v + b[i]) / 2)
/** Листья летят за пандой: поверх неё они выглядели бы сором. Вспышка их отбрасывает */
function leavesAt(img, t, blade) {
  const [cx, cy] = blade[0]
  drawLeaves(img, FLYING, {
    blade,
    power: powerAt(t),
    time: t,
    push(x, y) {
      const [dx, dy] = [x - cx, y - cy]
      const d = Math.hypot(dx, dy) || 1
      const far = 38 * kick(t) * Math.exp(-d / 260)
      return [(dx / d) * far, (dy / d) * far]
    },
  })
}

// ---------- 4. Темнота: звук успевает затихнуть ----------

const dark = { name: "темнота", seconds: 0.9, compose: (img) => fade(img, 0) }

export const SHOTS = [wide, face, saber, dark]
/** Моменты событий внутри сцен — по ним ставится звук */
export const CUES = { open: OPEN, ignite: IGNITE, turn: TURN }
