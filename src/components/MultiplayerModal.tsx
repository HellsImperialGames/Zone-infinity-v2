import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Crosshair,
  Flame,
  Home,
  LogIn,
  Play,
  RotateCcw,
  Shield,
  Swords,
  Trophy,
  User,
  Users,
  WifiOff,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import {
  DUO_DIFFICULTY_DEFINITIONS,
  DUO_RIFT_REWARD_LABEL,
  getDuoDifficultyDef,
} from '../game/duoRift';
import {
  DUEL_PERK_DEFINITIONS,
  getDuelPerkDef,
  getMpModeDef,
  MP_MODE_DEFINITIONS,
  sanitizeRoomCode,
} from '../game/multiplayer';
import type {
  DuelPerkId,
  DuoDifficulty,
  MpMatchResult,
  MpMode,
  MpPlayerMeta,
} from '../game/types';
import { AnimatedNumber } from './AnimatedNumber';
import { CryogonIcon } from './CryogonIcon';

function MpBackdrop({
  children,
  onClose,
  wide = false,
}: {
  children: React.ReactNode;
  onClose?: () => void;
  wide?: boolean;
}) {
  return (
    <div
      className="modal-backdrop-enter fixed inset-0 z-40 flex items-center justify-center p-2 sm:p-6 bg-slate-950/80 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget && onClose) onClose();
      }}
    >
      <div
        className={`modal-panel-enter pixel-panel relative w-full ${wide ? 'max-w-4xl' : 'max-w-2xl'} max-h-[94dvh] flex flex-col overflow-hidden`}
      >
        {children}
      </div>
    </div>
  );
}

function MpHeader({
  title,
  subtitle,
  icon,
  onClose,
}: {
  title: string;
  subtitle?: string;
  icon: React.ReactNode;
  onClose?: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-2 sm:gap-3 px-3.5 sm:px-5 py-2.5 sm:py-3.5 border-b border-sky-400/25 shrink-0">
      <div className="flex items-center gap-3 min-w-0">
        <div className="shrink-0">{icon}</div>
        <div className="min-w-0">
          <h2 className="font-pixel text-base sm:text-lg text-white tracking-wide truncate">
            {title}
          </h2>
          {subtitle && (
            <p className="text-xs text-sky-200/75 truncate">{subtitle}</p>
          )}
        </div>
      </div>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="pixel-btn min-w-[44px] min-h-[44px] flex items-center justify-center bg-slate-900 border-slate-500/60 text-slate-100 cursor-pointer shrink-0"
        >
          <X className="w-5 h-5" />
        </button>
      )}
    </div>
  );
}

function ModeIcon({ mode, className = 'w-6 h-6' }: { mode: MpMode; className?: string }) {
  if (mode === 'duo_rift') return <Users className={`${className} text-emerald-300`} />;
  if (mode === 'zone_rush') return <Flame className={`${className} text-cyan-300`} />;
  if (mode === 'bullet_hell') return <Crosshair className={`${className} text-amber-300`} />;
  return <Swords className={`${className} text-fuchsia-300`} />;
}

function PerkIcon({ perk, className = 'w-7 h-7' }: { perk: DuelPerkId; className?: string }) {
  if (perk === 'overcharged_blade') return <Zap className={`${className} text-orange-300`} />;
  if (perk === 'phase_thrusters') return <Wind className={`${className} text-cyan-300`} />;
  return <Shield className={`${className} text-purple-300`} />;
}

// =============== 1. SOLO VS MULTIPLAYER CHOICE ===============

