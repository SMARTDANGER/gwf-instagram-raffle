"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ClipboardPaste,
  Copy,
  Download,
  FileSpreadsheet,
  Film,
  HelpCircle,
  Link2,
  Minimize2,
  Play,
  RotateCcw,
  Trash2,
  Trophy,
  Upload,
  Users,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { GameLogo } from "@/components/GameLogo";
import { RaffleWheel } from "@/components/RaffleWheel";
import { ConfettiCanvas } from "@/components/ConfettiCanvas";
import { WinnerModal } from "@/components/WinnerModal";
import { TutorialModal } from "@/components/TutorialModal";
import {
  dedupeParticipants,
  makeId,
  parseCsvComments,
  parseJsonComments,
  parsePastedComments,
} from "@/lib/commentParser";
import { playRejectSound, playWinSound } from "@/lib/sound";
import type {
  FetchCommentsResponse,
  Participant,
  WinnerRecord,
} from "@/types/raffle";
import packageJson from "../../package.json";

type ImportTab = "link" | "paste" | "file";

interface NoticeState {
  type: "info" | "warn" | "success" | "error";
  message: string;
  hint?: string;
}

interface ApiStatus {
  configured: boolean;
  checked: boolean;
}

const STEAM_URL =
  "https://store.steampowered.com/app/2956640/Game_with_Friends/?l=turkish";

