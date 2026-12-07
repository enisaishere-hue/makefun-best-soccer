// Team intelligence. Nobody here chases the ball in a swarm: the shape
// slides with play, the nearest one or two press, runners offer angles,
// the carrier weighs pass against dribble against shot, and the keeper
// guards the line like it matters.

import { MATCH, PITCH } from './config.js';
import { clamp, directionTo, distanceBetween } from './geometry.js';
import { formationPosition, goalkeeperOf, nearestOutfield, opponentsOf } from './players.js';
import { passBall, rankPassOptions, shootBall, attemptTackle } from './actions.js';

// Decide where one AI player wants to be and how urgently. The match
// module turns the wish into movement with stamina and collisions.
export function planAiPlayer(match, player, dt) {
  const ball = match.ball;
  const dir = match.attackDirection[player.team];
  const teamHasBall = ball.owner && ball.owner.team === player.team;
  const opponentHasBall = ball.owner && ball.owner.team !== player.team;
  const home = formationPosition(player, dir, ball, teamHasBall);
  let target = home;
  let urgency = 0.62;
  let sprint = false;

  if (player.role === 'GK') {
    return planGoalkeeper(match, player, dt);
  }

  if (ball.owner === player) {
    return planCarrier(match, player, dt);
  }

  // A loose ball is hunted by the closest outfielder of each side only.
  if (!ball.owner) {
    const chaser = nearestOutfield(match, player.team, ball);
    const receiver = ball.intendedReceiver;
    if (receiver === player || chaser === player) {
      const lead = 0.34;
      target = { x: ball.x + ball.vx * lead, y: ball.y + ball.vy * lead };
      urgency = 1;
      sprint = distanceBetween(player, ball) > 9;
      return { target, urgency, sprint };
    }
  }

  if (teamHasBall) {
    // Offer an angle: forwards stretch beyond the ball, midfielders show
    // for feet, defenders keep the safety net behind play.
    const carrier = ball.owner;
    if (player.role === 'FW') {
      target = {
        x: clamp(carrier.x + dir * 13, -PITCH.halfLength + 3, PITCH.halfLength - 2),
        y: clamp(player.homeY * 1.15 + Math.sin(match.clock * 0.7 + player.index) * 3, -PITCH.halfWidth + 3, PITCH.halfWidth - 3),
      };
      urgency = 0.85;
    } else if (player.role === 'MF') {
      target = {
        x: clamp(home.x + dir * 4, -PITCH.halfLength + 2, PITCH.halfLength - 2),
        y: clamp(home.y + (carrier.y > home.y ? -5 : 5), -PITCH.halfWidth + 2, PITCH.halfWidth - 2),
      };
      urgency = 0.72;
    }
    return { target, urgency, sprint: false };
  }

  if (opponentHasBall) {
    // Pressing: the closest few hunt the carrier, everyone else drops
    // goal-side of their home spot and screens the middle.
    const pressers = pressingPlayers(match, player.team);
    if (pressers.includes(player)) {
      const carrier = ball.owner;
      const ahead = {
        x: carrier.x + Math.cos(carrier.heading) * 2.4,
        y: carrier.y + Math.sin(carrier.heading) * 2.4,
      };
      target = ahead;
      urgency = 1;
      sprint = distanceBetween(player, carrier) > 7;
      maybeTackle(match, player, dt);
      return { target, urgency, sprint };
    }
    target = {
      x: clamp(home.x - dir * 4, -PITCH.halfLength + 2, PITCH.halfLength - 2),
      y: home.y * 0.82,
    };
    urgency = 0.78;
    return { target, urgency, sprint: false };
  }

  return { target, urgency, sprint };
}

function pressingPlayers(match, team) {
  const carrier = match.ball.owner;
  if (!carrier) return [];
  const count = team === 1 ? match.difficulty.opponentPressers : 2;
  return match.players
    .filter((p) => p.team === team && p.role !== 'GK')
    .sort((a, b) => distanceBetween(a, carrier) - distanceBetween(b, carrier))
    .slice(0, count);
}

function maybeTackle(match, player, dt) {
  const carrier = match.ball.owner;
  if (!carrier || carrier.team === player.team) return;
  const distance = distanceBetween(player, carrier);
  const reaction = player.team === 1 ? match.difficulty.opponentReaction : 0.85;
  if (distance < MATCH.tackleRange && player.tackleCooldown <= 0 && match.random.chance(dt * 0.3 * reaction)) {
    const result = attemptTackle(match, player);
    if (result === 'foul') match.pendingFoul = { team: player.team, spot: { x: carrier.x, y: carrier.y } };
  }
}

