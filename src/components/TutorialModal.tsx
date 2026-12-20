"use client";

import React, { useState } from "react";
import {
  ArrowDown,
  ArrowRight,
  Check,
  ClipboardPaste,
  Copy,
  ExternalLink,
  HelpCircle,
  KeyRound,
  Link2,
  MousePointerClick,
  Play,
  Settings,
  X,
} from "lucide-react";

interface TutorialModalProps {
  onClose: () => void;
  onSelectTab: (tab: "link" | "paste" | "file") => void;
  onOpenApiSettings: () => void;
}

type GuideMode = "easy" | "api";

const CONSOLE_SNIPPET = `// 1) Gönderiyi bilgisayarda aç, tüm yorumların görünmesi için aşağı kaydır
// 2) F12 > Console aç, bunu yapıştır ve Enter'a bas:
copy([...document.querySelectorAll('a[href^="/"][role="link"]')]
  .map(a => a.textContent?.trim())
  .filter(t => t && /^[a-zA-Z0-9._]{2,30}$/.test(t))
  .filter((v, i, s) => s.indexOf(v) === i)
  .map(u => '@' + u)
  .join('\\n'));`;

export function TutorialModal({
  onClose,
  onSelectTab,
  onOpenApiSettings,
}: TutorialModalProps) {
  const [mode, setMode] = useState<GuideMode>("easy");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const copyText = async (key: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1800);
  };

  return (
    <div
      className="modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tutorial-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-card tutorial-modal">
        <button
          type="button"
          className="modal-close"
          onClick={onClose}
          aria-label="Kapat"
        >
          <X size={18} />
        </button>

        <div className="tutorial-head">
          <HelpCircle size={22} color="#ff943d" />
          <div>
            <h2 id="tutorial-modal-title" className="tutorial-title">
              Nasıl Kullanılır?
            </h2>
            <p className="tutorial-sub">
              Instagram linkinden veya kopyala-yapıştırla yorumları çarka ekle.
            </p>
          </div>
        </div>

        <div className="tutorial-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={mode === "easy"}
            className={`tab-btn ${mode === "easy" ? "tab-btn--active" : ""}`}
            onClick={() => setMode("easy")}
          >
            <ClipboardPaste size={14} />
            En Kolay Yol (API Yok)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "api"}
            className={`tab-btn ${mode === "api" ? "tab-btn--active" : ""}`}
            onClick={() => setMode("api")}
          >
            <KeyRound size={14} />
            Sadece Linkle (1 Kez Kurulum)
          </button>
        </div>

        {mode === "easy" ? (
          <div className="tutorial-body">
            {/* Visual Arrow Flow */}
            <div className="flow-diagram" aria-label="Adım adım akış">
              <div className="flow-box">
                <span className="flow-box__num">1</span>
                <strong>Instagram Gönderi</strong>
                <span>Yorumları aç</span>
              </div>
              <ArrowRight className="flow-arrow" size={20} />
              <div className="flow-box">
                <span className="flow-box__num">2</span>
                <strong>Kopyala</strong>
                <span>Yorumları veya Export CSV</span>
              </div>
              <ArrowRight className="flow-arrow" size={20} />
              <div className="flow-box flow-box--accent">
                <span className="flow-box__num">3</span>
                <strong>Yapıştır Sekmesi</strong>
                <span>Buraya yapıştır → Çevir</span>
              </div>
            </div>

            <div className="guide-steps">
              <div className="guide-step">
                <span className="guide-badge">Adım 1</span>
                <div className="guide-text">
                  <strong>Instagram’da gönderiyi aç</strong> ve tüm yorumlar
                  görünene kadar yorumları aşağı kaydır.
                </div>
              </div>

              <div className="guide-step">
                <span className="guide-badge">Adım 2</span>
                <div className="guide-text">
                  <strong>Yorumları kopyala</strong> (seçip{" "}
                  <kbd>Ctrl+C</kbd> yapabilir veya aşağıdaki kısa kodu F12 →
                  Console’a yapıştırıp tek tıkla kopyalayabilirsin).
                  <div className="code-copy-box">
                    <pre>{CONSOLE_SNIPPET}</pre>
                    <button
                      type="button"
                      className="btn btn--secondary btn--sm code-copy-btn"
                      onClick={() => copyText("snippet", CONSOLE_SNIPPET)}
                    >
                      {copiedKey === "snippet" ? (
                        <>
                          <Check size={13} /> Kopyalandı
                        </>
                      ) : (
                        <>
                          <Copy size={13} /> Kodu Kopyala
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>

              <div className="guide-step">
                <span className="guide-badge">Adım 3</span>
                <div className="guide-text">
                  Sol paneldeki <strong>Yapıştır</strong> sekmesine geç →{" "}
                  <kbd>Ctrl+V</kbd> yap →{" "}
                  <strong>“Listeyi Değiştir”</strong> butonuna bas.
                </div>
              </div>

              <div className="guide-step">
                <span className="guide-badge">Adım 4</span>
                <div className="guide-text">
                  <strong>Kayıt Modu</strong>’nu aç →{" "}
                  <strong>“Kazananı Çek”</strong>e bas. Çıkan kişide{" "}
                  <em>Beğeni</em> ve <em>Takip</em> onayını tek tıkla işaretle.
                </div>
              </div>
            </div>

            <div className="tutorial-cta">
              <button
                type="button"
                className="btn btn--felt"
                onClick={() => {
                  onSelectTab("paste");
                  onClose();
                }}
              >
                <ClipboardPaste size={16} />
                Yapıştır Sekmesine Git
              </button>
            </div>
          </div>
        ) : (
          <div className="tutorial-body">
            <div className="notice notice--info" style={{ marginTop: 0 }}>
              <Link2 size={15} />
              <span>
                Sadece linki yapıştırıp yorumları otomatik çekmek için{" "}
                <strong>bir kez</strong> Meta&apos;nın ücretsiz resmi API&apos;sini
                bağlaman gerekir. Adım adım kurulum ve her adımın{" "}
                <strong>?</strong> açıklaması <strong>Ayarlar</strong> içinde.
              </span>
            </div>

            <div className="guide-steps">
              <div className="guide-step">
                <span className="guide-badge">Not</span>
                <div className="guide-text">
                  Token gibi gizli bilgiler ekranda gösterilmez; Vercel&apos;de
                  saklanır. Beğenen ve takip eden listesi resmi API&apos;de hiç
                  olmadığı için bu iki şart her durumda kazanan penceresinde
                  elle onaylanır.
                </div>
              </div>
            </div>

            <div className="tutorial-cta">
              <button
                type="button"
                className="btn btn--primary"
                onClick={onOpenApiSettings}
              >
                <Settings size={16} />
                Ayarlar → Instagram API&apos;yi Aç
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
