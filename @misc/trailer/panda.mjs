// Объёмная модель панды для ролика — тот же герой, что в tools/art/hero.mjs, но крупнее и подробнее.
// Мир: x — вправо, y — вверх (стопы на 0, макушка около 100), z — к зрителю.
// Модель — список частей. У каждой: шар, за который она не выходит (для скорости), поле расстояний,
// материал в точке и направление роста меха. У мохнатых частей есть pin — координаты точки
// относительно самой части: к ним привязаны пряди, поэтому шерсть едет вместе с телом
import {
  Frame,
  add3,
  along,
  capsule,
  clamp,
  elbowAt,
  ellipsoid,
  frame,
  frameAlong,
  lerp,
  mix3,
  mul3,
  noise3,
  norm3,
  smax,
  smin,
  smoothstep,
  sphere,
  sub3,
} from "./sdf.mjs"

/** Материалы: номера в буфере рендера */
export const M = {
  FUR: 1,
  CREAM: 2,
  PATCH: 3,
  NOSE: 4,
  MOUTH: 5,
  EYE: 6,
  BEARD: 7,
  JADE: 8,
  GOLD: 9,
  CORD: 10,
  ORN: 11,
  STEEL: 12,
  CLAW: 13,
  GRIP: 14,
  EAR: 15,
  SCLERA: 16,
  PUPIL: 17,
  GLINT: 18,
  LID: 19,
}

/** Поза кадра. Углы — градусы */
export const POSE = {
  bodyYaw: 27,
  headYaw: 28,
  headPitch: 5,
  headRoll: 0,
  /** Верхний кулак в мире и направление клинка: 0 — вправо, 90 — вверх */
  grip: [15.5, 54, 27],
  saber: 41,
  /** Наклон клинка к зрителю */
  toViewer: 4,
  blade: 47,
  /** Вдох: на сколько подняты грудь с плечами, голова и руки с мечом */
  breathe: 0,
  headLift: 0,
  gripLift: 0,
  /** Насколько открыты глаза: 0 — закрыты, 1 — открыты. gaze — куда смотрят зрачки */
  lids: 1,
  gaze: [0.06, -0.06],
  /** Насколько сведены брови */
  frown: 1,
  /** Насколько ткань, кисть и бороду сносит ветром вправо и фаза волны на ткани */
  wind: 0,
  wave: 0,
  /** Ноги нужны только на общем плане, крупный глаз — только на крупном */
  legs: false,
  closeUp: false,
}

/** Общий план: стоит на холме, голова опущена, незажжённый меч — в опущенной руке */
export const STAND = {
  ...POSE,
  bodyYaw: 14,
  headYaw: 16,
  headPitch: 13,
  grip: [-41, 33, 13],
  saber: -118,
  toViewer: 16,
  lids: 0,
  legs: true,
  apart: true,
}

/** Следы боёв на пластинах наплечников: [u, v, угол в градусах, длина] */
const SCRATCHES = [
  [2.2, 11.5, 62, 4.5],
  [3.4, 11.2, 60, 3],
  [-19.5, 9.2, -35, 3.6],
  [-1.6, 5.4, 20, 2.4],
  [-10.5, 13.4, 12, 2.6],
]
function scratches(u, v) {
  for (const [a, b, deg, length] of SCRATCHES) {
    const q = (deg * Math.PI) / 180
    const du = u - a
    const dv = v - b
    const along = du * Math.cos(q) + dv * Math.sin(q)
    const off = -du * Math.sin(q) + dv * Math.cos(q)
    if (along < 0 || along > length) continue
    if (Math.abs(off) < 0.16) return -0.42
    if (off < 0 && off > -0.42) return 0.22
  }
  return 0
}

