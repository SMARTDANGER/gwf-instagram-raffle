"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ClipboardPaste,
  Copy,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Film,
  Gift,
  Heart,
  Info,
  Link2,
  MessageSquare,
  Minimize2,
  Play,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  Trophy,
  Upload,
  UserCheck,
  Users,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { GameLogo } from "@/components/GameLogo";
import { RaffleWheel } from "@/components/RaffleWheel";
import { ConfettiCanvas } from "@/components/ConfettiCanvas";
import { WinnerModal } from "@/components/WinnerModal";
import {
  dedupeParticipants,
  getDemoParticipants,
  makeId,
  parseCsvComments,
  parseJsonComments,
  parsePastedComments,
} from "@/lib/commentParser";
import { playRejectSound, playWinSound } from "@/lib/sound";
import type {
  FetchCommentsResponse,
  Participant,
  RaffleSettings,
  WinnerRecord,
} from "@/types/raffle";
import packageJson from "../../package.json";

type ImportTab = "link" | "paste" | "file";

interface NoticeState {
  type: "info" | "warn" | "success" | "error";
  message: string;
  hint?: string;
}

const STEAM_URL =
  "https://store.steampowered.com/app/2956640/Game_with_Friends/?l=turkish";

export function RaffleApp() {
  const [settings, setSettings] = useState<RaffleSettings>({
    title: "Game with Friends Çekilişi",
    prize: "Steam Oyun Anahtarı",
    dedupeByUser: true,
    spinDurationMs: 5500,
    soundEnabled: true,
    removeWinnerFromPool: true,
    hostHandle: "gamewithfriends",
  });

  const [participants, setParticipants] = useState<Participant[]>(() =>
    getDemoParticipants()
  );
  const [winners, setWinners] = useState<WinnerRecord[]>([]);
  const [recordingMode, setRecordingMode] = useState(false);

  const [importTab, setImportTab] = useState<ImportTab>("link");
  const [igUrl, setIgUrl] = useState("");
  const [pasteText, setPasteText] = useState("");
  const [isFetching, setIsFetching] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [notice, setNotice] = useState<NoticeState | null>({
    type: "info",
    message: "Test ve ekran kaydı için 18 örnek oyuncu yorumu yüklendi.",
    hint: "Kendi çekiliş yorumlarınızı Link, Yapıştır veya Dosya sekmesinden yükleyebilirsiniz.",
  });

  const [searchQuery, setSearchQuery] = useState("");
  const [drawType, setDrawType] = useState<"asıl" | "yedek">("asıl");
  const [isSpinning, setIsSpinning] = useState(false);
  const [activeTicker, setActiveTicker] = useState<string>("");
  const [spinTrigger, setSpinTrigger] = useState(0);

  const [pendingWinner, setPendingWinner] = useState<Participant | null>(null);
  const [confettiActive, setConfettiActive] = useState(false);
  const [copiedSummary, setCopiedSummary] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Active pool after deduplication
  const pool = useMemo(() => {
    return settings.dedupeByUser
      ? dedupeParticipants(participants)
      : participants;
  }, [participants, settings.dedupeByUser]);

  const filteredList = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return pool;
    return pool.filter(
      (p) =>
        p.username.toLowerCase().includes(q) ||
        p.comment.toLowerCase().includes(q)
    );
  }, [pool, searchQuery]);

  const handleFetchFromLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!igUrl.trim()) {
      setNotice({
        type: "error",
        message: "Lütfen önce Instagram gönderi veya Reels linkini yapıştırın.",
      });
      return;
    }

    setIsFetching(true);
    setNotice(null);
    try {
      const res = await fetch("/api/fetch-comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: igUrl }),
      });
      const contentType = res.headers.get("content-type") || "";
      if (!contentType.includes("application/json")) {
        setNotice({
          type: "warn",
          message:
            "Doğrudan link servisi şu an yanıt vermiyor (status " +
            res.status +
            ").",
          hint: "Yorumları 'Yapıştır' veya 'CSV / JSON' sekmesinden hemen yükleyebilirsiniz.",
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
        message: "Geçerli bir yorum veya @kullanıcıadı bulunamadı.",
        hint: "Her satıra '@kullanici yorum' veya 'kullanici: yorum' yazarak yapıştırabilirsiniz.",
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
      message: `${parsed.length} yorum havuza ${
        mode === "replace" ? "yüklendi" : "eklendi"
      }.`,
    });
  };

  const handleFile = async (file: File) => {
    try {
      const text = await file.text();
      const lower = file.name.toLowerCase();
      let parsed: Participant[] = [];

      if (lower.endsWith(".json") || text.trim().startsWith("[") || text.trim().startsWith("{")) {
        parsed = parseJsonComments(text);
      } else {
        parsed = parseCsvComments(text);
      }

      if (parsed.length === 0) {
        setNotice({
          type: "error",
          message: "Dosyada uygun kullanıcı adı / yorum sütunu bulunamadı.",
          hint: "CSV için 'username,comment' başlıklarını veya JSON dizisini kullanın.",
        });
        return;
      }

      setParticipants(parsed);
      setWinners([]);
      setNotice({
        type: "success",
        message: `${file.name} dosyasından ${parsed.length} yorum yüklendi.`,
      });
    } catch {
      setNotice({
        type: "error",
        message: "Dosya okunamadı. Lütfen geçerli bir CSV veya JSON dosyası seçin.",
      });
    }
  };

  const handleLoadDemo = () => {
    const demo = getDemoParticipants();
    setParticipants(demo);
    setWinners([]);
    setNotice({
      type: "info",
      message: `${demo.length} örnek Game with Friends yorumu yüklendi.`,
    });
  };

  const handleRemoveParticipant = (id: string) => {
    setParticipants((prev) => prev.filter((p) => p.id !== id));
  };

  const handleClearAll = () => {
    setParticipants([]);
    setWinners([]);
    setPendingWinner(null);
    setActiveTicker("");
    setNotice({
      type: "info",
      message: "Katılımcı listesi temizlendi.",
    });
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
    if (settings.soundEnabled) {
      playWinSound();
    }
    window.setTimeout(() => setConfettiActive(false), 3800);
  };

  const handleConfirmWinner = (
    type: "asıl" | "yedek",
    liked: boolean,
    followed: boolean
  ) => {
    if (!pendingWinner) return;

    const record: WinnerRecord = {
      id: makeId(),
      participant: pendingWinner,
      type,
      drawnAt: new Date().toLocaleTimeString("tr-TR", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      }),
      likedVerified: liked,
      followVerified: followed,
    };

    setWinners((prev) => [record, ...prev]);

    if (settings.removeWinnerFromPool) {
      const winnerUser = pendingWinner.username.toLowerCase();
      setParticipants((prev) =>
        settings.dedupeByUser
          ? prev.filter((p) => p.username.toLowerCase() !== winnerUser)
          : prev.filter((p) => p.id !== pendingWinner.id)
      );
    }

    setPendingWinner(null);
  };

  const handleRejectAndRespin = (liked: boolean, followed: boolean) => {
    if (!pendingWinner) return;
    if (settings.soundEnabled) {
      playRejectSound();
    }

    const reasonParts: string[] = [];
    if (!liked) reasonParts.push("Beğeni yok");
    if (!followed) reasonParts.push("Takip yok");

    const record: WinnerRecord = {
      id: makeId(),
      participant: pendingWinner,
      type: drawType,
      drawnAt: new Date().toLocaleTimeString("tr-TR", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      }),
      likedVerified: liked,
      followVerified: followed,
      rejected: true,
      rejectionReason: reasonParts.join(", ") || "Şart eksik",
    };

    setWinners((prev) => [record, ...prev]);

    // Remove disqualified winner from pool so we don't spin onto them again
    const winnerUser = pendingWinner.username.toLowerCase();
    setParticipants((prev) =>
      settings.dedupeByUser
        ? prev.filter((p) => p.username.toLowerCase() !== winnerUser)
        : prev.filter((p) => p.id !== pendingWinner.id)
    );

    setPendingWinner(null);
    setConfettiActive(false);

    // Wait a tiny beat for modal close before spinning again
    window.setTimeout(() => {
      setSpinTrigger((n) => n + 1);
    }, 260);
  };

  const handleCopyWinners = async () => {
    const valid = winners.filter((w) => !w.rejected);
    if (valid.length === 0) return;
    const text = [
      `🎉 ${settings.title} (${settings.prize})`,
      ...valid.map(
        (w, i) =>
          `${i + 1}. [${w.type.toUpperCase()}] @${w.participant.username} — "${w.participant.comment}"`
      ),
    ].join("\n");

    await navigator.clipboard.writeText(text);
    setCopiedSummary(true);
    window.setTimeout(() => setCopiedSummary(false), 2000);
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
        {/* Top Bar */}
        <header className="topbar">
          <div className="topbar__brand">
            <GameLogo compact />
            <div className="topbar__meta">
              <p className="topbar__title">Instagram Çekiliş Çarkı</p>
              <span className="topbar__subtitle">
                <Users size={13} />
                {pool.length} geçerli katılımcı
              </span>
            </div>
          </div>

          <div className="topbar__actions">
            <button
              type="button"
              className="btn btn--secondary btn--icon"
              onClick={() =>
                setSettings((s) => ({ ...s, soundEnabled: !s.soundEnabled }))
              }
              title={settings.soundEnabled ? "Sesi Kapat" : "Sesi Aç"}
              aria-label={settings.soundEnabled ? "Sesi Kapat" : "Sesi Aç"}
            >
              {settings.soundEnabled ? (
                <Volume2 size={18} />
              ) : (
                <VolumeX size={18} />
              )}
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
                  Kayıt Modundan Çık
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

        {/* Main Workspace */}
        <main className="workspace-grid">
          {/* Sidebar Controls */}
          <aside className="sidebar" aria-label="Çekiliş ayarları ve yorum aktarımı">
            {/* Import Panel */}
            <section className="panel panel-section">
              <div className="section-header">
                <h2 className="section-title">
                  <MessageSquare size={17} color="#ff943d" />
                  Yorumları Getir
                </h2>
                <button
                  type="button"
                  className="btn btn--secondary btn--sm"
                  onClick={handleLoadDemo}
                >
                  <Sparkles size={13} />
                  Örnek Veri
                </button>
              </div>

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
                  CSV / JSON
                </button>
              </div>

              {importTab === "link" && (
                <form onSubmit={handleFetchFromLink}>
                  <div className="field">
                    <label className="label" htmlFor="ig-url-input">
                      Instagram Gönderi / Reels Linki
                    </label>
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
                        {isFetching ? "Çekiliyor…" : "Çek"}
                      </button>
                    </div>
                  </div>
                  <div className="notice notice--info">
                    <Info size={15} />
                    <span>
                      Vercel’de <code>IG_ACCESS_TOKEN</code> ve{" "}
                      <code>IG_USER_ID</code> tanımlıysa yorumları resmi Meta
                      Graph API üzerinden otomatik çeker.
                    </span>
                  </div>
                </form>
              )}

              {importTab === "paste" && (
                <div>
                  <div className="field">
                    <label className="label" htmlFor="paste-textarea">
                      Yorumları Yapıştır
                    </label>
                    <textarea
                      id="paste-textarea"
                      className="textarea"
                      placeholder={"@burak.okey katıldım, bol şans!\n@zeynep_games 101 için hazırız\nahmet: takip ve beğeni tamam"}
                      value={pasteText}
                      onChange={(e) => setPasteText(e.target.value)}
                    />
                  </div>
                  <div className="field-row">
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
                      Listeyi Güncelle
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
                    <Upload size={22} color="#ff943d" />
                    <span className="dropzone__title">
                      CSV veya JSON dosyasını bırakın ya da seçin
                    </span>
                    <span className="dropzone__sub">
                      ExportComments, IGExport veya özel JSON desteklenir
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
            </section>

            {/* Raffle Settings */}
            <section className="panel panel-section">
              <div className="section-header">
                <h2 className="section-title">
                  <Gift size={17} color="#e4b457" />
                  Çekiliş Ayarları
                </h2>
              </div>

              <div className="field">
                <label className="label" htmlFor="raffle-title-input">
                  Çekiliş Başlığı
                </label>
                <input
                  id="raffle-title-input"
                  type="text"
                  className="input"
                  value={settings.title}
                  onChange={(e) =>
                    setSettings((s) => ({ ...s, title: e.target.value }))
                  }
                />
              </div>

              <div className="field-row">
                <div className="field">
                  <label className="label" htmlFor="raffle-prize-input">
                    Ödül
                  </label>
                  <input
                    id="raffle-prize-input"
                    type="text"
                    className="input"
                    value={settings.prize}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, prize: e.target.value }))
                    }
                  />
                </div>
                <div className="field">
                  <label className="label" htmlFor="spin-duration-select">
                    Dönüş Süresi
                  </label>
                  <select
                    id="spin-duration-select"
                    className="select"
                    value={settings.spinDurationMs}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        spinDurationMs: Number(e.target.value),
                      }))
                    }
                  >
                    <option value={3500}>Hızlı (3.5 sn)</option>
                    <option value={5500}>Klasik (5.5 sn)</option>
                    <option value={8000}>Heyecanlı (8 sn)</option>
                  </select>
                </div>
              </div>

              <div style={{ marginTop: 6 }}>
                <div className="toggle-row">
                  <span>Kişi başı tek hak (tekilleştir)</span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={settings.dedupeByUser}
                    className={`toggle-switch ${
                      settings.dedupeByUser ? "toggle-switch--on" : ""
                    }`}
                    onClick={() =>
                      setSettings((s) => ({
                        ...s,
                        dedupeByUser: !s.dedupeByUser,
                      }))
                    }
                  />
                </div>
                <div className="toggle-row">
                  <span>Kazananı çarktan çıkar</span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={settings.removeWinnerFromPool}
                    className={`toggle-switch ${
                      settings.removeWinnerFromPool ? "toggle-switch--on" : ""
                    }`}
                    onClick={() =>
                      setSettings((s) => ({
                        ...s,
                        removeWinnerFromPool: !s.removeWinnerFromPool,
                      }))
                    }
                  />
                </div>
              </div>
            </section>

            {/* Participants List */}
            <section className="panel panel-section">
              <div className="section-header">
                <h2 className="section-title">
                  <Users size={17} color="#22c55e" />
                  Katılımcılar
                  <span className="count-tag">{pool.length}</span>
                </h2>
                {participants.length > 0 && (
                  <button
                    type="button"
                    className="btn btn--danger btn--sm"
                    onClick={handleClearAll}
                  >
                    <Trash2 size={13} />
                    Temizle
                  </button>
                )}
              </div>

              <div style={{ position: "relative" }}>
                <Search
                  size={15}
                  style={{
                    position: "absolute",
                    left: 11,
                    top: "50%",
                    transform: "translateY(-50%)",
                    color: "#94a3b8",
                    pointerEvents: "none",
                  }}
                />
                <input
                  type="text"
                  className="input"
                  style={{ paddingLeft: 34 }}
                  placeholder="Kullanıcı veya yorum ara…"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>

              <div className="participant-list">
                {filteredList.length === 0 ? (
                  <div className="empty-state">
                    Henüz katılımcı yok. Üstten yorum yükleyin.
                  </div>
                ) : (
                  filteredList.map((p) => (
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
                        title="Listeden çıkar"
                        aria-label={`@${p.username} kişisini çıkar`}
                      >
                        <X size={15} />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </section>

            {/* Winners History */}
            <section className="panel panel-section">
              <div className="section-header">
                <h2 className="section-title">
                  <Trophy size={17} color="#e4b457" />
                  Kazanan Geçmişi
                  {validWinners.length > 0 && (
                    <span className="count-tag">{validWinners.length}</span>
                  )}
                </h2>
                {winners.length > 0 && (
                  <div style={{ display: "flex", gap: 6 }}>
                    <button
                      type="button"
                      className="btn btn--secondary btn--sm"
                      onClick={handleCopyWinners}
                      title="Sonuçları Kopyala"
                    >
                      <Copy size={13} />
                      {copiedSummary ? "Kopyalandı" : "Kopyala"}
                    </button>
                    <button
                      type="button"
                      className="btn btn--secondary btn--icon"
                      style={{ padding: 6 }}
                      onClick={handleExportCsv}
                      title="CSV İndir"
                      aria-label="CSV İndir"
                    >
                      <Download size={14} />
                    </button>
                  </div>
                )}
              </div>

              {winners.length === 0 ? (
                <div className="empty-state">
                  Çarkı çevirdiğinizde kazananlar burada listelenir.
                </div>
              ) : (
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
                            ? " • Şartlar Tam"
                            : " • Manuel Kontrol"}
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
              )}
            </section>
          </aside>

          {/* Main Stage (Wheel Centerpiece) */}
          <section className="panel stage-card" aria-label="Çekiliş çarkı sahnesi">
            <div className="stage-header">
              <GameLogo />
              <h1 className="stage-heading">{settings.title}</h1>
              {settings.prize && (
                <div className="stage-prize">
                  <Gift size={15} />
                  Ödül: {settings.prize}
                </div>
              )}
              <div className="rules-strip">
                <span className="rule-chip">
                  <MessageSquare size={13} /> Yorum
                </span>
                <span className="rule-chip">
                  <Heart size={13} /> Beğeni
                </span>
                <span className="rule-chip">
                  <UserCheck size={13} /> Takip
                </span>
                <span className="rule-chip rule-chip--no-tag">
                  Etiket Şartı Yok
                </span>
              </div>
            </div>

            <div className="live-ticker" aria-live="polite">
              {isSpinning && activeTicker ? (
                <>
                  <span>Çark dönüyor:</span>
                  <strong>@{activeTicker}</strong>
                </>
              ) : pool.length > 0 ? (
                <>
                  <span>Havuzda</span>
                  <strong>{pool.length} kişi</strong>
                  <span>hazır — iyi şanslar!</span>
                </>
              ) : (
                <span>Başlamak için katılımcı yorumlarını ekleyin.</span>
              )}
            </div>

            <RaffleWheel
              participants={pool}
              spinDurationMs={settings.spinDurationMs}
              soundEnabled={settings.soundEnabled}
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
                {isSpinning ? "Dönüyor…" : "Asıl Kazananı Çek"}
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

            {/* Inline winners visible during Recording Mode */}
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

            {/* Official Game Banner */}
            {!recordingMode && (
              <a
                href={STEAM_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="stage-banner"
              >
                <img
                  src="/images/gwf-header.jpg"
                  alt="Game with Friends Steam kapak görseli"
                />
                <div className="stage-banner__text">
                  <span className="stage-banner__name">
                    Game with Friends — Beaf Studio
                  </span>
                  <span className="stage-banner__desc">
                    Okey, 101, bilardo, satranç ve tavla için Steam’de görüntüle
                  </span>
                </div>
                <ExternalLink
                  size={16}
                  style={{ marginLeft: "auto", color: "#94a3b8", flexShrink: 0 }}
                />
              </a>
            )}
          </section>
        </main>

        <footer className="footer">
          <div className="footer__left">
            <span className="version-badge" aria-label={`Versiyon ${packageJson.version}`}>
              v{packageJson.version}
            </span>
            <span>
              Çekiliş seçimleri tarayıcıda kriptografik rastgelelikle{" "}
              (<code>crypto.getRandomValues</code>) yapılır.
            </span>
          </div>
          <span>
            Tema:{" "}
            <a href={STEAM_URL} target="_blank" rel="noopener noreferrer">
              Game with Friends (Steam)
            </a>
          </span>
        </footer>
      </div>

      {pendingWinner && (
        <WinnerModal
          winner={pendingWinner}
          drawType={drawType}
          prize={settings.prize}
          onConfirm={handleConfirmWinner}
          onRejectAndRespin={handleRejectAndRespin}
          onClose={() => setPendingWinner(null)}
        />
      )}
    </div>
  );
}
