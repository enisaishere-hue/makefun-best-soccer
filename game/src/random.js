// A tiny seeded random source. Matches feel alive because of it, and the
// screenshot scenes and the headless playtest stay reproducible because the
// same seed always deals the same match.

export function createSeededRandom(seed) {
  let state = (seed >>> 0) || 1;
  return {
    next() {
      // xorshift32: fast, period 2^32-1, plenty for a football match.
      state ^= state << 13;
      state ^= state >>> 17;
      state ^= state << 5;
      state >>>= 0;
      return state / 4294967296;
    },
    range(min, max) {
      return min + this.next() * (max - min);
    },
    pick(list) {
      return list[Math.floor(this.next() * list.length) % list.length];
    },
    chance(probability) {
      return this.next() < probability;
    },
  };
}

export function seedFromQuery(search) {
  const params = new URLSearchParams(search || '');
  const raw = Number(params.get('seed'));
  return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 20261208;
}
