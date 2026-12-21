"use client";

import React from "react";
import {
  ArrowRight,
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
              Ücretsiz. İlk seferde 5 dakikalık bağlantı, sonra her çekiliş 1 dakika.
            </p>
          </div>
        </div>

        <div className="tutorial-body">
          <div className="flow-diagram" aria-label="Kısa özet">
            <div className="flow-box">
              <span className="flow-box__num">0</span>
              <strong>Hesabı bağla</strong>
              <span>Bir kez, 5 dk</span>
            </div>
            <ArrowRight className="flow-arrow" size={20} />
            <div className="flow-box">
              <span className="flow-box__num">1</span>
              <strong>Linki yapıştır</strong>
              <span>Tüm Yorumları Çek</span>
            </div>
            <ArrowRight className="flow-arrow" size={20} />
            <div className="flow-box">
              <span className="flow-box__num">2</span>
              <strong>Çarkı çevir</strong>
              <span>Rastgele kazanan</span>
            </div>
            <ArrowRight className="flow-arrow" size={20} />
            <div className="flow-box flow-box--accent">
              <span className="flow-box__num">3</span>
              <strong>Kazananı kontrol et</strong>
              <span>Beğeni + takip</span>
            </div>
          </div>

          <div className="guide-steps">
            <div className="guide-step">
              <span className="guide-badge">
                <Settings size={12} />
              </span>
              <div className="guide-text">
                <strong>0. Instagram hesabını bağla (sadece ilk sefer).</strong>{" "}
                Sağ üstteki <strong>⚙ Ayarlar → Instagram Bağlantısı</strong>
                &apos;nda 4 adım var: hesabı Profesyonel yap, Meta&apos;da
                ücretsiz uygulama aç, token al, buraya yapıştır. Her adımın
                yanındaki <strong>?</strong> ekranda neye basacağını anlatır.
              </div>
            </div>

            <div className="guide-step">
              <span className="guide-badge">
                <Link2 size={12} />
              </span>
              <div className="guide-text">
                <strong>1. Linki yapıştır, yorumları çek.</strong> Instagram&apos;da
                gönderinin altındaki <em>Paylaş → Linki kopyala</em>. Sitede
                kutuya yapıştır, <strong>Tüm Yorumları Çek</strong>&apos;e bas.
                Binlerce yorum olsa da hepsi gelir; aynı kişinin birden çok
                yorumu tek hak sayılır, senin yorumların sayılmaz.
              </div>
            </div>

            <div className="guide-step">
              <span className="guide-badge">
                <Play size={12} />
              </span>
              <div className="guide-text">
                <strong>2. Kazananı çek.</strong> Kazanan, çark dönmeye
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
                <strong>3. Beğeni ve takibi kontrol et.</strong> Kazanan
                penceresinde <strong>Profili Aç</strong> ile seni takip ediyor
                mu, <strong>Gönderiyi Aç</strong> ile beğenmiş mi bak. Tamamsa{" "}
                <strong>Onayla</strong>; değilse{" "}
                <strong>Şart Eksik → Yeniden Çevir</strong>. Sadece kazananı
                kontrol edersin, herkesi değil.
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
                Hesabı bağlamadan da kopyala-yapıştır ile kullanabilirsin
                (ana ekranda &quot;Bağlamadan devam et&quot;), ama Instagram
                yorumları parça parça yüklediği için bazıları eksik kalabilir.
              </span>
            </div>
          </div>

          <div className="tutorial-cta">
            <button
              type="button"
              className="btn btn--secondary"
              onClick={onGoToPaste}
            >
              Kapat
            </button>
            <button
              type="button"
              className="btn btn--primary"
              onClick={onOpenApiSettings}
            >
              <Settings size={16} />
              Hesabımı Bağla
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
