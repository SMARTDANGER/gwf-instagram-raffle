"use client";

import React, { useEffect, useState } from "react";
import { KeyRound, Settings, SlidersHorizontal, X } from "lucide-react";
import { HelpTip } from "@/components/HelpTip";
import {
  InstagramConnect,
  type ConnectResult,
  type IgConnection,
} from "@/components/InstagramConnect";

export type SettingsTab = "raffle" | "api";

interface SettingsModalProps {
  initialTab?: SettingsTab;
  onClose: () => void;

  prize: string;
  onPrizeChange: (v: string) => void;
  spinDurationMs: number;
  onSpinDurationChange: (v: number) => void;
  dedupeByUser: boolean;
  onDedupeChange: (v: boolean) => void;
  removeWinnerFromPool: boolean;
  onRemoveWinnerChange: (v: boolean) => void;
  soundEnabled: boolean;
  onSoundChange: (v: boolean) => void;
  hostHandle: string;
  onHostHandleChange: (v: string) => void;

  connection: IgConnection;
  onConnect: (token: string) => Promise<ConnectResult>;
  onDisconnect: () => void;
}

export function SettingsModal({
  initialTab = "raffle",
  onClose,
  prize,
  onPrizeChange,
  spinDurationMs,
  onSpinDurationChange,
  dedupeByUser,
  onDedupeChange,
  removeWinnerFromPool,
  onRemoveWinnerChange,
  soundEnabled,
  onSoundChange,
  hostHandle,
  onHostHandleChange,
  connection,
  onConnect,
  onDisconnect,
}: SettingsModalProps) {
  const [tab, setTab] = useState<SettingsTab>(initialTab);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-card settings-modal">
        <button
          type="button"
          className="modal-close"
          onClick={onClose}
          aria-label="Kapat"
        >
          <X size={18} />
        </button>

        <div className="tutorial-head">
          <Settings size={22} color="#ff943d" />
          <div>
            <h2 id="settings-modal-title" className="tutorial-title">
              Ayarlar
            </h2>
            <p className="tutorial-sub">
              Bu pencere sadece sen açınca görünür, kayıtta ekrana çıkmaz.
            </p>
          </div>
        </div>

        <div className="tutorial-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "raffle"}
            className={`tab-btn ${tab === "raffle" ? "tab-btn--active" : ""}`}
            onClick={() => setTab("raffle")}
          >
            <SlidersHorizontal size={14} />
            Çekiliş
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "api"}
            className={`tab-btn ${tab === "api" ? "tab-btn--active" : ""}`}
            onClick={() => setTab("api")}
          >
            <KeyRound size={14} />
            Instagram Bağlantısı
          </button>
        </div>

        {tab === "raffle" ? (
          <div className="settings-body">
            <div className="field">
              <label className="label label--help" htmlFor="raffle-prize-input">
                Ödül
                <HelpTip title="Ödül">
                  Çarkın üstünde, başlığın altında görünen ödül yazısı. Kazanan
                  penceresinde ve kopyalanan sonuç metninde de kullanılır.
                </HelpTip>
              </label>
              <input
                id="raffle-prize-input"
                type="text"
                className="input"
                value={prize}
                onChange={(e) => onPrizeChange(e.target.value)}
              />
            </div>

            <div className="field">
              <label className="label label--help" htmlFor="host-handle-input">
                Senin Instagram hesabın
                <HelpTip title="Neden soruluyor?">
                  Çekilişi yapan hesap (ör. oyunun sayfası) kendi gönderisine
                  yorum yazdıysa çarka girmesin diye. Buraya yazdığın hesap
                  her zaman çekilişin dışında tutulur. Bu tarayıcıda
                  hatırlanır.
                </HelpTip>
              </label>
              <input
                id="host-handle-input"
                type="text"
                className="input"
                placeholder="@hesabin"
                value={hostHandle ? `@${hostHandle}` : ""}
                onChange={(e) => onHostHandleChange(e.target.value)}
              />
            </div>

            <div className="field">
              <label
                className="label label--help"
                htmlFor="spin-duration-select"
              >
                Çark dönme süresi
                <HelpTip title="Dönme süresi">
                  Çarkın durana kadar ne kadar döneceği. Kazanan, çark dönmeye
                  başlamadan önce rastgele seçilir; süre sonucu değiştirmez,
                  sadece gösteriyi uzatır.
                </HelpTip>
              </label>
              <select
                id="spin-duration-select"
                className="select"
                value={spinDurationMs}
                onChange={(e) => onSpinDurationChange(Number(e.target.value))}
              >
                <option value={3500}>3.5 sn</option>
                <option value={5000}>5 sn</option>
                <option value={8000}>8 sn</option>
              </select>
            </div>

            <div className="settings-toggles">
              <div className="toggle-row">
                <span className="label--help">
                  Kişi başı tek hak
                  <HelpTip title="Kişi başı tek hak">
                    Açıkken aynı kişi 10 yorum yazsa bile çarkta{" "}
                    <strong>1 kez</strong> yer alır. Kapalıysa her yorum ayrı
                    bir hak sayılır (çok yorum yazanın şansı artar).
                  </HelpTip>
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={dedupeByUser}
                  aria-label="Kişi başı tek hak"
                  className={`toggle-switch ${
                    dedupeByUser ? "toggle-switch--on" : ""
                  }`}
                  onClick={() => onDedupeChange(!dedupeByUser)}
                />
              </div>
              <div className="toggle-row">
                <span className="label--help">
                  Kazananı çarktan çıkar
                  <HelpTip title="Kazananı çarktan çıkar">
                    Onaylanan kazanan çarktan silinir, böylece yedek çekerken
                    aynı kişi tekrar çıkamaz. Şartı eksik diye elenen kişi her
                    durumda çıkarılır.
                  </HelpTip>
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={removeWinnerFromPool}
                  aria-label="Kazananı çarktan çıkar"
                  className={`toggle-switch ${
                    removeWinnerFromPool ? "toggle-switch--on" : ""
                  }`}
                  onClick={() => onRemoveWinnerChange(!removeWinnerFromPool)}
                />
              </div>
              <div className="toggle-row">
                <span className="label--help">
                  Ses efektleri
                  <HelpTip title="Ses efektleri">
                    Çark tıkırtısı ve kazanan fanfarı. Üst bardaki hoparlör
                    simgesiyle de açıp kapatabilirsin.
                  </HelpTip>
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={soundEnabled}
                  aria-label="Ses efektleri"
                  className={`toggle-switch ${
                    soundEnabled ? "toggle-switch--on" : ""
                  }`}
                  onClick={() => onSoundChange(!soundEnabled)}
                />
              </div>
            </div>
          </div>
        ) : (
          <InstagramConnect
            connection={connection}
            onConnect={onConnect}
            onDisconnect={onDisconnect}
          />
        )}
      </div>
    </div>
  );
}
