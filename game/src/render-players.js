// Drawing the footballers and the ball: distinct kits you can read at a
// glance, a head and shoulders over the shirt, legs that stride, the
// controlled player's ring, and a ball whose shadow betrays its height.

import { TEAMS } from './config.js';

export function drawPlayersAndBall(ctx, view, match, time) {
  // Sort by pitch-y so nearer players overlap farther ones.
  const sorted = [...match.players].sort((a, b) => a.y - b.y);
  for (const player of sorted) drawShadow(ctx, view, player.x, player.y, 1);
  drawBallShadowAndTrail(ctx, view, match.ball);
  for (const player of sorted) drawPlayer(ctx, view, match, player, time);
  drawBall(ctx, view, match.ball);
  if (match.controlled && match.phase === 'play') drawControlledMarker(ctx, view, match);
  if (match.charging) drawShotCharge(ctx, view, match);
}

function drawShadow(ctx, view, x, y, scale) {
  const p = view.toScreen(x + 0.35, y + 0.55);
  ctx.fillStyle = 'rgba(6,26,12,0.35)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, view.scale * 1.5 * scale, view.scale * 0.62 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawPlayer(ctx, view, match, player, time) {
  const kit = TEAMS[player.team];
  const isKeeper = player.role === 'GK';
  const shirt = isKeeper ? kit.keeperShirt : kit.shirt;
  const shorts = isKeeper ? kit.keeperShorts : kit.shorts;
  const p = view.toScreen(player.x, player.y);
  const s = view.scale * 1.9; // sprites are drawn larger than life so kits read in a still
  const celebrate = player.celebrateTimer > 0;
  const bounce = celebrate ? Math.abs(Math.sin(time * 9 + player.index)) * s * 0.55 : 0;
  const stride = Math.sin(player.runPhase * 2.4) * Math.min(1, player.speed / 9);
  const facing = player.heading;

  ctx.save();
  ctx.translate(p.x, p.y - bounce);
  ctx.rotate(facing);

  // Legs: two boots swinging with the stride, socks in team colour.
  ctx.strokeStyle = kit.socks;
  ctx.lineWidth = Math.max(2, s * 0.34);
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    const swing = stride * side * s * 0.62;
    ctx.beginPath();
    ctx.moveTo(-s * 0.15, side * s * 0.34);
    ctx.lineTo(swing - s * 0.25, side * s * 0.52);
    ctx.stroke();
    ctx.fillStyle = '#191919';
    ctx.beginPath();
    ctx.arc(swing - s * 0.1, side * s * 0.54, Math.max(1.6, s * 0.24), 0, Math.PI * 2);
    ctx.fill();
  }

  // Shorts, then the shirt as a rounded torso seen from the main stand.
  ctx.fillStyle = shorts;
  roundedRect(ctx, -s * 0.62, -s * 0.58, s * 0.72, s * 1.16, s * 0.3);
  ctx.fill();
  const torso = ctx.createLinearGradient(-s * 0.4, -s * 0.8, s * 0.7, s * 0.8);
  torso.addColorStop(0, shirt);
  torso.addColorStop(1, isKeeper ? shirt : kit.shirtDark);
  ctx.fillStyle = torso;
  roundedRect(ctx, -s * 0.42, -s * 0.82, s * 1.18, s * 1.64, s * 0.55);
  ctx.fill();
  // A sash stripe makes each kit unmistakable in a still frame.
  ctx.fillStyle = kit.sleeve;
  ctx.save();
  roundedRect(ctx, -s * 0.42, -s * 0.82, s * 1.18, s * 1.64, s * 0.55);
  ctx.clip();
  ctx.rotate(0.6);
  ctx.fillRect(-s * 0.15, -s * 1.3, s * 0.34, s * 2.6);
  ctx.restore();

  // Arms: keepers spread wide, outfielders pump as they run; a celebrating
  // player throws both skyward.
  ctx.strokeStyle = player.skin;
  ctx.lineWidth = Math.max(2, s * 0.3);
  for (const side of [-1, 1]) {
    let handX;
    let handY;
    if (celebrate) {
      handX = s * 0.75;
      handY = side * s * 1.25;
    } else if (isKeeper) {
      handX = s * 0.25;
      handY = side * s * 1.35;
    } else {
      handX = -stride * side * s * 0.55;
      handY = side * s * 1.08;
    }
    ctx.beginPath();
    ctx.moveTo(s * 0.18, side * s * 0.78);
    ctx.lineTo(handX, handY);
    ctx.stroke();
    // Sleeve cuff.
    ctx.strokeStyle = kit.sleeve;
    ctx.beginPath();
    ctx.moveTo(s * 0.18, side * s * 0.78);
    ctx.lineTo(s * 0.18 + (handX - s * 0.18) * 0.35, side * s * 0.78 + (handY - side * s * 0.78) * 0.35);
    ctx.stroke();
    ctx.strokeStyle = player.skin;
  }

  // Head with hair, set toward the facing direction.
  ctx.fillStyle = player.skin;
  ctx.beginPath();
  ctx.arc(s * 0.42, 0, s * 0.46, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = player.hair;
  ctx.beginPath();
  ctx.arc(s * 0.3, 0, s * 0.44, Math.PI * 0.55, Math.PI * 1.45);
  ctx.fill();

  ctx.restore();

  // Shirt number, upright whatever the facing, small but legible.
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.font = `800 ${Math.max(8, s * 0.78)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.number), p.x - Math.cos(facing) * s * 0.12, p.y - bounce + s * 0.05);
}

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawBallShadowAndTrail(ctx, view, ball) {
  // Motion trail so a struck ball reads at speed.
  ball.trail.forEach((point, i) => {
    if (i === 0) return;
    const p = view.toScreen(point.x, point.y - point.z * 0.55);
    ctx.fillStyle = `rgba(255,255,255,${0.16 * (1 - i / ball.trail.length)})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, view.scale * 0.46 * (1 - i / (ball.trail.length * 1.6)), 0, Math.PI * 2);
    ctx.fill();
  });
  const shadow = view.toScreen(ball.x + ball.z * 0.35, ball.y + 0.4 + ball.z * 0.2);
  ctx.fillStyle = 'rgba(6,26,12,0.4)';
  ctx.beginPath();
  ctx.ellipse(shadow.x, shadow.y, view.scale * (0.42 + ball.z * 0.05), view.scale * 0.2, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawBall(ctx, view, ball) {
  const p = view.toScreen(ball.x, ball.y - ball.z * 0.55);
  const radius = view.scale * (0.62 + ball.z * 0.06);
  const gradient = ctx.createRadialGradient(p.x - radius * 0.35, p.y - radius * 0.4, radius * 0.2, p.x, p.y, radius);
  gradient.addColorStop(0, '#ffffff');
  gradient.addColorStop(1, '#c9ced6');
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(30,34,44,0.55)';
  ctx.lineWidth = 1;
  ctx.stroke();
  // Pentagon patches, rotating with the roll.
  ctx.fillStyle = '#23202e';
  for (let i = 0; i < 5; i++) {
    const angle = ball.spin + (i / 5) * Math.PI * 2;
    const px = p.x + Math.cos(angle) * radius * 0.58;
    const py = p.y + Math.sin(angle) * radius * 0.58;
    ctx.beginPath();
    ctx.arc(px, py, radius * 0.24, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(p.x, p.y, radius * 0.3, 0, Math.PI * 2);
  ctx.fill();
}

function drawControlledMarker(ctx, view, match) {
  const player = match.controlled;
  const p = view.toScreen(player.x, player.y);
  const pulse = 1 + Math.sin(performance.now() / 220) * 0.07;
  ctx.strokeStyle = '#ffd23e';
  ctx.lineWidth = Math.max(2, view.scale * 0.24);
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + view.scale * 0.85, view.scale * 2.0 * pulse, view.scale * 0.9 * pulse, 0, 0, Math.PI * 2);
  ctx.stroke();
  // Direction tick.
  const tip = view.toScreen(
    player.x + Math.cos(player.heading) * 2.6,
    player.y + Math.sin(player.heading) * 2.6,
  );
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath();
  ctx.arc(tip.x, tip.y, Math.max(2.4, view.scale * 0.3), 0, Math.PI * 2);
  ctx.fill();
}

function drawShotCharge(ctx, view, match) {
  const player = match.controlled;
  if (!player) return;
  const p = view.toScreen(player.x, player.y - 3.1);
  const w = view.scale * 5.2;
  const h = Math.max(7, view.scale * 0.72);
  ctx.fillStyle = 'rgba(10,14,24,0.72)';
  roundedRect(ctx, p.x - w / 2, p.y - h / 2, w, h, h / 2);
  ctx.fill();
  const charge = Math.min(1, match.charge);
  const gradient = ctx.createLinearGradient(p.x - w / 2, 0, p.x + w / 2, 0);
  gradient.addColorStop(0, '#7ee08a');
  gradient.addColorStop(0.65, '#ffd23e');
  gradient.addColorStop(1, '#e8491d');
  ctx.fillStyle = gradient;
  roundedRect(ctx, p.x - w / 2 + 2, p.y - h / 2 + 2, (w - 4) * charge, h - 4, h / 2);
  ctx.fill();
}
