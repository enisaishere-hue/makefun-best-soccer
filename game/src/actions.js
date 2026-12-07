// The verbs of the game: pass, through ball, shoot, tackle, and the set
// pieces that restart play. Human input and the AI both call these, so a
// pass is a pass whoever strikes it.

import { MATCH, PITCH } from './config.js';
import { clamp, directionTo, distanceBetween, distanceToSegment } from './geometry.js';
import { strikeBall } from './ball.js';
import { goalkeeperOf, opponentsOf, teammatesOf } from './players.js';

// Score every teammate as a passing option from `from`, favouring forward
// progress, open lanes and a receiver in space. `aim` (a pitch point, from
// the mouse or the carrier's facing) biases the choice toward that side.
export function rankPassOptions(match, from, aim = null) {
  const dir = match.attackDirection[from.team];
  return teammatesOf(match, from)
    .filter((mate) => mate.role !== 'GK' || from.x * dir < -PITCH.halfLength + 26)
    .map((mate) => {
      const distance = distanceBetween(from, mate);
      const progress = (mate.x - from.x) * dir;
      let laneBlocked = 0;
      for (const opponent of opponentsOf(match, from)) {
        if (distanceToSegment(opponent, from, mate) < 2.1) laneBlocked += 1;
      }
      let nearestOpponent = Infinity;
      for (const opponent of opponentsOf(match, from)) {
        nearestOpponent = Math.min(nearestOpponent, distanceBetween(opponent, mate));
      }
      let score = progress * 1.15 - distance * 0.34 - laneBlocked * 9 + Math.min(nearestOpponent, 12) * 0.8;
      if (aim) {
        const aimDistance = Math.hypot(mate.x - aim.x, mate.y - aim.y);
        score -= aimDistance * 1.5;
      }
      if (mate.role === 'GK') score -= 14; // back to the keeper is a last resort
      return { mate, score, distance, laneBlocked };
    })
    .sort((a, b) => b.score - a.score);
}

export function passBall(match, from, receiver, options = {}) {
  const lead = options.through ? 5.2 : 1.1;
  const target = {
    x: receiver.x + receiver.vx * 0.32 + match.attackDirection[from.team] * (options.through ? lead : 0),
    y: receiver.y + receiver.vy * 0.32,
  };
  const dir = directionTo(match.ball, target);
  const speed = clamp(dir.length * (options.through ? 1.55 : 1.35), 15, options.through ? MATCH.throughBallSpeed : MATCH.passSpeed);
  strikeBall(match.ball, dir.x * speed, dir.y * speed, options.loft ? 4.6 : 0);
  match.ball.intendedReceiver = receiver;
  match.ball.lastTouchTeam = from.team;
  match.stats[from.team].passes += 1;
  match.lastPasser = from;
  match.events.push({ type: options.through ? 'through' : 'pass', team: from.team });
  return receiver;
}

// A shot aims inside a post, rises with power, and carries the shooter's
// error: sprinting, off balance or a weaker side all widen the spread.
export function shootBall(match, from, power, aimY = null, errorScale = 1) {
  const dir = match.attackDirection[from.team];
  const goalX = dir * PITCH.halfLength;
  const corner = aimY !== null ? clamp(aimY, -PITCH.goalHalfWidth + 0.4, PITCH.goalHalfWidth - 0.4)
    : (from.y > 0 ? -1 : 1) * (PITCH.goalHalfWidth - 1.1);
  const distance = Math.abs(goalX - from.x);
  const wobble = (match.random.next() - 0.5) * 2 * errorScale * (0.7 + from.speed * 0.09);
  const target = { x: goalX + dir * 2, y: corner + wobble };
  const aim = directionTo(match.ball, target);
  const speed = MATCH.shotMinSpeed + (MATCH.shotMaxSpeed - MATCH.shotMinSpeed) * clamp(power, 0, 1);
  const loft = clamp((power - 0.35) * 9, 0, 6.4) + clamp(distance - 24, 0, 14) * 0.12;
  strikeBall(match.ball, aim.x * speed, aim.y * speed, loft);
  match.ball.intendedReceiver = null;
  match.ball.lastTouchTeam = from.team;
  match.stats[from.team].shots += 1;
  match.lastShooter = from;
  match.events.push({ type: 'shot', team: from.team, power });
}

