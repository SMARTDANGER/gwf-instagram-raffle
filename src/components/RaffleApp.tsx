"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ClipboardPaste,
  Copy,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Film,
  HelpCircle,
  Loader2,
  Minimize2,
  Play,
  RotateCcw,
  Settings,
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
import { HelpTip } from "@/components/HelpTip";
import { SettingsModal, type SettingsTab } from "@/components/SettingsModal";
import type {
  ConnectResult,
  IgConnection,
} from "@/components/InstagramConnect";
import {
  dedupeParticipants,
  extractInstagramShortcode,
  makeId,
  parseCsvComments,
  parseJsonComments,
} from "@/lib/commentParser";
import { isInstagramLink, parseSmartPaste } from "@/lib/instagramPaste";
import { playRejectSound, playWinSound } from "@/lib/sound";
import type {
  FetchCommentsResponse,
  Participant,
  WinnerRecord,
} from "@/types/raffle";
import packageJson from "../../package.json";

const HOST_HANDLE_KEY = "gwf-raffle-host-handle";
const TUTORIAL_SEEN_KEY = "gwf-raffle-tutorial-seen";
const IG_TOKEN_KEY = "gwf-raffle-ig-token";
const IG_USER_KEY = "gwf-raffle-ig-user";

interface NoticeState {
  type: "info" | "warn" | "success" | "error";
  message: string;
  hint?: string;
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
  const [settingsTab, setSettingsTab] = useState<SettingsTab | null>(null);

