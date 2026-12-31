// Звук ролика. Записей нет, всё синтезируется: ветер и сверчки, струны кото, барабаны тайко,
// вспышка и гул клинка. Моменты событий берутся из сцен, поэтому звук не разъедется с картинкой.
//
// Каждый голос — функция, которая возвращает моно-дорожку; mix раскладывает их по времени,
// громкости и сторонам и добавляет общий отзвук
import { rng } from "../../tools/art/lib.mjs"
import { CUES, SHOTS } from "./shots.mjs"
import { clamp, lerp, smoothstep } from "./sdf.mjs"

export const RATE = 48000
const TAU = Math.PI * 2
const samples = (seconds) => Math.round(seconds * RATE)
const make = (seconds, f) => {
  const out = new Float32Array(samples(seconds))
  for (let i = 0; i < out.length; i++) out[i] = f(i / RATE, i)
  return out
}
const noise = (seed) => {
  const random = rng(seed)
  return () => random() * 2 - 1
}

/** Фильтр с управляемой частотой; kind — "low", "band" или "high" */
function filter(input, cutoff, q = 0.7, kind = "low") {
  let a = 0
  let b = 0
  const out = new Float32Array(input.length)
  const moving = typeof cutoff === "function"
  let g = 0
  for (let i = 0; i < input.length; i++) {
    if (!i || (moving && i % 16 === 0)) {
      const hz = moving ? cutoff(i / RATE) : cutoff
      g = Math.tan((Math.PI * clamp(hz, 20, RATE * 0.45)) / RATE)
    }
    const k = 1 / q
    const m = 1 / (1 + g * (g + k))
    const v = input[i] - b
    const band = m * (a + g * v)
    const low = b + g * band
    a = 2 * band - a
    b = 2 * low - b
    out[i] =
      kind === "low"
        ? low
        : kind === "band"
          ? band * k
          : input[i] - k * band - low
  }
  return out
}

/** Пила без слышимых ступеней на высоких */
function saw(phase, step) {
  const t = phase % 1
  let v = 2 * t - 1
  if (t < step) v -= (t / step - 1) ** 2 * -1
  else if (t > 1 - step) v -= ((t - 1) / step + 1) ** 2
  return v
}

// ---------- ночь ----------

/** Порывы ветра: медленная волна 0..1, у каждой стороны своя */
const gustOf = (t, side) =>
  0.5 +
  0.3 * Math.sin(t * 0.9 + side * 1.3) +
  0.2 * Math.sin(t * 2.17 + side * 2.6 + 1)

function wind(seconds, side) {
  const next = noise(101 + side)
  const raw = filter(make(seconds, next), 1400)
  const body = filter(raw, (t) => 240 + 420 * gustOf(t, side), 1.1, "band")
  // свист в бамбуке
  const whistle = filter(raw, (t) => 900 + 500 * gustOf(t, side + 3), 7, "band")
  return body.map((v, i) => {
    const g = gustOf(i / RATE, side)
    return v * (0.35 + 0.9 * g) + whistle[i] * 0.35 * g * g
  })
}

/** Сверчок: короткие трели на одной высоте */
function cricket(seconds, hz, seed) {
  const random = rng(seed)
  const out = new Float32Array(samples(seconds))
  let t = random() * 0.6
  while (t < seconds - 0.2) {
    const pulses = 3 + Math.floor(random() * 2)
    for (let p = 0; p < pulses; p++) {
      const from = samples(t + p * 0.027)
      const length = samples(0.017)
      for (let i = 0; i < length && from + i < out.length; i++)
        out[from + i] +=
          Math.sin((TAU * hz * i) / RATE) *
          Math.sin((Math.PI * i) / length) ** 2
    }
    t += 0.45 + random() * 0.5
  }
  return out
}

/** Низкий тянущийся аккорд: квинта на ре; open(t) — насколько он раскрыт */
function drone(seconds, open) {
  const VOICES = [73.42, 73.62, 110, 110.27, 146.83, 146.4]
  const phases = VOICES.map((_, i) => i * 0.37)
  const raw = make(seconds, () => {
    let v = 0
    VOICES.forEach((hz, i) => {
      phases[i] += hz / RATE
      v += saw(phases[i], hz / RATE) * (i > 3 ? 0.5 : 1)
    })
    return v / VOICES.length
  })
  return filter(raw, (t) => 130 + 520 * open(t), 0.8).map(
    (v, i) => v * open(i / RATE),
  )
}

// ---------- музыка ----------

