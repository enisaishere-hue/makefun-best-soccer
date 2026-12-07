// The match itself: phases from kickoff to full-time, the clock, goals,
// restarts, possession and the movement that turns plans into football.
// Pure simulation — no DOM — so the headless playtest can run a whole
// match in Node and prove it ends.

import { COMMENTARY, DIFFICULTIES, MATCH, PITCH } from './config.js';
import { clamp, directionTo, distanceBetween } from './geometry.js';
import { createSeededRandom } from './random.js';
import { createBall, rememberTrail, stepDribbledBall, stepLooseBall } from './ball.js';
import { createTeam, nearestOutfield, resetForKickoff } from './players.js';
import { goalkeeperSaveCheck, planAiPlayer } from './ai.js';
import { awardSetPiece } from './actions.js';

export function createMatch(options = {}) {
  const difficulty = DIFFICULTIES[options.difficultyIndex ?? 1] || DIFFICULTIES[1];
  const match = {
    random: createSeededRandom(options.seed ?? 20261208),
    difficulty,
    difficultyIndex: options.difficultyIndex ?? 1,
    players: [...createTeam(0, 1), ...createTeam(1, -1)],
    ball: createBall(),
    attackDirection: [1, -1],
    score: [0, 0],
    half: 1,
    clock: 0, // real seconds played in this half
    phase: 'kickoff', // kickoff | play | goal | setpiece | halftime | fulltime | paused handled outside
    phaseTimer: MATCH.kickoffFreezeSeconds,
    kickoffTeam: 0,
    controlled: null,
    charge: 0, // shot power being wound up by the human
    charging: false,
    stats: [freshStats(), freshStats()],
    possessionSeconds: [0, 0],
    events: [],
    commentary: 'Welcome to Lantern League. Ember in orange, Tide in teal.',
    commentaryTimer: 0,
    banner: null,
    lastScorer: null,
    lastPasser: null,
    lastShooter: null,
    pendingFoul: null,
    setPiece: null,
    crowdExcitement: 0.25,
    humanTeam: 0,
    autoPlay: Boolean(options.autoPlay), // AI runs both sides (playtest / attract mode)
  };
  resetForKickoff(match, 0);
  return match;
}

function freshStats() {
  return { shots: 0, passes: 0, tackles: 0, fouls: 0, saves: 0, corners: 0 };
}

export function matchMinute(match) {
  const base = match.half === 1 ? 0 : 45;
  return Math.min(base + 45, Math.floor(base + (match.clock / MATCH.halfSeconds) * 45));
}

export function clockLabel(match) {
  return `${matchMinute(match)}'`;
}

export function possessionShare(match) {
  const total = match.possessionSeconds[0] + match.possessionSeconds[1];
  if (total < 1) return [50, 50];
  const ember = Math.round((match.possessionSeconds[0] / total) * 100);
  return [ember, 100 - ember];
}

// humanPlan: {moveX, moveY, sprint} for the controlled player, or null.
export function stepMatch(match, dt, humanPlan = null) {
  match.events.length = 0;
  match.commentaryTimer -= dt;
  match.crowdExcitement = Math.max(0.22, match.crowdExcitement - dt * 0.16);

  if (match.phase === 'fulltime') {
    driftPlayers(match, dt);
    return;
  }
  if (match.phase !== 'play') {
    match.phaseTimer -= dt;
    driftPlayers(match, dt);
    if (match.ball.owner) stepDribbledBall(match.ball, match.ball.owner, dt);
    rememberTrail(match.ball);
    if (match.phaseTimer <= 0) advancePhase(match);
    return;
  }

  match.clock += dt;
  if (match.ball.owner) match.possessionSeconds[match.ball.owner.team] += dt;

  // Plans first, then movement, so nobody reacts to a half-moved world.
  const plans = new Map();
  for (const player of match.players) {
    player.tackleCooldown = Math.max(0, player.tackleCooldown - dt);
    player.stumbleTimer = Math.max(0, player.stumbleTimer - dt);
    player.celebrateTimer = Math.max(0, player.celebrateTimer - dt);
    const isHuman = !match.autoPlay && player === match.controlled;
    if (isHuman && humanPlan) {
      plans.set(player, humanPlan);
    } else if (isHuman) {
      plans.set(player, { target: { x: player.x, y: player.y }, urgency: 0, sprint: false });
    } else {
      plans.set(player, planAiPlayer(match, player, dt));
    }
  }
  if (match.pendingFoul) {
    const foul = match.pendingFoul;
    match.pendingFoul = null;
    awardFreeKick(match, foul);
    return;
  }
  for (const player of match.players) movePlayer(match, player, plans.get(player), dt);
  separatePlayers(match);

  const ball = match.ball;
  if (ball.owner) {
    stepDribbledBall(ball, ball.owner, dt);
    keepCarrierInBounds(match);
  } else {
    const hit = stepLooseBall(ball, dt);
    if (hit === 'post') {
      match.events.push({ type: 'post', team: ball.lastTouchTeam });
      say(match, 'post');
      match.crowdExcitement = Math.min(1, match.crowdExcitement + 0.35);
    }
    goalkeeperSaveCheck(match, dt);
    if (!ball.owner) tryCollectLooseBall(match);
    if (!ball.owner) checkLines(match);
  }
  rememberTrail(ball);
  narrateEvents(match);

  if (match.clock >= MATCH.halfSeconds && match.phase === 'play') {
    if (match.half === 1) {
      match.phase = 'halftime';
      match.phaseTimer = MATCH.halfTimeSeconds;
      match.banner = { title: 'HALF-TIME', subtitle: scoreLine(match) };
      say(match, 'halfTime');
      match.events.push({ type: 'whistle', count: 2 });
    } else {
      finishMatch(match);
    }
  }
}

