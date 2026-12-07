// Small 2D helpers shared by the simulation and the AI. Positions are
// plain {x, y} objects in pitch metres; nothing here knows about pixels.

export function distanceBetween(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.hypot(dx, dy);
}

export function directionTo(from, to) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy) || 1;
  return { x: dx / length, y: dy / length, length };
}

export function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function moveToward(current, target, maxStep) {
  const delta = target - current;
  if (Math.abs(delta) <= maxStep) return target;
  return current + Math.sign(delta) * maxStep;
}

// Shortest signed turn from one heading to another, in radians.
export function angleDifference(from, to) {
  let diff = (to - from) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

export function headingOf(vector) {
  return Math.atan2(vector.y, vector.x);
}

// How far a point sits from the segment a-b; used to judge whether a
// defender stands in a passing lane.
export function distanceToSegment(point, a, b) {
  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const lengthSq = abx * abx + aby * aby || 1;
  const t = clamp(((point.x - a.x) * abx + (point.y - a.y) * aby) / lengthSq, 0, 1);
  return Math.hypot(point.x - (a.x + abx * t), point.y - (a.y + aby * t));
}

// A point pushed `amount` metres from `from` toward `to`.
export function pointAlong(from, to, amount) {
  const dir = directionTo(from, to);
  return { x: from.x + dir.x * amount, y: from.y + dir.y * amount };
}
