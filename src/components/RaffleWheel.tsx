"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";
import type { Participant } from "@/types/raffle";
import { playTickSound } from "@/lib/sound";

interface RaffleWheelProps {
  participants: Participant[];
  spinDurationMs: number;
  soundEnabled: boolean;
  onSpinStart?: () => void;
  onActiveChange?: (username: string) => void;
  onWinner: (winner: Participant) => void;
  externalSpinTrigger?: number;
}

const SLICE_PALETTE = [
  "#0F6A2B", // Billiard felt green
  "#E36414", // Game orange
  "#1E3A5F", // Pool ball navy
  "#C83E6B", // Warm coral pink
  "#1A8A3E", // Bright felt green
  "#D99126", // Brass amber
  "#264B6E", // Slate blue
  "#B5442A", // Terracotta
];

function secureRandomInt(max: number): number {
  if (max <= 1) return 0;
  const arr = new Uint32Array(1);
  crypto.getRandomValues(arr);
  return arr[0] % max;
}

function easeOutQuint(t: number): number {
  return 1 - Math.pow(1 - t, 5);
}

export function RaffleWheel({
  participants,
  spinDurationMs,
  soundEnabled,
  onSpinStart,
  onActiveChange,
  onWinner,
  externalSpinTrigger = 0,
}: RaffleWheelProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rotationRef = useRef(0);
  const rafRef = useRef<number | null>(null);
  const lastSliceRef = useRef<number>(-1);
  const prevTriggerRef = useRef<number>(externalSpinTrigger);

  const [isSpinning, setIsSpinning] = useState(false);
  const [flapAngle, setFlapAngle] = useState(0);

  const drawWheel = useCallback(
    (angleRad: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const dpr = window.devicePixelRatio || 1;
      const size = 540;
      if (canvas.width !== size * dpr || canvas.height !== size * dpr) {
        canvas.width = size * dpr;
        canvas.height = size * dpr;
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, size, size);

      const cx = size / 2;
      const cy = size / 2;
      const outerWoodR = size / 2 - 14;
      const innerRimR = outerWoodR - 22;
      const sliceR = innerRimR - 6;

      // Ambient shadow under the wheel
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy + 4, outerWoodR + 2, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(0,0,0,0.45)";
      ctx.fill();
      ctx.restore();

      // Dark walnut wood outer rim (billiard table vibe)
      const woodGrad = ctx.createRadialGradient(
        cx - 40,
        cy - 40,
        innerRimR,
        cx,
        cy,
        outerWoodR
      );
      woodGrad.addColorStop(0, "#5c3721");
      woodGrad.addColorStop(0.55, "#3b2214");
      woodGrad.addColorStop(1, "#221209");
      ctx.beginPath();
      ctx.arc(cx, cy, outerWoodR, 0, Math.PI * 2);
      ctx.fillStyle = woodGrad;
      ctx.fill();

      // Thin brass outer stroke
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#e4b457";
      ctx.stroke();

      // Inner brass bevel ring
      ctx.beginPath();
      ctx.arc(cx, cy, innerRimR + 2, 0, Math.PI * 2);
      ctx.lineWidth = 4;
      ctx.strokeStyle = "#d9a645";
      ctx.stroke();

      // Slices
      const count = participants.length;
      const displayItems =
        count > 0
          ? participants
          : Array.from({ length: 8 }, (_, idx) => ({
              id: `placeholder-${idx}`,
              username: idx % 2 === 0 ? "Yorum Ekle" : "Bol Şans",
              comment: "",
            }));

      const sliceCount = displayItems.length;
      const arc = (Math.PI * 2) / sliceCount;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angleRad);

      for (let i = 0; i < sliceCount; i++) {
        const start = i * arc;
        const end = start + arc;

        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, sliceR, start, end);
        ctx.closePath();

        // Pick palette color avoiding adjacent collision on last slice
        let colorIdx = i % SLICE_PALETTE.length;
        if (i === sliceCount - 1 && sliceCount > 1 && colorIdx === 0) {
          colorIdx = 3;
        }
        ctx.fillStyle = SLICE_PALETTE[colorIdx];
        ctx.fill();

        // Subtle slice divider
        ctx.lineWidth = sliceCount > 40 ? 1 : 2;
        ctx.strokeStyle = "rgba(10, 14, 20, 0.55)";
        ctx.stroke();

        // Label inside slice
        if (sliceCount <= 72) {
          const mid = start + arc / 2;
          ctx.save();
          ctx.rotate(mid);
          ctx.textAlign = "right";
          ctx.textBaseline = "middle";

          const maxFont = sliceCount <= 10 ? 16 : sliceCount <= 20 ? 14 : sliceCount <= 36 ? 11.5 : 9;
          ctx.font = `700 ${maxFont}px "Plus Jakarta Sans", sans-serif`;
          ctx.fillStyle = count > 0 ? "#FFF9F0" : "rgba(255,255,255,0.52)";

          const rawName = displayItems[i].username;
          const label =
            rawName.length > (sliceCount > 24 ? 12 : 16)
              ? `${rawName.slice(0, sliceCount > 24 ? 11 : 15)}…`
              : rawName;

          ctx.shadowColor = "rgba(0,0,0,0.45)";
          ctx.shadowBlur = 3;
          ctx.fillText(label, sliceR - 20, 0);
          ctx.restore();
        }
      }

      // Subtle inner felt vignette
      const innerShadow = ctx.createRadialGradient(0, 0, 26, 0, 0, sliceR);
      innerShadow.addColorStop(0, "rgba(0,0,0,0.32)");
      innerShadow.addColorStop(0.28, "rgba(0,0,0,0)");
      innerShadow.addColorStop(0.92, "rgba(0,0,0,0)");
      innerShadow.addColorStop(1, "rgba(0,0,0,0.34)");
      ctx.beginPath();
      ctx.arc(0, 0, sliceR, 0, Math.PI * 2);
      ctx.fillStyle = innerShadow;
      ctx.fill();

      ctx.restore();

      // Brass pegs on outer wood rim
      const pegCount = Math.min(Math.max(sliceCount, 12), 36);
      const pegRadius = (outerWoodR + innerRimR) / 2;
      for (let i = 0; i < pegCount; i++) {
        const pegAngle = angleRad + (i * Math.PI * 2) / pegCount;
        const px = cx + Math.cos(pegAngle) * pegRadius;
        const py = cy + Math.sin(pegAngle) * pegRadius;

        ctx.beginPath();
        ctx.arc(px, py, 4.2, 0, Math.PI * 2);
        const pg = ctx.createRadialGradient(px - 1, py - 1, 1, px, py, 4.5);
        pg.addColorStop(0, "#fff2c2");
        pg.addColorStop(0.5, "#e4b457");
        pg.addColorStop(1, "#8d6320");
        ctx.fillStyle = pg;
        ctx.fill();
      }

      ctx.restore();
    },
    [participants]
  );

  useEffect(() => {
    drawWheel(rotationRef.current);
  }, [drawWheel]);

  const getIndexAtPointer = (angleRad: number, count: number): number => {
    if (count <= 0) return -1;
    const arc = (Math.PI * 2) / count;
    // Pointer sits at top (-PI/2)
    const normalized =
      ((-Math.PI / 2 - angleRad) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
    return Math.floor(normalized / arc) % count;
  };

  const spin = useCallback(() => {
    if (isSpinning || participants.length === 0) return;

    const count = participants.length;
    const winnerIndex = secureRandomInt(count);
    const arc = (Math.PI * 2) / count;

    // Slight jitter inside winning slice (stay safely away from edges)
    const jitterRatio = 0.18 + Math.random() * 0.64;
    const targetSliceAngle = winnerIndex * arc + arc * jitterRatio;

    // Align targetSliceAngle to top pointer (-PI/2)
    const currentMod =
      ((rotationRef.current % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const desiredMod =
      ((-Math.PI / 2 - targetSliceAngle) % (Math.PI * 2) + Math.PI * 2) %
      (Math.PI * 2);
    let delta = desiredMod - currentMod;
    if (delta < 0) delta += Math.PI * 2;

    const extraTurns = (6 + secureRandomInt(3)) * Math.PI * 2;
    const startRotation = rotationRef.current;
    const endRotation = startRotation + extraTurns + delta;

    setIsSpinning(true);
    onSpinStart?.();
    lastSliceRef.current = getIndexAtPointer(startRotation, count);

    const startTime = performance.now();
    const duration = Math.max(2500, spinDurationMs);

    const frame = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / duration);
      const eased = easeOutQuint(progress);
      const nextRotation = startRotation + (endRotation - startRotation) * eased;

      rotationRef.current = nextRotation;
      drawWheel(nextRotation);

      const currentIndex = getIndexAtPointer(nextRotation, count);
      if (currentIndex !== lastSliceRef.current && currentIndex >= 0) {
        lastSliceRef.current = currentIndex;
        const speedRatio = 1 - progress;
        if (soundEnabled) {
          playTickSound(speedRatio);
        }
        setFlapAngle(-22);
        window.setTimeout(() => setFlapAngle(0), 65);
        onActiveChange?.(participants[currentIndex].username);
      }

      if (progress < 1) {
        rafRef.current = requestAnimationFrame(frame);
      } else {
        setIsSpinning(false);
        setFlapAngle(0);
        const finalWinner = participants[winnerIndex];
        onActiveChange?.(finalWinner.username);
        onWinner(finalWinner);
      }
    };

    rafRef.current = requestAnimationFrame(frame);
  }, [
    isSpinning,
    participants,
    spinDurationMs,
    soundEnabled,
    onSpinStart,
    onActiveChange,
    onWinner,
    drawWheel,
  ]);

  useEffect(() => {
    if (externalSpinTrigger !== prevTriggerRef.current) {
      prevTriggerRef.current = externalSpinTrigger;
      spin();
    }
  }, [externalSpinTrigger, spin]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  return (
    <div className="wheel-wrap">
      {/* Top brass pointer flapper */}
      <svg
        className="wheel-pointer"
        viewBox="0 0 44 54"
        style={{ transform: `translateX(-50%) rotate(${flapAngle}deg)` }}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="pointerBrass" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FFE8A3" />
            <stop offset="55%" stopColor="#E4B457" />
            <stop offset="100%" stopColor="#9E6E1E" />
          </linearGradient>
        </defs>
        <path
          d="M22 52 L6 16 C3 8 10 2 22 2 C34 2 41 8 38 16 Z"
          fill="url(#pointerBrass)"
          stroke="#1C0E05"
          strokeWidth="2.5"
        />
        <circle cx="22" cy="14" r="5" fill="#1C0E05" />
        <circle cx="22" cy="14" r="2.2" fill="#FFF2C2" />
      </svg>

      <canvas
        ref={canvasRef}
        className="wheel-canvas"
        aria-label="Çekiliş çarkı"
      />

      <button
        type="button"
        className="wheel-center-btn"
        onClick={spin}
        disabled={isSpinning || participants.length === 0}
        aria-label="Çarkı çevir"
      >
        <span>{isSpinning ? "•••" : "ÇEVİR"}</span>
        <span className="wheel-center-sub">
          {participants.length > 0 ? `${participants.length} KİŞİ` : "HAZIR"}
        </span>
      </button>
    </div>
  );
}