function ModeTrailCanvas({ launchMode }: { launchMode: 'solo' | 'mp' | null }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const launchRef = useRef<'solo' | 'mp' | null>(launchMode);
  launchRef.current = launchMode;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    interface TrailParticle {
      x: number;
      y: number;
      vx: number;
      vy: number;
      r: number;
      life: number;
      maxLife: number;
      color: string;
    }

    const particles: TrailParticle[] = [];
    let rafId = 0;
    const start = performance.now();
    let last = start;
    let w = (canvas.width = window.innerWidth);
    let h = (canvas.height = window.innerHeight);
    let launchBurstDone = false;

    const onResize = () => {
      w = canvas.width = window.innerWidth;
      h = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', onResize);

    const ribbonLeft: { x: number; y: number; t: number }[] = [];
    const helixMagenta: { x: number; y: number; t: number }[] = [];
    const helixGold: { x: number; y: number; t: number }[] = [];

    const drawRibbon = (
      pts: { x: number; y: number; t: number }[],
      strokeOuter: string,
      strokeCore: string,
      outerWidth: number,
      coreWidth: number,
      lifeSec: number,
      elapsed: number
    ) => {
      const alive = pts.filter((pt) => elapsed - pt.t < lifeSec);
      pts.length = 0;
      pts.push(...alive);
      if (alive.length < 2) return;
      for (let i = 1; i < alive.length; i++) {
        const prev = alive[i - 1];
        const curr = alive[i];
        const alpha = Math.max(0, 1 - (elapsed - curr.t) / lifeSec);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = strokeOuter;
        ctx.globalAlpha = alpha * 0.4;
        ctx.lineWidth = outerWidth * alpha + 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(prev.x, prev.y);
        ctx.lineTo(curr.x, curr.y);
        ctx.stroke();

        ctx.strokeStyle = strokeCore;
        ctx.globalAlpha = alpha * 0.85;
        ctx.lineWidth = coreWidth * alpha + 1.5;
        ctx.beginPath();
        ctx.moveTo(prev.x, prev.y);
        ctx.lineTo(curr.x, curr.y);
        ctx.stroke();
        ctx.restore();
      }
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const elapsed = (now - start) / 1000;

      ctx.clearRect(0, 0, w, h);

      const isWide = w >= 768;
      const centerY = h * 0.54;
      const leftTargetX = isWide ? w * 0.34 : w * 0.5;
      const rightTargetX = isWide ? w * 0.66 : w * 0.5;
      const leftTargetY = isWide ? centerY : h * 0.38;
      const rightTargetY = isWide ? centerY : h * 0.7;

      // Trigger explosive canvas particles when a card is tapped
      if (launchRef.current && !launchBurstDone) {
        launchBurstDone = true;
        const isSolo = launchRef.current === 'solo';
        const bx = isSolo ? leftTargetX : rightTargetX;
        const by = isSolo ? leftTargetY : rightTargetY;
        const count = 44;
        for (let i = 0; i < count; i++) {
          const ang = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
          const spd = 140 + Math.random() * 340;
          particles.push({
            x: bx,
            y: by,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            r: 2 + Math.random() * 4,
            life: 0.5 + Math.random() * 0.25,
            maxLife: 0.75,
            color: isSolo
              ? i % 2 === 0
                ? '#67e8f9'
                : '#e0f2fe'
              : i % 2 === 0
                ? '#e879f9'
                : '#fbbf24',
          });
        }
      }

      // Glide phase matches 0.76s card entrance curves
      if (elapsed < 0.96) {
        // Left Solo Play: flowing cyan ribbon + trailing ice sparks
        const pL = Math.min(1, elapsed / 0.76);
        const easeL = 1 - Math.pow(1 - pL, 4);
        const lx = -120 + (leftTargetX + 120) * easeL;
        const ly = leftTargetY + Math.sin(pL * Math.PI) * 20;
        ribbonLeft.push({ x: lx, y: ly, t: elapsed });

        for (let i = 0; i < 5; i++) {
          particles.push({
            x: lx - Math.random() * 28,
            y: ly + (Math.random() - 0.5) * 96,
            vx: -80 - Math.random() * 150,
            vy: (Math.random() - 0.5) * 44,
            r: 1.4 + Math.random() * 3.4,
            life: 0.45 + Math.random() * 0.45,
            maxLife: 0.9,
            color: i % 3 === 0 ? '#e0f2fe' : i % 2 === 0 ? '#67e8f9' : '#22d3ee',
          });
        }

        // Right Multiplayer: flowing magenta-gold dual-helix ribbon + interwoven particles
        const pR = Math.max(0, Math.min(1, (elapsed - 0.11) / 0.76));
        if (pR > 0) {
          const easeR = 1 - Math.pow(1 - pR, 4);
          const rx = w + 120 - (w + 120 - rightTargetX) * easeR;
          const baseRy = rightTargetY - Math.sin(pR * Math.PI) * 14;
          const helixWave = Math.sin(elapsed * 18) * 34 * (1 - pR * 0.35);
          helixMagenta.push({ x: rx, y: baseRy + helixWave, t: elapsed });
          helixGold.push({ x: rx, y: baseRy - helixWave, t: elapsed });

          for (let i = 0; i < 3; i++) {
            particles.push({
              x: rx + Math.random() * 22,
              y: baseRy + helixWave + (Math.random() - 0.5) * 18,
              vx: 70 + Math.random() * 140,
              vy: (Math.random() - 0.5) * 38,
              r: 1.6 + Math.random() * 3.2,
              life: 0.45 + Math.random() * 0.42,
              maxLife: 0.87,
              color: i === 0 ? '#f5d0fe' : '#e879f9',
            });
            particles.push({
              x: rx + Math.random() * 22,
              y: baseRy - helixWave + (Math.random() - 0.5) * 18,
              vx: 70 + Math.random() * 140,
              vy: (Math.random() - 0.5) * 38,
              r: 1.6 + Math.random() * 3.2,
              life: 0.45 + Math.random() * 0.42,
              maxLife: 0.87,
              color: i === 0 ? '#fef08a' : '#fbbf24',
            });
          }
        }
      } else if (Math.random() < 0.4) {
        // Gentle ambient zero-gravity motes after docking
        const fromLeft = Math.random() < 0.5;
        particles.push({
          x: (fromLeft ? leftTargetX : rightTargetX) + (Math.random() - 0.5) * 260,
          y: (fromLeft ? leftTargetY : rightTargetY) + (Math.random() - 0.5) * 180,
          vx: (Math.random() - 0.5) * 16,
          vy: -14 - Math.random() * 20,
          r: 1.2 + Math.random() * 2.2,
          life: 1.2,
          maxLife: 1.2,
          color: fromLeft ? '#67e8f9' : Math.random() < 0.5 ? '#e879f9' : '#fbbf24',
        });
      }

      // Draw luminous trails
      drawRibbon(ribbonLeft, '#06b6d4', '#e0f2fe', 44, 10, 0.72, elapsed);
      drawRibbon(helixMagenta, '#c026d3', '#f5d0fe', 26, 6.5, 0.74, elapsed);
      drawRibbon(helixGold, '#f59e0b', '#fef08a', 26, 6.5, 0.74, elapsed);

      // Update & render glowing sparks
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life -= dt;
        if (p.life <= 0) {
          particles.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.96;
        p.vy *= 0.96;
        const a = Math.max(0, p.life / p.maxLife);
        ctx.globalAlpha = a * 0.92;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * (0.5 + 0.6 * a), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none"
    />
  );
}

function SoloRangerShowcase() {
  return (
    <div className="relative h-24 w-full flex items-center justify-center rounded-sm bg-slate-950/60 border border-cyan-400/25 overflow-hidden">
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(34,211,238,0.22),transparent_68%)]"
      />
      <svg
        viewBox="0 0 120 84"
        className="relative z-10 w-28 h-20 overflow-visible"
        aria-hidden="true"
      >
        {/* Subtle ice orbit ring */}
        <ellipse
          cx="60"
          cy="44"
          rx="34"
          ry="11"
          fill="none"
          stroke="rgba(103, 232, 249, 0.28)"
          strokeWidth="1.2"
          strokeDasharray="4 4"
        />
        {/* Lone Cryo-Ranger silhouette */}
        <g className="solo-ranger-bob">
          {/* Flowing cloak */}
          <path d="M51 36 L43 68 L58 62 L62 66 L76 68 L69 36 Z" fill="#0e7490" opacity="0.65" />
          {/* Torso armor */}
          <rect x="51" y="34" width="18" height="24" rx="4" fill="#082f49" stroke="#67e8f9" strokeWidth="1.5" />
          {/* Shoulders */}
          <rect x="46" y="35" width="7" height="10" rx="2" fill="#0c4a6e" stroke="#38bdf8" strokeWidth="1.2" />
          <rect x="67" y="35" width="7" height="10" rx="2" fill="#0c4a6e" stroke="#38bdf8" strokeWidth="1.2" />
          {/* Core energy chest gem */}
          <polygon points="60,40 64,45 60,50 56,45" fill="#67e8f9" />
          {/* Helmet */}
          <rect x="52" y="18" width="16" height="15" rx="4" fill="#0f172a" stroke="#67e8f9" strokeWidth="1.5" />
          {/* Glowing visor */}
          <rect x="54" y="23" width="12" height="4" rx="1.5" fill="#a5f3fc" />
          {/* Cryo blade held ready */}
          <line x1="72" y1="45" x2="86" y2="27" stroke="#67e8f9" strokeWidth="2.8" strokeLinecap="round" />
          <line x1="72" y1="45" x2="86" y2="27" stroke="#ecfeff" strokeWidth="1.1" strokeLinecap="round" />
          {/* Legs */}
          <rect x="53" y="57" width="5" height="12" rx="1.5" fill="#0f172a" stroke="#38bdf8" strokeWidth="1" />
          <rect x="62" y="57" width="5" height="12" rx="1.5" fill="#0f172a" stroke="#38bdf8" strokeWidth="1" />
        </g>
        {/* 4 Orbiting Ice Shards */}
        {[0, -0.85, -1.7, -2.55].map((delay, idx) => (
          <g
            key={idx}
            className="solo-shard-orbit"
            style={{ animationDelay: `${delay}s` }}
          >
            <polygon
              points="60,38 64,44 60,50 56,44"
              fill={idx % 2 === 0 ? '#67e8f9' : '#e0f2fe'}
              stroke="#0891b2"
              strokeWidth="0.9"
            />
          </g>
        ))}
      </svg>
    </div>
  );
}

