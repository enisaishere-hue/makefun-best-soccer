// The broadcast layer: scoreboard with clock, stamina and shot hints,
// commentary ticker, banners for goals and full-time, the title screen
// with difficulty choice, pause and the touch buttons.

import { DIFFICULTIES, TEAMS } from './config.js';
import { clockLabel, possessionShare, resultLine, scoreLine } from './match.js';

export function drawHud(ctx, view, match, ui) {
  drawScoreboard(ctx, view, match);
  drawStaminaAndHints(ctx, view, match, ui);
  drawCommentary(ctx, view, match);
  if (match.banner && ui.screen === 'match' && match.phase !== 'fulltime') drawBanner(ctx, view, match.banner);
  if (ui.screen === 'title') drawTitleScreen(ctx, view, match, ui);
  if (ui.screen === 'paused') drawPauseScreen(ctx, view, match);
  if (match.phase === 'fulltime' && ui.screen === 'match') drawFullTimePanel(ctx, view, match);
  if (ui.touchMode && ui.screen === 'match') drawTouchButtons(ctx, view);
}

function panel(ctx, x, y, w, h, radius = 12) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawScoreboard(ctx, view, match) {
  const w = Math.min(560, view.width - 32);
  const x = (view.width - w) / 2;
  const y = 10;
  const h = 46;
  ctx.fillStyle = 'rgba(9,13,28,0.88)';
  panel(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,210,62,0.55)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  const third = w / 3;
  ctx.textBaseline = 'middle';
  // Ember side.
  ctx.fillStyle = TEAMS[0].shirt;
  ctx.fillRect(x + 14, y + 13, 20, 20);
  ctx.fillStyle = TEAMS[0].sleeve;
  ctx.fillRect(x + 21, y + 13, 6, 20);
  ctx.fillStyle = '#fff6e0';
  ctx.font = '800 19px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('EMBER', x + 42, y + h / 2 + 1);
  ctx.font = '900 27px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(String(match.score[0]), x + third - 12, y + h / 2 + 1);
  // Clock in the middle.
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = '900 24px ui-monospace, monospace';
  ctx.fillText(clockLabel(match), x + w / 2, y + 19);
  ctx.fillStyle = 'rgba(255,246,224,0.75)';
  ctx.font = '700 10.5px system-ui, sans-serif';
  ctx.fillText(match.half === 1 ? 'FIRST HALF' : 'SECOND HALF', x + w / 2, y + 37);
  // Tide side.
  ctx.fillStyle = '#fff6e0';
  ctx.font = '900 27px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(String(match.score[1]), x + third * 2 + 12, y + h / 2 + 1);
  ctx.font = '800 19px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('TIDE', x + w - 42, y + h / 2 + 1);
  ctx.fillStyle = TEAMS[1].shirt;
  ctx.fillRect(x + w - 34, y + 13, 20, 20);
  ctx.fillStyle = TEAMS[1].sleeve;
  ctx.fillRect(x + w - 27, y + 13, 6, 20);
}

function drawStaminaAndHints(ctx, view, match, ui) {
  if (ui.screen !== 'match') return;
  const player = match.controlled;
  const x = 16;
  const y = 64;
  ctx.fillStyle = 'rgba(9,13,28,0.78)';
  panel(ctx, x, y, 228, 44, 10);
  ctx.fill();
  ctx.fillStyle = '#fff6e0';
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const label = player ? `No. ${player.number} · ${player.role} stamina` : 'stamina';
  ctx.fillText(label.toUpperCase(), x + 12, y + 13);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  panel(ctx, x + 12, y + 24, 204, 9, 4);
  ctx.fill();
  if (player) {
    ctx.fillStyle = player.stamina > 0.35 ? '#7ee08a' : '#e8491d';
    panel(ctx, x + 12, y + 24, 204 * Math.max(0.03, player.stamina), 9, 4);
    ctx.fill();
  }
  if (!ui.touchMode) {
    ctx.font = '600 12.5px system-ui, sans-serif';
    const hint = 'WASD move · SHIFT sprint · J pass · L through · hold K shoot · SPACE tackle · Q switch · P pause';
    const hintW = ctx.measureText(hint).width + 28;
    ctx.fillStyle = 'rgba(9,13,28,0.78)';
    panel(ctx, view.width - hintW - 12, view.height - 36, hintW, 26, 13);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,246,224,0.92)';
    ctx.textAlign = 'center';
    ctx.fillText(hint, view.width - hintW / 2 - 12, view.height - 22);
  }
}

