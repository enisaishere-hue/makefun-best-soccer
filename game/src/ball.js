// Ball physics: rolling friction, lofted shots with a real height, post
// rebounds and the net swallowing a goal. The match module decides what
// crossing a line means; this module only moves the ball honestly.

import { MATCH, PITCH } from './config.js';
import { clamp } from './geometry.js';

export function createBall() {
  return {
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    owner: null, // the player dribbling it, or null when loose
    intendedReceiver: null,
    lastTouchTeam: 0,
    looseTimer: 0,
    spin: 0,
    trail: [],
  };
}

export function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vy);
}

export function strikeBall(ball, velocityX, velocityY, velocityZ = 0) {
  ball.vx = velocityX;
  ball.vy = velocityY;
  ball.vz = velocityZ;
  ball.owner = null;
  ball.looseTimer = 0;
}

// Advance a loose ball one step. Returns 'post' when it clangs off a post
// so the match can play the sound and tell the crowd.
export function stepLooseBall(ball, dt) {
  ball.looseTimer += dt;
  const airborne = ball.z > 0.02 || ball.vz > 0;
  const keep = Math.pow(airborne ? MATCH.ballAirFriction : MATCH.ballFriction, dt);
  ball.vx *= keep;
  ball.vy *= keep;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  if (airborne) {
    ball.vz -= MATCH.gravity * dt;
    ball.z += ball.vz * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = Math.abs(ball.vz) > 3.2 ? -ball.vz * 0.42 : 0; // a soft bounce, then roll
      ball.vx *= 0.86;
      ball.vy *= 0.86;
    }
  }
  ball.spin += ballSpeed(ball) * dt * 1.6;

  // Posts: four small circles that turn a goal into a groan.
  for (const goalX of [-PITCH.halfLength, PITCH.halfLength]) {
    for (const postY of [-PITCH.goalHalfWidth, PITCH.goalHalfWidth]) {
      const dx = ball.x - goalX;
      const dy = ball.y - postY;
      const distance = Math.hypot(dx, dy);
      if (distance < 0.42 && ball.z < 2.6) {
        const nx = dx / (distance || 1);
        const ny = dy / (distance || 1);
        const dot = ball.vx * nx + ball.vy * ny;
        ball.vx = (ball.vx - 2 * dot * nx) * 0.62;
        ball.vy = (ball.vy - 2 * dot * ny) * 0.62;
        ball.x = goalX + nx * 0.45;
        ball.y = postY + ny * 0.45;
        return 'post';
      }
    }
  }
  return null;
}

// While dribbled, the ball sits a boot's length ahead of its owner and
// knocks gently side to side with their stride.
export function stepDribbledBall(ball, owner, dt) {
  const touchDistance = 1.05 + Math.min(owner.speed, 14) * 0.045;
  const sway = Math.sin(owner.runPhase * 2.1) * 0.22;
  const targetX = owner.x + Math.cos(owner.heading) * touchDistance - Math.sin(owner.heading) * sway;
  const targetY = owner.y + Math.sin(owner.heading) * touchDistance + Math.cos(owner.heading) * sway;
  const blend = clamp(dt * 16, 0, 1);
  ball.x += (targetX - ball.x) * blend;
  ball.y += (targetY - ball.y) * blend;
  ball.z = 0;
  ball.vx = owner.vx;
  ball.vy = owner.vy;
  ball.spin += owner.speed * dt * 1.8;
}

export function rememberTrail(ball) {
  ball.trail.unshift({ x: ball.x, y: ball.y, z: ball.z });
  if (ball.trail.length > 14) ball.trail.pop();
}
