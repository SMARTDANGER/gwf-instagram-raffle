"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  Heart,
  Loader2,
  LogOut,
  MessageSquare,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { HelpTip } from "@/components/HelpTip";

export interface IgConnection {
  /** Token set on the server (Vercel env IG_ACCESS_TOKEN) */
  serverConfigured: boolean;
  checked: boolean;
  /** Token pasted in Settings, kept in this browser */
  localToken: string;
  /** Username shown after a successful test */
  connectedAs: string;
}

export interface ConnectResult {
  ok: boolean;
  message: string;
  hint?: string;
}

interface InstagramConnectProps {
  connection: IgConnection;
  onConnect: (token: string) => Promise<ConnectResult>;
  onDisconnect: () => void;
}

export function InstagramConnect({
  connection,
  onConnect,
  onDisconnect,
}: InstagramConnectProps) {
  const [tokenInput, setTokenInput] = useState("");
  const [showToken, setShowToken] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ConnectResult | null>(null);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const isConnected = Boolean(connection.localToken || connection.serverConfigured);

  const runConnect = async (token: string) => {
    setBusy(true);
    setResult(null);
    try {
      const r = await onConnect(token);
      setResult(r);
      if (r.ok) setTokenInput("");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="settings-body">
      {/* What is possible: honest summary */}
      <div className="can-cannot">
        <div className="can-cannot__item can-cannot__item--yes">
          <MessageSquare size={16} />
          <div>
            <strong>Yorumlar: otomatik ✓</strong>
            <span>
              Hesabını bağlarsan linki yapıştırıp tek tıkla{" "}
              <strong>tüm yorumlar</strong> gelir (binlerce olsa da).
            </span>
          </div>
        </div>
        <div className="can-cannot__item can-cannot__item--no">
          <Heart size={16} />
          <div>
            <strong className="label--help">
              Beğeniler: elle kontrol
              <HelpTip title="Neden otomatik değil?">
                Instagram, bir gönderiyi <strong>kimlerin</strong>{" "}
                beğendiğini hiçbir siteye vermez; resmi API sadece{" "}
                <em>kaç kişinin</em> beğendiğini söyler. Para alan siteler bunu
                sahte hesaplarla sayfayı kazıyarak yapar; bu Instagram
                kurallarına aykırıdır ve hesabın riske girer.
              </HelpTip>
            </strong>
            <span>Sadece kazananı kontrol edersin (1 kişi, 10 saniye).</span>
          </div>
        </div>
        <div className="can-cannot__item can-cannot__item--no">
          <UserCheck size={16} />
          <div>
            <strong className="label--help">
              Takip: elle kontrol
              <HelpTip title="Neden otomatik değil?">
                Takipçi listesi de resmi API&apos;de yok, sadece takipçi{" "}
                <em>sayısı</em> var. Kazanan penceresindeki{" "}
                <strong>Profili Aç</strong> ile seni takip ediyor mu bakarsın.
              </HelpTip>
            </strong>
            <span>Kazanan penceresindeki butonla 10 saniyede bakılır.</span>
          </div>
        </div>
      </div>

      {/* Connection status */}
      {isConnected ? (
        <div className="notice notice--success" style={{ marginTop: 0 }}>
          <CheckCircle2 size={15} />
          <div style={{ flex: 1 }}>
            <span>
              {connection.connectedAs
                ? `Bağlı hesap: @${connection.connectedAs}`
                : connection.localToken
                ? "Instagram hesabı bağlı."
                : "Vercel'de tanımlı token kullanılıyor."}
            </span>
            <span className="notice__hint">
              Artık ana ekranda gönderi linkini yapıştırıp{" "}
              <strong>Tüm Yorumları Çek</strong>&apos;e basman yeterli.
            </span>
            <div className="connect-actions">
              <button
                type="button"
                className="btn btn--secondary btn--sm"
                disabled={busy}
                onClick={() => runConnect(connection.localToken)}
              >
                {busy ? <Loader2 size={13} className="spin" /> : null}
                Bağlantıyı test et
              </button>
              {connection.localToken && (
                <button
                  type="button"
                  className="btn btn--danger btn--sm"
                  onClick={() => {
                    setResult(null);
                    onDisconnect();
                  }}
                >
                  <LogOut size={13} />
                  Bağlantıyı kaldır
                </button>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="notice notice--warn" style={{ marginTop: 0 }}>
          <ShieldCheck size={15} />
          <div>
            <span>
              Hesap henüz bağlı değil. Aşağıdaki 4 adımı{" "}
              <strong>bir kez</strong> yap (yaklaşık 5 dakika, ücretsiz).
            </span>
            <span className="notice__hint">
              Bilgisayardan yap. Bir yerde takılırsan adımın yanındaki{" "}
              <strong>?</strong> işaretine bak.
            </span>
          </div>
        </div>
      )}

      {result && (
        <div
          className={`notice notice--${result.ok ? "success" : "error"}`}
          style={{ marginTop: 0 }}
          role="status"
        >
          <div>
            <span>{result.message}</span>
            {result.hint && <span className="notice__hint">{result.hint}</span>}
          </div>
        </div>
      )}

      {/* Steps */}
      <div className="guide-steps">
        <div className="guide-step">
          <span className="guide-badge">1</span>
          <div className="guide-text">
            <strong className="label--help">
              Instagram hesabını Profesyonel yap
              <HelpTip title="Nasıl yapılır?">
                Instagram uygulamasında profil → sağ üstte ☰ →{" "}
                <strong>Hesap türü ve araçlar</strong> →{" "}
                <strong>Profesyonel hesaba geç</strong> → İçerik Üretici veya
                İşletme seç. Ücretsizdir, takipçilerin bir şey fark etmez.
                Hesabın zaten Profesyonel ise bu adımı geç.
              </HelpTip>
            </strong>
            <br />
            Kişisel hesaplarda API çalışmaz. Facebook Sayfası{" "}
            <strong>gerekmez</strong>.
          </div>
        </div>

        <div className="guide-step">
          <span className="guide-badge">2</span>
          <div className="guide-text">
            <strong className="label--help">
              Meta&apos;da ücretsiz bir uygulama oluştur
              <HelpTip title="Ekranda ne seçeceğim?">
                Facebook hesabınla giriş yap (gerekirse geliştirici olarak kaydol,
                ücretsiz). <strong>Uygulama Oluştur / Create App</strong> → bir
                isim yaz (ör. &quot;GWF Çekiliş&quot;) → kullanım durumu olarak{" "}
                <strong>
                  Instagram&apos;da mesajları ve içeriği yönet / Manage messaging
                  &amp; content on Instagram
                </strong>{" "}
                seç → işletme portföyü sorarsa &quot;şimdilik geç&quot; → Oluştur.
                Uygulamayı yayınlamana veya Meta incelemesine gerek yok; sadece
                kendi hesabın için kullanacaksın.
              </HelpTip>
            </strong>
            <br />
            Create App → kullanım durumu: <em>Manage messaging &amp; content on
            Instagram</em>.
            <div>
              <a
                href="https://developers.facebook.com/apps/creation/"
                target="_blank"
                rel="noopener noreferrer"
                className="map-link"
              >
                Meta for Developers&apos;ı aç <ExternalLink size={12} />
              </a>
            </div>
          </div>
        </div>

        <div className="guide-step">
          <span className="guide-badge">3</span>
          <div className="guide-text">
            <strong className="label--help">
              Token&apos;ı (erişim anahtarı) oluştur
              <HelpTip title="Token nedir, nereden çıkar?">
                Token, bu sitenin senin gönderilerindeki yorumları okuyabilmesi
                için verilen gizli bir anahtardır (IGAA… ile başlayan uzun bir
                yazı). Uygulamanın sol menüsünde{" "}
                <strong>Instagram → API setup with Instagram business login</strong>{" "}
                (Instagram işletme girişiyle API kurulumu) bölümüne gir.{" "}
                <strong>1. Generate access tokens</strong> kısmında{" "}
                <strong>Add account</strong> ile Instagram hesabına giriş yap,
                izinleri onayla, sonra hesabının yanındaki{" "}
                <strong>Generate token</strong>&apos;a bas ve çıkan yazıyı
                kopyala.
              </HelpTip>
            </strong>
            <br />
            Sol menü: <em>Instagram → API setup with Instagram business login</em>{" "}
            → <em>Add account</em> → <em>Generate token</em> → kopyala.
            <span className="small-note" style={{ display: "block" }}>
              <span className="label--help">
                Hesap eklenmiyor mu?
                <HelpTip title="Hesap eklenmiyorsa">
                  Uygulamada <strong>App roles → Roles</strong> →{" "}
                  <strong>Add People → Instagram Tester</strong> ile kendi
                  Instagram kullanıcı adını ekle. Sonra Instagram&apos;da{" "}
                  <strong>
                    Ayarlar → Web sitesi izinleri → Uygulamalar ve web siteleri →
                    Test kullanıcısı davetleri
                  </strong>{" "}
                  bölümünden daveti kabul et ve 3. adımı tekrarla.
                </HelpTip>
              </span>
            </span>
          </div>
        </div>

        <div className="guide-step guide-step--accent">
          <span className="guide-badge">4</span>
          <div className="guide-text">
            <strong className="label--help">
              Token&apos;ı buraya yapıştır ve test et
              <HelpTip title="Güvende mi?">
                Token sadece <strong>bu tarayıcıda</strong> saklanır ve
                yorumları çekerken sadece bu sitenin sunucusuna gönderilir.
                Siteyi açan başka biri göremez. Şifre gibi davran: kimseyle
                paylaşma, ekran kaydında bu pencereyi gösterme. Token 60 gün
                geçerlidir; süresi dolunca 3. adımdan yenisini alıp buraya
                yapıştır.
              </HelpTip>
            </strong>
            <form
              className="input-with-btn"
              style={{ marginTop: 8 }}
              onSubmit={(e) => {
                e.preventDefault();
                if (tokenInput.trim()) runConnect(tokenInput.trim());
              }}
            >
              <div className="token-input">
                <input
                  type={showToken ? "text" : "password"}
                  className="input"
                  placeholder="IGAA... ile başlayan token"
                  value={tokenInput}
                  onChange={(e) => setTokenInput(e.target.value)}
                  autoComplete="off"
                  spellCheck={false}
                />
                <button
                  type="button"
                  className="token-input__eye"
                  onClick={() => setShowToken((v) => !v)}
                  aria-label={showToken ? "Gizle" : "Göster"}
                >
                  {showToken ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>
              <button
                type="submit"
                className="btn btn--primary btn--sm"
                disabled={busy || !tokenInput.trim()}
              >
                {busy ? <Loader2 size={13} className="spin" /> : null}
                Bağla
              </button>
            </form>
          </div>
        </div>
      </div>

      <button
        type="button"
        className="link-btn small-note"
        onClick={() => setShowAdvanced((v) => !v)}
      >
        {showAdvanced ? "Gelişmiş seçenekleri gizle" : "Gelişmiş: başka bilgisayarlarda da çalışsın"}
      </button>
      {showAdvanced && (
        <div className="guide-step">
          <div className="guide-text">
            Token&apos;ı her bilgisayara ayrı ayrı yapıştırmak istemiyorsan
            Vercel&apos;e koyabilirsin: Vercel → projen → <em>Settings</em> →{" "}
            <em>Environment Variables</em> → isim <code>IG_ACCESS_TOKEN</code>,
            değer token → Save → <em>Deployments</em> → <em>Redeploy</em>.
            <br />
            <span className="small-note" style={{ display: "block" }}>
              Dikkat: bu durumda siteyi açan herkes senin gönderilerinin
              yorumlarını çekebilir (yorumlar zaten herkese açık olduğu için
              risk düşük). Eski &quot;Facebook ile giriş&quot; token&apos;ı (EA…)
              kullanıyorsan <code>IG_USER_ID</code> isteğe bağlıdır; boşsa
              otomatik bulunur.
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
