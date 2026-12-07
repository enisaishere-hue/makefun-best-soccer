// Lantern League — shared match configuration: pitch geometry, the two
// fictional clubs, their kits, formations and difficulty tuning. Every
// other module reads its numbers from here so the sim, the AI and the
// renderer can never disagree about where the lines are.

export const PITCH = {
  halfLength: 52, // metres from centre spot to each goal line
  halfWidth: 34, // metres from centre spot to each touchline
  goalHalfWidth: 4.6, // half the distance between the posts
  goalDepth: 2.6,
  boxDepth: 15,
  boxHalfWidth: 19,
  sixYardDepth: 6,
  sixYardHalfWidth: 10,
  centreCircle: 9.15,
  penaltySpot: 11,
  cornerArc: 1.2,
};

export const TEAMS = [
  {
    id: 0,
    name: 'EMBER',
    fullName: 'Ember Athletic',
    short: 'EMB',
    shirt: '#e8491d',
    shirtDark: '#b2320f',
    sleeve: '#ffd23e',
    shorts: '#23202e',
    socks: '#e8491d',
    keeperShirt: '#ffd23e',
    keeperShorts: '#23202e',
    skinTones: ['#f2c79b', '#c98a5a', '#8a5a3b', '#f2c79b', '#6e452a', '#c98a5a', '#f2c79b'],
    hairColours: ['#241a12', '#0d0d0f', '#4a2c14', '#14100c', '#241a12', '#777777', '#0d0d0f'],
  },
  {
    id: 1,
    name: 'TIDE',
    fullName: 'Tide Rovers',
    short: 'TID',
    shirt: '#0e7c9c',
    shirtDark: '#095a72',
    sleeve: '#eaf6f8',
    shorts: '#eaf6f8',
    socks: '#0e7c9c',
    keeperShirt: '#7ee08a',
    keeperShorts: '#123524',
    skinTones: ['#c98a5a', '#f2c79b', '#6e452a', '#8a5a3b', '#f2c79b', '#c98a5a', '#8a5a3b'],
    hairColours: ['#0d0d0f', '#5a3a1a', '#14100c', '#241a12', '#b8b0a4', '#0d0d0f', '#4a2c14'],
  },
];

// Seven-a-side shape, written for a team attacking left to right.
// x is metres from the centre spot (negative = own half), y across the pitch.
export const FORMATION = [
  { role: 'GK', number: 1, homeX: -48.5, homeY: 0 },
  { role: 'DF', number: 4, homeX: -34, homeY: -13 },
  { role: 'DF', number: 5, homeX: -34, homeY: 13 },
  { role: 'MF', number: 8, homeX: -16, homeY: -15 },
  { role: 'MF', number: 10, homeX: -13, homeY: 6 },
  { role: 'FW', number: 9, homeX: -4, homeY: -7 },
  { role: 'FW', number: 11, homeX: -5, homeY: 12 },
];

export const DIFFICULTIES = [
  {
    id: 'rookie',
    label: 'ROOKIE',
    blurb: 'A gentle friendly. Tide press late and shoot kindly.',
    opponentSpeed: 0.86,
    opponentReaction: 0.55,
    opponentShotError: 2.6,
    opponentPressers: 1,
    keeperReach: 0.82,
  },
  {
    id: 'pro',
    label: 'PRO',
    blurb: 'A proper league match. Shape, pressing and finishing all matter.',
    opponentSpeed: 0.97,
    opponentReaction: 0.85,
    opponentShotError: 1.15,
    opponentPressers: 2,
    keeperReach: 0.88,
  },
  {
    id: 'legend',
    label: 'LEGEND',
    blurb: 'Tide hunt in packs and pick corners. Bring your passing boots.',
    opponentSpeed: 1.06,
    opponentReaction: 1.15,
    opponentShotError: 0.8,
    opponentPressers: 3,
    keeperReach: 1.14,
  },
];

export const MATCH = {
  halfSeconds: 75, // real seconds per half; the clock shows 45 match-minutes
  goalCelebrationSeconds: 3.2,
  halfTimeSeconds: 3.4,
  kickoffFreezeSeconds: 0.9,
  setPieceFreezeSeconds: 1.1,
  playerBaseSpeed: 10.6, // metres per second at a jog
  sprintMultiplier: 1.42,
  carrierSpeedFactor: 0.92,
  tackleRange: 2.5,
  tackleCooldownSeconds: 0.85,
  passSpeed: 26,
  throughBallSpeed: 30,
  shotMinSpeed: 30,
  shotMaxSpeed: 52,
  ballFriction: 0.62, // velocity kept per second on the grass
  ballAirFriction: 0.88,
  gravity: 22,
};

export const COMMENTARY = {
  kickoff: ['We are under way under the lanterns.', 'The whistle goes and the ball is rolling.'],
  goal: ['GOAL! The lanterns sway as the crowd erupts!', 'It ripples the net — what a finish!'],
  save: ['The keeper gets strong hands to it!', 'Saved! Fingertips turn it away.'],
  post: ['Off the woodwork! So close.', 'The post is still shuddering.'],
  tackle: ['A crunching tackle wins it back.', 'Timed to perfection — ball won.'],
  through: ['Threaded through the gap!', 'A pass with eyes in the back of its head.'],
  corner: ['Corner kick. Bodies crowd the box.', 'It is swung toward the far post.'],
  throwIn: ['Throw-in, taken quickly.', 'Back in play from the touchline.'],
  foul: ['The referee blows — free kick.', 'A late challenge. The whistle goes.'],
  halfTime: ['Half-time. Oranges and deep breaths.', 'The teams swap ends.'],
  fullTime: ['Full-time! The lanterns dim on a fine match.', 'That is the final whistle.'],
};