// A tackle wins the ball when it is timed in front of the carrier; a lunge
// from behind is a foul. Returns 'won', 'foul' or 'missed'.
export function attemptTackle(match, tackler) {
  const ball = match.ball;
  if (tackler.tackleCooldown > 0 || ball.owner === tackler) return 'missed';
  tackler.tackleCooldown = MATCH.tackleCooldownSeconds;
  tackler.stumbleTimer = Math.max(tackler.stumbleTimer, 0.34);
  const carrier = ball.owner;
  match.events.push({ type: 'tackle-attempt', team: tackler.team });
  if (!carrier || carrier.team === tackler.team) {
    // Sliding at a loose ball just pokes it away.
    if (!carrier && distanceBetween(tackler, ball) < MATCH.tackleRange) {
      const dir = directionTo(tackler, ball);
      strikeBall(ball, dir.x * 13, dir.y * 13, 0);
      ball.lastTouchTeam = tackler.team;
      return 'won';
    }
    return 'missed';
  }
  const distance = distanceBetween(tackler, carrier);
  if (distance > MATCH.tackleRange + 0.7) return 'missed';
  const carrierFacing = { x: Math.cos(carrier.heading), y: Math.sin(carrier.heading) };
  const toTackler = directionTo(carrier, tackler);
  const fromBehind = carrierFacing.x * toTackler.x + carrierFacing.y * toTackler.y < -0.45;
  const cleanChance = fromBehind ? 0.3 : 0.62;
  if (match.random.chance(cleanChance)) {
    ball.owner = tackler;
    ball.intendedReceiver = null;
    ball.lastTouchTeam = tackler.team;
    carrier.stumbleTimer = Math.max(carrier.stumbleTimer, 0.55);
    match.stats[tackler.team].tackles += 1;
    match.events.push({ type: 'tackle', team: tackler.team });
    if (tackler.team === 0) match.controlled = tackler;
    return 'won';
  }
  if ((fromBehind && match.random.chance(0.4)) || match.random.chance(0.04)) {
    match.stats[tackler.team].fouls += 1;
    match.events.push({ type: 'foul', team: tackler.team });
    return 'foul';
  }
  return 'missed';
}

// Restart play after the ball leaves the pitch: throw-ins, corners and
// goal kicks, simplified to a short freeze with the right team in
// possession at the right spot.
export function awardSetPiece(match, kind, team, spot) {
  match.phase = 'setpiece';
  match.phaseTimer = MATCH.setPieceFreezeSeconds;
  match.setPiece = { kind, team, spot };
  const taker = kind === 'goalkick'
    ? goalkeeperOf(match, team)
    : match.players
      .filter((p) => p.team === team && p.role !== 'GK')
      .sort((a, b) => distanceBetween(a, spot) - distanceBetween(b, spot))[0];
  taker.x = spot.x;
  taker.y = spot.y;
  taker.vx = 0;
  taker.vy = 0;
  taker.heading = Math.atan2(-spot.y * 0.4, match.attackDirection[team]);
  match.ball.x = spot.x + match.attackDirection[team] * 0.8;
  match.ball.y = spot.y;
  match.ball.z = 0;
  match.ball.vx = 0;
  match.ball.vy = 0;
  match.ball.vz = 0;
  match.ball.owner = taker;
  match.ball.intendedReceiver = null;
  match.ball.lastTouchTeam = team;
  if (team === 0) match.controlled = taker;
  match.events.push({ type: kind, team });
  return taker;
}
