// Staged scenes for the entry screenshots (?shot=start|play|goal|end).
// Each one arranges a real match state — same players, same renderer —
// so the pictures show the game exactly as it plays.

export function stageShot(match, name) {
  if (name === 'start') {
    // Title screen over a team in kickoff shape: handled by the UI layer.
    return 'title';
  }
  if (name === 'play') {
    stageAttackingMove(match);
    return 'match';
  }
  if (name === 'goal') {
    stageGoalCelebration(match);
    return 'match';
  }
  if (name === 'end') {
    stageFullTime(match);
    return 'match';
  }
  return null;
}

// Ember breaking forward in the second half, attacking left: the No. 10
// carries it through midfield, both forwards stretch Tide's back line,
// and the scoreboard reads a live 2–1.
function stageAttackingMove(match) {
  match.autoPlay = false;
  match.half = 2;
  match.attackDirection = [-1, 1];
  match.score = [2, 1];
  match.clock = 41;
  match.phase = 'play';
  match.banner = null;
  match.commentary = 'Ember break forward — the through ball is on!';
  match.crowdExcitement = 0.72;
  // [x, y, heading, speed] per shirt, GK first, in formation order.
  const emberSpots = [
    [48, 2, Math.PI, 0], [30, -13, Math.PI, 5], [31, 12, Math.PI, 5],
    [6, -16, Math.PI + 0.3, 8], [-6, 3, Math.PI - 0.15, 10],
    [-26, -9, Math.PI + 0.2, 11], [-30, 13, Math.PI - 0.25, 11],
  ];
  const tideSpots = [
    [-48, -1, 0, 0], [-36, -11, 0.4, 6], [-37, 10, -0.4, 6],
    [-16, -13, 0.2, 8], [-13, 9, -0.2, 8], [12, -7, 0.1, 7], [16, 11, -0.1, 7],
  ];
  match.players.forEach((player) => {
    const spot = player.team === 0 ? emberSpots[player.index] : tideSpots[player.index];
    player.x = spot[0];
    player.y = spot[1];
    player.heading = spot[2];
    player.speed = spot[3];
    player.vx = Math.cos(spot[2]) * spot[3];
    player.vy = Math.sin(spot[2]) * spot[3];
    player.runPhase = player.index * 1.4 + 0.6;
    player.stamina = 0.82;
  });
  const carrier = match.players.find((p) => p.team === 0 && p.number === 10);
  match.ball.owner = carrier;
  match.ball.x = carrier.x - 1.7;
  match.ball.y = carrier.y + 0.3;
  match.ball.z = 0;
  match.ball.trail = [
    { x: carrier.x - 1.7, y: carrier.y + 0.3, z: 0 },
    { x: carrier.x + 1.5, y: carrier.y - 0.4, z: 0 },
    { x: carrier.x + 4.5, y: carrier.y - 1.2, z: 0 },
  ];
  match.controlled = carrier;
}

function stageGoalCelebration(match) {
  match.autoPlay = true;
  match.half = 2;
  match.attackDirection = [-1, 1];
  match.score = [3, 1];
  match.clock = 63;
  match.phase = 'goal';
  match.phaseTimer = 2.4;
  match.kickoffTeam = 1;
  match.crowdExcitement = 1;
  match.banner = { title: 'GOAL — EMBER!', subtitle: 'Number 9 finds the net · EMBER 3 — 1 TIDE' };
  match.commentary = 'GOAL! The lanterns sway as the crowd erupts!';
  // Scatter the teams as a goal leaves them: Ember celebrating near the
  // corner, Tide trudging back, ball resting in the net.
  const emberSpots = [[-30, 8], [-38, -14], [-40, 14], [-24, -4], [-18, 10], [-46, 18], [-44, 24]];
  const tideSpots = [[48, 0], [30, -12], [32, 12], [16, -8], [12, 7], [2, -14], [4, 15]];
  match.players.forEach((player) => {
    const spot = player.team === 0 ? emberSpots[player.index] : tideSpots[player.index];
    player.x = spot[0];
    player.y = spot[1];
    player.heading = player.team === 0 ? Math.PI * 0.85 : Math.PI;
    player.celebrateTimer = player.team === 0 ? 2.4 : 0;
    player.runPhase = player.index * 1.3;
  });
  match.ball.x = -53.4;
  match.ball.y = 2.2;
  match.ball.z = 0.4;
  match.ball.owner = null;
  match.controlled = match.players.find((p) => p.team === 0 && p.number === 9);
}

function stageFullTime(match) {
  match.autoPlay = true;
  match.half = 2;
  match.attackDirection = [-1, 1];
  match.score = [3, 2];
  match.clock = 75;
  match.phase = 'fulltime';
  match.crowdExcitement = 0.9;
  match.banner = { title: 'FULL-TIME', subtitle: 'Ember Athletic win 3–2' };
  match.commentary = 'Full-time! The lanterns dim on a fine match.';
  match.stats[0] = { shots: 11, passes: 84, tackles: 9, fouls: 3, saves: 4, corners: 5 };
  match.stats[1] = { shots: 8, passes: 71, tackles: 11, fouls: 4, saves: 6, corners: 3 };
  match.possessionSeconds = [86, 64];
  const emberSpots = [[44, 2], [26, -12], [28, 13], [8, -9], [2, 6], [-12, -6], [-16, 12]];
  const tideSpots = [[-46, 0], [-28, -13], [-30, 12], [-10, -7], [-4, 8], [14, -11], [18, 13]];
  match.players.forEach((player) => {
    const spot = player.team === 0 ? emberSpots[player.index] : tideSpots[player.index];
    player.x = spot[0];
    player.y = spot[1];
    player.heading = player.team === 0 ? 0.4 : Math.PI - 0.4;
    player.celebrateTimer = player.team === 0 ? 5 : 0;
    player.runPhase = player.index * 1.9;
  });
  match.ball.x = 6;
  match.ball.y = 3;
  match.ball.owner = null;
  match.controlled = match.players.find((p) => p.team === 0 && p.number === 10);
}
