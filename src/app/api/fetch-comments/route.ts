import { NextResponse } from "next/server";
import { extractInstagramShortcode, makeId } from "@/lib/commentParser";
import type { FetchCommentsResponse, Participant } from "@/types/raffle";

interface GraphMediaItem {
  id: string;
  permalink?: string;
  shortcode?: string;
}

interface GraphCommentItem {
  id: string;
  username?: string;
  text?: string;
  timestamp?: string;
}

/**
 * Reports whether official Meta Instagram Graph API credentials are configured.
 * Meta's official API allows reading comments on your own Business/Creator media,
 * but never exposes post liker lists or full follower lists.
 */
export async function GET() {
  const configured = Boolean(
    process.env.IG_ACCESS_TOKEN && process.env.IG_USER_ID
  );
  return NextResponse.json({
    configured,
    capabilities: {
      comments: configured,
      likesList: false,
      followersList: false,
    },
  });
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { url?: string };
    const rawUrl = (body.url || "").trim();

    if (!rawUrl) {
      return NextResponse.json<FetchCommentsResponse>(
        {
          ok: false,
          mode: "error",
          comments: [],
          message: "Lütfen bir Instagram gönderi veya Reels linki girin.",
        },
        { status: 400 }
      );
    }

    const shortcode = extractInstagramShortcode(rawUrl);
    if (!shortcode) {
      return NextResponse.json<FetchCommentsResponse>(
        {
          ok: false,
          mode: "error",
          comments: [],
          message:
            "Geçerli bir Instagram linki bulunamadı. Örnek: https://www.instagram.com/p/ABC123/",
        },
        { status: 400 }
      );
    }

    const accessToken = process.env.IG_ACCESS_TOKEN;
    const igUserId = process.env.IG_USER_ID;

    if (accessToken && igUserId) {
      const apiBase = "https://graph.facebook.com/v22.0";
      const mediaUrl = `${apiBase}/${encodeURIComponent(
        igUserId
      )}/media?fields=id,permalink,shortcode&limit=100&access_token=${encodeURIComponent(
        accessToken
      )}`;

      const mediaRes = await fetch(mediaUrl, { cache: "no-store" });
      if (!mediaRes.ok) {
        const errText = await mediaRes.text();
        console.error("Instagram Graph API error:", errText.slice(0, 500));
        return NextResponse.json<FetchCommentsResponse>(
          {
            ok: false,
            mode: "error",
            shortcode,
            postUrl: rawUrl,
            comments: [],
            message:
              "Instagram API bağlantısı başarısız. Token süresi dolmuş veya ID hatalı olabilir.",
            hint: "Ayarlar (⚙) → Instagram API adımlarını kontrol edin (token 60 günde bir yenilenmeli).",
          },
          { status: 502 }
        );
      }

      const mediaJson = (await mediaRes.json()) as { data?: GraphMediaItem[] };
      const targetMedia = (mediaJson.data || []).find(
        (item) =>
          item.shortcode === shortcode ||
          (item.permalink && item.permalink.includes(`/${shortcode}`))
      );

      if (!targetMedia) {
        return NextResponse.json<FetchCommentsResponse>(
          {
            ok: false,
            mode: "manual_required",
            shortcode,
            postUrl: rawUrl,
            comments: [],
            message:
              "Bu gönderi bağlı Instagram Business/Creator hesabının son 100 gönderisi içinde bulunamadı.",
            hint: "Yorumları 'Yapıştır' veya 'Dosya Yükle' ile ekleyebilirsiniz.",
          },
          { status: 404 }
        );
      }

      const comments: Participant[] = [];
      let nextUrl: string | null = `${apiBase}/${encodeURIComponent(
        targetMedia.id
      )}/comments?fields=id,username,text,timestamp&limit=100&access_token=${encodeURIComponent(
        accessToken
      )}`;

      let pageGuard = 0;
      while (nextUrl && pageGuard < 20) {
        pageGuard++;
        const cRes = await fetch(nextUrl, { cache: "no-store" });
        if (!cRes.ok) break;
        const cJson = (await cRes.json()) as {
          data?: GraphCommentItem[];
          paging?: { next?: string };
        };

        for (const item of cJson.data || []) {
          const username = (item.username || "").trim();
          if (!username) continue;
          comments.push({
            id: item.id || makeId(),
            username,
            comment: (item.text || "").trim() || "Çekilişe katıldı",
            timestamp: item.timestamp,
            source: "api",
          });
        }

        nextUrl = cJson.paging?.next || null;
      }

      return NextResponse.json<FetchCommentsResponse>({
        ok: true,
        mode: "graph_api",
        shortcode,
        postUrl: rawUrl,
        comments,
        message: `${comments.length} yorum Instagram Graph API'den çekildi.`,
        hint: "Meta API beğeni ve takip listesini vermediği için kazanan çıktığında bu iki şartı tek tıkla doğrulayın.",
      });
    }

    return NextResponse.json<FetchCommentsResponse>({
      ok: false,
      mode: "manual_required",
      shortcode,
      postUrl: rawUrl,
      comments: [],
      message: `Link tanındı (${shortcode}) ama linkle otomatik çekme henüz kurulmadı.`,
      hint: "Yorumları 'Yapıştır' veya 'Dosya' sekmesiyle ekleyin. Kurulum: Ayarlar (⚙) → Instagram API.",
    });
  } catch {
    return NextResponse.json<FetchCommentsResponse>(
      {
        ok: false,
        mode: "error",
        comments: [],
        message: "Sunucu isteği işlenirken hata oluştu.",
      },
      { status: 500 }
    );
  }
}
