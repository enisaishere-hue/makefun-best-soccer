// Building the fourteen footballers and putting them back into shape for
// kickoffs and set pieces. A player is a plain record the simulation moves
// around; the renderer only reads it.

import { FORMATION, PITCH, TEAMS } from './config.js';
import { clamp } from './geometry.js';

// attackDirection: +1 attacks the right-hand goal, -1 the left. Ember start
// attacking right; the teams swap ends at half-time, which flips both signs.
export function createTeam(teamId, attackDirection) {
  return FORMATION.map((slot, index) => ({
    id: teamId * 100 + index,
    team: teamId,
    index,
    role: slot.role,
    number: slot.number,
    homeX: slot.homeX,
    homeY: slot.homeY,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    heading: attackDirection > 0 ? 0 : Math.PI,
    speed: 0,
    stamina: 1,
    tackleCooldown: 0,
    stumbleTimer: 0,
    decisionTimer: Math.random() * 0.2,
    targetX: 0,
    targetY: 0,
    wantsBall: false,
    skin: TEAMS[teamId].skinTones[index],
    hair: TEAMS[teamId].hairColours[index],
    runPhase: index * 1.7,
    celebrateTimer: 0,
  }));
}

export function formationPosition(player, attackDirection, ball, teamHasBall) {
  // The whole shape slides toward the ball and stretches when attacking,
  // so a team always looks like a team rather than fourteen statues.
  const shift = clamp(ball.x * 0.34, -17, 17);
  const stretch = teamHasBall ? 5 : -2;
  let x = player.homeX * attackDirection + shift + stretch * attackDirection * roleStretch(player.role);
  let y = player.homeY + clamp(ball.y * 0.22, -7, 7);
  if (player.role === 'GK') {
    x = attackDirection * -1 * (PITCH.halfLength - 3.2);
    y = clamp(ball.y * 0.42, -PITCH.goalHalfWidth + 0.6, PITCH.goalHalfWidth - 0.6);
  }
  return {
    x: clamp(x, -PITCH.halfLength + 1.2, PITCH.halfLength - 1.2),
    y: clamp(y, -PITCH.halfWidth + 1.2, PITCH.halfWidth - 1.2),
  };
}

function roleStretch(role) {
  if (role === 'FW') return 1;
  if (role === 'MF') return 0.65;
  if (role === 'DF') return 0.35;
  return 0;
}

export function resetForKickoff(match, kickoffTeam) {
  for (const player of match.players) {
    const dir = match.attackDirection[player.team];
    const spot = formationPosition(player, dir, { x: 0, y: 0 }, player.team === kickoffTeam);
    player.x = spot.x;
    player.y = spot.y;
    player.vx = 0;
    player.vy = 0;
    player.heading = dir > 0 ? 0 : Math.PI;
    player.stumbleTimer = 0;
    player.tackleCooldown = 0;
    player.celebrateTimer = 0;
  }
  // The kickoff pair stand over the ball at the centre spot.
  const taker = match.players.find((p) => p.team === kickoffTeam && p.role === 'FW');
  const partner = match.players.find((p) => p.team === kickoffTeam && p.role === 'MF' && p.number === 10);
  const dir = match.attackDirection[kickoffTeam];
  taker.x = -dir * 0.9;
  taker.y = 0.4;
  partner.x = -dir * 3.4;
  partner.y = -2.2;
  match.ball.x = 0;
  match.ball.y = 0;
  match.ball.z = 0;
  match.ball.vx = 0;
  match.ball.vy = 0;
  match.ball.vz = 0;
  match.ball.owner = taker;
  match.ball.lastTouchTeam = kickoffTeam;
  match.ball.looseTimer = 0;
  match.controlled = kickoffTeam === 0 ? taker : nearestOutfield(match, 0, match.ball);
}

export function nearestOutfield(match, team, point, exclude = null) {
  let best = null;
  let bestDistance = Infinity;
  for (const player of match.players) {
    if (player.team !== team || player.role === 'GK' || player === exclude) continue;
    const d = Math.hypot(player.x - point.x, player.y - point.y);
    if (d < bestDistance) {
      bestDistance = d;
      best = player;
    }
  }
  return best;
}

export function goalkeeperOf(match, team) {
  return match.players.find((p) => p.team === team && p.role === 'GK');
}

export function teammatesOf(match, player) {
  return match.players.filter((p) => p.team === player.team && p !== player);
}

export function opponentsOf(match, player) {
  return match.players.filter((p) => p.team !== player.team);
}
