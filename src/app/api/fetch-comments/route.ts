import { NextResponse } from "next/server";
import { extractInstagramShortcode } from "@/lib/commentParser";
import {
  IgApiError,
  fetchAllComments,
  findMediaByShortcode,
  resolveAccount,
} from "@/lib/igGraph";
import type { FetchCommentsResponse } from "@/types/raffle";

// Reading thousands of comments takes several paged requests.
export const maxDuration = 60;

/**
 * Reports whether a token is configured on the server (Vercel env).
 * A token can also be pasted in the site's Settings; that one is kept in the
 * person's own browser and sent with each request.
 */
export async function GET() {
  return NextResponse.json({
    configured: Boolean(process.env.IG_ACCESS_TOKEN),
    capabilities: { comments: true, likesList: false, followersList: false },
  });
}

function fail(
  status: number,
  message: string,
  extra: Partial<FetchCommentsResponse> = {}
) {
  return NextResponse.json<FetchCommentsResponse>(
    { ok: false, mode: "error", comments: [], message, ...extra },
    { status }
  );
}

export async function POST(req: Request) {
  let body: { url?: string; token?: string; test?: boolean };
  try {
    body = await req.json();
  } catch {
    return fail(400, "Geçersiz istek.");
  }

  const token = (body.token || process.env.IG_ACCESS_TOKEN || "").trim();
  const igUserIdHint = process.env.IG_USER_ID;

  try {
    // Settings → "Bağlantıyı test et"
    if (body.test) {
      if (!token) return fail(400, "Önce token'ı yapıştır.");
      const account = await resolveAccount(token, igUserIdHint);
      return NextResponse.json<FetchCommentsResponse>({
        ok: true,
        mode: "graph_api",
        comments: [],
        ownerUsername: account.username,
        message: `Bağlandı: @${account.username}`,
      });
    }

    const rawUrl = (body.url || "").trim();
    if (!rawUrl) return fail(400, "Lütfen bir Instagram gönderi veya Reels linki girin.");

    const shortcode = extractInstagramShortcode(rawUrl);
    if (!shortcode) {
      return fail(
        400,
        "Geçerli bir Instagram linki bulunamadı. Örnek: https://www.instagram.com/p/ABC123/"
      );
    }

    if (!token) {
      return NextResponse.json<FetchCommentsResponse>({
        ok: false,
        mode: "manual_required",
        shortcode,
        postUrl: rawUrl,
        comments: [],
        message: "Instagram hesabın henüz bağlanmadı.",
        hint: "Ayarlar (⚙) → Instagram Bağlantısı'ndan 5 dakikada ücretsiz bağlayabilirsin.",
      });
    }

    const account = await resolveAccount(token, igUserIdHint);
    const media = await findMediaByShortcode(account, token, shortcode);
    if (!media) {
      return NextResponse.json<FetchCommentsResponse>(
        {
          ok: false,
          mode: "manual_required",
          shortcode,
          postUrl: rawUrl,
          comments: [],
          ownerUsername: account.username,
          message: `Bu gönderi bağlı hesabın (@${account.username}) gönderileri arasında bulunamadı.`,
          hint: "API sadece bağladığın hesabın kendi gönderilerini okuyabilir. Linkin doğru hesaba ait olduğundan emin ol.",
        },
        { status: 404 }
      );
    }

    const { comments, truncated } = await fetchAllComments(
      account,
      token,
      media.id
    );
    const owner = account.username.toLowerCase();
    const withoutOwner = owner
      ? comments.filter((c) => c.username !== owner)
      : comments;

    return NextResponse.json<FetchCommentsResponse>({
      ok: true,
      mode: "graph_api",
      shortcode,
      postUrl: rawUrl,
      comments: withoutOwner,
      ownerUsername: account.username,
      message: `${withoutOwner.length} yorum Instagram'dan çekildi.`,
      hint: truncated
        ? "Çok fazla yorum var; ilk 6.000 yorum alındı."
        : `Yorumların tamamı alındı. Gönderi sahibi @${account.username} çekilişe dahil edilmedi.`,
    });
  } catch (err) {
    if (err instanceof IgApiError) {
      return fail(err.status, err.message, { hint: err.hint });
    }
    console.error(err);
    return fail(500, "Sunucu isteği işlenirken hata oluştu.");
  }
}
