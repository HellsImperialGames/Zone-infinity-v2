import { WEAPON_EVOLUTIONS } from './mastery';
import type { WeaponId } from './types';

export interface HeldWeaponDrawOptions {
  weaponId: WeaponId;
  bladeEdge: string;
  bladeCore: string;
  attacking: boolean;
  comboStep: number;
  bob: number;
  time: number;
  evolved?: boolean;
}

/**
 * Draws the Cryo-Ranger's equipped pixel-art weapon inside their local facing space
 * (centered at the hero origin, facing +X). Shared across solo canvas, multiplayer
 * arena canvas, and Shop previews.
 */
export function drawHeldWeapon(
  ctx: CanvasRenderingContext2D,
  opts: HeldWeaponDrawOptions
): void {
  const { weaponId, bladeEdge, bladeCore, attacking, comboStep, bob, time, evolved } = opts;
  const evoDef = evolved ? WEAPON_EVOLUTIONS[weaponId] : null;
  const pulse = evolved ? 0.65 + Math.sin(time * 8.5) * 0.35 : 0;

  // Apply evolved luminous halo behind weapon geometry
  const beginEvoAura = (radius: number, cx = 16, cy = 0) => {
    if (!evoDef) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, radius * (0.95 + pulse * 0.18));
    grad.addColorStop(0, evoDef.auraColor);
    grad.addColorStop(0.55, evoDef.auraGlow);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.42 + pulse * 0.25;
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, radius * (0.95 + pulse * 0.18), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Subtle orbiting evolved spark pixel
    const spAng = time * 5.2;
    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha = 0.7 + pulse * 0.3;
    ctx.fillRect(cx + Math.cos(spAng) * (radius * 0.55) - 1.5, cy + Math.sin(spAng) * (radius * 0.4) - 1.5, 3, 3);
    ctx.fillStyle = evoDef.edgeColor;
    ctx.fillRect(cx - Math.cos(spAng) * (radius * 0.52) - 1.5, cy - Math.sin(spAng) * (radius * 0.38) - 1.5, 3, 3);
    ctx.globalAlpha = 1;
  };

  if (weaponId === 'twin_daggers') {
    // Off-hand trailing frost dagger
    const offAng = attacking
      ? comboStep % 2 === 1
        ? -0.7
        : 2.35
      : 2.55 + Math.sin(time * 4.2) * 0.09;
    ctx.save();
    ctx.translate(-10, 6 + bob);
    ctx.rotate(offAng);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-3, -2, 7, 5);
    ctx.fillStyle = '#22d3ee';
    ctx.fillRect(4, -3, 14, 5);
    ctx.fillStyle = '#f0f9ff';
    ctx.fillRect(5, -1, 11, 2);
    ctx.restore();

    // Main-hand rapid frost dagger
    const mainAng = attacking
      ? -0.85 + (comboStep % 2 === 0 ? 1.85 : -0.45)
      : 0.2 + Math.sin(time * 4.2 + 1) * 0.09;
    ctx.save();
    ctx.translate(14, 5 + bob);
    ctx.rotate(mainAng);
    beginEvoAura(20, 11, 0);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-3, -2, 7, 5);
    ctx.fillStyle = evolved ? '#a5f3fc' : '#67e8f9';
    ctx.fillRect(4, -3, evolved ? 20 : 16, evolved ? 7 : 6);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(6, -1, evolved ? 16 : 12, 2);
    if (evolved) {
      ctx.fillStyle = '#e879f9';
      ctx.fillRect(10, -4, 8, 1);
      ctx.fillRect(10, 4, 8, 1);
    }
    ctx.restore();
    return;
  }

  if (weaponId === 'scatter_blaster') {
    const recoil = attacking ? -5 : 0;
    const gunAng = attacking ? -0.18 : 0.08 + Math.sin(time * 2.8) * 0.04;
    ctx.save();
    ctx.translate(11 + recoil, 5 + bob);
    ctx.rotate(gunAng);
    beginEvoAura(24, 15, 0);
    // Chunky obsidian shotgun body
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-4, -5, 22, 11);
    ctx.fillStyle = evolved ? '#581c87' : '#3b1e63';
    ctx.fillRect(-2, -4, 18, 8);
    // Energy cell chamber
    ctx.fillStyle = evolved ? '#f0abfc' : '#c084fc';
    ctx.fillRect(4, -2, 8, 4);
    ctx.fillStyle = '#faf5ff';
    ctx.fillRect(6, -1, 4, 2);
    // Wide scatter muzzle triple barrel
    ctx.fillStyle = '#1e1b4b';
    ctx.fillRect(16, evolved ? -8 : -6, evolved ? 10 : 8, evolved ? 16 : 12);
    ctx.fillStyle = attacking ? '#fef08a' : '#e879f9';
    if (evolved) {
      ctx.fillRect(24, -7, 3, 2);
      ctx.fillRect(24, -4, 3, 2);
      ctx.fillRect(24, -1, 4, 2);
      ctx.fillRect(24, 2, 3, 2);
      ctx.fillRect(24, 5, 3, 2);
    } else {
      ctx.fillRect(22, -5, 3, 2);
      ctx.fillRect(22, -1, 4, 2);
      ctx.fillRect(22, 3, 3, 2);
    }
    ctx.restore();
    return;
  }

  if (weaponId === 'solar_hammer') {
    const swingAng = attacking ? 1.05 : -0.45 + Math.sin(time * 2.4) * 0.06;
    ctx.save();
    ctx.translate(10, 4 + bob);
    ctx.rotate(swingAng);
    beginEvoAura(26, 24, 0);
    // Long reinforced shaft
    ctx.fillStyle = '#1c1917';
    ctx.fillRect(-8, -2, 32, 5);
    ctx.fillStyle = evolved ? '#d97706' : '#78350f';
    ctx.fillRect(-6, -1, 28, 3);
    // Heavy molten gravity hammer head
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(17, evolved ? -14 : -11, evolved ? 18 : 16, evolved ? 29 : 23);
    ctx.fillStyle = evolved ? '#ea580c' : '#c2410c';
    ctx.fillRect(19, evolved ? -12 : -9, evolved ? 14 : 12, evolved ? 25 : 19);
    ctx.fillStyle = evolved ? '#facc15' : '#f97316';
    ctx.fillRect(21, evolved ? -9 : -7, evolved ? 10 : 8, evolved ? 19 : 15);
    ctx.fillStyle = evolved ? '#ffffff' : '#fef08a';
    ctx.fillRect(23, -4, evolved ? 6 : 4, evolved ? 9 : 7);
    ctx.restore();
    return;
  }

  if (weaponId === 'soulreaper_scythe') {
    const swingAng = attacking ? 1.15 : -0.35 + Math.sin(time * 2.6) * 0.06;
    ctx.save();
    ctx.translate(10, 4 + bob);
    ctx.rotate(swingAng);
    beginEvoAura(28, 19, -8);
    // Bone-dark reinforced scythe shaft
    ctx.fillStyle = '#090d0e';
    ctx.fillRect(-10, -2, 36, 5);
    ctx.fillStyle = evolved ? '#10b981' : '#475569';
    ctx.fillRect(-8, -1, 32, 3);
    ctx.fillStyle = evolved ? '#ecfdf5' : '#cbd5e1';
    ctx.fillRect(20, -2, 5, 5);
    // Wide curving spectral emerald reaper blade
    ctx.fillStyle = '#022c22';
    ctx.fillRect(19, evolved ? -17 : -14, evolved ? 9 : 7, evolved ? 20 : 16);
    ctx.fillRect(14, evolved ? -21 : -18, 10, 6);
    ctx.fillRect(8, evolved ? -19 : -16, 7, 5);
    ctx.fillStyle = evolved ? '#34d399' : '#10b981';
    ctx.fillRect(21, evolved ? -15 : -13, evolved ? 5 : 4, evolved ? 17 : 14);
    ctx.fillRect(15, evolved ? -19 : -16, 8, 4);
    ctx.fillRect(10, evolved ? -17 : -14, 6, 3);
    ctx.fillStyle = '#6ee7b7';
    ctx.fillRect(22, -13, 2, 12);
    ctx.fillRect(14, evolved ? -18 : -15, 7, 2);
    ctx.fillStyle = '#ecfdf5';
    ctx.fillRect(12, evolved ? -16 : -13, 3, 2);
    ctx.restore();
    return;
  }

  if (weaponId === 'nova_starblade') {
    const bladeAng = attacking
      ? -1.05 + (comboStep % 2 === 0 ? 2.1 : -0.55)
      : 0.28 + Math.sin(time * 3.1) * 0.07;
    ctx.save();
    ctx.translate(13, 4 + bob);
    ctx.rotate(bladeAng);
    beginEvoAura(26, 20, 0);
    // Celestial golden crossguard & hilt
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-4, -2, 10, 5);
    ctx.fillStyle = evolved ? '#fde047' : '#b45309';
    ctx.fillRect(4, evolved ? -9 : -7, 4, evolved ? 19 : 15);
    ctx.fillStyle = evolved ? '#ffffff' : '#facc15';
    ctx.fillRect(5, evolved ? -8 : -6, 2, evolved ? 17 : 13);
    // Radiant golden-cyan starblade
    ctx.fillStyle = evolved ? '#67e8f9' : '#38bdf8';
    ctx.fillRect(8, evolved ? -5 : -4, evolved ? 30 : 24, evolved ? 11 : 9);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(9, evolved ? -4 : -3, evolved ? 27 : 21, evolved ? 9 : 7);
    ctx.fillStyle = '#fef9c3';
    ctx.fillRect(11, -2, evolved ? 24 : 18, evolved ? 4 : 3);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(evolved ? 32 : 27, -1, 6, 3);
    ctx.restore();
    return;
  }

  if (weaponId === 'singularity_rail') {
    const recoil = attacking ? -6 : 0;
    const gunAng = attacking ? -0.14 : 0.05 + Math.sin(time * 2.5) * 0.03;
    ctx.save();
    ctx.translate(10 + recoil, 4 + bob);
    ctx.rotate(gunAng);
    beginEvoAura(28, 16, 0);
    // Heavy cosmic rail-cannon housing
    ctx.fillStyle = '#050412';
    ctx.fillRect(-6, -6, evolved ? 34 : 30, evolved ? 14 : 13);
    ctx.fillStyle = evolved ? '#312e81' : '#1e1b4b';
    ctx.fillRect(-4, -5, evolved ? 30 : 26, evolved ? 12 : 11);
    // Split twin accelerator rails
    ctx.fillStyle = evolved ? '#7e22ce' : '#312e81';
    ctx.fillRect(18, -7, evolved ? 15 : 12, 4);
    ctx.fillRect(18, 3, evolved ? 15 : 12, 4);
    ctx.fillStyle = evolved ? '#67e8f9' : '#38bdf8';
    ctx.fillRect(18, -5, evolved ? 14 : 11, 2);
    ctx.fillRect(18, 3, evolved ? 14 : 11, 2);
    // Swirling singularity core chamber
    ctx.fillStyle = '#0f031f';
    ctx.fillRect(5, -3, 9, 7);
    ctx.fillStyle = evolved ? '#f0abfc' : '#e879f9';
    ctx.fillRect(6, -2, 7, 5);
    ctx.fillStyle = '#090214';
    ctx.fillRect(8, -1, 3, 3);
    ctx.fillStyle = attacking || evolved ? '#ffffff' : '#67e8f9';
    ctx.fillRect(evolved ? 31 : 28, -2, 5, 5);
    ctx.restore();
    return;
  }

  // Default: Cryo Plasma Blade (Evolves into Absolute Cryo Greatsword)
  const bladeAng = attacking
    ? -0.95 + (comboStep % 2 === 0 ? 1.9 : -0.5)
    : 0.35 + Math.sin(time * 3) * 0.08;
  ctx.save();
  ctx.translate(14, 4 + bob);
  ctx.rotate(bladeAng);
  beginEvoAura(26, 20, 0);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(-3, evolved ? -4 : -2, 10, evolved ? 10 : 6);
  if (evolved) {
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(4, -7, 4, 15);
    ctx.fillStyle = '#a5f3fc';
    ctx.fillRect(5, -6, 2, 13);
  }
  ctx.fillStyle = evolved ? '#67e8f9' : bladeEdge;
  ctx.fillRect(6, evolved ? -5 : -3, evolved ? 32 : 24, evolved ? 10 : 6);
  ctx.fillStyle = evolved ? '#ffffff' : bladeCore;
  ctx.fillRect(8, evolved ? -2 : -1, evolved ? 27 : 19, evolved ? 4 : 2);
  ctx.restore();
}

