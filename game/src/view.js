// The camera: pitch metres to canvas pixels. The whole pitch stays in
// frame (a tactics view, like watching from the main stand) with room
// around it for the crowd, the boards and the scoreboard.

import { PITCH } from './config.js';

export function createView(canvas) {
  const view = {
    width: 1280,
    height: 720,
    scale: 10,
    originX: 640,
    originY: 380,
    resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = window.innerWidth;
      const h = window.innerHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      view.width = w;
      view.height = h;
      view.dpr = dpr;
      // Fit pitch plus a margin for stands; HUD lives in the top strip.
      const usableW = w - 36;
      const usableH = h - 118;
      view.scale = Math.min(usableW / ((PITCH.halfLength + 4.5) * 2), usableH / ((PITCH.halfWidth + 4.5) * 2));
      view.originX = w / 2;
      view.originY = 78 + usableH / 2;
    },
    toScreen(x, y) {
      return { x: view.originX + x * view.scale, y: view.originY + y * view.scale };
    },
    toPitch(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      return {
        x: (clientX - rect.left - view.originX) / view.scale,
        y: (clientY - rect.top - view.originY) / view.scale,
      };
    },
  };
  view.resize();
  window.addEventListener('resize', view.resize);
  return view;
}