/** Щипок струны (Карплус — Стронг): шум бежит по кругу длиной в период и мягко гаснет */
export function pluck(hz, seconds, seed, bright = 0.6) {
  const period = RATE / hz - 0.5
  const n = Math.floor(period)
  const frac = period - n
  const next = noise(seed)
  const line = new Float32Array(n + 1)
  let smooth = 0
  for (let i = 0; i <= n; i++) {
    smooth += (next() - smooth) * bright
    line[i] = smooth
  }
  // щипок у края струны: пропадает часть обертонов, звук суше
  const near = Math.floor(n * 0.13)
  for (let i = n; i >= near; i--) line[i] -= line[i - near] * 0.7
  const decay = 10 ** (-3 / (hz * seconds * 0.9))
  let last = 0
  let at = 0
  return make(seconds, (t) => {
    const a = line[at]
    const b = line[(at + 1) % (n + 1)]
    const now = b + (a - b) * frac
    line[at] = (now + last) * 0.5 * decay
    last = now
    at = (at + 1) % (n + 1)
    return now * smoothstep(seconds, seconds * 0.8, t)
  })
}

/** Удар тайко: мембрана с падающей высотой и щелчок палки */
function taiko(hz, seconds, force = 1, seed = 7) {
  const next = noise(seed)
  let phase = 0
  let click = 0
  return make(seconds, (t) => {
    const f = hz * (1 + 0.85 * Math.exp(-t / 0.028))
    phase += f / RATE
    click += (next() - click) * 0.16
    const skin =
      Math.sin(TAU * phase) * Math.exp(-t / (0.26 + 0.1 * force)) +
      0.55 * Math.sin(TAU * phase * 1.59 + 0.4) * Math.exp(-t / 0.13) +
      0.32 * Math.sin(TAU * phase * 2.14 + 1.1) * Math.exp(-t / 0.075)
    const stick = click * 2.6 * Math.exp(-t / 0.014)
    return (
      Math.tanh((skin + stick) * (0.9 + 0.7 * force)) *
      smoothstep(seconds, seconds * 0.7, t)
    )
  })
}

/** Звон, когда открываются глаза: далёкая поющая чаша */
function bowl(seconds) {
  const PARTIALS = [
    [1, 1],
    [1.006, 0.6],
    [2.71, 0.42],
    [5.15, 0.2],
    [8.2, 0.08],
  ]
  return make(seconds, (t) => {
    let v = 0
    for (const [ratio, power] of PARTIALS)
      v +=
        power *
        Math.sin(TAU * 587.33 * ratio * t) *
        Math.exp((-t * (1.1 + ratio * 0.5)) / (seconds * 0.4))
    return v * smoothstep(0, 0.02, t) * smoothstep(seconds, seconds * 0.7, t)
  })
}

/** Выдох: мягкий шум совсем рядом */
const breath = (seconds, seed) =>
  filter(
    make(seconds, noise(seed)),
    (t) => 1500 - 800 * (t / seconds),
    0.9,
    "band",
  ).map((v, i) => v * Math.sin(Math.PI * (i / RATE / seconds) ** 0.6) ** 2)

/** Нарастание перед вспышкой */
const riser = (seconds) =>
  filter(
    make(seconds, noise(31)),
    (t) => 220 * 12 ** (t / seconds),
    1.6,
    "band",
  ).map(
    (v, i) =>
      v *
      (i / RATE / seconds) ** 3 *
      smoothstep(seconds, seconds - 0.02, i / RATE),
  )

// ---------- клинок ----------

/** Клинок вырывается из рукояти: шипение, у которого сперва взлетает высота, и треск */
function ignition(seconds) {
  const next = noise(53)
  const sweep = (t) =>
    t < 0.16
      ? 500 * 11 ** (t / 0.16)
      : lerp(5500, 1300, smoothstep(0.16, 0.7, t))
  const hiss = filter(make(seconds, next), sweep, 1.3, "band")
  const random = rng(59)
  let spark = 0
  return hiss.map((v, i) => {
    const t = i / RATE
    if (random() < 0.004 * Math.exp(-t * 7)) spark = 1
    spark *= 0.985
    const level =
      smoothstep(0, 0.012, t) * Math.exp(-Math.max(0, t - 0.1) * 5.5)
    return v * level * 1.4 + next() * spark * 0.22 * level
  })
}

/** Гул: низкие пилы с биениями; pitch — множитель высоты, растёт на вспышке */
function hum(seconds, pitch) {
  const BASE = 92.5
  const VOICES = [
    [1, 1],
    [1.0075, 0.8],
    [2.003, 0.42],
    [3.01, 0.2],
  ]
  const phases = VOICES.map((_, i) => i * 0.21)
  const raw = make(seconds, (t) => {
    let v = 0
    const k = pitch(t)
    VOICES.forEach(([ratio, power], i) => {
      const step = (BASE * ratio * k) / RATE
      phases[i] += step
      v += saw(phases[i], step) * power
    })
    return v * 0.4
  })
  const warm = filter(raw, 820, 0.9)
  const fizz = filter(make(seconds, noise(67)), 2600, 1.2, "band")
  return warm.map((v, i) => {
    const t = i / RATE
    const beat =
      1 + 0.16 * Math.sin(TAU * 9.3 * t) + 0.07 * Math.sin(TAU * 13.7 * t)
    return (v + fizz[i] * 0.05) * beat
  })
}

