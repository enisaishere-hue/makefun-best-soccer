// Drawing the stadium: night sky, lantern-lit stands with a dotted crowd,
// advertising boards with invented slogans, striped grass, every line of
// the pitch, and both goals with nets.

import { PITCH } from './config.js';

const BOARD_SLOGANS = ['LANTERN LEAGUE', 'EMBER ATHLETIC', 'TIDE ROVERS', 'HOT TEA · COLD NIGHTS', 'PASS IT FORWARD', 'EST. UNDER LAMPLIGHT'];
const BOARD_COLOURS = ['#1d2a4a', '#7a2408', '#0a4a5e', '#3a2a12', '#24351f', '#40204a'];

// Crowd dots are precomputed once so the stands do not shimmer.
const crowdDots = [];
{
  let seed = 987654321;
  const next = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  const palette = ['#e8dcc8', '#c96f4a', '#4a7a9c', '#d9b23e', '#7a9c6f', '#b85c7a', '#e8e8e8', '#5a4a8a'];
  for (let i = 0; i < 2600; i++) {
    crowdDots.push({ u: next(), v: next(), colour: palette[Math.floor(next() * palette.length)], size: 0.7 + next() * 1.1 });
  }
}

export function drawStadium(ctx, view, match, time) {
  const { width, height } = view;
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, '#0b1026');
  sky.addColorStop(0.45, '#16204a');
  sky.addColorStop(1, '#0d1a14');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  const pitchTL = view.toScreen(-PITCH.halfLength - 5.5, -PITCH.halfWidth - 5);
  const pitchBR = view.toScreen(PITCH.halfLength + 5.5, PITCH.halfWidth + 5);
  drawStands(ctx, view, pitchTL, pitchBR, match.crowdExcitement, time);
  drawBoards(ctx, view, pitchTL, pitchBR);
  drawGrass(ctx, view);
  drawLines(ctx, view);
  drawGoal(ctx, view, -1);
  drawGoal(ctx, view, 1);
  drawLanternGlow(ctx, view, time);
}

