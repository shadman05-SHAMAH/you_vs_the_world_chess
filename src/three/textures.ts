import * as THREE from "three";
import type { BoardTextureId } from "../types/chess";

const textureCache = new Map<string, THREE.CanvasTexture>();

export function getSquareTexture(
  textureType: BoardTextureId,
  baseHex: string,
): THREE.CanvasTexture {
  const key = `${textureType}:${baseHex}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  if (textureType === "woodgrain") {
    ctx.strokeStyle = "rgba(0, 0, 0, 0.12)";
    for (let i = 0; i < 42; i++) {
      ctx.lineWidth = 1 + (i % 3);
      ctx.beginPath();
      const yBase = (i / 42) * size;
      ctx.moveTo(0, yBase);
      for (let x = 0; x <= size; x += 32) {
        const wave = Math.sin(x * 0.03 + i * 0.6) * 4;
        ctx.lineTo(x, yBase + wave);
      }
      ctx.stroke();
    }
    ctx.fillStyle = "rgba(255, 255, 255, 0.04)";
    for (let i = 0; i < 18; i++) {
      ctx.fillRect(0, (i * 17) % size, size, 2);
    }
  } else if (textureType === "marble_vein") {
    for (let i = 0; i < 16; i++) {
      ctx.strokeStyle =
        i % 2 === 0 ? "rgba(255, 255, 255, 0.18)" : "rgba(15, 23, 42, 0.14)";
      ctx.lineWidth = 0.8 + (i % 3) * 0.9;
      ctx.beginPath();
      let x = (i * 37) % size;
      let y = 0;
      ctx.moveTo(x, y);
      while (y < size) {
        y += 24;
        x += Math.sin(y * 0.04 + i) * 18;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  } else if (textureType === "matte_stone") {
    for (let i = 0; i < 1800; i++) {
      const x = (i * 73) % size;
      const y = (i * 139) % size;
      ctx.fillStyle =
        i % 2 === 0 ? "rgba(255,255,255,0.045)" : "rgba(0,0,0,0.065)";
      ctx.fillRect(x, y, 2, 2);
    }
  } else {
    // smooth subtle sheen
    const grad = ctx.createLinearGradient(0, 0, size, size);
    grad.addColorStop(0, "rgba(255,255,255,0.06)");
    grad.addColorStop(1, "rgba(0,0,0,0.06)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }

  // Subtle square border bevel
  ctx.strokeStyle = "rgba(0, 0, 0, 0.14)";
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, size - 4, size - 4);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  textureCache.set(key, tex);
  return tex;
}

export function createCoordSprite(label: string): THREE.Sprite {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d")!;
  ctx.font = "700 32px Inter, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "rgba(226, 232, 240, 0.85)";
  ctx.fillText(label, 32, 32);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(0.32, 0.32, 1);
  return sprite;
}

export function createWorldGlobeTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;

  const ocean = ctx.createLinearGradient(0, 0, 0, h);
  ocean.addColorStop(0, "#0b2a4a");
  ocean.addColorStop(0.5, "#0e4d82");
  ocean.addColorStop(1, "#09213b");
  ctx.fillStyle = ocean;
  ctx.fillRect(0, 0, w, h);

  // Stylized glowing continents
  const blobs = [
    [110, 82, 42, 28],
    [138, 138, 22, 36],
    [255, 75, 45, 24],
    [270, 128, 30, 38],
    [350, 86, 58, 34],
    [400, 168, 28, 18],
    [205, 45, 24, 14],
  ];
  for (const [cx, cy, rx, ry] of blobs) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, rx);
    g.addColorStop(0, "#34d399");
    g.addColorStop(0.7, "#10b981");
    g.addColorStop(1, "rgba(16, 185, 129, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Subtle lat/lon grid lines
  ctx.strokeStyle = "rgba(125, 211, 252, 0.22)";
  ctx.lineWidth = 1;
  for (let x = 0; x <= w; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 0; y <= h; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