// The carrier dribbles into space, passes when pressed or when a runner is
// clearly better placed, and shoots when the goal opens up.
function planCarrier(match, player, dt) {
  const dir = match.attackDirection[player.team];
  const goal = { x: dir * PITCH.halfLength, y: 0 };
  const distanceToGoal = distanceBetween(player, goal);
  const nearestOpponent = Math.min(...opponentsOf(match, player).map((o) => distanceBetween(o, player)));
  const progress = player.x * dir; // how far into the attacking half

  player.decisionTimer -= dt;
  if (player.decisionTimer <= 0) {
    player.decisionTimer = 0.32 + match.random.next() * 0.3;
    const options = rankPassOptions(match, player);
    const best = options[0];
    const inRange = distanceToGoal < 35 && Math.abs(player.y) < 26;
    const clearSight = nearestOpponent > 3.4;
    if (inRange && clearSight && match.random.chance(distanceToGoal < 21 ? 0.88 : 0.58)) {
      const error = player.team === 1 ? match.difficulty.opponentShotError : 0.8;
      shootBall(match, player, clamp(0.45 + distanceToGoal / 55, 0.45, 0.95), null, error);
      return { target: goal, urgency: 0.7, sprint: false };
    }
    const pressed = nearestOpponent < 5.2;
    const betterOption = best && best.score > 14 && best.mate.x * dir > progress + 8 && progress < 18;
    if ((pressed && match.random.chance(progress > 22 ? 0.45 : 0.78)) || (betterOption && match.random.chance(0.5))) {
      const through = best.mate.role === 'FW' && best.mate.x * dir > progress + 9 && best.laneBlocked === 0;
      passBall(match, player, best.mate, { through });
      return { target: formationPosition(player, dir, match.ball, true), urgency: 0.7, sprint: false };
    }
    if (progress < -PITCH.halfLength + 18 && pressed) {
      // Deep in trouble: clear it up the line rather than gift a goal.
      const clearance = { x: player.x + dir * 34, y: player.y > 0 ? -18 : 18 };
      const aim = directionTo(player, clearance);
      match.ball.owner = null;
      match.ball.vx = aim.x * 38;
      match.ball.vy = aim.y * 38;
      match.ball.vz = 7;
      match.ball.intendedReceiver = null;
      match.ball.lastTouchTeam = player.team;
      match.events.push({ type: 'clearance', team: player.team });
      return { target: formationPosition(player, dir, match.ball, false), urgency: 0.7, sprint: false };
    }
  }

  // Dribble: head for goal, veering away from the closest challenger and
  // back toward the middle when the touchline squeezes.
  let targetY = clamp(player.y * 0.55, -16, 16);
  const challenger = opponentsOf(match, player)
    .sort((a, b) => distanceBetween(a, player) - distanceBetween(b, player))[0];
  if (challenger && distanceBetween(challenger, player) < 8) {
    targetY += player.y >= challenger.y ? 7 : -7;
  }
  return {
    target: { x: goal.x, y: clamp(targetY, -PITCH.halfWidth + 3, PITCH.halfWidth - 3) },
    urgency: 1,
    sprint: nearestOpponent > 6.5 && player.stamina > 0.3,
  };
}

function planGoalkeeper(match, keeper, dt) {
  const ball = match.ball;
  const dir = match.attackDirection[keeper.team];
  const goalX = -dir * PITCH.halfLength;
  if (ball.owner === keeper) {
    keeper.decisionTimer -= dt;
    if (keeper.decisionTimer <= 0) {
      keeper.decisionTimer = 0.9;
      const options = rankPassOptions(match, keeper);
      const outlet = options.find((o) => o.mate.role !== 'GK');
      if (outlet && match.random.chance(0.8)) {
        passBall(match, keeper, outlet.mate, { loft: outlet.distance > 26 });
      }
    }
    return { target: { x: goalX + dir * 4, y: clamp(ball.y, -6, 6) }, urgency: 0.6, sprint: false };
  }
  // Track the ball across the goalmouth, step out as it nears, and rush a
  // loose ball that rolls into the box with nobody on it.
  const ballDistance = Math.abs(ball.x - goalX);
  const stepOut = clamp(7.5 - ballDistance * 0.14, 1.6, 4.6);
  let target = {
    x: goalX + dir * stepOut,
    y: clamp(ball.y * (ballDistance < 26 ? 0.72 : 0.45), -PITCH.goalHalfWidth + 0.4, PITCH.goalHalfWidth - 0.4),
  };
  let urgency = 0.95;
  if (!ball.owner && ballDistance < 17 && Math.abs(ball.y) < 13 && Math.hypot(ball.vx, ball.vy) < 17) {
    target = { x: ball.x, y: ball.y };
    urgency = 1;
  }
  return { target, urgency, sprint: urgency === 1 };
}

// The keeper's save: a fast ball passing within reach gets parried wide or
// held, depending on its pace and height. Called by the match each step.
export function goalkeeperSaveCheck(match, dt) {
  const ball = match.ball;
  if (ball.owner || Math.hypot(ball.vx, ball.vy) < 9) return null;
  for (const team of [0, 1]) {
    const keeper = goalkeeperOf(match, team);
    const towardGoal = ball.vx * match.attackDirection[team] < -4;
    if (!towardGoal || Math.abs(ball.x) < 30) continue;
    const paceNow = Math.hypot(ball.vx, ball.vy);
    // A truly struck shot shrinks the keeper's effective reach: power and
    // placement beat gloves, a tame effort does not.
    const reach = (team === 1 ? match.difficulty.keeperReach : 1) * 2.1
      * (1 - clamp((paceNow - 30) / 46, 0, 0.48));
    const distance = distanceBetween(keeper, ball);
    if (distance < reach && ball.z < 2.9) {
      const pace = Math.hypot(ball.vx, ball.vy);
      keeper.celebrateTimer = 0.5;
      if (pace < 24 && ball.z < 1.4) {
        ball.owner = keeper;
        ball.vx = 0;
        ball.vy = 0;
        ball.vz = 0;
        keeper.decisionTimer = 0.8;
        match.stats[team].saves += 1;
        match.events.push({ type: 'save', team });
        return 'held';
      }
      // Parry it away from goal and toward the nearest touchline.
      const dir = match.attackDirection[team];
      ball.vx = dir * (10 + match.random.next() * 7);
      ball.vy = (ball.y >= keeper.y ? 1 : -1) * (9 + match.random.next() * 8);
      ball.vz = 3.4;
      ball.lastTouchTeam = team;
      ball.intendedReceiver = null;
      match.stats[team].saves += 1;
      match.events.push({ type: 'save', team });
      return 'parried';
    }
  }
  return null;
}
