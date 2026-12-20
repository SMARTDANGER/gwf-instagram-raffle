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
            "Geçerli bir Instagram gönderi linki bulunamadı. Örnek: https://www.instagram.com/p/ABC123/",
        },
        { status: 400 }
      );
    }

    const accessToken = process.env.IG_ACCESS_TOKEN;
    const igUserId = process.env.IG_USER_ID;

    // Official Meta Instagram Graph API path (when Vercel env vars are configured)
    if (accessToken && igUserId) {
      const mediaUrl = `https://graph.facebook.com/v21.0/${encodeURIComponent(
        igUserId
      )}/media?fields=id,permalink,shortcode&limit=100&access_token=${encodeURIComponent(
        accessToken
      )}`;

      const mediaRes = await fetch(mediaUrl, { cache: "no-store" });
      if (!mediaRes.ok) {
        const errText = await mediaRes.text();
        return NextResponse.json<FetchCommentsResponse>(
          {
            ok: false,
            mode: "error",
            shortcode,
            postUrl: rawUrl,
            comments: [],
            message:
              "Instagram Graph API'ye bağlanılamadı. Vercel'deki IG_ACCESS_TOKEN ve IG_USER_ID değerlerini kontrol edin.",
            hint: errText.slice(0, 200),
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
              "Bu gönderi bağlı Instagram Business/Creator hesabının son 100 gönderisi arasında bulunamadı.",
            hint: "Yorumları 'Yapıştır' veya 'CSV / JSON Yükle' sekmesinden saniyeler içinde ekleyebilirsiniz.",
          },
          { status: 404 }
        );
      }

      const comments: Participant[] = [];
      let nextUrl: string | null = `https://graph.facebook.com/v21.0/${encodeURIComponent(
        targetMedia.id
      )}/comments?fields=id,username,text,timestamp&limit=100&access_token=${encodeURIComponent(
        accessToken
      )}`;

      let pageGuard = 0;
      while (nextUrl && pageGuard < 15) {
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
        message: `${comments.length} yorum Instagram Graph API üzerinden başarıyla çekildi.`,
      });
    }

    // Honest response when no official API token is configured
    return NextResponse.json<FetchCommentsResponse>({
      ok: false,
      mode: "manual_required",
      shortcode,
      postUrl: rawUrl,
      comments: [],
      message: `Gönderi (${shortcode}) tanımlandı. Instagram, girişsiz otomatik yorum çekmeyi engellediği için doğrudan çekim için Vercel ortam değişkenlerinde resmi Meta Graph API anahtarı (IG_ACCESS_TOKEN ve IG_USER_ID) gerekir.`,
      hint: "API kurulumu beklemeden hemen çekiliş yapmak için yan sekmeden yorumları 'Yapıştır' veya 'CSV / JSON Yükle' ile ekleyebilir ya da 'Örnek Veri' ile çarkı deneyebilirsiniz.",
    });
  } catch {
    return NextResponse.json<FetchCommentsResponse>(
      {
        ok: false,
        mode: "error",
        comments: [],
        message: "Sunucu isteği işlenirken beklenmeyen bir hata oluştu.",
      },
      { status: 500 }
    );
  }
}