function advancePhase(match) {
  if (match.phase === 'goal') {
    resetForKickoff(match, match.kickoffTeam);
    match.phase = 'kickoff';
    match.phaseTimer = MATCH.kickoffFreezeSeconds;
    match.banner = null;
  } else if (match.phase === 'halftime') {
    match.half = 2;
    match.clock = 0;
    match.attackDirection = [-1, 1]; // swap ends
    for (const player of match.players) player.stamina = Math.min(1, player.stamina + 0.35);
    resetForKickoff(match, 1);
    match.phase = 'kickoff';
    match.phaseTimer = MATCH.kickoffFreezeSeconds;
    match.banner = { title: 'SECOND HALF', subtitle: 'Ember attack the other way now' };
    match.events.push({ type: 'whistle', count: 1 });
  } else {
    match.phase = 'play';
    match.banner = null;
    match.setPiece = null;
    if (match.phaseTimer <= 0) match.events.push({ type: 'whistle', count: 1 });
  }
}

function finishMatch(match) {
  match.phase = 'fulltime';
  match.banner = { title: 'FULL-TIME', subtitle: resultLine(match) };
  say(match, 'fullTime');
  match.events.push({ type: 'whistle', count: 3 });
  for (const player of match.players) {
    const won = match.score[player.team] > match.score[1 - player.team];
    player.celebrateTimer = won ? 6 : 0;
  }
}

export function scoreLine(match) {
  return `EMBER ${match.score[0]} — ${match.score[1]} TIDE`;
}

export function resultLine(match) {
  if (match.score[0] > match.score[1]) return `Ember Athletic win ${match.score[0]}–${match.score[1]}`;
  if (match.score[1] > match.score[0]) return `Tide Rovers win ${match.score[1]}–${match.score[0]}`;
  return `Honours even, ${match.score[0]}–${match.score[1]}`;
}