  const [showFileUpload, setShowFileUpload] = useState(false);
  const [hostHandle, setHostHandle] = useState("");
  const [igUrl, setIgUrl] = useState("");
  const [activePostUrl, setActivePostUrl] = useState("");
  const [pasteText, setPasteText] = useState("");
  const [isFetching, setIsFetching] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [postOpened, setPostOpened] = useState(false);
  const [notice, setNotice] = useState<NoticeState | null>(null);
  const [showPasteFallback, setShowPasteFallback] = useState(false);
  const [igConn, setIgConn] = useState<IgConnection>({
    serverConfigured: false,
    checked: false,
    localToken: "",
    connectedAs: "",
  });
  const isConnected = Boolean(igConn.localToken || igConn.serverConfigured);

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
        setIgConn((prev) => ({
          ...prev,
          serverConfigured: Boolean(data?.configured),
          checked: true,
        }));
      })
      .catch(() => {
        setIgConn((prev) => ({ ...prev, checked: true }));
      });
    try {
      const token = window.localStorage.getItem(IG_TOKEN_KEY) || "";
      const user = window.localStorage.getItem(IG_USER_KEY) || "";
      if (token) {
        setIgConn((prev) => ({ ...prev, localToken: token, connectedAs: user }));
      }
      const saved = window.localStorage.getItem(HOST_HANDLE_KEY);
      if (saved) setHostHandle(saved);
      // First visit: show the short "how to" guide once
      if (!window.localStorage.getItem(TUTORIAL_SEEN_KEY)) {
        setShowTutorial(true);
        window.localStorage.setItem(TUTORIAL_SEEN_KEY, "1");
      }
    } catch {
      /* storage unavailable */
    }
  }, []);

  /** Tests a token (empty = the server's token) and saves it if it works. */
  const connectInstagram = async (token: string): Promise<ConnectResult> => {
    try {
      const res = await fetch("/api/fetch-comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ test: true, token: token || undefined }),
      });
      const data = (await res.json()) as FetchCommentsResponse;
      if (!data.ok) {
        return { ok: false, message: data.message, hint: data.hint };
      }
      const user = data.ownerUsername || "";
      try {
        if (token) window.localStorage.setItem(IG_TOKEN_KEY, token);
        window.localStorage.setItem(IG_USER_KEY, user);
      } catch {
        /* storage unavailable */
      }
      setIgConn((prev) => ({
        ...prev,
        localToken: token || prev.localToken,
        connectedAs: user,
      }));
      if (user && !hostHandle) updateHostHandle(user);
      return {
        ok: true,
        message: `Bağlantı başarılı: @${user}`,
        hint: "Pencereyi kapat, gönderi linkini yapıştır ve ‘Tüm Yorumları Çek’e bas.",
      };
    } catch {
      return {
        ok: false,
        message: "Sunucuya ulaşılamadı.",
        hint: "İnternet bağlantını kontrol edip tekrar dene.",
      };
    }
  };

  const disconnectInstagram = () => {
    try {
      window.localStorage.removeItem(IG_TOKEN_KEY);
      window.localStorage.removeItem(IG_USER_KEY);
    } catch {
      /* storage unavailable */
    }
    setIgConn((prev) => ({ ...prev, localToken: "", connectedAs: "" }));
  };

  const updateHostHandle = (value: string) => {
    const clean = value.trim().replace(/^@+/, "").toLowerCase();
    setHostHandle(clean);
    try {
      window.localStorage.setItem(HOST_HANDLE_KEY, clean);
    } catch {
      /* storage unavailable */
    }
  };

  const pool = useMemo(() => {
    const host = hostHandle.toLowerCase();
    const withoutHost = host
      ? participants.filter((p) => p.username.toLowerCase() !== host)
      : participants;
    return dedupeByUser ? dedupeParticipants(withoutHost) : withoutHost;
  }, [participants, dedupeByUser, hostHandle]);

  const currentStep: 1 | 2 | 3 | 4 = pendingWinner
    ? 4
    : pool.length === 0
    ? 1
    : winners.length === 0
    ? 2
    : 3;

  const linkIsValid = Boolean(extractInstagramShortcode(igUrl));

  const handleOpenPost = () => {
    const url = igUrl.trim();
    if (!linkIsValid) {
      setNotice({
        type: "error",
        message: "Bu bir Instagram gönderi linki değil.",
        hint: "Örnek: https://www.instagram.com/p/ABC123/ — Instagram'da gönderinin altındaki ‘Paylaş → Linki kopyala’ ile alabilirsin.",
      });
      return;
    }
    setActivePostUrl(url);
    setPostOpened(true);
    setNotice(null);
    window.open(url, "_blank", "noopener,noreferrer");
  };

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
        body: JSON.stringify({
          url: cleanedUrl,
          token: igConn.localToken || undefined,
        }),
      });

      const contentType = res.headers.get("content-type") || "";
      if (!contentType.includes("application/json")) {
        setNotice({
          type: "warn",
          message: `API yanıt vermedi (${res.status}).`,
          hint: "Biraz sonra tekrar dene.",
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
      } else if (data.ok) {
        setNotice({
          type: "warn",
          message: "Bu gönderide henüz yorum yok.",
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

  const importText = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) {
      setNotice({
        type: "error",
        message: "Kutu boş. Önce Instagram'dan kopyaladığın metni yapıştır.",
      });
      return;
    }

    // Someone pasted only the link into the big box
    if (isInstagramLink(trimmed) && trimmed.split(/\s+/).length === 1) {
      setIgUrl(trimmed);
      setPasteText("");
      setNotice({
        type: "info",
        message: "Bu bir link. Linki yukarıdaki kutuya taşıdım.",
        hint: "Şimdi ‘Gönderiyi Aç’a bas, açılan sayfadaki her şeyi kopyalayıp bu kutuya yapıştır.",
      });
      return;
    }

    const result = parseSmartPaste(trimmed);
    if (result.participants.length === 0) {
      setNotice({
        type: "error",
        message: "Metinde yorum yapan kimse bulunamadı.",
        hint: "Instagram'da gönderiyi bilgisayarda açıp Ctrl+A, Ctrl+C yaptığından ve yorumların sayfada göründüğünden emin ol. Ya da her satıra bir @kullanıcı yaz.",
      });
      return;
    }

    setParticipants(result.participants);
    setWinners([]);
    setPasteText("");
    const unique = dedupeParticipants(result.participants).length;
    setNotice({
      type: "success",
      message: `${unique} kişi bulundu ve çarka eklendi.`,
      hint:
        result.mode === "instagram"
          ? `Instagram sayfası tanındı; menü, açıklama ve yorumlarda etiketlenen kişiler sayılmadı.${
              result.detectedOwner
                ? ` Gönderi sahibi @${result.detectedOwner} çekilişe dahil edilmedi.`
                : ""
            } Aşağıdaki listeyi bir kontrol et.`
          : "Aşağıdaki listeyi kontrol et; yanlış biri varsa ✕ ile çıkar.",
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
              title="Kayıt Modu: soldaki paneli gizler, ekranda sadece çark kalır. Ekran kaydı / canlı yayın için."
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

            <button
              type="button"
              className="btn btn--secondary btn--icon"
              onClick={() => setSettingsTab("raffle")}
              title="Ayarlar"
              aria-label="Ayarlar"
            >
              <Settings size={18} />
            </button>
          </div>
        </header>

        {!recordingMode && (
          <nav className="stepper" aria-label="Çekiliş adımları">
            {[
              { n: 1, t: "Yorumları çek", d: "Linki yapıştır, butona bas" },
              { n: 2, t: "Listeyi kontrol et", d: "Yanlış varsa çıkar" },
              { n: 3, t: "Kazananı çek", d: "Çark dönsün" },
              { n: 4, t: "Şartları onayla", d: "Beğeni + takip kontrolü" },
            ].map((step) => (
              <div
                key={step.n}
                className={`stepper__item ${
                  currentStep === step.n ? "stepper__item--active" : ""
                } ${currentStep > step.n ? "stepper__item--done" : ""}`}
                aria-current={currentStep === step.n ? "step" : undefined}
              >
                <span className="stepper__num">
                  {currentStep > step.n ? "✓" : step.n}
                </span>
                <span className="stepper__text">
                  <strong>{step.t}</strong>
                  <span>{step.d}</span>
                </span>
              </div>
            ))}
          </nav>
        )}

        {/* Simple 2-column layout: Step 1 (Input) -> Step 2 (Wheel) */}
        <main className="workspace-grid">
          <aside className="sidebar" aria-label="Adım 1: Yorumları yükle">
            <section className="panel panel-section">
              <div className="step-head">
                <span className="step-num">1</span>
                <h2 className="section-title">Yorumları Çek</h2>
                <span className="count-tag">{pool.length} kişi</span>
              </div>

              {isConnected ? (
                <div className="conn-line">
                  <CheckCircle2 size={14} />
                  <span>
                    Instagram bağlı
                    {igConn.connectedAs ? (
                      <>
                        : <strong>@{igConn.connectedAs}</strong>
                      </>
                    ) : null}
                  </span>
                  <button
                    type="button"
                    className="link-btn"
                    onClick={() => setSettingsTab("api")}
                  >
                    <Settings size={12} /> Yönet
                  </button>
                </div>
              ) : (
                <div className="connect-card">
                  <strong>
                    Tüm yorumları tek tıkla çekmek için Instagram hesabını bağla
                  </strong>
                  <span>
                    Bir kerelik kurulum, yaklaşık 5 dakika, ücretsiz. Sonra sadece
                    linki yapıştırıp butona basarsın; binlerce yorum olsa bile
                    hepsi gelir.
                  </span>
                  <button
                    type="button"
                    className="btn btn--primary"
                    onClick={() => setSettingsTab("api")}
                  >
                    <Settings size={15} />
                    Hesabımı Bağla (adım adım)
                  </button>
                </div>
              )}

              {isConnected && (
                <>
                  <label className="flow-label" htmlFor="ig-url-input">
                    Gönderi linkini yapıştır
                    <HelpTip title="Link nereden alınır?">
                      Instagram&apos;da gönderinin altındaki{" "}
                      <strong>Paylaş</strong> (kâğıt uçak) simgesine bas →{" "}
                      <strong>Linki kopyala</strong>. Sonra buraya tıklayıp{" "}
                      <kbd>Ctrl+V</kbd> yap. Sadece bağlı hesabın kendi
                      gönderileri çekilebilir.
                    </HelpTip>
                  </label>
                  <form className="input-with-btn" onSubmit={handleFetchFromLink}>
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
                      disabled={isFetching || !igUrl.trim()}
                    >
                      {isFetching ? (
                        <>
                          <Loader2 size={13} className="spin" /> Çekiliyor
                        </>
                      ) : (
                        "Tüm Yorumları Çek"
                      )}
                    </button>
                  </form>
                </>
              )}

              <button
                type="button"
                className="link-btn small-note"
                onClick={() => setShowPasteFallback((v) => !v)}
              >
                <ClipboardPaste size={12} />
                {showPasteFallback
                  ? "Yapıştırma bölümünü gizle"
                  : isConnected
                  ? "Elinde hazır liste mi var? Yapıştır"
                  : "Bağlamadan devam et: kopyala-yapıştır (bazı yorumlar eksik kalabilir)"}
              </button>

              {showPasteFallback && (
                <div className="fallback-box">
                  {!isConnected && (
                    <>
                      <p className="small-note" style={{ marginTop: 0 }}>
                        Instagram yorumları sayfada parça parça yüklediği için bu
                        yolda sadece <strong>ekranda görünen</strong> yorumlar
                        alınır. Az yorumlu gönderiler için uygundur.
                      </p>
                      <label className="flow-label" htmlFor="ig-url-input">
                        <span className="flow-label__letter">A</span>
                        Gönderi linkini yapıştır, gönderiyi aç
                      </label>
                      <form
                        className="input-with-btn"
                        onSubmit={(e) => {
                          e.preventDefault();
                          handleOpenPost();
                        }}
                      >
                        <input
                          id="ig-url-input"
                          type="url"
                          className="input"
                          placeholder="https://www.instagram.com/p/..."
                          value={igUrl}
                          onChange={(e) => {
                            setIgUrl(e.target.value);
                            setPostOpened(false);
                          }}
                        />
                        <button
                          type="submit"
                          className="btn btn--secondary btn--sm"
                          disabled={!igUrl.trim()}
                        >
                          Aç <ExternalLink size={13} />
                        </button>
                      </form>
                      <ol
                        className={`howto-steps ${
                          postOpened ? "howto-steps--active" : ""
                        }`}
                      >
                        <li>
                          Açılan sayfada yorumları sonuna kadar kaydır, varsa{" "}
                          <strong>⊕</strong>&apos;ya basarak hepsini yükle.
                        </li>
                        <li>
                          Boş bir yere tıkla, <kbd>Ctrl</kbd>+<kbd>A</kbd> sonra{" "}
                          <kbd>Ctrl</kbd>+<kbd>C</kbd> (Mac: <kbd>⌘</kbd>).
                        </li>
                        <li>
                          Buraya dön, aşağıdaki kutuya <kbd>Ctrl</kbd>+
                          <kbd>V</kbd>.
                        </li>
                      </ol>
                    </>
                  )}
                  <label className="flow-label" htmlFor="paste-textarea">
                    {!isConnected && <span className="flow-label__letter">B</span>}
                    Buraya yapıştır
                    <HelpTip title="Ne yapıştırılır?">
                      Instagram sayfasının tamamını yapıştırabilirsin; menüler,
                      tarihler, &quot;Yanıtla&quot; yazıları ve yorumlarda
                      etiketlenen arkadaşlar otomatik ayıklanır. Ya da her satıra
                      bir <code>@kullanıcı</code> yaz.
                    </HelpTip>
                  </label>
                  <textarea
                    id="paste-textarea"
                    className="textarea"
                    placeholder={
                      "Buraya tıkla ve Ctrl+V yap.\n\nYa da her satıra bir kişi yaz:\n@kullanici1\n@kullanici2"
                    }
                    value={pasteText}
                    onChange={(e) => setPasteText(e.target.value)}
                    onPaste={(e) => {
                      const text = e.clipboardData.getData("text");
                      if (
                        text &&
                        (text.split(/\r?\n/).length > 2 ||
                          isInstagramLink(text.trim()))
                      ) {
                        e.preventDefault();
                        importText(text);
                      }
                    }}
                  />
                  {pasteText.trim() && (
                    <button
                      type="button"
                      className="btn btn--felt btn--sm"
                      style={{ width: "100%", marginTop: 8 }}
                      onClick={() => importText(pasteText)}
                    >
                      Listeyi Çarka Ekle
                    </button>
                  )}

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

              {/* Secondary: file upload */}
              <button
                type="button"
                className="link-btn small-note"
                onClick={() => setShowFileUpload((v) => !v)}
              >
                <FileSpreadsheet size={12} />
                {showFileUpload
                  ? "Dosya yüklemeyi gizle"
                  : "Elinde CSV / JSON dosyası mı var? Dosyadan yükle"}
              </button>

              {showFileUpload && (
                <div style={{ marginTop: 8 }}>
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
                      Yorum dışa aktarma sitelerinden indirdiğin dosya
                    </span>
                  </div>
                </div>
              )}
            </section>

            {/* Participant list only shown when non-empty */}
            {pool.length > 0 && (
              <section className="panel panel-section">
                <div className="section-header">
                  <div className="step-head" style={{ marginBottom: 0 }}>
                    <span className="step-num">2</span>
                    <h2 className="section-title">
                      <Users size={16} color="#22c55e" />
                      Listeyi Kontrol Et ({pool.length})
                    </h2>
                  </div>
                  <button
                    type="button"
                    className="btn btn--danger btn--sm"
                    onClick={handleClearAll}
                  >
                    <Trash2 size={13} />
                    Temizle
                  </button>
                </div>

                <p className="small-note" style={{ marginTop: 0 }}>
                  Yanlış eklenen biri (ör. kendi hesabın) varsa yanındaki{" "}
                  <strong>✕</strong> ile çıkar. Hazırsan sağdaki{" "}
                  <strong>Kazananı Çek</strong>&apos;e bas.
                </p>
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

            {!recordingMode && (
              <p className="stage-hint">
                {pool.length === 0
                  ? "👈 Çark boş. Önce soldaki 1. adımdan katılımcıları ekle."
                  : winners.length === 0
                  ? `${pool.length} kişi hazır. “Kazananı Çek”e bas; kazanan tamamen rastgele seçilir.`
                  : "Gerekirse “Yedek Çek” ile yedek kazanan belirle. Sonuçlar solda listelenir."}
              </p>
            )}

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
          postUrl={activePostUrl || (linkIsValid ? igUrl.trim() : undefined)}
          onConfirm={handleConfirmWinner}
          onRejectAndRespin={handleRejectAndRespin}
          onClose={() => setPendingWinner(null)}
        />
      )}

      {showTutorial && (
        <TutorialModal
          onClose={() => setShowTutorial(false)}
          onGoToPaste={() => {
            setShowTutorial(false);
            document.getElementById("ig-url-input")?.focus();
          }}
          onOpenApiSettings={() => {
            setShowTutorial(false);
            setSettingsTab("api");
          }}
        />
      )}

      {settingsTab && (
        <SettingsModal
          initialTab={settingsTab}
          onClose={() => setSettingsTab(null)}
          prize={prize}
          onPrizeChange={setPrize}
          spinDurationMs={spinDurationMs}
          onSpinDurationChange={setSpinDurationMs}
          dedupeByUser={dedupeByUser}
          onDedupeChange={setDedupeByUser}
          removeWinnerFromPool={removeWinnerFromPool}
          onRemoveWinnerChange={setRemoveWinnerFromPool}
          soundEnabled={soundEnabled}
          onSoundChange={setSoundEnabled}
          hostHandle={hostHandle}
          onHostHandleChange={updateHostHandle}
          connection={igConn}
          onConnect={connectInstagram}
          onDisconnect={disconnectInstagram}
        />
      )}
    </div>
  );
}
