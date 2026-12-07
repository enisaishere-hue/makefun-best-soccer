// Lantern League entry point: boots the match, runs the fixed-step loop,
// turns human intentions into passes, shots and tackles, and paints each
// frame. All football logic lives in the sim modules; this file conducts.

import { createMatch, stepMatch, switchControlledPlayer } from './match.js';
import { passBall, rankPassOptions, shootBall, attemptTackle } from './actions.js';
import { createInput } from './input.js';
import { createMatchAudio } from './audio.js';
import { createView } from './view.js';
import { drawStadium } from './render-pitch.js';
import { drawPlayersAndBall } from './render-players.js';
import { drawHud } from './render-hud.js';
import { stageShot } from './shots.js';
import { seedFromQuery } from './random.js';
import { clamp } from './geometry.js';

const canvas = document.getElementById('game');
const statusLine = document.getElementById('status');
const ctx = canvas.getContext('2d');
const view = createView(canvas);
const input = createInput(canvas, (x, y) => view.toPitch(x, y));
const audio = createMatchAudio();

const params = new URLSearchParams(window.location.search);
const seed = seedFromQuery(window.location.search);
const ui = {
  screen: 'title', // title | match | paused
  difficultyIndex: 1,
  touchMode: false,
};

let match = createMatch({ seed, difficultyIndex: ui.difficultyIndex });
const shotName = params.get('shot');
if (shotName) {
  const screen = stageShot(match, shotName);
  if (screen) ui.screen = screen;
}
if (params.get('autoplay') === '1') {
  match.autoPlay = true;
  ui.screen = 'match';
}

function startMatch() {
  match = createMatch({ seed: seed + Math.floor(Math.random() * 100000), difficultyIndex: ui.difficultyIndex });
  ui.screen = 'match';
  audio.unlock();
  audio.playEvent({ type: 'whistle', count: 1 });
  statusLine.textContent = 'Kickoff. Ember Athletic against Tide Rovers.';
}

function humanHasBall() {
  return match.ball.owner && match.ball.owner.team === 0;
}

function handleAction(action) {
  if (action.startsWith('difficulty-')) {
    ui.difficultyIndex = Number(action.slice(-1));
    if (ui.screen === 'title') match = createMatch({ seed, difficultyIndex: ui.difficultyIndex });
    return;
  }
  if (action === 'mute') {
    audio.toggleMute();
    return;
  }
  if (ui.screen === 'title') {
    if (action === 'confirm' || action === 'pass' || action === 'pass-to-mouse') startMatch();
    return;
  }
  if (action === 'pause') {
    ui.screen = ui.screen === 'paused' ? 'match' : 'paused';
    return;
  }
  if (ui.screen === 'paused') {
    if (action === 'restart') startMatch();
    return;
  }
  if (action === 'restart') {
    startMatch();
    return;
  }
  if (match.phase === 'fulltime') {
    if (action === 'confirm' || action === 'pass' || action === 'pass-to-mouse') startMatch();
    return;
  }
  if (match.phase !== 'play') return;

  const controlled = match.controlled;
  if (!controlled) return;
  if (action === 'switch' && !humanHasBall()) {
    switchControlledPlayer(match);
    return;
  }
  if (action === 'tackle') {
    if (!humanHasBall()) {
      const result = attemptTackle(match, controlled);
      if (result === 'foul') {
        match.pendingFoul = { team: 0, spot: { x: match.ball.x, y: match.ball.y } };
      }
    }
    return;
  }
  if (!humanHasBall()) {
    // Call for the ball: a teammate in possession looks for you first.
    if ((action === 'pass' || action === 'through') && match.ball.owner && match.ball.owner.team === 0) {
      passBall(match, match.ball.owner, controlled, { through: action === 'through' });
    }
    return;
  }
  const carrier = match.ball.owner;
  if (action === 'pass' || action === 'through' || action === 'pass-to-mouse') {
    const aim = action === 'pass-to-mouse' && input.mouseSeen
      ? input.mousePitch
      : {
          x: carrier.x + Math.cos(carrier.heading) * 18,
          y: carrier.y + Math.sin(carrier.heading) * 18,
        };
    const options = rankPassOptions(match, carrier, aim);
    if (options.length > 0) {
      passBall(match, carrier, options[0].mate, { through: action === 'through' });
    }
  }
  if (action === 'shoot-release' && match.charging) {
    releaseShot();
  }
}

function releaseShot() {
  const carrier = match.ball.owner;
  match.charging = false;
  if (!carrier || carrier.team !== 0) {
    match.charge = 0;
    return;
  }
  const aimY = input.mouseSeen ? clamp(input.mousePitch.y, -4.2, 4.2) : null;
  shootBall(match, carrier, Math.max(0.25, match.charge), aimY, 0.85);
  match.charge = 0;
}

let lastTime = performance.now();
let accumulator = 0;
const STEP = 1 / 60;

function frame(now) {
  requestAnimationFrame(frame);
  const elapsed = Math.min(0.1, (now - lastTime) / 1000);
  lastTime = now;
  if (input.anyInteraction) audio.unlock();
  if ('ontouchstart' in window) ui.touchMode = true;

  for (const action of input.consumeActions()) handleAction(action);

  // Shot charging: hold K / X / right mouse / SHOOT, release to strike.
  if (ui.screen === 'match' && match.phase === 'play' && humanHasBall() && input.shootHeld()) {
    match.charging = true;
    match.charge = clamp(match.charge + elapsed * 1.35, 0, 1);
  } else if (match.charging && !input.shootHeld()) {
    releaseShot();
  }

  if (ui.screen === 'match') {
    accumulator += elapsed;
    let steps = 0;
    while (accumulator >= STEP && steps < 5) {
      const plan = match.autoPlay ? null : input.movement();
      stepMatch(match, STEP, plan);
      for (const event of match.events) audio.playEvent(event);
      accumulator -= STEP;
      steps += 1;
    }
    if (steps === 5) accumulator = 0;
    statusLine.textContent = match.commentary;
  } else if (ui.screen === 'title') {
    // Attract mode behind the title: both teams keep their shape warm.
    match.autoPlay = true;
    accumulator += elapsed;
    while (accumulator >= STEP) {
      stepMatch(match, STEP, null);
      accumulator -= STEP;
    }
    if (match.phase === 'fulltime') match = createMatch({ seed: seed + 7, difficultyIndex: ui.difficultyIndex });
  }

  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  drawStadium(ctx, view, match, now / 1000);
  drawPlayersAndBall(ctx, view, match, now / 1000);
  drawHud(ctx, view, match, ui);
}
requestAnimationFrame(frame);

// A small handle for the headless playtest and curious consoles.
window.LANTERN_LEAGUE = {
  get match() { return match; },
  get ui() { return ui; },
  startMatch,
  handleAction,
  input,
};