function movePlayer(match, player, plan, dt) {
  let desiredX = 0;
  let desiredY = 0;
  let urgency = plan.urgency ?? 0.7;
  if (plan.moveX !== undefined) {
    desiredX = plan.moveX;
    desiredY = plan.moveY;
    urgency = Math.hypot(desiredX, desiredY) > 0.05 ? 1 : 0;
  } else if (plan.target) {
    const dir = directionTo(player, plan.target);
    const arrive = clamp(dir.length / 4.5, 0.18, 1);
    desiredX = dir.x * arrive;
    desiredY = dir.y * arrive;
    if (dir.length < 0.55) urgency = Math.min(urgency, 0.25);
  }

  const teamFactor = player.team === 1 ? match.difficulty.opponentSpeed : 1;
  const staminaFactor = 0.72 + player.stamina * 0.28;
  let topSpeed = MATCH.playerBaseSpeed * teamFactor * staminaFactor;
  if (match.ball.owner === player) topSpeed *= MATCH.carrierSpeedFactor;
  const sprinting = plan.sprint && urgency > 0.4 && player.stamina > 0.04;
  if (sprinting) topSpeed *= MATCH.sprintMultiplier;
  if (player.stumbleTimer > 0) topSpeed *= 0.42;

  const targetVx = desiredX * topSpeed * urgency;
  const targetVy = desiredY * topSpeed * urgency;
  const responsiveness = clamp(dt * 7.5, 0, 1);
  player.vx += (targetVx - player.vx) * responsiveness;
  player.vy += (targetVy - player.vy) * responsiveness;
  player.x = clamp(player.x + player.vx * dt, -PITCH.halfLength - 1.6, PITCH.halfLength + 1.6);
  player.y = clamp(player.y + player.vy * dt, -PITCH.halfWidth - 1.6, PITCH.halfWidth + 1.6);
  player.speed = Math.hypot(player.vx, player.vy);
  if (player.speed > 0.9) {
    const wanted = Math.atan2(player.vy, player.vx);
    let diff = wanted - player.heading;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    player.heading += diff * clamp(dt * 11, 0, 1);
    player.runPhase += dt * player.speed * 1.55;
  }

  // Stamina: sprinting spends it, jogging and standing restore it, and a
  // tired player is a slower player — rotation of effort matters.
  if (sprinting && player.speed > MATCH.playerBaseSpeed) {
    player.stamina = clamp(player.stamina - dt * 0.16, 0, 1);
  } else if (player.speed < 4.5) {
    player.stamina = clamp(player.stamina + dt * 0.055, 0, 1);
  } else {
    player.stamina = clamp(player.stamina + dt * 0.018, 0, 1);
  }
}

function separatePlayers(match) {
  const players = match.players;
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const distance = Math.hypot(dx, dy);
      if (distance > 0.01 && distance < 1.25) {
        const push = ((1.25 - distance) / distance) * 0.5;
        a.x -= dx * push;
        a.y -= dy * push;
        b.x += dx * push;
        b.y += dy * push;
      }
    }
  }
}

// Gentle movement during freezes: celebrations, walking back to shape.
function driftPlayers(match, dt) {
  for (const player of match.players) {
    player.celebrateTimer = Math.max(0, player.celebrateTimer - dt);
    if (player.celebrateTimer > 0) {
      player.runPhase += dt * 9;
      player.y += Math.sin(match.clock * 6 + player.index * 2) * dt * 0.7;
    }
    player.vx *= Math.pow(0.02, dt);
    player.vy *= Math.pow(0.02, dt);
    player.speed = Math.hypot(player.vx, player.vy);
  }
}

function keepCarrierInBounds(match) {
  const ball = match.ball;
  const carrier = ball.owner;
  if (Math.abs(ball.y) > PITCH.halfWidth + 0.4) {
    awardSetPiece(match, 'throwin', 1 - ball.lastTouchTeam, {
      x: clamp(ball.x, -PITCH.halfLength + 4, PITCH.halfLength - 4),
      y: Math.sign(ball.y) * (PITCH.halfWidth - 0.7),
    });
    say(match, 'throwIn');
    return;
  }
  if (Math.abs(ball.x) > PITCH.halfLength + 0.4 && Math.abs(ball.y) > PITCH.goalHalfWidth) {
    goalLineRestart(match, Math.sign(ball.x));
  }
  void carrier;
}

function tryCollectLooseBall(match) {
  const ball = match.ball;
  if (ball.z > 1.7) return;
  const pace = Math.hypot(ball.vx, ball.vy);
  let best = null;
  let bestScore = Infinity;
  for (const player of match.players) {
    const distance = distanceBetween(player, ball);
    const reach = player === ball.intendedReceiver ? 2.5 : 1.85;
    if (distance > reach) continue;
    // A rocket of a shot cannot simply be caught by a defender's shins:
    // fast balls deflect off outfielders instead of sticking.
    if (player.role === 'GK' && pace > 14) continue; // the save check owns fast balls
    if (pace > 27 && player.role !== 'GK' && player !== ball.intendedReceiver) {
      if (match.random.chance(0.55)) {
        ball.vx = ball.vx * -0.22 + (match.random.next() - 0.5) * 9;
        ball.vy = ball.vy * -0.22 + (match.random.next() - 0.5) * 11;
        ball.vz = Math.max(ball.vz, 2.2);
        ball.lastTouchTeam = player.team;
        match.events.push({ type: 'block', team: player.team });
      }
      continue;
    }
    const score = distance - (player === ball.intendedReceiver ? 1.2 : 0);
    if (score < bestScore) {
      bestScore = score;
      best = player;
    }
  }
  if (best) {
    ball.owner = best;
    ball.intendedReceiver = null;
    ball.lastTouchTeam = best.team;
    if (best.team === 0 && !match.autoPlay) match.controlled = best;
    if (best.team === 1 && match.controlled && match.controlled.team === 0 && ball.owner.team === 1) {
      // Defending now: hand the human the nearest Ember shirt.
      match.controlled = nearestOutfield(match, 0, ball) || match.controlled;
    }
  }
}