function DuoRangersShowcase({ active }: { active: boolean }) {
  const beamColor = active ? '#f0abfc' : '#94a3b8';
  const beamGold = active ? '#fde047' : '#64748b';
  const strokeA = active ? '#e879f9' : '#64748b';
  const strokeB = active ? '#fbbf24' : '#475569';

  return (
    <div className="relative h-24 w-full flex items-center justify-center rounded-sm bg-slate-950/60 border border-fuchsia-400/25 overflow-hidden">
      <div
        aria-hidden="true"
        className={`absolute inset-0 ${
          active
            ? 'bg-[radial-gradient(circle_at_30%_50%,rgba(232,121,249,0.22),transparent_55%),radial-gradient(circle_at_70%_50%,rgba(251,191,36,0.2),transparent_55%)]'
            : 'bg-[radial-gradient(circle_at_center,rgba(148,163,184,0.1),transparent_70%)]'
        }`}
      />
      <svg
        viewBox="0 0 180 84"
        className="relative z-10 w-44 h-20 overflow-visible"
        aria-hidden="true"
      >
        {/* Pulsing plasma energy beam linking both rangers */}
        <line
          x1="54"
          y1="44"
          x2="126"
          y2="44"
          stroke={beamColor}
          strokeWidth="4"
          strokeLinecap="round"
          className={active ? 'duo-plasma-beam' : ''}
          opacity={active ? 0.85 : 0.35}
        />
        <line
          x1="54"
          y1="44"
          x2="126"
          y2="44"
          stroke={beamGold}
          strokeWidth="1.6"
          strokeDasharray="6 6"
          className={active ? 'circuit-track-gold' : ''}
          opacity={active ? 0.95 : 0.3}
        />
        {active && (
          <>
            <circle cx="90" cy="44" r="3.2" fill="#fef08a" className="duo-plasma-spark" />
            <circle
              cx="90"
              cy="44"
              r="2.4"
              fill="#f5d0fe"
              className="duo-plasma-spark"
              style={{ animationDelay: '-0.55s' }}
            />
          </>
        )}

        {/* Left Ranger (Magenta accent) */}
        <g className="solo-ranger-bob">
          <rect x="36" y="34" width="16" height="22" rx="4" fill="#3b0764" stroke={strokeA} strokeWidth="1.4" />
          <polygon points="44,39 48,44 44,49 40,44" fill={active ? '#f0abfc' : '#94a3b8'} />
          <rect x="37" y="19" width="14" height="13" rx="3.5" fill="#0f172a" stroke={strokeA} strokeWidth="1.4" />
          <rect x="40" y="23" width="9" height="3.5" rx="1.2" fill={active ? '#f5d0fe' : '#94a3b8'} />
          <rect x="38" y="55" width="4.5" height="11" rx="1.2" fill="#0f172a" stroke={strokeA} strokeWidth="1" />
          <rect x="45.5" y="55" width="4.5" height="11" rx="1.2" fill="#0f172a" stroke={strokeA} strokeWidth="1" />
        </g>

        {/* Right Ranger (Gold accent) */}
        <g className="solo-ranger-bob" style={{ animationDelay: '-0.35s' }}>
          <rect x="128" y="34" width="16" height="22" rx="4" fill="#451a03" stroke={strokeB} strokeWidth="1.4" />
          <polygon points="136,39 140,44 136,49 132,44" fill={active ? '#fde047' : '#94a3b8'} />
          <rect x="129" y="19" width="14" height="13" rx="3.5" fill="#0f172a" stroke={strokeB} strokeWidth="1.4" />
          <rect x="131" y="23" width="9" height="3.5" rx="1.2" fill={active ? '#fef08a' : '#94a3b8'} />
          <rect x="130" y="55" width="4.5" height="11" rx="1.2" fill="#0f172a" stroke={strokeB} strokeWidth="1" />
          <rect x="137.5" y="55" width="4.5" height="11" rx="1.2" fill="#0f172a" stroke={strokeB} strokeWidth="1" />
        </g>
      </svg>
    </div>
  );
}

function TwinCircuitBorder({ active }: { active: boolean }) {
  if (!active) return null;
  return (
    <svg
      className="absolute inset-0 w-full h-full pointer-events-none z-20"
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <rect
        x="1"
        y="1"
        width="98"
        height="98"
        fill="none"
        stroke="#e879f9"
        strokeWidth="1.4"
        strokeDasharray="16 24"
        className="circuit-track-magenta"
        vectorEffect="non-scaling-stroke"
      />
      <rect
        x="1"
        y="1"
        width="98"
        height="98"
        fill="none"
        stroke="#fbbf24"
        strokeWidth="1.2"
        strokeDasharray="10 30"
        className="circuit-track-gold"
        vectorEffect="non-scaling-stroke"
      />
      <circle cx="2" cy="2" r="2.2" fill="#f5d0fe" className="circuit-corner-spark" />
      <circle cx="98" cy="2" r="2.2" fill="#fde047" className="circuit-corner-spark" style={{ animationDelay: '0.3s' }} />
      <circle cx="2" cy="98" r="2.2" fill="#fde047" className="circuit-corner-spark" style={{ animationDelay: '0.6s' }} />
      <circle cx="98" cy="98" r="2.2" fill="#f5d0fe" className="circuit-corner-spark" style={{ animationDelay: '0.15s' }} />
    </svg>
  );
}