// ---------- отзвук ----------

/** Зал: гребёнки и рассеиватели Шрёдера, у правой стороны задержки чуть длиннее */
function reverb(input, spread) {
  const at = (n) => Math.round(((n + spread) * RATE) / 44100)
  const combs = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617].map(at)
  const out = new Float32Array(input.length)
  for (const size of combs) {
    const line = new Float32Array(size)
    let damp = 0
    let k = 0
    for (let i = 0; i < input.length; i++) {
      const v = line[k]
      out[i] += v
      damp = v * 0.68 + damp * 0.32
      line[k] = input[i] + damp * 0.86
      if (++k === size) k = 0
    }
  }
  for (const size of [556, 441, 341, 225].map(at)) {
    const line = new Float32Array(size)
    let k = 0
    for (let i = 0; i < out.length; i++) {
      const v = line[k]
      const now = out[i]
      out[i] = v - now
      line[k] = now + v * 0.5
      if (++k === size) k = 0
    }
  }
  return out.map((v) => v / combs.length)
}

// ---------- сведение ----------

/** Начала сцен, секунды */
const starts = []
SHOTS.reduce((t, { seconds }) => {
  starts.push(t)
  return t + seconds
}, 0)
const [, FACE, SABER, DARK] = starts
export const LENGTH = starts.at(-1) + SHOTS.at(-1).seconds
const OPEN = FACE + CUES.open + 0.1
const IGNITE = SABER + CUES.ignite
const TURN = SABER + CUES.turn

/** Мотив кото: [секунда, нота, громкость]. Лад — ре, ми, фа, ля, си-бемоль */
const D3 = 146.83
const D4 = 293.66
const E4 = 329.63
const F4 = 349.23
const A4 = 440
const B4 = 466.16
const MOTIF = [
  [0.75, D4, 0.55],
  [0.77, D3, 0.5],
  [1.35, A4, 0.6],
  [1.8, B4, 0.66],
  [2.12, A4, 0.5],
  [2.8, F4, 0.6],
  [3.26, E4, 0.55],
  [4.1, D4, 0.75],
  [4.12, D3, 0.7],
]

/** Все голоса: [имя, начало, дорожка, громкость, сторона −1..1, доля отзвука] */
function score() {
  const quiet = (t) => smoothstep(0, 1.2, t) * smoothstep(DARK + 0.3, DARK, t)
  const night = LENGTH
  const list = []
  const add = (name, at, track, gain, pan = 0, wet = 0.2) =>
    list.push({ name, at, track, gain, pan, wet })
  for (const side of [-1, 1])
    add(
      "ветер",
      0,
      wind(night, side).map((v, i) => v * quiet(i / RATE)),
      0.22,
      side * 0.8,
      0.05,
    )
  // сверчки замолкают, когда открываются глаза
  for (const [hz, seed, pan, gain] of [
    [4310, 3, -0.7, 0.021],
    [4620, 8, 0.6, 0.016],
    [4050, 5, 0.15, 0.01],
  ])
    add(
      "сверчки",
      0,
      cricket(OPEN, hz, seed).map(
        (v, i) =>
          v *
          smoothstep(0.2, 1.4, i / RATE) *
          smoothstep(OPEN, OPEN - 0.25, i / RATE),
      ),
      gain,
      pan,
      0.25,
    )
  add(
    "аккорд",
    0,
    drone(night, (t) => {
      const calm = 0.3 * smoothstep(0.6, 4, t)
      const tense = 0.32 * smoothstep(OPEN, IGNITE, t)
      const full = 0.3 * smoothstep(IGNITE, IGNITE + 0.6, t)
      return (calm + tense + full) * smoothstep(DARK + 0.1, DARK, t)
    }),
    0.4,
    0,
    0.25,
  )
  MOTIF.forEach(([at, hz, gain], n) =>
    add(
      "кото",
      at,
      pluck(hz, 3.2, 200 + n),
      gain * 0.5,
      n % 2 ? 0.25 : -0.2,
      0.5,
    ),
  )
  add("кото", FACE + 0.02, pluck(D3 / 2, 3.6, 230, 0.5), 0.45, 0, 0.5)

  add("тайко", FACE, taiko(70, 1.6, 0.7), 0.42, -0.1, 0.4)
  add("выдох", FACE + 0.3, breath(1.4, 41), 0.1, 0.1, 0.15)
  add("тайко", OPEN, taiko(78, 1.6, 0.9, 9), 0.6, 0.08, 0.4)
  add("чаша", OPEN, bowl(3.4), 0.1, 0.1, 0.6)
  add("выдох", FACE + 2.55, breath(1.2, 43), 0.08, 0.1, 0.15)
  add("тайко", SABER, taiko(66, 1.4, 0.5, 11), 0.32, 0, 0.4)

  add("нарастание", IGNITE - 0.95, riser(0.95), 0.5, 0, 0.2)
  add("тайко", IGNITE, taiko(60, 2.4, 1.2, 13), 0.66, 0, 0.45)
  add("вспышка", IGNITE, ignition(1.6), 0.62, 0.15, 0.3)
  const ring = DARK - IGNITE
  add(
    "гул",
    IGNITE,
    hum(
      ring,
      (t) =>
        0.55 +
        0.45 * smoothstep(0, 0.26, t) +
        0.16 * Math.exp(-(((t - 0.24) / 0.1) ** 2)),
    ).map((v, i) => {
      const t = i / RATE
      return (
        v *
        smoothstep(0, 0.05, t) *
        (1 + 0.8 * Math.exp(-(((t - 0.25) / 0.16) ** 2))) *
        smoothstep(ring, ring - 0.02, t)
      )
    }),
    0.34,
    0.12,
    0.12,
  )
  // удар на повороте головы, дальше барабаны ведут к последнему — на нём экран гаснет
  for (const [at, force, gain, pan] of [
    [IGNITE + 1.55, 0.6, 0.34, -0.12],
    [TURN, 0.9, 0.5, 0.08],
    [DARK - 1.1, 0.8, 0.46, -0.12],
    [DARK - 0.75, 0.6, 0.36, 0.14],
    [DARK - 0.4, 0.8, 0.46, 0.14],
  ])
    add("тайко", at, taiko(74, 1.3, force, 17), gain, pan, 0.4)
  add("тайко", DARK, taiko(58, 0.9, 1.2, 19), 0.72, 0, 0.8)
  return list
}

