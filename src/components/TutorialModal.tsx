"use client";

import React from "react";
import {
  ArrowRight,
  ClipboardPaste,
  Copy,
  ExternalLink,
  Film,
  HelpCircle,
  Link2,
  Play,
  Settings,
  ShieldCheck,
  UserCheck,
  X,
} from "lucide-react";

interface TutorialModalProps {
  onClose: () => void;
  onGoToPaste: () => void;
  onOpenApiSettings: () => void;
}

export function TutorialModal({
  onClose,
  onGoToPaste,
  onOpenApiSettings,
}: TutorialModalProps) {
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
              Ücretsiz, kurulum yok. Bilgisayardan 1 dakikada çekiliş.
            </p>
          </div>
        </div>

        <div className="tutorial-body">
          <div className="flow-diagram" aria-label="Kısa özet">
            <div className="flow-box">
              <span className="flow-box__num">1</span>
              <strong>Linki yapıştır</strong>
              <span>Gönderiyi Aç&apos;a bas</span>
            </div>
            <ArrowRight className="flow-arrow" size={20} />
            <div className="flow-box">
              <span className="flow-box__num">2</span>
              <strong>Hepsini kopyala</strong>
              <span>Ctrl+A → Ctrl+C</span>
            </div>
            <ArrowRight className="flow-arrow" size={20} />
            <div className="flow-box">
              <span className="flow-box__num">3</span>
              <strong>Buraya yapıştır</strong>
              <span>Ctrl+V</span>
            </div>
            <ArrowRight className="flow-arrow" size={20} />
            <div className="flow-box flow-box--accent">
              <span className="flow-box__num">4</span>
              <strong>Çarkı çevir</strong>
              <span>Kazananı onayla</span>
            </div>
          </div>

          <div className="guide-steps">
            <div className="guide-step">
              <span className="guide-badge">
                <Link2 size={12} />
              </span>
              <div className="guide-text">
                <strong>1. Linki yapıştır.</strong> Instagram&apos;da gönderinin
                altındaki <em>Paylaş → Linki kopyala</em>&apos;ya bas. Sitede{" "}
                <strong>A</strong> kutusuna yapıştır ve{" "}
                <strong>Gönderiyi Aç</strong>&apos;a bas. Gönderi yeni sekmede
                açılır.
              </div>
            </div>

            <div className="guide-step">
              <span className="guide-badge">
                <Copy size={12} />
              </span>
              <div className="guide-text">
                <strong>2. Sayfadaki her şeyi kopyala.</strong> Açılan
                sekmede yorumların hepsi görünene kadar kaydır (varsa{" "}
                <strong>⊕</strong>&apos;ya bas). Boş bir yere tıkla,{" "}
                <kbd>Ctrl</kbd>+<kbd>A</kbd> sonra <kbd>Ctrl</kbd>+<kbd>C</kbd>{" "}
                (Mac: <kbd>⌘</kbd>+<kbd>A</kbd>, <kbd>⌘</kbd>+<kbd>C</kbd>).
                Neyi seçtiğine dikkat etmene gerek yok.
              </div>
            </div>

            <div className="guide-step">
              <span className="guide-badge">
                <ClipboardPaste size={12} />
              </span>
              <div className="guide-text">
                <strong>3. Buraya yapıştır.</strong> Bu sekmeye dön,{" "}
                <strong>B</strong> kutusuna tıkla ve <kbd>Ctrl</kbd>+
                <kbd>V</kbd> yap. Site menüleri, tarihleri ve yorumlarda
                etiketlenen arkadaşları ayıklar; sadece{" "}
                <strong>yorum yapanlar</strong> listeye girer. Listeye bir göz
                at, yanlış biri varsa ✕ ile çıkar.
              </div>
            </div>

            <div className="guide-step">
              <span className="guide-badge">
                <Play size={12} />
              </span>
              <div className="guide-text">
                <strong>4. Kazananı çek.</strong> Kazanan, çark dönmeye
                başlamadan önce tamamen rastgele seçilir. İstersen önce üstteki{" "}
                <Film size={12} style={{ verticalAlign: -1 }} />{" "}
                <strong>Kayıt Modu</strong>&apos;nu aç: yan panel gizlenir,
                ekran kaydı için sadece çark kalır.
              </div>
            </div>

            <div className="guide-step">
              <span className="guide-badge">
                <UserCheck size={12} />
              </span>
              <div className="guide-text">
                <strong>5. Şartları onayla.</strong> Kazanan penceresinde{" "}
                <strong>Profili Aç</strong> ile seni takip ediyor mu,{" "}
                <strong>Gönderiyi Aç</strong> ile beğenmiş mi bak. İkisi de
                tamamsa <strong>Onayla</strong>; değilse{" "}
                <strong>Şart Eksik → Yeniden Çevir</strong> ile yeni kazanan
                çek.
              </div>
            </div>
          </div>

          <div className="notice notice--info" style={{ marginTop: 0 }}>
            <ShieldCheck size={15} />
            <div>
              <span>
                <strong>Beğeni ve takip neden elle kontrol ediliyor?</strong>{" "}
                Instagram bu listeleri hiçbir siteye vermez (resmi API&apos;de
                de yok). Para isteyen siteler bunu Instagram&apos;ın kurallarına
                aykırı yollarla toplar.
              </span>
              <span className="notice__hint">
                Linki yapıştırınca yorumların kopyalamadan, otomatik gelmesini
                istersen bir kerelik ücretsiz kurulum gerekir:{" "}
                <button
                  type="button"
                  className="link-btn"
                  onClick={onOpenApiSettings}
                >
                  <Settings size={12} /> Ayarlar → Instagram API
                </button>
              </span>
            </div>
          </div>

          <div className="tutorial-cta">
            <button
              type="button"
              className="btn btn--primary"
              onClick={onGoToPaste}
            >
              <ExternalLink size={16} />
              Anladım, başlayalım
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