export function PlayChoiceModal({
  isLoggedIn,
  isOnline,
  username,
  onClose,
  onSelectSolo,
  onSelectMultiplayer,
  onOpenAuth,
}: {
  isLoggedIn: boolean;
  isOnline: boolean;
  username: string;
  onClose: () => void;
  onSelectSolo: () => void;
  onSelectMultiplayer: () => void;
  onOpenAuth: () => void;
}) {
  const canMultiplayer = isLoggedIn && isOnline;
  const [launchMode, setLaunchMode] = useState<'solo' | 'mp' | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const triggerLaunch = (mode: 'solo' | 'mp', next: () => void) => {
    if (launchMode) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      next();
      return;
    }
    setLaunchMode(mode);
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      next();
    }, mode === 'solo' ? 420 : 460);
  };

  return (
    <div
      className="modal-backdrop-enter fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-6 bg-slate-950/82 backdrop-blur-sm overflow-hidden"
      onClick={(e) => {
        if (e.target === e.currentTarget && !launchMode) onClose();
      }}
    >
      <ModeTrailCanvas launchMode={launchMode} />

      {/* Full-screen exit flash / warp veil */}
      {launchMode === 'solo' && (
        <div aria-hidden="true" className="solo-warp-veil fixed inset-0 z-30 pointer-events-none" />
      )}
      {launchMode === 'mp' && (
        <div aria-hidden="true" className="mp-burst-veil fixed inset-0 z-30 pointer-events-none" />
      )}

      <div className="relative z-10 w-full max-w-4xl flex flex-col gap-2.5 sm:gap-4 max-h-[94dvh] overflow-hidden">
        <div
          className={`modal-panel-enter pixel-panel flex items-center justify-between gap-2 sm:gap-3 px-3.5 sm:px-5 py-2.5 sm:py-3 shrink-0 ${
            launchMode ? 'opacity-0 transition-opacity duration-200' : ''
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <Play className="w-5 h-5 text-cyan-300 shrink-0" />
            <div className="min-w-0">
              <h2 className="font-pixel text-base sm:text-lg text-white tracking-wide truncate">
                CHOOSE PLAY MODE
              </h2>
              <p className="text-xs text-sky-200/75 truncate">
                Play offline solo or drop into Duo Rift &amp; Arenas
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="pixel-btn min-w-[44px] min-h-[44px] flex items-center justify-center bg-slate-900 border-slate-500/60 text-slate-100 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="modal-scroll grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-5 px-1 py-2 overflow-y-auto overflow-x-hidden">
          {/* Solo Play — Glides in from LEFT with flowing cyan ribbon trail */}
          <button
            type="button"
            onClick={() => triggerLaunch('solo', onSelectSolo)}
            className={`mode-card-left pixel-btn relative overflow-hidden text-left p-3.5 sm:p-5 bg-gradient-to-br from-sky-950/92 via-slate-950/90 to-cyan-950/85 border-cyan-300 flex flex-col justify-between gap-2.5 sm:gap-3.5 min-h-[208px] sm:min-h-[268px] cursor-pointer group ${
              launchMode === 'solo'
                ? 'mode-card-warp-out z-20'
                : launchMode === 'mp'
                  ? 'mode-card-fade-away'
                  : ''
            }`}
          >
            {launchMode === 'solo' && <span aria-hidden="true" className="solo-shockwave-ripple" />}

            <div className="flex items-center justify-between gap-2 w-full">
              <div className="flex items-center gap-2.5">
                <User className="w-7 h-7 text-cyan-300 drop-shadow-[0_0_10px_rgba(103,232,249,0.7)]" />
                <h3 className="font-pixel text-lg sm:text-xl text-white">SOLO PLAY</h3>
              </div>
              <span className="font-pixel text-[10px] text-cyan-200">OFFLINE READY</span>
            </div>

            <SoloRangerShowcase />

            <p className="text-xs sm:text-sm text-sky-100/85 leading-relaxed">
              Play Normal, Nightmare (2×), or high-risk Extraction (2.5×). Battle all 11 Zones and endless Infinity Space (Zone 12+).
            </p>

            <div className="w-full pt-3 border-t border-cyan-300/30 flex items-center justify-between text-xs font-semibold text-cyan-200">
              <span>3 Classic Modes</span>
              <span className="font-pixel text-xs text-white group-hover:translate-x-1 transition-transform">
                SELECT →
              </span>
            </div>
          </button>

          {/* Multiplayer — Glides in from RIGHT with magenta-gold dual-helix trail */}
          <div
            className={`mode-card-right pixel-panel relative overflow-hidden p-3.5 sm:p-5 flex flex-col justify-between gap-2.5 sm:gap-3.5 min-h-[208px] sm:min-h-[268px] ${
              canMultiplayer
                ? 'bg-gradient-to-br from-fuchsia-950/90 via-slate-950/92 to-amber-950/70 border-fuchsia-300'
                : 'bg-gradient-to-br from-slate-900/94 via-slate-950/92 to-indigo-950/82 border-slate-500'
            } ${
              launchMode === 'mp'
                ? 'mode-card-burst-out z-20'
                : launchMode === 'solo'
                  ? 'mode-card-fade-away'
                  : ''
            }`}
          >
            <TwinCircuitBorder active={canMultiplayer} />
            {launchMode === 'mp' && (
              <>
                <span aria-hidden="true" className="dual-portal-ring-a" />
                <span aria-hidden="true" className="dual-portal-ring-b" />
              </>
            )}

            <div className="flex items-center justify-between gap-2 w-full">
              <div className="flex items-center gap-2.5">
                <Users
                  className={`w-7 h-7 ${
                    canMultiplayer
                      ? 'text-fuchsia-300 drop-shadow-[0_0_10px_rgba(240,171,252,0.75)]'
                      : 'text-slate-400'
                  }`}
                />
                <h3 className="font-pixel text-lg sm:text-xl text-white">MULTIPLAYER</h3>
              </div>
              <span
                className={`font-pixel text-[10px] ${
                  canMultiplayer ? 'text-amber-200' : 'text-amber-300'
                }`}
              >
                {!isOnline ? 'OFFLINE' : !isLoggedIn ? 'LOGIN REQUIRED' : 'DUO RIFT & ARENAS'}
              </span>
            </div>

            <DuoRangersShowcase active={canMultiplayer} />

            <p className="text-xs sm:text-sm text-slate-200/85 leading-relaxed">
              Create or join a 5-letter Room Code for DUO RIFT Co-Op, Zone Rush, Bullet Hell Dodge, or Fair 1v1 Arena.
            </p>

            {canMultiplayer ? (
              <button
                type="button"
                onClick={() => triggerLaunch('mp', onSelectMultiplayer)}
                className="relative z-10 pixel-btn w-full min-h-[48px] px-4 flex items-center justify-between bg-gradient-to-r from-fuchsia-400 via-pink-400 to-amber-300 border-white text-slate-950 font-pixel text-xs sm:text-sm cursor-pointer"
              >
                <span className="truncate font-ui font-bold text-xs">
                  Signed in: {username}
                </span>
                <span>ENTER →</span>
              </button>
            ) : !isOnline ? (
              <div className="px-3.5 py-2.5 bg-slate-950/85 border border-amber-400/50 flex items-center gap-2 text-xs font-semibold text-amber-200">
                <WifiOff className="w-4 h-4 shrink-0" />
                <span>Active internet connection required for Multiplayer.</span>
              </div>
            ) : (
              <button
                type="button"
                onClick={onOpenAuth}
                className="relative z-10 pixel-btn w-full min-h-[48px] px-4 flex items-center justify-center gap-2 bg-cyan-400 border-sky-100 text-slate-950 font-pixel text-xs sm:text-sm cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                <span>LOG IN TO PLAY</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// =============== 2. MULTIPLAYER HUB (CREATE OR JOIN) ===============

export function MultiplayerHubModal({
  busy,
  error,
  onClose,
  onCreateRoom,
  onJoinRoom,
  onOpenFriends,
}: {
  busy: boolean;
  error: string | null;
  onClose: () => void;
  onCreateRoom: (mode: MpMode) => void;
  onJoinRoom: (code: string) => void;
  onOpenFriends?: () => void;
}) {
  const [selectedMode, setSelectedMode] = useState<MpMode>('duo_rift');
  const [joinCode, setJoinCode] = useState('');

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = sanitizeRoomCode(joinCode);
    if (cleaned.length !== 5) return;
    onJoinRoom(cleaned);
  };

  return (
    <MpBackdrop onClose={onClose} wide>
      <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-sky-400/25 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <Users className="w-5 h-5 text-fuchsia-300 shrink-0" />
          <div className="min-w-0">
            <h2 className="font-pixel text-base sm:text-lg text-white tracking-wide truncate">
              MULTIPLAYER HUB
            </h2>
            <p className="text-xs text-sky-200/75 truncate">
              Create a 5-letter room or join a friend
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {onOpenFriends && (
            <button
              type="button"
              onClick={onOpenFriends}
              className="pixel-btn min-h-[44px] px-3.5 flex items-center gap-1.5 bg-emerald-950/90 border-emerald-400/80 text-emerald-200 font-pixel text-[10px] cursor-pointer"
            >
              <Users className="w-4 h-4" />
              <span>FRIENDS</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="pixel-btn min-w-[44px] min-h-[44px] flex items-center justify-center bg-slate-900 border-slate-500/60 text-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      <div className="p-5 flex flex-col gap-5 modal-scroll">
        {/* Pick Mode + Create */}
        <div className="flex flex-col gap-3">
          <div className="font-pixel text-xs text-sky-200 tracking-wider">
            1. PICK MODE & CREATE ROOM
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {MP_MODE_DEFINITIONS.map((m) => {
              const active = selectedMode === m.id;
              const border =
                m.accent === 'emerald'
                  ? active
                    ? 'border-emerald-300 bg-emerald-950/90'
                    : 'border-emerald-500/35 bg-slate-900/80'
                  : m.accent === 'cyan'
                    ? active
                      ? 'border-cyan-300 bg-sky-950/90'
                      : 'border-slate-700 bg-slate-900/75'
                    : m.accent === 'amber'
                      ? active
                        ? 'border-amber-300 bg-amber-950/85'
                        : 'border-slate-700 bg-slate-900/75'
                      : active
                        ? 'border-fuchsia-300 bg-fuchsia-950/85'
                        : 'border-slate-700 bg-slate-900/75';
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSelectedMode(m.id)}
                  className={`pixel-btn text-left p-4 flex flex-col justify-between gap-2.5 cursor-pointer ${border}`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <ModeIcon mode={m.id} className="w-6 h-6" />
                      <span
                        className={`font-pixel text-[9px] ${
                          m.id === 'duo_rift' ? 'text-emerald-200' : 'text-slate-200'
                        }`}
                      >
                        {m.badge}
                      </span>
                    </div>
                    <h4 className="mt-2 font-pixel text-xs sm:text-sm text-white">
                      {m.title}
                    </h4>
                    <p className="mt-1.5 text-[11px] sm:text-xs text-slate-200/85 leading-snug">
                      {m.description}
                    </p>
                  </div>
                  <div
                    className={`pt-2 border-t border-white/10 flex items-center justify-between text-[11px] font-semibold ${
                      m.id === 'duo_rift' ? 'text-emerald-300' : 'text-sky-200'
                    }`}
                  >
                    <span>{m.rewardLabel}</span>
                    {active && <Check className="w-4 h-4 text-white" />}
                  </div>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={() => onCreateRoom(selectedMode)}
            className="pixel-btn min-h-[54px] w-full flex items-center justify-center gap-2 bg-cyan-400 border-sky-100 text-slate-950 font-pixel text-sm sm:text-base cursor-pointer disabled:opacity-50"
          >
            <Play className="w-5 h-5 fill-slate-950" />
            <span>{busy ? 'CREATING ROOM...' : 'CREATE ROOM'}</span>
          </button>
        </div>

        {/* Divider */}
        <div className="border-t border-sky-400/20 pt-4 flex flex-col gap-2.5">
          <div className="font-pixel text-xs text-fuchsia-200 tracking-wider">
            2. OR JOIN WITH ROOM CODE
          </div>
          <form onSubmit={handleJoin} className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={joinCode}
              onChange={(e) => setJoinCode(sanitizeRoomCode(e.target.value))}
              maxLength={5}
              placeholder="ABCDE"
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck={false}
              className="flex-1 min-h-[52px] px-4 bg-slate-950 border-2 border-fuchsia-400/60 focus:border-cyan-300 focus:outline-none text-white font-pixel text-lg tracking-[0.25em] text-center uppercase placeholder:text-slate-600"
            />
            <button
              type="submit"
              disabled={busy || joinCode.length !== 5}
              className="pixel-btn min-h-[52px] px-8 bg-fuchsia-400 border-white text-slate-950 font-pixel text-sm cursor-pointer disabled:opacity-45 whitespace-nowrap"
            >
              {busy ? 'JOINING...' : 'JOIN ROOM'}
            </button>
          </form>
        </div>

        {error && (
          <div className="px-4 py-3 bg-rose-950/90 border border-rose-400 text-xs sm:text-sm font-medium text-rose-200">
            {error}
          </div>
        )}
      </div>
    </MpBackdrop>
  );
}

// =============== 3. ROOM LOBBY ===============

export function MultiplayerLobbyModal({
  roomCode,
  mode,
  difficulty,
  isHost,
  players,
  localUserId,
  onSelectMode,
  onSelectDifficulty,
  onStartMatch,
  onLeave,
  onOpenFriends,
}: {
  roomCode: string;
  mode: MpMode;
  difficulty: DuoDifficulty;
  isHost: boolean;
  players: MpPlayerMeta[];
  localUserId: string;
  onSelectMode: (mode: MpMode) => void;
  onSelectDifficulty: (difficulty: DuoDifficulty) => void;
  onStartMatch: () => void;
  onLeave: () => void;
  onOpenFriends?: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const [selectBurst, setSelectBurst] = useState<number>(0);
  const modeDef = getMpModeDef(mode);
  const hasOpponent = players.length >= 2;
  const isDuoRift = mode === 'duo_rift';

  const handleCopy = () => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(roomCode).catch(() => {});
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <MpBackdrop wide>
      <MpHeader
        title="ROOM LOBBY"
        subtitle={
          isHost
            ? isDuoRift
              ? 'Share the 5-letter code with your co-op partner'
              : 'Share the 5-letter code with your rival'
            : 'Waiting for host to launch the match'
        }
        icon={<ModeIcon mode={mode} className="w-6 h-6" />}
        onClose={onLeave}
      />

      <div className="p-5 flex flex-col gap-4 modal-scroll">
        {/* Big Room Code Banner */}
        <div className="p-4 bg-slate-950/90 border-2 border-cyan-400/60 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="text-center sm:text-left">
            <div className="text-[11px] font-semibold uppercase tracking-widest text-slate-400">
              5-Letter Room Code
            </div>
            <div className="mt-1 font-pixel text-3xl sm:text-4xl text-cyan-300 tracking-[0.22em]">
              {roomCode}
            </div>
          </div>
          <div className="flex items-center gap-2">
            {onOpenFriends && (
              <button
                type="button"
                onClick={onOpenFriends}
                className="pixel-btn min-h-[48px] px-4 flex items-center gap-2 bg-emerald-950/90 border-emerald-400/80 text-emerald-200 font-pixel text-xs cursor-pointer"
              >
                <Users className="w-4 h-4" />
                <span>INVITE</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleCopy}
              className="pixel-btn min-h-[48px] px-5 flex items-center gap-2 bg-slate-900 border-cyan-300/70 text-cyan-100 font-pixel text-xs cursor-pointer"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-300" /> : <Copy className="w-4 h-4" />}
              <span>{copied ? 'COPIED!' : 'COPY CODE'}</span>
            </button>
          </div>
        </div>

        {/* Mode Selector (editable by Host, visible to Guest) */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {MP_MODE_DEFINITIONS.map((m) => {
            const active = m.id === mode;
            const activeStyle =
              m.accent === 'emerald'
                ? 'bg-emerald-950/90 border-emerald-300 text-white'
                : 'bg-sky-950/90 border-cyan-300 text-white';
            return (
              <button
                key={m.id}
                type="button"
                disabled={!isHost}
                onClick={() => isHost && onSelectMode(m.id)}
                className={`pixel-btn p-2.5 text-left flex items-center gap-2 ${
                  active ? activeStyle : 'bg-slate-900/75 border-slate-700 text-slate-300'
                } ${isHost ? 'cursor-pointer' : 'cursor-default opacity-90'}`}
              >
                <ModeIcon mode={m.id} className="w-4 h-4 shrink-0" />
                <div className="min-w-0">
                  <div className="font-pixel text-[9px] sm:text-[10px] truncate">{m.title}</div>
                  <div className="text-[9px] text-slate-300/80 truncate">{m.badge}</div>
                </div>
              </button>
            );
          })}
        </div>

        {/* DUO RIFT Difficulty Selector + Fixed 0.75x Reward Rate Badge */}
        {isDuoRift ? (
          <div className="p-4 bg-emerald-950/35 border-2 border-emerald-400/50 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-pixel text-[11px] text-emerald-200 tracking-wide">
                {isHost ? 'SELECT CO-OP DIFFICULTY' : 'HOST SELECTED DIFFICULTY'}
              </div>
              <div className="coop-badge-glow px-3 py-1.5 bg-emerald-950/95 border border-emerald-300 flex items-center gap-2">
                <CryogonIcon className="w-4 h-4 shrink-0" />
                <span className="font-pixel text-[10px] text-emerald-200">
                  {DUO_RIFT_REWARD_LABEL}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {DUO_DIFFICULTY_DEFINITIONS.map((d) => {
                const active = difficulty === d.id;
                const animClass = active
                  ? d.id === 'standard'
                    ? 'diff-card-standard'
                    : d.id === 'overdrive'
                      ? 'diff-card-overdrive'
                      : 'diff-card-nightmare'
                  : '';
                return (
                  <button
                    key={active ? `${d.id}-${selectBurst}` : d.id}
                    type="button"
                    disabled={!isHost}
                    onClick={() => {
                      if (!isHost) return;
                      onSelectDifficulty(d.id);
                      setSelectBurst((n) => n + 1);
                    }}
                    className={`pixel-btn p-3 text-left flex flex-col gap-1 ${animClass} ${
                      active
                        ? `${d.bgActiveClass} ${d.borderActiveClass} text-white`
                        : 'bg-slate-900/80 border-slate-700 text-slate-300'
                    } ${isHost ? 'cursor-pointer' : 'cursor-default opacity-90'}`}
                  >
                    {/* Distinct per-difficulty ambient animation layers */}
                    {active && d.id === 'standard' && (
                      <span aria-hidden="true" className="diff-scanline" />
                    )}
                    {active && d.id === 'overdrive' && (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 border border-amber-200/70 animate-pulse"
                      />
                    )}
                    {active && d.id === 'nightmare' && (
                      <>
                        <span aria-hidden="true" className="diff-shockwave-ring" />
                        {[12, 32, 54, 72, 86].map((pct, i) => (
                          <span
                            key={pct}
                            aria-hidden="true"
                            className="diff-ember"
                            style={{
                              left: `${pct}%`,
                              animationDelay: `${i * 0.32}s`,
                              backgroundColor: i % 2 === 0 ? '#fb7185' : '#c084fc',
                            }}
                          />
                        ))}
                      </>
                    )}

                    <div className="relative z-10 flex items-center justify-between gap-2">
                      <span className="font-pixel text-xs">{d.title}</span>
                      <span className={`font-pixel text-[10px] ${active ? d.textClass : 'text-slate-400'}`}>
                        {d.shortLabel}
                      </span>
                    </div>
                    <div className={`relative z-10 text-[11px] font-semibold ${active ? d.textClass : 'text-slate-400'}`}>
                      {d.subtitle}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="text-[11px] text-emerald-100/80">
              Reward multiplier stays fixed at <span className="font-bold text-emerald-200">0.75x Cryogon Shards</span> regardless of which difficulty is chosen.
            </div>
          </div>
        ) : (
          <div className="px-4 py-2.5 bg-slate-900/80 border border-slate-700 text-xs text-sky-100/90">
            <span className="font-bold text-white">{modeDef.title}: </span>
            {modeDef.description}
          </div>
        )}

        {/* Players List */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {[0, 1].map((slot) => {
            const p = players[slot];
            return (
              <div
                key={slot}
                className={`p-4 border-2 flex items-center justify-between gap-3 ${
                  p
                    ? p.userId === localUserId
                      ? 'bg-sky-950/75 border-cyan-400/75'
                      : isDuoRift
                        ? 'bg-emerald-950/65 border-emerald-400/75'
                        : 'bg-rose-950/65 border-rose-400/75'
                    : 'bg-slate-950/60 border-dashed border-slate-600'
                }`}
              >
                {p ? (
                  <>
                    <div className="min-w-0">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-300">
                        {p.isHost ? 'Host' : isDuoRift ? 'Partner' : 'Challenger'}{' '}
                        {p.userId === localUserId ? '· You' : ''}
                      </div>
                      <div className="mt-0.5 font-pixel text-sm text-white truncate">
                        {p.username}
                      </div>
                    </div>
                    <span className="font-pixel text-[10px] px-2 py-1 bg-emerald-950 border border-emerald-400 text-emerald-300 shrink-0">
                      READY
                    </span>
                  </>
                ) : (
                  <div className="text-xs sm:text-sm text-slate-400 font-medium animate-pulse">
                    Waiting for player 2 to join...
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Actions */}
        <div className="flex flex-col sm:flex-row gap-3">
          {isHost ? (
            <button
              type="button"
              disabled={!hasOpponent}
              onClick={onStartMatch}
              className={`pixel-btn flex-1 min-h-[56px] flex items-center justify-center gap-2 font-pixel text-sm sm:text-base cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                isDuoRift
                  ? 'bg-emerald-400 border-emerald-100 text-slate-950'
                  : 'bg-cyan-400 border-sky-100 text-slate-950'
              }`}
            >
              <Play className="w-5 h-5 fill-slate-950" />
              <span>
                {hasOpponent
                  ? mode === 'duel_1v1'
                    ? 'PICK PERKS & START'
                    : isDuoRift
                      ? 'START DUO RIFT'
                      : 'START MATCH'
                  : isDuoRift
                    ? 'WAITING FOR PARTNER (1/2)'
                    : 'WAITING FOR RIVAL (1/2)'}
              </span>
            </button>
          ) : (
            <div className="flex-1 min-h-[56px] px-4 bg-slate-900/90 border border-sky-400/40 flex items-center justify-center text-xs sm:text-sm font-semibold text-sky-200 animate-pulse">
              Connected! Waiting for Host to start...
            </div>
          )}

          <button
            type="button"
            onClick={onLeave}
            className="pixel-btn min-h-[56px] px-6 bg-slate-900 border-rose-400/55 text-rose-100 font-pixel text-xs cursor-pointer"
          >
            LEAVE ROOM
          </button>
        </div>
      </div>
    </MpBackdrop>
  );
}

// =============== 4. FAIR 1V1 TACTICAL PERK SELECT ===============

export function DuelPerkModal({
  selectedPerk,
  rivalUsername,
  rivalReady,
  rivalPerk,
  isHost,
  onPickPerk,
  onConfirmCountdown,
  onLeave,
}: {
  selectedPerk: DuelPerkId | null;
  rivalUsername: string;
  rivalReady: boolean;
  rivalPerk: DuelPerkId | null;
  isHost: boolean;
  onPickPerk: (perk: DuelPerkId) => void;
  onConfirmCountdown: () => void;
  onLeave: () => void;
}) {
  const bothReady = Boolean(selectedPerk && rivalReady);

  return (
    <MpBackdrop wide>
      <MpHeader
        title="FAIR 1V1 — CHOOSE PERK"
        subtitle="Equalized base stats! Pick 1 Tactical Perk before the 5s countdown"
        icon={<Swords className="w-6 h-6 text-fuchsia-300" />}
        onClose={onLeave}
      />

      <div className="p-5 flex flex-col gap-4 modal-scroll">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {DUEL_PERK_DEFINITIONS.map((p) => {
            const active = selectedPerk === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onPickPerk(p.id)}
                className={`pixel-btn text-left p-5 flex flex-col justify-between gap-3 cursor-pointer ${p.bgClass} ${
                  active ? `${p.borderClass} ring-2 ring-white` : 'border-slate-600/70 opacity-85'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <PerkIcon perk={p.id} />
                    {active && (
                      <span className="font-pixel text-[10px] px-2 py-0.5 bg-white text-slate-950">
                        LOCKED
                      </span>
                    )}
                  </div>
                  <h3 className="mt-3 font-pixel text-sm sm:text-base text-white">
                    {p.title}
                  </h3>
                  <div className="mt-1 text-xs font-bold" style={{ color: p.accent }}>
                    {p.subtitle}
                  </div>
                  <p className="mt-2 text-xs text-slate-200/90 leading-relaxed">
                    {p.description}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Status Bar */}
        <div className="p-3.5 bg-slate-950/90 border border-slate-700 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="font-semibold text-cyan-200">
            You:{' '}
            <span className="text-white">
              {selectedPerk ? getDuelPerkDef(selectedPerk).title : 'Choosing...'}
            </span>
          </div>
          <div className="font-semibold text-rose-200">
            {rivalUsername}:{' '}
            <span className="text-white">
              {rivalReady && rivalPerk
                ? `LOCKED (${getDuelPerkDef(rivalPerk).title})`
                : 'Choosing...'}
            </span>
          </div>
        </div>

        {isHost ? (
          <button
            type="button"
            disabled={!bothReady}
            onClick={onConfirmCountdown}
            className="pixel-btn min-h-[56px] w-full flex items-center justify-center gap-2 bg-fuchsia-400 border-white text-slate-950 font-pixel text-sm sm:text-base cursor-pointer disabled:opacity-45"
          >
            <Swords className="w-5 h-5" />
            <span>
              {bothReady
                ? 'START 5-SECOND COUNTDOWN'
                : 'WAITING FOR BOTH PLAYERS TO PICK...'}
            </span>
          </button>
        ) : (
          <div className="min-h-[52px] px-4 bg-slate-900 border border-fuchsia-400/50 flex items-center justify-center text-xs sm:text-sm font-semibold text-fuchsia-200">
            {bothReady
              ? 'Both players locked in! Host starting countdown...'
              : 'Pick your Tactical Perk above to lock in!'}
          </div>
        )}
      </div>
    </MpBackdrop>
  );
}