export function RaffleApp() {
  const [title, setTitle] = useState("Game with Friends Çekilişi");
  const [prize, setPrize] = useState("Steam Oyun Anahtarı");
  const [dedupeByUser, setDedupeByUser] = useState(true);
  const [removeWinnerFromPool, setRemoveWinnerFromPool] = useState(true);
  const [spinDurationMs, setSpinDurationMs] = useState(5000);
  const [soundEnabled, setSoundEnabled] = useState(true);

  const [participants, setParticipants] = useState<Participant[]>([]);
  const [winners, setWinners] = useState<WinnerRecord[]>([]);
  const [recordingMode, setRecordingMode] = useState(false);
  const [showTutorial, setShowTutorial] = useState(false);

  const [importTab, setImportTab] = useState<ImportTab>("link");
  const [igUrl, setIgUrl] = useState("");
  const [activePostUrl, setActivePostUrl] = useState("");
  const [pasteText, setPasteText] = useState("");
  const [isFetching, setIsFetching] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [notice, setNotice] = useState<NoticeState | null>(null);
  const [apiStatus, setApiStatus] = useState<ApiStatus>({
    configured: false,
    checked: false,
  });

  const [drawType, setDrawType] = useState<"asıl" | "yedek">("asıl");
  const [isSpinning, setIsSpinning] = useState(false);
  const [activeTicker, setActiveTicker] = useState("");
  const [spinTrigger, setSpinTrigger] = useState(0);

  const [pendingWinner, setPendingWinner] = useState<Participant | null>(null);
  const [confettiActive, setConfettiActive] = useState(false);
  const [copiedSummary, setCopiedSummary] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    fetch("/api/fetch-comments", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { configured?: boolean } | null) => {
        setApiStatus({
          configured: Boolean(data?.configured),
          checked: true,
        });
      })
      .catch(() => {
        setApiStatus({ configured: false, checked: true });
      });
  }, []);

  const pool = useMemo(() => {
    return dedupeByUser ? dedupeParticipants(participants) : participants;
  }, [participants, dedupeByUser]);

  const handleFetchFromLink = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedUrl = igUrl.trim();
    if (!cleanedUrl) {
      setNotice({
        type: "error",
        message: "Instagram gönderi veya Reels linki girin.",
      });
      return;
    }

    setActivePostUrl(cleanedUrl);
    setIsFetching(true);
    setNotice(null);

    try {
      const res = await fetch("/api/fetch-comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: cleanedUrl }),
      });

      const contentType = res.headers.get("content-type") || "";
      if (!contentType.includes("application/json")) {
        setNotice({
          type: "warn",
          message: `API yanıt vermedi (${res.status}).`,
          hint: "Yorumları 'Yapıştır' veya 'Dosya' ile ekleyebilirsiniz.",
        });
        return;
      }

      const data = (await res.json()) as FetchCommentsResponse;

      if (data.ok && data.comments.length > 0) {
        setParticipants(data.comments);
        setWinners([]);
        setNotice({
          type: "success",
          message: data.message,
          hint: data.hint,
        });
      } else if (data.mode === "manual_required") {
        setNotice({
          type: "warn",
          message: data.message,
          hint: data.hint,
        });
      } else {
        setNotice({
          type: "error",
          message: data.message,
          hint: data.hint,
        });
      }
    } catch {
      setNotice({
        type: "error",
        message: "Yorumlar çekilirken bağlantı hatası oluştu.",
      });
    } finally {
      setIsFetching(false);
    }
  };

  const handleImportPaste = (mode: "replace" | "append") => {
    const parsed = parsePastedComments(pasteText);
    if (parsed.length === 0) {
      setNotice({
        type: "error",
        message: "Geçerli kullanıcı / yorum bulunamadı.",
        hint: "Her satıra @kullanici yorum yazabilirsiniz.",
      });
      return;
    }

    if (mode === "replace") {
      setParticipants(parsed);
      setWinners([]);
    } else {
      setParticipants((prev) => [...prev, ...parsed]);
    }
    setPasteText("");
    setNotice({
      type: "success",
      message: `${parsed.length} kişi havuza ${
        mode === "replace" ? "eklendi" : "dahil edildi"
      }.`,
    });
  };

  const handleFile = async (file: File) => {
    try {
      const text = await file.text();
      const lower = file.name.toLowerCase();
      const parsed =
        lower.endsWith(".json") ||
        text.trim().startsWith("[") ||
        text.trim().startsWith("{")
          ? parseJsonComments(text)
          : parseCsvComments(text);

      if (parsed.length === 0) {
        setNotice({
          type: "error",
          message: "Dosyada geçerli yorum satırı bulunamadı.",
        });
        return;
      }

      setParticipants(parsed);
      setWinners([]);
      setNotice({
        type: "success",
        message: `${parsed.length} yorum yüklendi (${file.name}).`,
      });
    } catch {
      setNotice({
        type: "error",
        message: "Dosya okunamadı. CSV veya JSON seçin.",
      });
    }
  };

  const handleRemoveParticipant = (id: string) => {
    setParticipants((prev) => prev.filter((p) => p.id !== id));
  };

  const handleClearAll = () => {
    setParticipants([]);
    setWinners([]);
    setPendingWinner(null);
    setActiveTicker("");
    setNotice(null);
  };

  const triggerSpin = (type: "asıl" | "yedek") => {
    if (pool.length === 0 || isSpinning) return;
    setDrawType(type);
    setPendingWinner(null);
    setConfettiActive(false);
    setSpinTrigger((n) => n + 1);
  };

  const handleWinnerSelected = (winner: Participant) => {
    setIsSpinning(false);
    setPendingWinner(winner);
    setConfettiActive(true);
    if (soundEnabled) playWinSound();
    window.setTimeout(() => setConfettiActive(false), 3600);
  };

  const handleConfirmWinner = (
    type: "asıl" | "yedek",
    liked: boolean,
    followed: boolean
  ) => {
    if (!pendingWinner) return;

    setWinners((prev) => [
      {
        id: makeId(),
        participant: pendingWinner,
        type,
        drawnAt: new Date().toLocaleTimeString("tr-TR", {
          hour: "2-digit",
          minute: "2-digit",
        }),
        likedVerified: liked,
        followVerified: followed,
      },
      ...prev,
    ]);

    if (removeWinnerFromPool) {
      const targetUser = pendingWinner.username.toLowerCase();
      setParticipants((prev) =>
        dedupeByUser
          ? prev.filter((p) => p.username.toLowerCase() !== targetUser)
          : prev.filter((p) => p.id !== pendingWinner.id)
      );
    }

    setPendingWinner(null);
  };

  const handleRejectAndRespin = (liked: boolean, followed: boolean) => {
    if (!pendingWinner) return;
    if (soundEnabled) playRejectSound();

    const missing: string[] = [];
    if (!liked) missing.push("Beğeni yok");
    if (!followed) missing.push("Takip yok");

    setWinners((prev) => [
      {
        id: makeId(),
        participant: pendingWinner,
        type: drawType,
        drawnAt: new Date().toLocaleTimeString("tr-TR", {
          hour: "2-digit",
          minute: "2-digit",
        }),
        likedVerified: liked,
        followVerified: followed,
        rejected: true,
        rejectionReason: missing.join(", ") || "Şart eksik",
      },
      ...prev,
    ]);

    const targetUser = pendingWinner.username.toLowerCase();
    setParticipants((prev) =>
      dedupeByUser
        ? prev.filter((p) => p.username.toLowerCase() !== targetUser)
        : prev.filter((p) => p.id !== pendingWinner.id)
    );

    setPendingWinner(null);
    setConfettiActive(false);

    window.setTimeout(() => {
      setSpinTrigger((n) => n + 1);
    }, 260);
  };

  const handleCopyWinners = async () => {
    const valid = winners.filter((w) => !w.rejected);
    if (valid.length === 0) return;
    const text = [
      `${title}${prize ? ` — ${prize}` : ""}`,
      ...valid.map(
        (w, i) =>
          `${i + 1}. [${w.type.toUpperCase()}] @${w.participant.username}`
      ),
    ].join("\n");
    await navigator.clipboard.writeText(text);
    setCopiedSummary(true);
    window.setTimeout(() => setCopiedSummary(false), 1800);
  };

  const handleExportCsv = () => {
    if (winners.length === 0) return;
    const header = "Tip,Kullanici,Yorum,Begeni,Takip,Durum,Saat";
    const rows = winners.map((w) =>
      [
        w.type,
        w.participant.username,
        `"${w.participant.comment.replace(/"/g, '""')}"`,
        w.likedVerified ? "Evet" : "Hayir",
        w.followVerified ? "Evet" : "Hayir",
        w.rejected ? "Elendi" : "Onaylandi",
        w.drawnAt,
      ].join(",")
    );
    const blob = new Blob(["\uFEFF" + [header, ...rows].join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "gwf-cekilis-sonuclari.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const validWinners = winners.filter((w) => !w.rejected);

  return (
    <div className={`app-shell ${recordingMode ? "app-shell--recording" : ""}`}>
      <div className="app-backdrop" aria-hidden="true" />
      <ConfettiCanvas active={confettiActive} />

      <div className="app-content">
        {/* Clean Top Bar */}
        <header className="topbar">
          <div className="topbar__brand">
            <GameLogo compact />
            <span className="topbar__divider" aria-hidden="true" />
            <span className="topbar__title">Çekiliş Çarkı</span>
          </div>

          <div className="topbar__actions">
            <button
              type="button"
              className="btn btn--secondary"
              onClick={() => setShowTutorial(true)}
            >
              <HelpCircle size={16} />
              Nasıl Kullanılır?
            </button>

            <button
              type="button"
              className="btn btn--secondary btn--icon"
              onClick={() => setSoundEnabled((v) => !v)}
              title={soundEnabled ? "Sesi Kapat" : "Sesi Aç"}
              aria-label={soundEnabled ? "Sesi Kapat" : "Sesi Aç"}
            >
              {soundEnabled ? <Volume2 size={18} /> : <VolumeX size={18} />}
            </button>

            <button
              type="button"
              className={`btn ${
                recordingMode ? "btn--primary" : "btn--secondary"
              }`}
              onClick={() => setRecordingMode((v) => !v)}
            >
              {recordingMode ? (
                <>
                  <Minimize2 size={16} />
                  Kayıttan Çık
                </>
              ) : (
                <>
                  <Film size={16} />
                  Kayıt Modu
                </>
              )}
            </button>
          </div>
        </header>

        {/* Simple 2-column layout: Step 1 (Input) -> Step 2 (Wheel) */}
        <main className="workspace-grid">
          <aside className="sidebar" aria-label="Adım 1: Yorumları yükle">
            <section className="panel panel-section">
              <div className="step-head">
                <span className="step-num">1</span>
                <h2 className="section-title">Yorumları Yükle</h2>
                <span className="count-tag">{pool.length} kişi</span>
              </div>

              {/* Compact 3-tab source switcher */}
              <div className="tabs" role="tablist">
                <button
                  type="button"
                  role="tab"
                  aria-selected={importTab === "link"}
                  className={`tab-btn ${
                    importTab === "link" ? "tab-btn--active" : ""
                  }`}
                  onClick={() => {
                    setImportTab("link");
                    setNotice(null);
                  }}
                >
                  <Link2 size={14} />
                  Link
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={importTab === "paste"}
                  className={`tab-btn ${
                    importTab === "paste" ? "tab-btn--active" : ""
                  }`}
                  onClick={() => {
                    setImportTab("paste");
                    setNotice(null);
                  }}
                >
                  <ClipboardPaste size={14} />
                  Yapıştır
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={importTab === "file"}
                  className={`tab-btn ${
                    importTab === "file" ? "tab-btn--active" : ""
                  }`}
                  onClick={() => {
                    setImportTab("file");
                    setNotice(null);
                  }}
                >
                  <FileSpreadsheet size={14} />
                  Dosya
                </button>
              </div>

              {importTab === "link" && (
                <form onSubmit={handleFetchFromLink}>
                  <div className="input-with-btn">
                    <input
                      id="ig-url-input"
                      type="url"
                      className="input"
                      placeholder="https://www.instagram.com/p/..."
                      value={igUrl}
                      onChange={(e) => setIgUrl(e.target.value)}
                    />
                    <button
                      type="submit"
                      className="btn btn--primary btn--sm"
                      disabled={isFetching}
                    >
                      {isFetching ? "..." : "Çek"}
                    </button>
                  </div>

                  {/* Honest Instagram API capability checklist */}
                  <div className="api-caps">
                    <div className="api-cap">
                      <span>Yorumlar</span>
                      <span
                        className={`api-pill ${
                          apiStatus.configured
                            ? "api-pill--ok"
                            : "api-pill--off"
                        }`}
                      >
                        {!apiStatus.checked
                          ? "..."
                          : apiStatus.configured
                          ? "API Bağlı"
                          : "Token Yok"}
                      </span>
                    </div>
                    <div className="api-cap">
                      <span>Beğeni listesi</span>
                      <span className="api-pill api-pill--manual">Manuel</span>
                    </div>
                    <div className="api-cap">
                      <span>Takip listesi</span>
                      <span className="api-pill api-pill--manual">Manuel</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    className="btn btn--secondary btn--sm"
                    style={{ width: "100%", marginTop: 10 }}
                    onClick={() => setShowTutorial(true)}
                  >
                    <HelpCircle size={14} />
                    Nasıl yapılır? Adım adım göster →
                  </button>
                </form>
              )}

              {importTab === "paste" && (
                <div>
                  <textarea
                    id="paste-textarea"
                    className="textarea"
                    placeholder={"@kullanici yorum metni\n@diger_kisi katıldım"}
                    value={pasteText}
                    onChange={(e) => setPasteText(e.target.value)}
                  />
                  <div className="field-row" style={{ marginTop: 10 }}>
                    <button
                      type="button"
                      className="btn btn--secondary btn--sm"
                      onClick={() => handleImportPaste("append")}
                    >
                      Üstüne Ekle
                    </button>
                    <button
                      type="button"
                      className="btn btn--felt btn--sm"
                      onClick={() => handleImportPaste("replace")}
                    >
                      Listeyi Değiştir
                    </button>
                  </div>
                </div>
              )}

              {importTab === "file" && (
                <div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".csv,.json,.txt"
                    hidden
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleFile(f);
                      e.target.value = "";
                    }}
                  />
                  <div
                    className={`dropzone ${isDragging ? "dropzone--drag" : ""}`}
                    onClick={() => fileInputRef.current?.click()}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDragging(true);
                    }}
                    onDragLeave={() => setIsDragging(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setIsDragging(false);
                      const f = e.dataTransfer.files?.[0];
                      if (f) handleFile(f);
                    }}
                  >
                    <Upload size={20} color="#ff943d" />
                    <span className="dropzone__title">CSV veya JSON seç</span>
                    <span className="dropzone__sub">
                      username, comment sütunları okunur
                    </span>
                  </div>
                </div>
              )}

              {notice && (
                <div className={`notice notice--${notice.type}`} role="status">
                  {notice.type === "success" ? (
                    <CheckCircle2 size={15} />
                  ) : (
                    <AlertCircle size={15} />
                  )}
                  <div>
                    <span>{notice.message}</span>
                    {notice.hint && (
                      <span className="notice__hint">{notice.hint}</span>
                    )}
                  </div>
                </div>
              )}

              {/* Compact settings */}
              <div className="compact-settings">
                <div className="field-row">
                  <div className="field" style={{ marginBottom: 0 }}>
                    <label className="label" htmlFor="raffle-prize-input">
                      Ödül
                    </label>
                    <input
                      id="raffle-prize-input"
                      type="text"
                      className="input"
                      value={prize}
                      onChange={(e) => setPrize(e.target.value)}
                    />
                  </div>
                  <div className="field" style={{ marginBottom: 0 }}>
                    <label className="label" htmlFor="spin-duration-select">
                      Süre
                    </label>
                    <select
                      id="spin-duration-select"
                      className="select"
                      value={spinDurationMs}
                      onChange={(e) =>
                        setSpinDurationMs(Number(e.target.value))
                      }
                    >
                      <option value={3500}>3.5 sn</option>
                      <option value={5000}>5 sn</option>
                      <option value={8000}>8 sn</option>
                    </select>
                  </div>
                </div>

                <div className="toggle-row">
                  <span>Kişi başı tek hak</span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={dedupeByUser}
                    className={`toggle-switch ${
                      dedupeByUser ? "toggle-switch--on" : ""
                    }`}
                    onClick={() => setDedupeByUser((v) => !v)}
                  />
                </div>
                <div className="toggle-row">
                  <span>Kazananı çarktan çıkar</span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={removeWinnerFromPool}
                    className={`toggle-switch ${
                      removeWinnerFromPool ? "toggle-switch--on" : ""
                    }`}
                    onClick={() => setRemoveWinnerFromPool((v) => !v)}
                  />
                </div>
              </div>
            </section>

            {/* Participant list only shown when non-empty */}
            {pool.length > 0 && (
              <section className="panel panel-section">
                <div className="section-header">
                  <h2 className="section-title">
                    <Users size={16} color="#22c55e" />
                    Katılımcılar ({pool.length})
                  </h2>
                  <button
                    type="button"
                    className="btn btn--danger btn--sm"
                    onClick={handleClearAll}
                  >
                    <Trash2 size={13} />
                    Temizle
                  </button>
                </div>

                <div className="participant-list">
                  {pool.map((p) => (
                    <div key={p.id} className="participant-item">
                      <div className="participant-item__body">
                        <div className="participant-item__user">
                          @{p.username}
                        </div>
                        <div className="participant-item__comment">
                          {p.comment}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="participant-item__remove"
                        onClick={() => handleRemoveParticipant(p.id)}
                        aria-label={`@${p.username} çıkar`}
                      >
                        <X size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Winner history only shown once a winner is drawn */}
            {winners.length > 0 && (
              <section className="panel panel-section">
                <div className="section-header">
                  <h2 className="section-title">
                    <Trophy size={16} color="#e4b457" />
                    Sonuçlar ({validWinners.length})
                  </h2>
                  <div style={{ display: "flex", gap: 6 }}>
                    <button
                      type="button"
                      className="btn btn--secondary btn--sm"
                      onClick={handleCopyWinners}
                    >
                      <Copy size={13} />
                      {copiedSummary ? "Kopyalandı" : "Kopyala"}
                    </button>
                    <button
                      type="button"
                      className="btn btn--secondary btn--icon"
                      style={{ padding: 6 }}
                      onClick={handleExportCsv}
                      aria-label="CSV İndir"
                    >
                      <Download size={14} />
                    </button>
                  </div>
                </div>

                <div className="winners-list">
                  {winners.map((w) => (
                    <div
                      key={w.id}
                      className={`winner-chip winner-chip--${w.type} ${
                        w.rejected ? "winner-chip--rejected" : ""
                      }`}
                    >
                      <div className="winner-chip__left">
                        <span className="winner-chip__user">
                          @{w.participant.username}
                        </span>
                        <span className="winner-chip__meta">
                          {w.drawnAt}
                          {w.rejected && w.rejectionReason
                            ? ` • ${w.rejectionReason}`
                            : w.likedVerified && w.followVerified
                            ? " • Onaylandı"
                            : " • Manuel"}
                        </span>
                      </div>
                      <span
                        className={`badge ${
                          w.rejected
                            ? "badge--rejected"
                            : w.type === "asıl"
                            ? "badge--main"
                            : "badge--backup"
                        }`}
                      >
                        {w.rejected ? "Elendi" : w.type}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </aside>

          {/* Step 2: Clean Wheel Stage */}
          <section className="panel stage-card" aria-label="Adım 2: Çarkı çevir">
            <div className="stage-header">
              <GameLogo />
              <input
                type="text"
                className="stage-title-input"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                aria-label="Çekiliş başlığı"
              />
              {prize && <div className="stage-prize">{prize}</div>}
            </div>

            {isSpinning && activeTicker && (
              <div className="live-ticker" aria-live="polite">
                <strong>@{activeTicker}</strong>
              </div>
            )}

            <RaffleWheel
              participants={pool}
              spinDurationMs={spinDurationMs}
              soundEnabled={soundEnabled}
              onSpinStart={() => setIsSpinning(true)}
              onActiveChange={(u) => setActiveTicker(u)}
              onWinner={handleWinnerSelected}
              externalSpinTrigger={spinTrigger}
            />

            <div className="stage-controls">
              <button
                type="button"
                className="btn btn--primary btn--lg"
                onClick={() => triggerSpin("asıl")}
                disabled={isSpinning || pool.length === 0}
              >
                <Play size={19} fill="currentColor" />
                {isSpinning ? "Dönüyor…" : "Kazananı Çek"}
              </button>

              <button
                type="button"
                className="btn btn--felt btn--lg"
                onClick={() => triggerSpin("yedek")}
                disabled={isSpinning || pool.length === 0}
              >
                <RotateCcw size={18} />
                Yedek Çek
              </button>
            </div>

            {validWinners.length > 0 && (
              <div className="stage-winners-inline">
                {validWinners.slice(0, 5).map((w) => (
                  <span
                    key={w.id}
                    className={`badge ${
                      w.type === "asıl" ? "badge--main" : "badge--backup"
                    }`}
                    style={{ padding: "6px 12px", fontSize: "0.78rem" }}
                  >
                    <Trophy size={12} />
                    {w.type}: @{w.participant.username}
                  </span>
                ))}
              </div>
            )}
          </section>
        </main>

        <footer className="footer">
          <div className="footer__left">
            <span
              className="version-badge"
              aria-label={`Versiyon ${packageJson.version}`}
            >
              v{packageJson.version}
            </span>
          </div>
          <a href={STEAM_URL} target="_blank" rel="noopener noreferrer">
            Game with Friends (Steam)
          </a>
        </footer>
      </div>

      {pendingWinner && (
        <WinnerModal
          winner={pendingWinner}
          drawType={drawType}
          prize={prize}
          postUrl={activePostUrl || undefined}
          onConfirm={handleConfirmWinner}
          onRejectAndRespin={handleRejectAndRespin}
          onClose={() => setPendingWinner(null)}
        />
      )}

      {showTutorial && (
        <TutorialModal
          onClose={() => setShowTutorial(false)}
          onSelectTab={(tab) => {
            setImportTab(tab);
            setNotice(null);
          }}
        />
      )}
    </div>
  );
}