/** Сводит голоса; возвращает стерео и громкость каждого голоса для проверки */
export function mix() {
  const total = samples(LENGTH)
  const dry = [new Float32Array(total), new Float32Array(total)]
  const send = [new Float32Array(total), new Float32Array(total)]
  const levels = new Map()
  for (const { name, at, track, gain, pan, wet } of score()) {
    const from = samples(at)
    // равная мощность по сторонам
    const turn = ((pan + 1) * Math.PI) / 4
    const sides = [Math.cos(turn) * gain * 1.2, Math.sin(turn) * gain * 1.2]
    let peak = 0
    for (let i = 0; i < track.length && from + i < total; i++) {
      peak = Math.max(peak, Math.abs(track[i] * gain))
      for (const side of [0, 1]) {
        const v = track[i] * sides[side]
        dry[side][from + i] += v
        send[side][from + i] += v * wet
      }
    }
    levels.set(name, Math.max(levels.get(name) ?? 0, peak))
  }
  const out = dry.map((track, side) => {
    // низ в отзвуке копился бы гулом, туда идёт только середина и верх
    const hall = reverb(filter(send[side], 190, 0.7, "high"), side * 23)
    const sum = filter(
      track.map((v, i) => v + hall[i] * 1.5),
      28,
      0.7,
      "high",
    )
    // конец — в тишину, без щелчка
    return sum.map(
      (v, i) =>
        Math.tanh(v * 1.15) * smoothstep(LENGTH, LENGTH - 0.25, i / RATE),
    )
  })
  const peak = Math.max(
    ...out.map((track) => track.reduce((a, v) => Math.max(a, Math.abs(v)), 0)),
  )
  const gain = 0.84 / peak
  return {
    channels: out.map((track) => track.map((v) => v * gain)),
    levels,
    gain,
  }
}

/** WAV, 16 бит, стерео */
export function encodeWav([left, right]) {
  const body = Buffer.alloc(left.length * 4)
  for (let i = 0; i < left.length; i++) {
    body.writeInt16LE(Math.round(clamp(left[i], -1, 1) * 32767), i * 4)
    body.writeInt16LE(Math.round(clamp(right[i], -1, 1) * 32767), i * 4 + 2)
  }
  const head = Buffer.alloc(44)
  head.write("RIFF", 0)
  head.writeUInt32LE(36 + body.length, 4)
  head.write("WAVEfmt ", 8)
  head.writeUInt32LE(16, 16)
  head.writeUInt16LE(1, 20)
  head.writeUInt16LE(2, 22)
  head.writeUInt32LE(RATE, 24)
  head.writeUInt32LE(RATE * 4, 28)
  head.writeUInt16LE(4, 32)
  head.writeUInt16LE(16, 34)
  head.write("data", 36)
  head.writeUInt32LE(body.length, 40)
  return Buffer.concat([head, body])
}