/**
 * Draws a standalone zoomed pixel-art weapon icon onto a small Shop preview canvas.
 */
export function drawWeaponPreview(
  ctx: CanvasRenderingContext2D,
  weaponId: WeaponId,
  width: number,
  height: number,
  evolved = false
): void {
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, width, height);

  if (evolved) {
    const evo = WEAPON_EVOLUTIONS[weaponId];
    const grad = ctx.createRadialGradient(width / 2, height / 2, 4, width / 2, height / 2, width * 0.48);
    grad.addColorStop(0, evo.auraColor);
    grad.addColorStop(0.55, evo.auraGlow);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save();
    ctx.globalAlpha = 0.72;
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = evo.edgeColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(width / 2, height / 2, width * 0.39, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(width / 2, height / 2);

  if (weaponId === 'twin_daggers') {
    ctx.scale(1.65, 1.65);
    ctx.save();
    ctx.translate(-8, 6);
    ctx.rotate(-0.9);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-3, -2, 7, 5);
    ctx.fillStyle = '#22d3ee';
    ctx.fillRect(4, -3, 14, 5);
    ctx.fillStyle = '#f0f9ff';
    ctx.fillRect(5, -1, 11, 2);
    ctx.restore();

    ctx.save();
    ctx.translate(3, 8);
    ctx.rotate(-0.55);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-3, -2, 7, 5);
    ctx.fillStyle = '#67e8f9';
    ctx.fillRect(4, -3, 15, 6);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(6, -1, 11, 2);
    ctx.restore();
  } else if (weaponId === 'scatter_blaster') {
    ctx.scale(1.75, 1.75);
    ctx.rotate(-0.22);
    ctx.translate(-10, -1);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-2, -5, 22, 11);
    ctx.fillStyle = '#3b1e63';
    ctx.fillRect(0, -4, 18, 8);
    ctx.fillStyle = '#c084fc';
    ctx.fillRect(5, -2, 8, 4);
    ctx.fillStyle = '#faf5ff';
    ctx.fillRect(7, -1, 4, 2);
    ctx.fillStyle = '#1e1b4b';
    ctx.fillRect(16, -6, 8, 12);
    ctx.fillStyle = '#e879f9';
    ctx.fillRect(22, -5, 3, 2);
    ctx.fillRect(22, -1, 4, 2);
    ctx.fillRect(22, 3, 3, 2);
  } else if (weaponId === 'solar_hammer') {
    ctx.scale(1.5, 1.5);
    ctx.rotate(-0.6);
    ctx.translate(-10, 0);
    ctx.fillStyle = '#1c1917';
    ctx.fillRect(-8, -2, 32, 5);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(-6, -1, 28, 3);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(17, -11, 16, 23);
    ctx.fillStyle = '#c2410c';
    ctx.fillRect(19, -9, 12, 19);
    ctx.fillStyle = '#f97316';
    ctx.fillRect(21, -7, 8, 15);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(23, -3, 4, 7);
  } else if (weaponId === 'soulreaper_scythe') {
    ctx.scale(1.5, 1.5);
    ctx.rotate(-0.35);
    ctx.translate(-8, 4);
    ctx.fillStyle = '#090d0e';
    ctx.fillRect(-10, -2, 36, 5);
    ctx.fillStyle = '#475569';
    ctx.fillRect(-8, -1, 32, 3);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(20, -2, 5, 5);
    ctx.fillStyle = '#022c22';
    ctx.fillRect(19, -14, 7, 16);
    ctx.fillRect(14, -18, 9, 6);
    ctx.fillRect(8, -16, 7, 5);
    ctx.fillStyle = '#10b981';
    ctx.fillRect(21, -13, 4, 14);
    ctx.fillRect(15, -16, 8, 4);
    ctx.fillRect(10, -14, 6, 3);
    ctx.fillStyle = '#6ee7b7';
    ctx.fillRect(22, -12, 2, 11);
    ctx.fillRect(14, -15, 7, 2);
  } else if (weaponId === 'nova_starblade') {
    ctx.scale(1.6, 1.6);
    ctx.rotate(-0.68);
    ctx.translate(-12, 0);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-4, -2, 10, 5);
    ctx.fillStyle = '#b45309';
    ctx.fillRect(4, -7, 4, 15);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(5, -6, 2, 13);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(8, -4, 24, 9);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(9, -3, 21, 7);
    ctx.fillStyle = '#fef9c3';
    ctx.fillRect(11, -1, 18, 3);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(27, -1, 5, 3);
  } else if (weaponId === 'singularity_rail') {
    ctx.scale(1.48, 1.48);
    ctx.rotate(-0.18);
    ctx.translate(-12, 0);
    ctx.fillStyle = '#050412';
    ctx.fillRect(-6, -6, 30, 13);
    ctx.fillStyle = '#1e1b4b';
    ctx.fillRect(-4, -5, 26, 11);
    ctx.fillStyle = '#312e81';
    ctx.fillRect(18, -6, 12, 4);
    ctx.fillRect(18, 3, 12, 4);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(18, -4, 11, 2);
    ctx.fillRect(18, 3, 11, 2);
    ctx.fillStyle = '#e879f9';
    ctx.fillRect(6, -2, 7, 5);
    ctx.fillStyle = '#090214';
    ctx.fillRect(8, -1, 3, 3);
    ctx.fillStyle = '#67e8f9';
    ctx.fillRect(28, -2, 4, 5);
  } else {
    ctx.scale(1.7, 1.7);
    ctx.rotate(-0.7);
    ctx.translate(-11, 0);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-3, -2, 10, 6);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(6, -3, 24, 6);
    ctx.fillStyle = '#e0f2fe';
    ctx.fillRect(8, -1, 19, 2);
  }

  ctx.restore();
}
