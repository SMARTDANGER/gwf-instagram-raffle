"use client";

import React, { useEffect, useState } from "react";
import {
  Check,
  Copy,
  ExternalLink,
  KeyRound,
  RefreshCw,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { HelpTip } from "@/components/HelpTip";

export type SettingsTab = "raffle" | "api";

export interface ApiStatus {
  configured: boolean;
  checked: boolean;
}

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

  apiStatus: ApiStatus;
  onRecheckApi: () => void;
}

const ID_QUERY = "me/accounts?fields=name,instagram_business_account";
const PERMISSIONS =
  "instagram_basic, instagram_manage_comments, pages_show_list, pages_read_engagement";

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
  apiStatus,
  onRecheckApi,
}: SettingsModalProps) {
  const [tab, setTab] = useState<SettingsTab>(initialTab);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      /* clipboard blocked: ignore */
    }
  };

  const CopyBtn = ({ k, text }: { k: string; text: string }) => (
    <button
      type="button"
      className="mini-copy"
      onClick={() => copyText(k, text)}
      aria-label="Kopyala"
    >
      {copiedKey === k ? <Check size={12} /> : <Copy size={12} />}
    </button>
  );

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
            Instagram API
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
          <div className="settings-body">
            {/* Current status */}
            <div className="api-caps" style={{ marginTop: 0 }}>
              <div className="api-cap">
                <span className="label--help">
                  Yorumlar (linkle otomatik)
                  <HelpTip title="Yorumları linkle çekme">
                    Vercel&apos;de <code>IG_ACCESS_TOKEN</code> ve{" "}
                    <code>IG_USER_ID</code> tanımlıysa, Link sekmesine gönderi
                    linkini yapıştırınca yorumlar Meta&apos;nın resmi
                    API&apos;sinden otomatik gelir. Tanımlı değilse yorumları{" "}
                    <strong>Yapıştır</strong> sekmesiyle eklersin.
                  </HelpTip>
                </span>
                <span
                  className={`api-pill ${
                    apiStatus.configured ? "api-pill--ok" : "api-pill--off"
                  }`}
                >
                  {!apiStatus.checked
                    ? "..."
                    : apiStatus.configured
                    ? "API Bağlı"
                    : "Kurulmadı"}
                </span>
              </div>
              <div className="api-cap">
                <span className="label--help">
                  Beğenenler listesi
                  <HelpTip title="Neden manuel?">
                    Meta&apos;nın resmi API&apos;si gizlilik gereği bir
                    gönderiyi kimlerin beğendiğini <strong>kimseye</strong>{" "}
                    vermez, token olsa bile. Bu yüzden kazanan çıkınca
                    profiline bakıp tek tıkla onaylarsın.
                  </HelpTip>
                </span>
                <span className="api-pill api-pill--manual">Manuel</span>
              </div>
              <div className="api-cap">
                <span className="label--help">
                  Takipçi listesi
                  <HelpTip title="Neden manuel?">
                    Resmi API takipçi listesini de vermez. Kazananın seni takip
                    edip etmediğini kazanan penceresindeki profil linkinden
                    kontrol edip onaylarsın.
                  </HelpTip>
                </span>
                <span className="api-pill api-pill--manual">Manuel</span>
              </div>
              <button
                type="button"
                className="btn btn--secondary btn--sm"
                style={{ marginTop: 6 }}
                onClick={onRecheckApi}
              >
                <RefreshCw size={13} />
                Durumu yeniden kontrol et
              </button>
            </div>

            <div className="notice notice--info" style={{ marginTop: 0 }}>
              <ShieldCheck size={15} />
              <div>
                <span>
                  Bu kurulum <strong>zorunlu değil</strong> ve{" "}
                  <strong>ücretsiz</strong>. Anahtarlar bu sitede değil,
                  Vercel&apos;de gizli tutulur; siteyi açan kimse göremez.
                </span>
                <span className="notice__hint">
                  Sadece kendi İşletme/İçerik Üretici hesabının son 100
                  gönderisinde çalışır.
                </span>
              </div>
            </div>

            <div className="guide-steps">
              <div className="guide-step">
                <span className="guide-badge">1</span>
                <div className="guide-text">
                  <strong className="label--help">
                    Hesabı hazırla
                    <HelpTip title="Profesyonel hesap + Facebook Sayfası">
                      Instagram → Ayarlar → Hesap türü → <strong>
                        Profesyonel hesaba geç
                      </strong>{" "}
                      (İşletme veya İçerik Üretici). Sonra Instagram hesabını
                      bir <strong>Facebook Sayfasına</strong> bağla (Meta
                      Business Suite veya Sayfa ayarları → Bağlı hesaplar).
                      Kişisel hesaplarda API çalışmaz.
                    </HelpTip>
                  </strong>
                  <br />
                  Instagram hesabın Profesyonel olmalı ve bir Facebook
                  Sayfasına bağlı olmalı.
                </div>
              </div>

              <div className="guide-step">
                <span className="guide-badge">2</span>
                <div className="guide-text">
                  <strong className="label--help">
                    Meta uygulaması aç
                    <HelpTip title="Meta uygulaması nedir?">
                      API&apos;ye erişmek için Meta&apos;da senin adına bir
                      &quot;uygulama&quot; kaydı gerekir. Ücretsizdir. Sadece
                      kendi hesabını kullanacağın için Meta&apos;nın inceleme
                      (App Review) sürecine gerek yoktur; uygulama
                      &quot;Development&quot; modunda kalabilir.
                    </HelpTip>
                  </strong>
                  <br />
                  Create App → tür olarak <em>Business</em> seç.
                  <div>
                    <a
                      href="https://developers.facebook.com/apps/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="map-link"
                    >
                      developers.facebook.com/apps <ExternalLink size={12} />
                    </a>
                  </div>
                </div>
              </div>

              <div className="guide-step">
                <span className="guide-badge">3</span>
                <div className="guide-text">
                  <strong className="label--help">
                    Token (erişim anahtarı) al
                    <HelpTip title="Access Token nedir?">
                      Uygulamanın senin hesabındaki yorumları okumasına izin
                      veren gizli bir anahtardır. Şifre gibi düşün: kimseyle
                      paylaşma, ekrana koyma, ekran kaydında gösterme.
                    </HelpTip>
                  </strong>
                  <br />
                  Graph API Explorer&apos;da uygulamanı seç, şu izinleri ekle
                  ve <em>Generate Access Token</em>&apos;a bas:
                  <div className="mini-code" style={{ marginTop: 6 }}>
                    <code>{PERMISSIONS}</code>
                    <CopyBtn k="perm" text={PERMISSIONS} />
                  </div>
                  <a
                    href="https://developers.facebook.com/tools/explorer/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="map-link"
                  >
                    Graph API Explorer <ExternalLink size={12} />
                  </a>
                </div>
              </div>

              <div className="guide-step">
                <span className="guide-badge">4</span>
                <div className="guide-text">
                  <strong className="label--help">
                    Token&apos;ı 60 güne uzat
                    <HelpTip title="Kısa ve uzun ömürlü token">
                      Explorer&apos;ın verdiği token yaklaşık{" "}
                      <strong>1 saat</strong> sonra geçersiz olur. Access Token
                      Debugger&apos;a yapıştırıp en alttaki{" "}
                      <strong>Extend Access Token</strong> butonuna basınca{" "}
                      <strong>60 gün</strong> geçerli yeni bir token alırsın.
                      60 gün dolunca bu adımı tekrarlayıp Vercel&apos;deki
                      değeri güncelle.
                    </HelpTip>
                  </strong>
                  <br />
                  Token&apos;ı Debugger&apos;a yapıştır → <em>Debug</em> →{" "}
                  <em>Extend Access Token</em>.
                  <div>
                    <a
                      href="https://developers.facebook.com/tools/debug/accesstoken/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="map-link"
                    >
                      Access Token Debugger <ExternalLink size={12} />
                    </a>
                  </div>
                </div>
              </div>

              <div className="guide-step">
                <span className="guide-badge">5</span>
                <div className="guide-text">
                  <strong className="label--help">
                    Instagram hesap ID&apos;sini bul
                    <HelpTip title="IG_USER_ID nedir?">
                      Instagram kullanıcı adın değil, Meta&apos;nın hesabına
                      verdiği uzun bir numaradır (ör. 1784…). Explorer&apos;da
                      aşağıdaki sorguyu çalıştır; çıkan{" "}
                      <code>instagram_business_account.id</code> değeri
                      senin <code>IG_USER_ID</code>&apos;indir.
                    </HelpTip>
                  </strong>
                  <br />
                  Explorer&apos;da bu sorguyu çalıştır:
                  <div className="mini-code" style={{ marginTop: 6 }}>
                    <code>{ID_QUERY}</code>
                    <CopyBtn k="query" text={ID_QUERY} />
                  </div>
                </div>
              </div>

              <div className="guide-step">
                <span className="guide-badge">6</span>
                <div className="guide-text">
                  <strong className="label--help">
                    Vercel&apos;e gizli olarak ekle
                    <HelpTip title="Environment Variables nedir?">
                      Vercel&apos;in sunucu tarafında sakladığı gizli
                      değerlerdir. Tarayıcıya hiç gönderilmez, bu yüzden siteyi
                      açan kimse token&apos;ı göremez. Ekledikten sonra{" "}
                      <strong>Redeploy</strong> yapmazsan site yeni değeri
                      görmez.
                    </HelpTip>
                  </strong>
                  <br />
                  Vercel → projen → <em>Settings</em> →{" "}
                  <em>Environment Variables</em>:
                  <div className="env-pair" style={{ marginTop: 6 }}>
                    <span className="mini-code">
                      <code>IG_ACCESS_TOKEN</code>
                      <CopyBtn k="env1" text="IG_ACCESS_TOKEN" />
                    </span>
                    <span>← 4. adımdaki uzun token</span>
                  </div>
                  <div className="env-pair" style={{ marginTop: 6 }}>
                    <span className="mini-code">
                      <code>IG_USER_ID</code>
                      <CopyBtn k="env2" text="IG_USER_ID" />
                    </span>
                    <span>← 5. adımdaki numara</span>
                  </div>
                  <div style={{ marginTop: 6 }}>
                    Kaydet → <em>Deployments</em> → <em>Redeploy</em>. Sonra
                    burada <strong>Durumu yeniden kontrol et</strong>&apos;e
                    bas; &quot;API Bağlı&quot; görmelisin.
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