export function buildPanda(pose = POSE) {
  const groups = []
  const part = (group) => groups.push({ furry: false, ...group })
  const breathe = pose.breathe

  // ---------- системы координат ----------

  const body = frame([0, 0, 0], pose.bodyYaw)
  const head = frame(
    body.at(0, 90 + pose.headLift, 7.5),
    pose.headYaw,
    pose.headPitch,
    pose.headRoll,
  )

  // ---------- меч и руки ----------

  const a = (pose.saber * Math.PI) / 180
  const tilt = (pose.toViewer * Math.PI) / 180
  const axis = [
    Math.cos(a) * Math.cos(tilt),
    Math.sin(a) * Math.cos(tilt),
    Math.sin(tilt),
  ]
  const grip = add3(pose.grip, [0, pose.gripLift, 0])
  const onHilt = (k) => add3(grip, mul3(axis, k))
  const HILT = { pommel: -25, lower: -13.8, emitter: 11 }
  const lowerFist = onHilt(HILT.lower)
  const bladeFrom = onHilt(HILT.emitter + 1)
  const bladeTo = onHilt(HILT.emitter + 1 + pose.blade)

  // Правая рука персонажа — ближняя, на картинке слева; левая — дальняя
  const UPPER = 25.5
  const FORE = 25.5
  const nearShoulder = body.at(-25.5, 73 + breathe, 0)
  const farShoulder = body.at(25.5, 73 + breathe, 0)
  // запястья чуть позади рукояти, со стороны каждой руки
  // На двуручном хвате ближний кулак — нижний. Врозь — ближний держит меч, дальний просто сжат
  const near = pose.apart
    ? {
        at: onHilt(-7),
        axis,
        back: [-0.5, 0.75, -0.2],
        wrist: [1.4, 4.6, -1.6],
      }
    : { at: lowerFist, axis, back: [-1, 0.2, 0.35], wrist: [-3.2, -1.2, 0.6] }
  const far = pose.apart
    ? {
        at: add3(body.at(38, 33, 6), [0, pose.gripLift, 0]),
        axis: body.dir(-0.2, 0.1, 1),
        back: [0.5, 0.8, 0],
        wrist: [-1, 4.8, -1.2],
      }
    : { at: grip, axis, back: [1, -0.5, 0.15], wrist: [2.6, -0.6, -2.4] }
  const nearHand = add3(near.at, near.wrist)
  const farHand = add3(far.at, far.wrist)
  const nearElbow = elbowAt(
    nearShoulder,
    nearHand,
    UPPER,
    FORE,
    pose.apart ? [-1, 0, -0.5] : [-1, -0.75, 0.5],
  )
  const farElbow = elbowAt(
    farShoulder,
    farHand,
    UPPER,
    FORE,
    pose.apart ? [1, 0, -0.5] : [1, -0.85, -0.1],
  )

  // ---------- корпус ----------

  part({
    name: "torso",
    furry: true,
    center: body.at(0, 58, 2),
    radius: 42,
    sdf(x, y, z) {
      const s = body.lx(x, y, z)
      const u = y - breathe * smoothstep(40, 66, y)
      const f = body.lz(x, y, z)
      const as = Math.abs(s)
      let d = ellipsoid(s, u, f, 0, 66, 0.5, 21.5, 15, 14.5)
      d = smin(d, ellipsoid(s, u, f, 0, 46, 3.2, 20, 18, 17.5), 7)
      d = smin(d, ellipsoid(as, u, f, 9.2, 67, 9.6, 10.6, 8.2, 7.2), 1.8)
      d = smin(d, ellipsoid(as, u, f, 12, 80, -2.5, 12.5, 8.5, 10), 5)
      d = smin(d, ellipsoid(s, u, f, 0, 75, -8, 20, 14, 12), 6)
      // складка посередине и под грудью
      d +=
        0.55 *
        Math.exp(-((s / 1.1) ** 2)) *
        smoothstep(36, 44, u) *
        smoothstep(76, 66, u)
      d +=
        0.4 *
        Math.exp(-(((u - 49.5 + as * 0.05) / 1.1) ** 2)) *
        smoothstep(14, 9, as)
      return d
    },
    mat(x, y, z, out) {
      const s = body.lx(x, y, z)
      const f = body.lz(x, y, z)
      const u = y - breathe * smoothstep(40, 66, y)
      // светлые грудь и живот: спереди, край рваный
      const wide =
        15.6 - 2.6 * smoothstep(52, 38, u) + 1.2 * noise3(u * 0.32, s * 0.2, 7)
      const front = f > 2 && Math.abs(s + 0.6) < wide && u < 80
      out.mat = front ? M.CREAM : M.FUR
      if (front) {
        out.fur = 4
        // мышцы: у складок темнее
        const as = Math.abs(s)
        out.bias -= 0.1 * Math.exp(-((s / 1.3) ** 2)) * smoothstep(80, 60, u)
        out.bias -=
          0.12 *
          Math.exp(-(((u - 59.2 - ((as - 8) / 8) ** 2 * 2.2) / 1.6) ** 2))
      }
    },
    pin: {
      local: (x, y, z) => [
        body.lx(x, y, z),
        y - breathe * smoothstep(40, 66, y),
        body.lz(x, y, z),
      ],
      world: (s, u, f) => body.at(s, u + breathe * smoothstep(40, 66, u), f),
    },
    flow: (x, y, z) => {
      const s = body.lx(x, y, z)
      return body.dir(clamp(s * 0.03, -0.5, 0.5), -1, -0.1)
    },
    fur: { length: 5.2 },
  })

  // ---------- руки ----------

  /** Координаты точки на конечности из двух костей; третья кость не нужна: сустав один */
  const limbPin = (a, b, c, front) => {
    const bones = [
      frameAlong(a, sub3(b, a), front),
      frameAlong(b, sub3(c, b), front),
    ]
    return {
      local(x, y, z) {
        const k = along(x, y, z, a, b) < 0.95 ? 0 : 1
        const fr = bones[k]
        return [fr.lx(x, y, z), fr.ly(x, y, z), fr.lz(x, y, z), k]
      },
      world: (x, y, z, k) => bones[k].at(x, y, z),
    }
  }
  /** То же для цельной части: её координаты — координаты её системы */
  const framePin = (fr) => ({
    local: (x, y, z) => [fr.lx(x, y, z), fr.ly(x, y, z), fr.lz(x, y, z)],
    world: (x, y, z) => fr.at(x, y, z),
  })

  const arm = (name, shoulder, elbow, hand, side) => {
    const from = mix3(shoulder, elbow, 0.35)
    const to = mix3(shoulder, elbow, 0.7)
    part({
      name,
      furry: true,
      pin: limbPin(shoulder, elbow, hand, [0.2, 0.3, 1]),
      center: mix3(shoulder, hand, 0.5),
      radius: 36,
      sdf(x, y, z) {
        const [sx, sy, sz] = shoulder
        const [ex, ey, ez] = elbow
        let d = sphere(x, y, z, sx, sy - 1, sz, 11.2)
        d = smin(d, capsule(x, y, z, sx, sy, sz, ex, ey, ez, 9.8, 8.6), 4)
        // бицепс
        const [ax, ay, az] = from
        const [bx, by, bz] = to
        d = smin(d, capsule(x, y, z, ax, ay, az, bx, by, bz, 10.2, 9.6), 3)
        const [hx, hy, hz] = hand
        return smin(d, capsule(x, y, z, ex, ey, ez, hx, hy, hz, 8.8, 5.6), 2.5)
      },
      mat(x, y, z, out) {
        out.mat = M.FUR
        // у запястья шерсть короткая: длинная вылезала бы из-под кулака
        out.fur = lerp(
          6,
          0.3,
          smoothstep(0.5, 0.8, along(x, y, z, elbow, hand)),
        )
      },
      flow: (x, y, z) => {
        const t = along(x, y, z, shoulder, elbow)
        const dir =
          t < 0.95 ? norm3(sub3(elbow, shoulder)) : norm3(sub3(hand, elbow))
        return add3(dir, [side * 0.15, -0.35, 0])
      },
      fur: { length: 6 },
    })
  }
  arm("nearArm", nearShoulder, nearElbow, nearHand, -1)
  arm("farArm", farShoulder, farElbow, farHand, 1)

  // ---------- наручи ----------

  const bracer = (name, elbow, hand, front) => {
    const dir = sub3(hand, elbow)
    const L = Math.hypot(...dir)
    const fr = frameAlong(elbow, dir, front)
    const RIM = { from: 0.1, to: 0.24, from2: 0.66, to2: 0.79 }
    part({
      name,
      center: mix3(elbow, hand, 0.48),
      radius: 16,
      sdf(x, y, z) {
        const h = fr.ly(x, y, z)
        const t = h / L
        const px = fr.lx(x, y, z)
        const pz = fr.lz(x, y, z)
        const r = Math.sqrt(px * px + pz * pz)
        // раструб у локтя, к запястью уже
        let R =
          10.9 -
          4.2 * clamp(t, 0, 1) +
          1.1 * Math.exp(-(((t - 0.1) / 0.1) ** 2))
        const rim =
          smoothstep(RIM.from - 0.01, RIM.from + 0.01, t) *
            smoothstep(RIM.to + 0.012, RIM.to - 0.012, t) +
          smoothstep(RIM.from2 - 0.012, RIM.from2 + 0.012, t) *
            smoothstep(RIM.to2 + 0.012, RIM.to2 - 0.012, t)
        R += rim * 0.9
        const shell = smax(
          r - R,
          Math.max(RIM.from * L - h, h - RIM.to2 * L),
          0.7,
        )
        // под наручем — витой красный шнур; вдали от него витки не считаются
        let d = shell
        for (let k = 0; k < 2; k++) {
          const c = k ? 0.9 : 0.835
          const ring = Math.hypot(r - (7.1 - (c - 0.8) * 5), h - c * L) - 1.05
          if (ring - 0.22 >= d) continue
          const twist = 0.22 * Math.sin(Math.atan2(px, pz) * 9 + h * 1.5)
          d = Math.min(d, ring - twist)
        }
        return d
      },
      mat(x, y, z, out) {
        const t = fr.ly(x, y, z) / L
        if (t > RIM.to2 + 0.012) out.mat = M.CORD
        else if (t < RIM.to || t > RIM.from2) {
          out.mat = M.GOLD
        } else {
          out.mat = M.JADE
          const phi = Math.atan2(fr.lx(x, y, z), fr.lz(x, y, z))
          const [u, v] = [phi * 9, (t - 0.45) * L]
          out.u = u
          out.v = v
          out.panel = "bracer"
          const edge = Math.min(t - RIM.to, RIM.from2 - t) * L
          if (edge < 0.7) out.bias -= 0.3
        }
      },
    })
  }
  bracer("nearBracer", nearElbow, nearHand, [0.1, 0.3, 1])
  bracer("farBracer", farElbow, farHand, [0.3, 0.3, 1])

  // ---------- кулаки ----------

  /**
   * Кулак на рукояти. back — с какой стороны от неё запястье: там тыл ладони и костяшки,
   * оттуда пальцы спереди огибают рукоять. turn — в какую сторону огибают: 1 или -1
   */
  const FINGERS = [-4.9, -1.75, 1.45, 4.5]
  const fist = (name, { at, axis, back }, turn, wristAt) => {
    const fr = frameAlong(at, axis, back)
    const polar = (deg, r, k) => {
      const q = (deg * Math.PI) / 180
      return [Math.sin(q) * r * turn, k, Math.cos(q) * r]
    }
    const joints = FINGERS.map((k, i) => {
      const big = i === 1 || i === 2 ? 0.35 : 0
      return {
        k,
        big,
        knuckle: polar(48, 4.9 + big, k),
        middle: polar(128, 4.7 + big, k * 0.96),
      }
    })
    const palm = polar(0, 3.1, 0.2)
    const w = [fr.lx(...wristAt), fr.ly(...wristAt), fr.lz(...wristAt)]
    part({
      name,
      furry: true,
      contained: true,
      pin: framePin(fr),
      center: at,
      radius: 12,
      sdf(x, y, z) {
        const px = fr.lx(x, y, z)
        const py = fr.ly(x, y, z)
        const pz = fr.lz(x, y, z)
        const [ax, ay, az] = palm
        const [wx, wy, wz] = w
        let d = ellipsoid(px, py, pz, ax, ay, az, 4.6, 6.6, 4)
        d = smin(d, capsule(px, py, pz, ax, ay, az, wx, wy, wz, 4.6, 5), 2)
        const r = Math.sqrt(px * px + pz * pz)
        let fingers = 1e9
        for (const { k, big, knuckle, middle } of joints) {
          let one = Math.hypot(r - 4 - big, py - k) - 1.62
          const [kx, ky, kz] = knuckle
          const [mx, my, mz] = middle
          one = smin(one, sphere(px, py, pz, kx, ky, kz, 2), 0.9)
          one = smin(one, sphere(px, py, pz, mx, my, mz, 1.75), 0.9)
          fingers = smin(fingers, one, 0.35)
        }
        return smin(d, fingers, 0.8)
      },
      mat(x, y, z, out) {
        out.mat = M.FUR
        const px = fr.lx(x, y, z)
        const py = fr.ly(x, y, z)
        const pz = fr.lz(x, y, z)
        const turned = Math.atan2(px * turn, pz) // от запястья вокруг рукояти
        out.fur = turned > 0.55 || turned < -2 ? 0.5 : 0.95
        if (turned > 0.55 || turned < -2) {
          let gap = 9
          for (let i = 0; i < 3; i++)
            gap = Math.min(
              gap,
              Math.abs(py - (FINGERS[i] + FINGERS[i + 1]) / 2),
            )
          if (gap < 0.42) out.bias -= 0.4
        }
      },
      flow: (x, y, z) => {
        const px = fr.lx(x, y, z)
        const pz = fr.lz(x, y, z)
        // шерсть лежит вдоль пальцев
        return fr.dir(pz * turn, -0.8, -px * turn)
      },
      fur: { length: 2.4 },
    })
  }
  /** Когти на концах пальцев: загибаются вокруг рукояти, углы — как у пальцев */
  const claws = (name, { at, axis, back }, turn, from, to) => {
    const fr = frameAlong(at, axis, back)
    const polar = (deg, r, k) => {
      const q = (deg * Math.PI) / 180
      return [Math.sin(q) * r * turn, k, Math.cos(q) * r]
    }
    const list = FINGERS.map((k, i) => [
      polar(from, 5.1 + (i === 1 || i === 2 ? 0.3 : 0), k * 0.96),
      polar((from + to) / 2, 7, k * 0.94 - 0.2),
      polar(to, 7.3, k * 0.9 - 0.7),
    ])
    part({
      name,
      center: at,
      radius: 13,
      sdf(x, y, z) {
        const px = fr.lx(x, y, z)
        const py = fr.ly(x, y, z)
        const pz = fr.lz(x, y, z)
        let d = 1e9
        for (const [[ax, ay, az], [bx, by, bz], [cx, cy, cz]] of list) {
          d = Math.min(
            d,
            capsule(px, py, pz, ax, ay, az, bx, by, bz, 1.05, 0.8),
            capsule(px, py, pz, bx, by, bz, cx, cy, cz, 0.8, 0.2),
          )
        }
        return d
      },
      mat(x, y, z, out) {
        out.mat = M.CLAW
      },
    })
  }
  fist("farFist", far, -1, farHand)
  claws("farClaws", far, -1, 150, 196)
  claws("nearClaws", near, 1, 150, 196)
  fist("nearFist", near, 1, nearHand)

  // ---------- рукоять ----------

  const hilt = frameAlong(grip, axis, [0, 0, 1])
  part({
    name: "hilt",
    center: onHilt(-5),
    radius: 20,
    sdf(x, y, z) {
      const px = hilt.lx(x, y, z)
      const h = hilt.ly(x, y, z)
      const pz = hilt.lz(x, y, z)
      const r = Math.sqrt(px * px + pz * pz)
      let R = 2.35
      // эмиттер: раструб с двумя кольцами
      if (h > 5.6) R = h > 10.2 ? 3.3 : h > 9 ? 2.6 : h > 8 ? 3.1 : 2.5
      else if (h < HILT.pommel + 2.6) R = 2.9
      else if (h < -2) R += 0.22 * Math.sign(Math.sin(h * 3.6))
      return Math.max(r - R, h - HILT.emitter - 1, HILT.pommel - h) * 0.8
    },
    mat(x, y, z, out) {
      const h = hilt.ly(x, y, z)
      out.mat =
        h > 10.2 || (h > 8 && h < 9) || h < HILT.pommel + 2.6 ? M.GRIP : M.STEEL
      if (h < 5.6 && h > HILT.pommel + 2.6 && Math.sin(h * 3.6) < 0)
        out.bias -= 0.35
    },
  })

  // ---------- наплечники ----------

  const pauldron = (name, side) => {
    // a — наружу, b — вверх, c — вперёд; купол завален наружу
    const tiltOut = (24 * Math.PI) / 180
    const out3 = body.dir(side * Math.cos(tiltOut), -Math.sin(tiltOut), 0)
    const up3 = body.dir(side * Math.sin(tiltOut), Math.cos(tiltOut), 0)
    const fwd = body.dir(0, 0, 1)
    const at = body.at(side * 26.5, 74 + breathe, 0.5)
    const fr = new Frame(at, out3, up3, fwd)
    const RX = 15.5
    const RY = 13.5
    const RZ = 16
    part({
      name,
      center: at,
      radius: 21,
      sdf(x, y, z) {
        const pa = fr.lx(x, y, z)
        const pb = fr.ly(x, y, z)
        const pc = fr.lz(x, y, z)
        const low = pb + 2.2 + pa * 0.05 // над нижним срезом
        const inner = pa + 10.5 - Math.abs(pc) * 0.12 // от среза у шеи
        const edge = Math.min(low, inner)
        const rim = smoothstep(3.5, 3.1, edge)
        // гребень вдоль купола
        const ridge =
          edge > 2
            ? 0.5 * Math.exp(-((pc / 1.3) ** 2)) * smoothstep(2, 6, edge)
            : 0
        let d = ellipsoid(pa, pb, pc, 0, 0, 0, RX, RY, RZ) - rim * 0.95 - ridge
        d = smax(d, -low, 0.8)
        d = smax(d, -inner, 0.8)
        // нижняя пластина под куполом
        const low2 = pb + 8.6 + pa * 0.1
        const rim2 = smoothstep(2.5, 2.2, low2)
        let lame =
          ellipsoid(pa, pb, pc, -0.6, -1.5, 0, RX - 0.6, RY + 1.2, RZ) -
          rim2 * 0.7
        lame = smax(lame, -low2, 0.7)
        lame = smax(lame, pb + 1.8, 0.4)
        lame = smax(lame, -(pa + 6), 0.7)
        return Math.min(d, lame) * 0.9
      },
      mat(x, y, z, out) {
        const pa = fr.lx(x, y, z)
        const pb = fr.ly(x, y, z)
        const pc = fr.lz(x, y, z)
        const low = pb + 2.2 + pa * 0.05
        const inner = pa + 10.5 - Math.abs(pc) * 0.12
        const edge = Math.min(low, inner)
        // на крупном плане всё внимание лицу: плечи в тени
        if (pose.closeUp) out.bias -= 0.36
        if (low < -0.35) {
          const low2 = pb + 8.6 + pa * 0.1
          out.mat = low2 < 2.35 ? M.GOLD : M.JADE
          if (low2 > 2.35 && low2 < 2.9) out.bias -= 0.3
          return
        }
        if (edge < 3.4) {
          out.mat = M.GOLD
          // край обода светлее, посередине — заклёпки
          if (edge > 2.7) out.bias += 0.1
          const run = low < inner ? Math.atan2(pa, pc) * RZ : pc
          const k = ((run % 5.2) + 5.2) % 5.2
          const q = Math.hypot(k - 2.6, edge - 1.6)
          if (q < 0.62) out.bias += 0.4
          else if (q < 1) out.bias -= 0.35
          return
        }
        out.mat = M.JADE
        if (edge < 4.1) out.bias -= 0.32 // тень у обода
        out.panel = "pauldron"
        out.u = Math.atan2(pa, pc) * RZ * side
        out.v = Math.asin(clamp(pb / RY, -1, 1)) * RY
        out.bias += scratches(out.u, out.v)
      },
    })
  }
  pauldron("nearPauldron", -1)
  pauldron("farPauldron", 1)

  // ---------- бусина и кисть у ближнего наплечника ----------

  const bead = body.at(-14.2, 69.5 + breathe, 15.6)
  const tasselBend = (dy) =>
    pose.wind * 3.4 * clamp((-dy - 2) / 10, 0, 1.2) ** 1.4
  part({
    name: "tassel",
    center: add3(bead, [0, -6, 0]),
    radius: 13,
    sdf(x, y, z) {
      const dy = y - bead[1]
      const dx = x - bead[0] - tasselBend(dy)
      const dz = z - bead[2]
      let d = Math.sqrt(dx * dx + dy * dy + dz * dz) - 2.5
      d = Math.min(d, capsule(dx, dy, dz, 0, 2, -1, -4, 5.5, -3, 0.8, 0.8))
      d = Math.min(d, sphere(dx, dy, dz, 0.1, -3.6, 0.1, 1.4))
      const ang = Math.atan2(dx, dz)
      const fringe = capsule(
        dx,
        dy,
        dz,
        0.2,
        -5.4,
        0.1,
        0.5,
        -12.4,
        0.3,
        1.5,
        2.5,
      )
      d = Math.min(d, smax(fringe, -12.2 - dy, 0.4) + 0.18 * Math.sin(ang * 7))
      return d * 0.9
    },
    mat(x, y, z, out) {
      const dy = y - bead[1]
      const dx = x - bead[0] - tasselBend(dy)
      const r = Math.hypot(dx, dy, z - bead[2])
      out.mat = r < 2.75 ? M.JADE : dy < -2 && dy > -5.1 ? M.GOLD : M.CORD
      if (out.mat === M.JADE) out.bias += 0.12
      if (out.mat === M.CORD && dy < -5) {
        const strand = Math.sin(Math.atan2(dx - 0.2, z - bead[2]) * 9)
        out.bias += strand < -0.35 ? -0.32 : strand > 0.8 ? 0.12 : 0
      }
    },
  })

  // ---------- пояс, пряжка, юбка ----------

  /** Расстояние до боковой поверхности живота на высоте пояса */
  const waist = (x, y, z, rs, rf, fz) => {
    const s = body.lx(x, y, z)
    const f = body.lz(x, y, z) - fz
    const k = Math.sqrt((s / rs) ** 2 + (f / rf) ** 2)
    return (k - 1) * Math.min(rs, rf)
  }
  part({
    name: "belt",
    center: body.at(0, 33, 3),
    radius: 26,
    sdf(x, y, z) {
      const w = waist(x, y, z, 20.6, 18.4, 3)
      const ang = Math.atan2(body.lx(x, y, z), body.lz(x, y, z) - 3)
      const top = Math.max(Math.abs(w) - 1.4, Math.abs(y - 38.4) - 1.5)
      let d = top - 0.4
      for (const [k, phase] of [
        [35.2, 0],
        [32.4, 1.3],
      ]) {
        const twist = 0.28 * Math.sin(ang * 26 + (y - k) * 1.6 + phase)
        d = Math.min(d, Math.hypot(w - 0.6, y - k) - 1.65 - twist)
      }
      return d * 0.85
    },
    mat(x, y, z, out) {
      out.mat = y > 36.8 ? M.GOLD : M.CORD
    },
  })

  const buckle = new Frame(
    body.at(0, 34.6, 22.6),
    body.dir(1, 0, 0),
    body.dir(0, 1, 0),
    body.dir(0, 0, 1),
  )
  part({
    name: "buckle",
    center: buckle.o,
    radius: 9,
    sdf(x, y, z) {
      const px = buckle.lx(x, y, z)
      const py = buckle.ly(x, y, z)
      const pz = buckle.lz(x, y, z)
      const r = Math.hypot(px, py)
      const rim = smoothstep(5, 5.4, r) * 0.9
      const dome = 0.8 * (1 - (r / 5) ** 2) * (r < 5 ? 1 : 0)
      return smax(r - 7, Math.abs(pz) - 1.1 - rim - dome, 0.6) * 0.8
    },
    mat(x, y, z, out) {
      const px = buckle.lx(x, y, z)
      const py = buckle.ly(x, y, z)
      const r = Math.hypot(px, py)
      if (r > 5.1) {
        out.mat = M.GOLD
        return
      }
      // отпечаток лапы
      const paw =
        Math.hypot(px / 1.25, py + 1.3) < 1.75 ||
        [
          [-2.9, 0.7],
          [-1.05, 2.5],
          [1.05, 2.5],
          [2.9, 0.7],
        ].some(([a, b]) => Math.hypot(px - a, (py - b) * 0.85) < 0.95)
      out.mat = paw ? M.ORN : M.JADE
      if (r > 4.6) out.bias -= 0.3
    },
  })

  part({
    name: "skirt",
    center: body.at(0, 20, 3),
    radius: 34,
    sdf(x, y, z) {
      const s = body.lx(x, y, z)
      const drop = 32 - y
      const flare = clamp(drop, 0, 30) * 0.24
      const ang = Math.atan2(s, body.lz(x, y, z) - 3)
      const fold =
        (0.7 + 0.5 * Math.abs(pose.wind)) *
        Math.sin(ang * 7 + 0.8 + pose.wave) *
        clamp(drop / 14, 0, 1)
      const w = waist(x, y, z, 20 + flare, 18 + flare, 3) - fold
      // спереди разрез: там полотнище
      const slit = 0.2 - Math.abs(ang) * 0.9
      return Math.max(Math.abs(w) - 0.7, y - 32, 12 - y, slit * 10) * 0.75
    },
    mat(x, y, z, out) {
      const ang = Math.abs(Math.atan2(body.lx(x, y, z), body.lz(x, y, z) - 3))
      const side = (ang - 0.22) * 20
      out.mat = side < 2.2 || y < 15 ? M.GOLD : M.JADE
      if (out.mat === M.JADE && side < 2.9) out.bias -= 0.25
    },
  })
  /** Полотнище на ветру: чем ниже, тем дальше сносит, и по нему бежит волна */
  const loinBend = (drop) =>
    pose.wind *
    (8 * (drop / 27) ** 1.7 +
      1.5 * Math.sin(drop * 0.34 - pose.wave) * (drop / 27))
  part({
    name: "loin",
    center: body.at(0, 18, 23),
    radius: 18 + 9 * Math.abs(pose.wind),
    sdf(x, y, z) {
      const drop = clamp(31 - y, 0, 30)
      const s = body.lx(x, y, z) - loinBend(drop)
      const f = body.lz(x, y, z)
      const surf =
        21.6 +
        drop * 0.16 +
        0.5 * Math.sin(s * 0.9 + 0.6) * clamp(drop / 10, 0, 1)
      return (
        Math.max(Math.abs(f - surf) - 0.6, Math.abs(s) - 5.6, y - 31, 4 - y) *
        (pose.wind ? 0.6 : 0.8)
      )
    },
    mat(x, y, z, out) {
      const s = Math.abs(body.lx(x, y, z) - loinBend(clamp(31 - y, 0, 30)))
      out.mat = s > 4.1 || y < 6.4 ? M.GOLD : M.JADE
      if (out.mat === M.JADE && s > 3.4) out.bias -= 0.25
    },
  })

  // ---------- голова ----------

  /** Глаз: центр и радиус; второй — зеркально */
  const EYE = [5.7, 2, 8]
  const EYE_R = 2.25
  part({
    name: "head",
    furry: true,
    pin: framePin(head),
    center: head.at(0, 0, 3),
    radius: 24,
    sdf(x, y, z) {
      const hx = head.lx(x, y, z)
      const hy = head.ly(x, y, z)
      const hz = head.lz(x, y, z)
      const ax = Math.abs(hx)
      let d = ellipsoid(hx, hy, hz, 0, 2, -2, 12.4, 10.4, 11.5)
      d = smin(d, ellipsoid(hx, hy, hz, 0, 0.8, 4.2, 9.8, 8.6, 6.6), 3)
      d = smin(d, ellipsoid(ax, hy, hz, 8.6, -4, 0.8, 7, 7.2, 7.2), 3)
      d = smin(d, ellipsoid(ax, hy, hz, 6.4, -4.2, 5.2, 4.6, 4.4, 4.6), 3)
      d = smin(d, ellipsoid(ax, hy, hz, 4.6, -6.6, 4.6, 5.2, 4.2, 5.2), 2.5)
      // морда: короткая и высокая
      d = smin(d, ellipsoid(hx, hy, hz, 0, -2.9, 9, 6.2, 5, 6.4), 2.4)
      d = smin(d, capsule(hx, hy, hz, 0, 4.2, 7.2, 0, 0.7, 14.2, 2.6, 2.4), 2.4)
      d = smin(d, ellipsoid(ax, hy, hz, 2.5, -4.1, 12.8, 3.2, 2.8, 3.3), 1)
      d = smin(d, ellipsoid(hx, hy, hz, 0, -8, 10, 3.9, 2.3, 4.1), 1.2)
      // надбровья сведены к носу и нависают над глазами, скулы под ними
      d = smin(
        d,
        capsule(ax, hy, hz, 2.6, 3.6, 10.1, 7.6, 5.4, 6.9, 1.8, 0.9),
        2.4,
      )
      d = smin(d, ellipsoid(ax, hy, hz, 6.9, -1.5, 7.6, 3.6, 2.6, 3), 3)
      d = smax(d, -ellipsoid(ax, hy, hz, 5.9, 2.1, 10.4, 2.9, 1.7, 2.2), 1)
      // складки между бровями
      if (hz > 6 && ax < 2.6 && hy > 2.5)
        d +=
          0.32 *
          pose.frown *
          Math.exp(-(((ax - 0.95) / 0.42) ** 2)) *
          smoothstep(3, 4.4, hy) *
          smoothstep(8.4, 6.6, hy)
      // уши: круглые, толстые, на углах макушки
      let ear = ellipsoid(ax, hy, hz, 9.6, 9.8, -2.6, 4.7, 4.8, 2.9)
      ear = smax(ear, -ellipsoid(ax, hy, hz, 9.9, 10.3, 0.7, 2.7, 2.8, 2), 0.9)
      d = smin(d, ear, 1.8)
      return d
    },
    mat(x, y, z, out) {
      const hx = head.lx(x, y, z)
      const hy = head.ly(x, y, z)
      const hz = head.lz(x, y, z)
      const ax = Math.abs(hx)
      out.rim = 1 - smoothstep(-1, 5, hz)
      // ухо изнутри
      if (Math.hypot(ax - 9.9, hy - 10.3) < 2.75 && hz > -2.6 && hz < 1.2) {
        out.mat = M.EAR
        out.fur = 0
        return
      }
      // светлая маска: край — крупные клочья
      const turn = Math.atan2(hy + 0.6, hx)
      const saw = Math.abs(((turn * 3.4) % 1) + (turn < 0 ? 1 : 0) - 0.5) * 2
      const rag = 0.13 * saw + 0.05 * noise3(hx * 0.6 + 9, hy * 0.6, 3)
      const reach = Math.hypot(hx / 12.1, (hy + 0.6) / (hy > 0 ? 9.9 : 11))
      const mask = reach < 0.93 + rag && hz > -1.4 + 14 * (rag - 0.06)
      out.mat = mask ? M.CREAM : M.FUR
      // на морде и лбу шерсть короткая, к щекам и загривку длиннее
      const front = smoothstep(2, 9, hz)
      out.ao = 1 - 0.65 * smoothstep(1, 6, hz)
      out.fur = (hy > 7 ? 1.7 : 3.4) * (1 - front) + 0.75 * front
      if (!mask) return
      // тёмные пятна у глаз: опущены к носу, как сведённые брови, но с ним не смыкаются
      const ex = ax - 6.6
      const ey = hy - 2.5
      const c = Math.cos(0.42)
      const s = Math.sin(0.42)
      const eu = ex * c + ey * s
      const ev = -ex * s + ey * c
      const spot = Math.hypot(
        eu / (eu < 0 ? 3.5 : 4),
        ev / (ev < 0 ? 3.1 : 2.5),
      )
      if (spot + 0.06 * noise3(hx * 1.4, hy * 1.4, 11) < 1 && hz > 3) {
        out.mat = M.PATCH
        out.fur = 1.1
      }
      // линия рта: от середины под носом к углам, вниз
      const mouthY =
        -6.35 + 0.35 * Math.exp(-((ax / 1.2) ** 2)) - 0.045 * ax * ax
      if (hz > 7.5 && ax < 5.6 && Math.abs(hy - mouthY) < 0.4) {
        out.mat = M.MOUTH
        out.fur = 0
        out.fine = true
      }
      if (hz > 14 && ax < 0.3 && hy < -2 && hy > -6) {
        out.mat = M.MOUTH
        out.fur = 0
        out.fine = true
      }
      if (
        hz > 6 &&
        hy > 3 &&
        hy < 6 &&
        Math.abs(ax - 0.95 - (hy - 2.9) * 0.1) < 0.17
      ) {
        out.bias -= 0.3 * pose.frown
        out.fur = 0
        out.fine = true
      }
      // точки, откуда растут усы
      for (const [wx, wy] of [
        [3.3, -3.3],
        [4.7, -3.9],
        [3.9, -4.7],
      ])
        if (hz > 9 && Math.hypot(ax - wx, hy - wy) < 0.26) {
          out.mat = M.MOUTH
          out.fur = 0
          out.fine = true
        }
      // тёмная борода от углов рта
      if (hy < mouthY - 1.5 && hz > 5.5 && ax < 5.4) out.mat = M.BEARD
      if (hy < mouthY - 0.3 && ax > 4.2 && ax < 6 && hz > 6) out.mat = M.BEARD
    },
    flow: (x, y, z) => {
      const hx = head.lx(x, y, z)
      const hy = head.ly(x, y, z)
      const hz = head.lz(x, y, z)
      if (hy > 7 && Math.abs(hx) > 6)
        return head.dir(Math.sign(hx) * 0.5, 0.7, -0.2)
      // от носа назад и наружу, на щеках — вниз
      return head.dir(
        hx * 0.1,
        (hy - 1) * 0.05 - 0.35,
        -0.6 - (hz > 9 ? 0.4 : 0),
      )
    },
    fur: { length: 3.6 },
  })

  // Веки: доли сферы сверху и снизу. Верхнее скошено к носу — взгляд исподлобья
  part({
    name: "lids",
    center: head.at(0, EYE[1], EYE[2]),
    radius: 9.5,
    sdf(x, y, z) {
      const ex = Math.abs(head.lx(x, y, z)) - EYE[0]
      const ey = head.ly(x, y, z) - EYE[1]
      const ez = head.lz(x, y, z) - EYE[2]
      const ball = Math.sqrt(ex * ex + ey * ey + ez * ez) - EYE_R - 0.32
      const open = pose.lids
      const upper = -0.66 + open * 1.31 + (0.1 + 0.26 * open) * ex
      const lower = -0.62 - open * 0.55 + 0.1 * ex
      return Math.min(
        smax(ball, upper - ey, 0.25),
        smax(ball, ey - lower, 0.25),
      )
    },
    mat(x, y, z, out) {
      out.mat = M.PATCH
      out.bias += 0.06
      if (!pose.closeUp) return
      out.mat = M.LID
      const ex = Math.abs(head.lx(x, y, z)) - EYE[0]
      const ey = head.ly(x, y, z) - EYE[1]
      const open = pose.lids
      // от кромки века: ресничный край тёмный, над ним влажный блик, выше складка
      const upper = -0.66 + open * 1.31 + (0.1 + 0.26 * open) * ex
      const lower = -0.62 - open * 0.55 + 0.1 * ex
      const edge = ey > (upper + lower) / 2 ? ey - upper : lower - ey
      const top = ey > (upper + lower) / 2
      if (edge < (top ? 0.3 : 0.16)) out.bias -= 0.6
      else if (edge < (top ? 0.52 : 0.34)) out.bias += top ? 0.3 : 0.45
      const fold = 1.18 + 0.2 * open - 0.1 * ex * ex
      out.bias -= 0.5 * Math.exp(-(((ey - fold) / 0.13) ** 2))
      out.bias += 0.25 * smoothstep(-0.4, 0.9, ey)
      // к краю глазницы веко уходит в тёмную шерсть
      out.bias -= 0.5 * smoothstep(1.5, 2.5, Math.hypot(ex, ey))
    },
  })

  part({
    name: "nose",
    center: head.at(0, 0, 16),
    radius: 5,
    sdf(x, y, z) {
      const hx = head.lx(x, y, z)
      const hy = head.ly(x, y, z)
      const hz = head.lz(x, y, z)
      let d = ellipsoid(hx, hy, hz, 0, 0.3, 15.6, 3.3, 1.9, 2.1)
      d = smin(d, ellipsoid(hx, hy, hz, 0, -1.1, 15.4, 1.8, 1.7, 1.7), 1.2)
      return d
    },
    mat(x, y, z, out) {
      out.mat = M.NOSE
      if (pose.closeUp) out.bias += 0.42
      const hx = Math.abs(head.lx(x, y, z))
      const hy = head.ly(x, y, z)
      if (Math.hypot((hx - 1.75) / 0.95, (hy + 0.35) / 0.6) < 1) out.bias -= 0.8
    },
  })

  part({
    name: "eyes",
    center: head.at(0, EYE[1], EYE[2]),
    radius: 9,
    sdf(x, y, z) {
      const hx = head.lx(x, y, z)
      const hy = head.ly(x, y, z)
      const hz = head.lz(x, y, z)
      return sphere(Math.abs(hx), hy, hz, ...EYE, EYE_R)
    },
    mat(x, y, z, out) {
      const hx = head.lx(x, y, z)
      const cx = Math.sign(hx) * EYE[0] + pose.gaze[0] * EYE_R
      const cy = EYE[1] + pose.gaze[1] * EYE_R
      const r = Math.hypot(hx - cx, head.ly(x, y, z) - cy)
      const hy = head.ly(x, y, z)
      out.mat = r < 0.62 ? M.PUPIL : r < 1.55 ? M.EYE : M.SCLERA
      // тень века на глазу и блик от клинка
      if (out.mat === M.EYE && hy > cy + 0.2) out.bias -= 0.3
      if (!pose.closeUp) {
        if (Math.hypot(hx - cx - 0.62, hy - cy - 0.34) < 0.3) out.mat = M.GLINT
        return
      }
      // крупно: волокна от зрачка к краю, тёмный ободок, снизу радужка светится сильнее
      if (out.mat === M.EYE) {
        const turn = Math.atan2(hy - cy, hx - cx)
        const wheel = [Math.cos(turn), Math.sin(turn)]
        const fibre = (k, seed) =>
          noise3(wheel[0] * k + seed, wheel[1] * k, r * 0.9 + seed)
        out.bias += 0.26 * fibre(6, 3) + 0.2 * fibre(15, 7)
        out.bias += 0.22 * smoothstep(0.95, 0.66, r)
        out.bias -= 0.5 * smoothstep(1.2, 1.5, r)
        out.bias += 0.3 * smoothstep(0.3, -1.1, hy - cy)
      }
      // отражение луны и второй, слабый блик напротив
      if (Math.hypot(hx - cx + 0.62, (hy - cy - 0.5) * 1.1) < 0.33)
        out.mat = M.GLINT
      if (Math.hypot(hx - cx - 0.66, hy - cy + 0.62) < 0.13) out.mat = M.GLINT
    },
  })

  /** Борода на ветру: кончик сносит сильнее */
  const beardBend = (hy) =>
    pose.wind * 3 * clamp((-hy - 10) / 11, 0, 1.3) ** 1.6
  part({
    name: "beard",
    furry: true,
    pin: {
      local(x, y, z) {
        const hy = head.ly(x, y, z)
        return [head.lx(x, y, z) - beardBend(hy), hy, head.lz(x, y, z)]
      },
      world: (hx, hy, hz) => head.at(hx + beardBend(hy), hy, hz),
    },
    center: head.at(0, -14, 9.5),
    radius: 11 + 3 * Math.abs(pose.wind),
    sdf(x, y, z) {
      const hy = head.ly(x, y, z)
      const hx = head.lx(x, y, z) - beardBend(hy)
      const hz = head.lz(x, y, z)
      let d = capsule(
        hx * 0.92,
        hy,
        hz,
        0,
        -9.6,
        9.4,
        0.4,
        -20.5,
        10.4,
        4.1,
        0.5,
      )
      d = smin(
        d,
        ellipsoid(Math.abs(hx), hy, hz, 3.4, -9, 8.2, 2.6, 2.8, 3),
        1.5,
      )
      return d
    },
    mat(x, y, z, out) {
      out.mat = M.BEARD
    },
    flow: (x, y, z) => {
      const hy = head.ly(x, y, z)
      const slope = pose.wind ? (beardBend(hy - 1) - beardBend(hy)) * 0.9 : 0
      return head.dir(slope, -1, 0.05)
    },
    fur: { length: 5 },
  })

  // ---------- ноги ----------

  if (pose.legs)
    for (const side of [-1, 1]) {
      const name = side < 0 ? "near" : "far"
      const hip = body.at(side * 10, 28, 0)
      const knee = body.at(side * 12.5, 17, 4.5)
      const ankle = body.at(side * 15, 6, 0)
      part({
        name: `${name}Leg`,
        furry: true,
        pin: limbPin(hip, knee, ankle, [0.2, 0.3, 1]),
        center: mix3(hip, ankle, 0.5),
        radius: 25,
        sdf(x, y, z) {
          const d = capsule(x, y, z, ...hip, ...knee, 10.5, 8.6)
          return smin(d, capsule(x, y, z, ...knee, ...ankle, 8.2, 6.4), 3)
        },
        mat(x, y, z, out) {
          out.mat = M.FUR
        },
        flow: () => [0, -1, 0],
        fur: { length: 4 },
      })

      // щиток на голени: зелёная пластина в золотой оправе, как на наручах
      const shin = frameAlong(knee, sub3(ankle, knee), body.dir(0, 0, 1))
      const L = Math.hypot(...sub3(ankle, knee))
      part({
        name: `${name}Greave`,
        center: mix3(knee, ankle, 0.5),
        radius: 15,
        sdf(x, y, z) {
          const t = shin.ly(x, y, z) / L
          const r = Math.hypot(shin.lx(x, y, z), shin.lz(x, y, z))
          const rim = t < 0.24 || t > 0.72 ? 0.8 : 0
          return (
            smax(r - 8.6 + 1 * t - rim, (Math.abs(t - 0.46) - 0.44) * L, 0.6) *
            0.8
          )
        },
        mat(x, y, z, out) {
          const t = shin.ly(x, y, z) / L
          out.mat = t < 0.24 || t > 0.72 ? M.GOLD : M.JADE
        },
      })

      // лапа носком чуть наружу, четыре светлых пальца с когтями
      const paw = frame(body.at(side * 15.5, 0, 3), pose.bodyYaw + side * 16)
      const TOES = [-5.4, -1.9, 1.9, 5.4]
      part({
        name: `${name}Paw`,
        furry: true,
        pin: framePin(paw),
        center: paw.at(0, 4, 4),
        radius: 16,
        sdf(x, y, z) {
          const px = paw.lx(x, y, z)
          const pz = paw.lz(x, y, z)
          let d = ellipsoid(px, y, pz, 0, 4, 3, 7.4, 5, 9.5)
          for (const t of TOES)
            d = smin(
              d,
              sphere(px, y, pz, t, 2.8, 11 - Math.abs(t) * 0.35, 2.5),
              1,
            )
          return smax(d, -y, 0.5)
        },
        mat(x, y, z, out) {
          out.mat = paw.lz(x, y, z) > 9.4 ? M.CREAM : M.FUR
          out.fur = 1
        },
        flow: () => paw.dir(0, -0.4, 1),
        fur: { length: 1.6 },
      })
      part({
        name: `${name}PawClaws`,
        center: paw.at(0, 2, 13),
        radius: 10,
        sdf(x, y, z) {
          const px = paw.lx(x, y, z)
          const pz = paw.lz(x, y, z)
          let d = 1e9
          for (const t of TOES) {
            const tip = 12.8 - Math.abs(t) * 0.35
            d = Math.min(
              d,
              capsule(px, y, pz, t, 2.6, tip, t, 0.7, tip + 3.4, 1, 0.3),
            )
          }
          return d
        },
        mat(x, y, z, out) {
          out.mat = M.CLAW
        },
      })
    }

  return {
    groups,
    /** Начало и конец клинка */
    blade: [bladeFrom, bladeTo],
    /** Середины глаз: от них расходится свечение на крупном плане */
    eyes: [-1, 1].map((side) => head.at(side * EYE[0], EYE[1], EYE[2] + EYE_R)),
  }
}