function drawCommentary(ctx, view, match) {
  if (!match.commentary) return;
  ctx.font = 'italic 600 15px Georgia, serif';
  const w = Math.min(view.width - 40, ctx.measureText(match.commentary).width + 36);
  const x = (view.width - w) / 2;
  const y = 64;
  ctx.fillStyle = 'rgba(9,13,28,0.66)';
  panel(ctx, x, y, w, 27, 13);
  ctx.fill();
  ctx.fillStyle = '#ffe9b8';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(match.commentary, view.width / 2, y + 14);
}

function drawBanner(ctx, view, banner) {
  const w = Math.min(640, view.width - 48);
  const h = 118;
  const x = (view.width - w) / 2;
  const y = view.height * 0.34;
  ctx.fillStyle = 'rgba(9,13,28,0.86)';
  panel(ctx, x, y, w, h, 18);
  ctx.fill();
  ctx.strokeStyle = '#ffd23e';
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = '900 46px system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText(banner.title, view.width / 2, y + 44);
  ctx.fillStyle = '#fff6e0';
  ctx.font = '700 19px system-ui, sans-serif';
  ctx.fillText(banner.subtitle, view.width / 2, y + 86);
}

function drawTitleScreen(ctx, view, match, ui) {
  ctx.fillStyle = 'rgba(5,8,20,0.55)';
  ctx.fillRect(0, 0, view.width, view.height);
  const cx = view.width / 2;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = '900 58px Georgia, serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('LANTERN LEAGUE', cx, view.height * 0.2);
  ctx.fillStyle = '#fff6e0';
  ctx.font = 'italic 600 19px Georgia, serif';
  ctx.fillText('Ember Athletic v Tide Rovers — seven a side, under the lamps', cx, view.height * 0.2 + 44);

  // Difficulty cards.
  const cardW = Math.min(230, (view.width - 80) / 3);
  const cardH = 104;
  const startX = cx - (cardW * 3 + 24) / 2;
  const cardY = view.height * 0.42;
  DIFFICULTIES.forEach((difficulty, i) => {
    const x = startX + i * (cardW + 12);
    const selected = ui.difficultyIndex === i;
    ctx.fillStyle = selected ? 'rgba(255,210,62,0.92)' : 'rgba(13,20,44,0.88)';
    panel(ctx, x, cardY, cardW, cardH, 14);
    ctx.fill();
    ctx.strokeStyle = selected ? '#fff6e0' : 'rgba(255,210,62,0.5)';
    ctx.lineWidth = selected ? 2.6 : 1.3;
    ctx.stroke();
    ctx.fillStyle = selected ? '#241a08' : '#ffd23e';
    ctx.font = '900 23px system-ui, sans-serif';
    ctx.fillText(`${i + 1} · ${difficulty.label}`, x + cardW / 2, cardY + 30);
    ctx.fillStyle = selected ? '#3a2c10' : 'rgba(255,246,224,0.85)';
    ctx.font = '600 12.5px system-ui, sans-serif';
    wrapText(ctx, difficulty.blurb, x + cardW / 2, cardY + 58, cardW - 24, 16);
  });

  ctx.fillStyle = '#fff6e0';
  ctx.font = '800 20px system-ui, sans-serif';
  ctx.fillText('Press ENTER or tap to kick off', cx, cardY + cardH + 46);
  ctx.font = '600 14.5px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,246,224,0.85)';
  ctx.fillText('WASD / arrows move · SHIFT sprint (stamina!) · J pass · L through ball · hold K to shoot', cx, cardY + cardH + 78);
  ctx.fillText('SPACE tackle · Q switch player · mouse aims passes, right-click charges a shot · P pause · M mute', cx, cardY + cardH + 100);
  void match;
}

