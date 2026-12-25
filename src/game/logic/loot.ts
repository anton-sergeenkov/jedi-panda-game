/** Что может лежать в ящике: сердце, щит (неуязвимость от оружия) или сюрикен */
export type Loot = "heart" | "shield" | "shuriken"

/** Насколько часто выпадает каждый предмет и как часто ящик пуст. Важно только отношение чисел */
export type LootWeights = Record<Loot | "empty", number>

const LOOT: readonly Loot[] = ["heart", "shield", "shuriken"]

/** Случайный предмет из ящика; null — ящик пуст. random — генератор 0…1, в тестах подменяется */
export function rollLoot(
  weights: LootWeights,
  random: () => number = Math.random,
): Loot | null {
  const total = LOOT.reduce((sum, loot) => sum + weights[loot], weights.empty)
  let roll = random() * total
  for (const loot of LOOT) {
    roll -= weights[loot]
    if (roll < 0) return loot
  }
  return null
}
