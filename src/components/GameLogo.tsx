"use client";

import React from "react";

interface GameLogoProps {
  compact?: boolean;
}

export function GameLogo({ compact = false }: GameLogoProps) {
  return (
    <div className={`gwf-logo ${compact ? "gwf-logo--compact" : ""}`} aria-label="Game with Friends">
      <div className="gwf-logo__top">GAME</div>
      <div className="gwf-logo__mid">WITH</div>
      <div className="gwf-logo__bottom">FRIENDS</div>
    </div>
  );
}