// =============== 5. MULTIPLAYER MATCH RESULT MODAL ===============

export function MultiplayerResultModal({
  result,
  localUserId,
  onRematch,
  onLeave,
}: {
  result: MpMatchResult;
  localUserId: string;
  onRematch: () => void;
  onLeave: () => void;
}) {
  const isDuoRift = result.mode === 'duo_rift';
  const isDraw = result.winnerId === null;
  const isWinner = result.winnerId === localUserId;
  const earned = isDuoRift
    ? (result.coopPayout ?? result.rewardWinner)
    : isDraw
      ? result.rewardRunnerUp
      : isWinner
        ? result.rewardWinner
        : result.rewardRunnerUp;
  const modeDef = getMpModeDef(result.mode);
  const diffDef = result.duoDifficulty ? getDuoDifficultyDef(result.duoDifficulty) : null;

  return (
    <MpBackdrop wide>
      <MpHeader
        title={isDuoRift ? 'DUO RIFT COMPLETE' : isDraw ? 'DRAW!' : isWinner ? 'VICTORY!' : 'DEFEAT'}
        subtitle={`${modeDef.title}${diffDef ? ` · ${diffDef.title}` : ''} · ${result.reason}`}
        icon={
          <Trophy
            className={`w-6 h-6 ${
              isDuoRift
                ? 'text-emerald-300'
                : isWinner
                  ? 'text-amber-300'
                  : isDraw
                    ? 'text-cyan-300'
                    : 'text-rose-400'
            }`}
          />
        }
      />

      <div className="p-5 flex flex-col gap-5 modal-scroll">
        {/* Reward Banner */}
        <div
          className={`p-4 border-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
            isDuoRift
              ? 'bg-emerald-950/65 border-emerald-300'
              : isWinner
                ? 'bg-amber-950/75 border-amber-300'
                : 'bg-slate-900/90 border-sky-400/50'
          }`}
        >
          <div className="flex flex-col gap-1.5">
            {isDuoRift && (
              <div className="coop-badge-glow self-start px-2.5 py-1 bg-emerald-950 border border-emerald-300 font-pixel text-[10px] text-emerald-200">
                {DUO_RIFT_REWARD_LABEL}
              </div>
            )}
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-200">
              {isDuoRift
                ? 'Co-Op Cryogon Shard Payout'
                : isWinner
                  ? 'Winner Bonus Cryogons'
                  : 'Match Participation Reward'}
            </div>
            {isDuoRift ? (
              <div className="text-xs text-emerald-100/85 tabular-nums">
                Raw Collected: <span className="font-bold text-white">{(result.rawShardsEarned ?? 0).toLocaleString()}</span> × 0.75 ={' '}
                <span className="font-bold text-emerald-300">{earned.toLocaleString()}</span> Shards saved to your bank.
              </div>
            ) : (
              <div className="text-xs text-slate-300/85">
                Saved automatically to your Cryogon bank.
              </div>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <CryogonIcon className="w-7 h-7" />
            <span className={`font-pixel text-2xl sm:text-3xl tabular-nums ${isDuoRift ? 'text-emerald-300' : 'text-cyan-300'}`}>
              +<AnimatedNumber value={earned} durationMs={650} />
            </span>
          </div>
        </div>

        {/* Player Comparison */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {result.stats.map((st) => {
            const won = !isDuoRift && result.winnerId === st.userId;
            return (
              <div
                key={st.userId}
                className={`p-4 border-2 flex flex-col gap-2 ${
                  isDuoRift
                    ? 'bg-emerald-950/35 border-emerald-400/50'
                    : won
                      ? 'bg-emerald-950/60 border-emerald-400'
                      : 'bg-slate-950/80 border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-pixel text-sm text-white truncate">
                    {st.username} {st.userId === localUserId ? '(You)' : ''}
                  </span>
                  {won && (
                    <span className="font-pixel text-[10px] text-amber-300">WINNER</span>
                  )}
                  {isDuoRift && (
                    <span className="font-pixel text-[10px] text-emerald-300">CO-OP</span>
                  )}
                </div>

                {(result.mode === 'zone_rush' || result.mode === 'duo_rift') && (
                  <div className="text-xs text-sky-100/90 flex justify-between">
                    <span>Zone Reached:</span>
                    <span className="font-pixel text-cyan-300">ZONE {st.zone}</span>
                  </div>
                )}
                {(result.mode === 'zone_rush' || result.mode === 'duo_rift') && (
                  <div className="text-xs text-slate-300 flex justify-between">
                    <span>Enemies Defeated:</span>
                    <span className="font-semibold tabular-nums">{st.enemiesDefeated}</span>
                  </div>
                )}
                {result.mode === 'duo_rift' && diffDef && (
                  <div className="text-xs text-slate-300 flex justify-between">
                    <span>Difficulty:</span>
                    <span className={`font-semibold ${diffDef.textClass}`}>{diffDef.title}</span>
                  </div>
                )}
                {result.mode === 'bullet_hell' && (
                  <div className="text-xs text-amber-200 flex justify-between">
                    <span>Survival Time:</span>
                    <span className="font-pixel text-amber-300 tabular-nums">
                      {st.survivalTime.toFixed(1)}s
                    </span>
                  </div>
                )}
                {result.mode === 'duel_1v1' && (
                  <>
                    <div className="text-xs text-slate-200 flex justify-between">
                      <span>Final HP:</span>
                      <span className="font-pixel text-emerald-300 tabular-nums">
                        {Math.max(0, Math.round(st.hp))}
                      </span>
                    </div>
                    {st.perk && (
                      <div className="text-xs text-fuchsia-200 flex justify-between">
                        <span>Tactical Perk:</span>
                        <span className="font-semibold">
                          {getDuelPerkDef(st.perk).title}
                        </span>
                      </div>
                    )}
                  </>
                )}
              </div>
            );
          })}
        </div>

        {/* Actions */}
        <div className="flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={onRematch}
            className="pixel-btn flex-1 min-h-[54px] flex items-center justify-center gap-2 bg-cyan-400 border-sky-100 text-slate-950 font-pixel text-sm cursor-pointer"
          >
            <RotateCcw className="w-5 h-5" />
            <span>BACK TO LOBBY</span>
          </button>
          <button
            type="button"
            onClick={onLeave}
            className="pixel-btn min-h-[54px] px-6 flex items-center justify-center gap-2 bg-slate-900 border-slate-500 text-slate-100 font-pixel text-xs cursor-pointer"
          >
            <Home className="w-4 h-4" />
            <span>HOME</span>
          </button>
        </div>
      </div>
    </MpBackdrop>
  );
}