function drawStands(ctx, view, tl, br, excitement, time) {
  // Four banks of seats around the apron.
  ctx.fillStyle = '#131c3a';
  ctx.fillRect(0, 54, view.width, Math.max(0, tl.y - 54));
  ctx.fillRect(0, br.y, view.width, view.height - br.y);
  ctx.fillRect(0, tl.y, Math.max(0, tl.x), br.y - tl.y);
  ctx.fillRect(br.x, tl.y, view.width - br.x, br.y - tl.y);
  // Tiered side banks behind each goal, with a club banner apiece.
  for (const side of [0, 1]) {
    const bankX = side === 0 ? 0 : br.x;
    const bankW = side === 0 ? tl.x : view.width - br.x;
    if (bankW < 30) continue;
    for (let tier = 0; tier < 6; tier++) {
      ctx.fillStyle = tier % 2 ? '#18234a' : '#101838';
      ctx.fillRect(bankX, tl.y + tier * ((br.y - tl.y) / 6), bankW, (br.y - tl.y) / 6);
    }
    ctx.save();
    ctx.translate(bankX + bankW / 2, (tl.y + br.y) / 2);
    ctx.rotate(side === 0 ? -Math.PI / 2 : Math.PI / 2);
    ctx.fillStyle = side === 0 ? 'rgba(255,178,122,0.85)' : 'rgba(154,215,232,0.85)';
    ctx.font = '900 30px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(side === 0 ? 'EMBER ATHLETIC' : 'TIDE ROVERS', 0, 0);
    ctx.restore();
  }
  const bounce = excitement > 0.55 ? Math.sin(time * 14) * (excitement - 0.5) * 3.2 : 0;
  for (const dot of crowdDots) {
    const x = dot.u * view.width;
    const band = dot.v;
    let y;
    if (band < 0.42) y = 60 + (band / 0.42) * Math.max(8, tl.y - 66);
    else if (band < 0.84) y = br.y + 6 + ((band - 0.42) / 0.42) * Math.max(8, view.height - br.y - 12);
    else if (band < 0.92) {
      y = tl.y + ((band - 0.84) / 0.08) * (br.y - tl.y);
      ctx.fillStyle = dot.colour;
      ctx.globalAlpha = 0.55 + excitement * 0.4;
      ctx.beginPath();
      ctx.arc(dot.u * Math.max(10, tl.x), y + bounce * (dot.size - 0.9), dot.size * Math.max(1, view.scale * 0.16), 0, Math.PI * 2);
      ctx.fill();
      continue;
    } else {
      y = tl.y + ((band - 0.92) / 0.08) * (br.y - tl.y);
      ctx.fillStyle = dot.colour;
      ctx.globalAlpha = 0.55 + excitement * 0.4;
      ctx.beginPath();
      ctx.arc(br.x + dot.u * Math.max(10, view.width - br.x), y + bounce * (dot.size - 0.9), dot.size * Math.max(1, view.scale * 0.16), 0, Math.PI * 2);
      ctx.fill();
      continue;
    }
    ctx.fillStyle = dot.colour;
    ctx.globalAlpha = 0.55 + excitement * 0.4;
    ctx.beginPath();
    ctx.arc(x, y + bounce * (dot.size - 0.9), dot.size * Math.max(1, view.scale * 0.16), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawBoards(ctx, view, tl, br) {
  const boardH = Math.max(13, view.scale * 1.7);
  const segments = 6;
  const segW = (br.x - tl.x) / segments;
  ctx.font = `700 ${Math.max(9, boardH * 0.52)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < segments; i++) {
    for (const y of [tl.y - boardH, br.y]) {
      ctx.fillStyle = BOARD_COLOURS[i];
      ctx.fillRect(tl.x + i * segW, y, segW - 2, boardH);
      ctx.fillStyle = 'rgba(255,244,214,0.92)';
      ctx.fillText(BOARD_SLOGANS[i], tl.x + i * segW + segW / 2, y + boardH / 2 + 1);
    }
  }
}

function drawGrass(ctx, view) {
  const tl = view.toScreen(-PITCH.halfLength - 5.5, -PITCH.halfWidth - 5);
  const br = view.toScreen(PITCH.halfLength + 5.5, PITCH.halfWidth + 5);
  ctx.fillStyle = '#1e6b34';
  ctx.fillRect(tl.x, tl.y, br.x - tl.x, br.y - tl.y);
  // Mowing stripes across the length of the pitch.
  const stripeCount = 14;
  const stripeW = (br.x - tl.x) / stripeCount;
  for (let i = 0; i < stripeCount; i += 2) {
    ctx.fillStyle = 'rgba(255,255,255,0.055)';
    ctx.fillRect(tl.x + i * stripeW, tl.y, stripeW, br.y - tl.y);
  }
  // A worn centre and penalty spots, subtle as real grass.
  const centre = view.toScreen(0, 0);
  const glow = ctx.createRadialGradient(centre.x, centre.y, 10, centre.x, centre.y, view.scale * 30);
  glow.addColorStop(0, 'rgba(255,240,190,0.10)');
  glow.addColorStop(1, 'rgba(255,240,190,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(tl.x, tl.y, br.x - tl.x, br.y - tl.y);
}

function line(ctx, view, x1, y1, x2, y2) {
  const a = view.toScreen(x1, y1);
  const b = view.toScreen(x2, y2);
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
}

function rect(ctx, view, x, y, w, h) {
  const a = view.toScreen(x, y);
  ctx.strokeRect(a.x, a.y, w * view.scale, h * view.scale);
}

function drawLines(ctx, view) {
  const L = PITCH.halfLength;
  const W = PITCH.halfWidth;
  ctx.strokeStyle = 'rgba(248,250,240,0.92)';
  ctx.lineWidth = Math.max(1.6, view.scale * 0.22);
  rect(ctx, view, -L, -W, L * 2, W * 2);
  line(ctx, view, 0, -W, 0, W);
  const centre = view.toScreen(0, 0);
  ctx.beginPath();
  ctx.arc(centre.x, centre.y, PITCH.centreCircle * view.scale, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(248,250,240,0.95)';
  ctx.beginPath();
  ctx.arc(centre.x, centre.y, Math.max(2, view.scale * 0.3), 0, Math.PI * 2);
  ctx.fill();

  for (const side of [-1, 1]) {
    // Penalty box and six-yard box.
    rect(ctx, view, side < 0 ? -L : L - PITCH.boxDepth, -PITCH.boxHalfWidth, PITCH.boxDepth, PITCH.boxHalfWidth * 2);
    rect(ctx, view, side < 0 ? -L : L - PITCH.sixYardDepth, -PITCH.sixYardHalfWidth, PITCH.sixYardDepth, PITCH.sixYardHalfWidth * 2);
    const spot = view.toScreen(side * (L - PITCH.penaltySpot), 0);
    ctx.beginPath();
    ctx.arc(spot.x, spot.y, Math.max(2, view.scale * 0.28), 0, Math.PI * 2);
    ctx.fill();
    // The D on the edge of the box.
    ctx.beginPath();
    ctx.arc(spot.x, spot.y, PITCH.centreCircle * view.scale,
      side < 0 ? -0.93 : Math.PI - 0.93, side < 0 ? 0.93 : Math.PI + 0.93);
    ctx.stroke();
    // Corner arcs.
    for (const cornerY of [-W, W]) {
      const corner = view.toScreen(side * L, cornerY);
      ctx.beginPath();
      ctx.arc(corner.x, corner.y, PITCH.cornerArc * view.scale, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawGoal(ctx, view, side) {
  const x = side * PITCH.halfLength;
  const back = side * (PITCH.halfLength + PITCH.goalDepth);
  const top = view.toScreen(Math.min(x, back), -PITCH.goalHalfWidth);
  const w = PITCH.goalDepth * view.scale;
  const h = PITCH.goalHalfWidth * 2 * view.scale;
  // Net: a pale mesh box behind the line.
  ctx.fillStyle = 'rgba(240,246,255,0.20)';
  ctx.fillRect(top.x, top.y, w, h);
  ctx.strokeStyle = 'rgba(240,246,255,0.35)';
  ctx.lineWidth = 1;
  const mesh = Math.max(5, view.scale * 0.9);
  for (let nx = top.x; nx <= top.x + w; nx += mesh) {
    ctx.beginPath(); ctx.moveTo(nx, top.y); ctx.lineTo(nx, top.y + h); ctx.stroke();
  }
  for (let ny = top.y; ny <= top.y + h; ny += mesh) {
    ctx.beginPath(); ctx.moveTo(top.x, ny); ctx.lineTo(top.x + w, ny); ctx.stroke();
  }
  // Posts and bar, bright enough to aim at.
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = Math.max(2.4, view.scale * 0.34);
  const lineX = view.toScreen(x, 0).x;
  ctx.beginPath();
  ctx.moveTo(lineX, top.y);
  ctx.lineTo(lineX, top.y + h);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  for (const postY of [-PITCH.goalHalfWidth, PITCH.goalHalfWidth]) {
    const post = view.toScreen(x, postY);
    ctx.beginPath();
    ctx.arc(post.x, post.y, Math.max(2.6, view.scale * 0.36), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawLanternGlow(ctx, view, time) {
  // Four corner lanterns washing warm light over the grass.
  const flicker = 0.9 + Math.sin(time * 7.3) * 0.04 + Math.sin(time * 13.7) * 0.03;
  for (const [lx, ly] of [[-58, -40], [58, -40], [-58, 40], [58, 40]]) {
    const p = view.toScreen(lx, ly);
    const radius = view.scale * 34;
    const glow = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, radius);
    glow.addColorStop(0, `rgba(255,196,96,${0.20 * flicker})`);
    glow.addColorStop(1, 'rgba(255,196,96,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(p.x - radius, p.y - radius, radius * 2, radius * 2);
    ctx.fillStyle = '#ffd98a';
    ctx.beginPath();
    ctx.arc(p.x, p.y, Math.max(3, view.scale * 0.5), 0, Math.PI * 2);
    ctx.fill();
  }
}