function checkLines(match) {
  const ball = match.ball;
  if (Math.abs(ball.y) > PITCH.halfWidth + 0.35) {
    awardSetPiece(match, 'throwin', 1 - ball.lastTouchTeam, {
      x: clamp(ball.x, -PITCH.halfLength + 4, PITCH.halfLength - 4),
      y: Math.sign(ball.y) * (PITCH.halfWidth - 0.7),
    });
    say(match, 'throwIn');
    return;
  }
  if (Math.abs(ball.x) > PITCH.halfLength + 0.35) {
    if (Math.abs(ball.y) < PITCH.goalHalfWidth && ball.z < 2.7) {
      const scoringTeam = Math.sign(ball.x) === match.attackDirection[0] ? 0 : 1;
      registerGoal(match, scoringTeam);
    } else {
      goalLineRestart(match, Math.sign(ball.x));
    }
  }
}

function goalLineRestart(match, sideSign) {
  const ball = match.ball;
  const defendingTeam = match.attackDirection[0] === sideSign ? 1 : 0;
  if (ball.lastTouchTeam === defendingTeam) {
    const attackingTeam = 1 - defendingTeam;
    match.stats[attackingTeam].corners += 1;
    awardSetPiece(match, 'corner', attackingTeam, {
      x: sideSign * (PITCH.halfLength - 1.1),
      y: Math.sign(ball.y || 1) * (PITCH.halfWidth - 1.1),
    });
    say(match, 'corner');
  } else {
    awardSetPiece(match, 'goalkick', defendingTeam, {
      x: sideSign * (PITCH.halfLength - 6),
      y: clamp(ball.y * 0.4, -6, 6),
    });
    match.commentary = 'Goal kick. The keeper takes a breath and launches it.';
    match.commentaryTimer = 3;
  }
}

function registerGoal(match, team) {
  match.score[team] += 1;
  match.phase = 'goal';
  match.phaseTimer = MATCH.goalCelebrationSeconds;
  match.kickoffTeam = 1 - team;
  match.crowdExcitement = 1;
  const scorer = match.lastShooter && match.lastShooter.team === team ? match.lastShooter : null;
  match.lastScorer = scorer;
  match.banner = {
    title: team === 0 ? 'GOAL — EMBER!' : 'GOAL — TIDE!',
    subtitle: scorer ? `Number ${scorer.number} finds the net · ${scoreLine(match)}` : scoreLine(match),
  };
  for (const player of match.players) {
    if (player.team === team) player.celebrateTimer = MATCH.goalCelebrationSeconds;
  }
  // The net catches the ball.
  match.ball.vx *= 0.12;
  match.ball.vy *= 0.12;
  match.ball.x = clamp(match.ball.x, -PITCH.halfLength - 1.8, PITCH.halfLength + 1.8);
  say(match, 'goal');
  match.events.push({ type: 'goal', team });
}

function awardFreeKick(match, foul) {
  const team = 1 - foul.team;
  awardSetPiece(match, 'freekick', team, {
    x: clamp(foul.spot.x, -PITCH.halfLength + 5, PITCH.halfLength - 5),
    y: clamp(foul.spot.y, -PITCH.halfWidth + 3, PITCH.halfWidth - 3),
  });
  say(match, 'foul');
}

function say(match, key) {
  match.commentary = match.random.pick(COMMENTARY[key]);
  match.commentaryTimer = 3.6;
}

function narrateEvents(match) {
  for (const event of match.events) {
    if (event.type === 'save') say(match, 'save');
    else if (event.type === 'tackle') say(match, 'tackle');
    else if (event.type === 'through') say(match, 'through');
  }
}

// Switch the human's shirt to the Ember player nearest the ball.
export function switchControlledPlayer(match) {
  const next = nearestOutfield(match, 0, match.ball, match.controlled);
  if (next) match.controlled = next;
  return match.controlled;
}
