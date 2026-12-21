"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  ExternalLink,
  Heart,
  MessageSquare,
  RefreshCw,
  Trophy,
  UserCheck,
  X,
} from "lucide-react";
import type { Participant } from "@/types/raffle";

interface WinnerModalProps {
  winner: Participant;
  drawType: "asıl" | "yedek";
  prize: string;
  postUrl?: string;
  onConfirm: (type: "asıl" | "yedek", liked: boolean, followed: boolean) => void;
  onRejectAndRespin: (liked: boolean, followed: boolean) => void;
  onClose: () => void;
}

export function WinnerModal({
  winner,
  drawType,
  prize,
  postUrl,
  onConfirm,
  onRejectAndRespin,
  onClose,
}: WinnerModalProps) {
  const [liked, setLiked] = useState(Boolean(winner.likedVerified));
  const [followed, setFollowed] = useState(Boolean(winner.followVerified));

  const profileUrl = `https://www.instagram.com/${encodeURIComponent(
    winner.username
  )}/`;

  const allVerified = liked && followed;

  return (
    <div
      className="modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="winner-modal-title"
    >
      <div className="modal-card">
        <button
          type="button"
          className="modal-close"
          onClick={onClose}
          aria-label="Kapat"
        >
          <X size={18} />
        </button>

        <div className="winner-hero">
          <div className="winner-trophy">
            <Trophy size={28} />
          </div>
          <span className="winner-label">
            {drawType === "asıl" ? "Kazanan" : "Yedek Kazanan"}
          </span>
          <h2 id="winner-modal-title" className="winner-username">
            @{winner.username}
          </h2>
          {prize && <span className="stage-prize">{prize}</span>}
        </div>

        <div className="winner-comment-box">“{winner.comment}”</div>

        <div className="verify-box">
          <div className="verify-title">Şart Kontrolü</div>
          <p className="verify-help">
            Aşağıdaki <strong>Profili Aç</strong> ile seni takip ediyor mu,{" "}
            {postUrl ? (
              <>
                <strong>Gönderiyi Aç</strong> → beğenenler listesinde
              </>
            ) : (
              "gönderinin beğenenler listesinde"
            )}{" "}
            beğenmiş mi bak. Tamamsa kutulara tıklayıp işaretle.
          </p>

          <div className="verify-item verify-item--checked verify-item--auto">
            <span className="verify-item__left">
              <MessageSquare size={17} />
              Yorum Yapıldı
            </span>
            <span className="verify-status">OTOMATİK ✓</span>
          </div>

          <button
            type="button"
            className={`verify-item ${liked ? "verify-item--checked" : ""}`}
            onClick={() => setLiked((v) => !v)}
          >
            <span className="verify-item__left">
              <Heart size={17} fill={liked ? "currentColor" : "none"} />
              Gönderiyi Beğendi
            </span>
            <span className="verify-status">
              {liked ? "ONAYLANDI ✓" : "ONAYLA"}
            </span>
          </button>

          <button
            type="button"
            className={`verify-item ${followed ? "verify-item--checked" : ""}`}
            onClick={() => setFollowed((v) => !v)}
          >
            <span className="verify-item__left">
              <UserCheck size={17} />
              Hesabı Takip Ediyor
            </span>
            <span className="verify-status">
              {followed ? "ONAYLANDI ✓" : "ONAYLA"}
            </span>
          </button>
        </div>

        <div className="modal-actions">
          {postUrl ? (
            <>
              <a
                href={postUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn--secondary"
              >
                <ExternalLink size={15} />
                Gönderiyi Aç
              </a>
              <a
                href={profileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn--secondary"
              >
                <ExternalLink size={15} />
                Profili Aç
              </a>
            </>
          ) : (
            <a
              href={profileUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn--secondary modal-actions__full"
            >
              <ExternalLink size={16} />
              Profili Aç (@{winner.username})
            </a>
          )}

          <button
            type="button"
            className="btn btn--danger"
            onClick={() => onRejectAndRespin(liked, followed)}
          >
            <RefreshCw size={16} />
            Şart Eksik → Yeniden Çevir
          </button>

          <button
            type="button"
            className="btn btn--felt"
            onClick={() => onConfirm(drawType, liked, followed)}
          >
            <CheckCircle2 size={16} />
            {allVerified ? "Onayla" : "Yine de Onayla"}
          </button>
        </div>
      </div>
    </div>
  );
}