function wrapText(ctx, text, cx, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let yy = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, cx, yy);
      yy += lineHeight;
      line = word;
    } else {
      line = trial;
    }
  }
  if (line) ctx.fillText(line, cx, yy);
}

function drawPauseScreen(ctx, view, match) {
  ctx.fillStyle = 'rgba(5,8,20,0.62)';
  ctx.fillRect(0, 0, view.width, view.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = '900 44px system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('PAUSED', view.width / 2, view.height * 0.38);
  ctx.fillStyle = '#fff6e0';
  ctx.font = '700 19px system-ui, sans-serif';
  ctx.fillText(`${scoreLine(match)} · ${clockLabel(match)}`, view.width / 2, view.height * 0.38 + 46);
  ctx.font = '600 15.5px system-ui, sans-serif';
  ctx.fillText('P or ESC to resume · R to restart the match · M to mute', view.width / 2, view.height * 0.38 + 80);
}

function drawFullTimePanel(ctx, view, match) {
  const w = Math.min(560, view.width - 48);
  const h = 238;
  const x = (view.width - w) / 2;
  const y = view.height * 0.40;
  ctx.fillStyle = 'rgba(9,13,28,0.9)';
  panel(ctx, x, y, w, h, 18);
  ctx.fill();
  ctx.strokeStyle = '#ffd23e';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff6e0';
  ctx.font = '800 22px system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText(resultLine(match), view.width / 2, y + 36);
  const possession = possessionShare(match);
  const rows = [
    ['Possession', `${possession[0]}%`, `${possession[1]}%`],
    ['Shots', match.stats[0].shots, match.stats[1].shots],
    ['Passes', match.stats[0].passes, match.stats[1].passes],
    ['Tackles won', match.stats[0].tackles, match.stats[1].tackles],
    ['Saves', match.stats[0].saves, match.stats[1].saves],
    ['Corners', match.stats[0].corners, match.stats[1].corners],
  ];
  ctx.font = '700 15.5px system-ui, sans-serif';
  rows.forEach((row, i) => {
    const ry = y + 72 + i * 24;
    ctx.fillStyle = '#ffb59a';
    ctx.textAlign = 'right';
    ctx.fillText(String(row[1]), view.width / 2 - 92, ry);
    ctx.fillStyle = 'rgba(255,246,224,0.85)';
    ctx.textAlign = 'center';
    ctx.fillText(row[0], view.width / 2, ry);
    ctx.fillStyle = '#9ad7e8';
    ctx.textAlign = 'left';
    ctx.fillText(String(row[2]), view.width / 2 + 92, ry);
  });
  ctx.fillStyle = '#ffd23e';
  ctx.font = '800 17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Press ENTER for a rematch', view.width / 2, y + h - 24);
}

function drawTouchButtons(ctx, view) {
  const buttons = [
    { label: 'THROUGH', fx: 0.9, fy: 0.42 },
    { label: 'TACKLE', fx: 0.9, fy: 0.62 },
    { label: 'PASS', fx: 0.74, fy: 0.82 },
    { label: 'SHOOT', fx: 0.9, fy: 0.82 },
  ];
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const button of buttons) {
    const x = view.width * button.fx;
    const y = view.height * button.fy;
    ctx.fillStyle = 'rgba(13,20,44,0.66)';
    ctx.beginPath();
    ctx.arc(x, y, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,210,62,0.75)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = '#fff6e0';
    ctx.font = '800 13px system-ui, sans-serif';
    ctx.fillText(button.label, x, y);
  }
  ctx.fillStyle = 'rgba(255,246,224,0.75)';
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillText('drag left side to run', view.width * 0.18, view.height * 0.82);
}
