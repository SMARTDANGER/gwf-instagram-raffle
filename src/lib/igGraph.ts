/**
 * Server-side helpers for Meta's official Instagram APIs.
 *
 * Two token types are supported:
 * - "Instagram API with Instagram Login" tokens (start with "IG", e.g. IGAA…):
 *   generated with one click in the Meta app dashboard, no Facebook Page
 *   needed. Host: graph.instagram.com, account = "me".
 * - "Instagram API with Facebook Login" tokens (start with "EA…"): host
 *   graph.facebook.com, needs the Instagram business account id (taken from
 *   IG_USER_ID or discovered through the user's Facebook Pages).
 *
 * URLs are unversioned on purpose: Meta then uses the app's own API version,
 * so the code does not break when an old version is retired.
 *
 * Meta's APIs never return the list of people who liked a post or the list
 * of followers. Only comments can be read.
 */

import type { Participant } from "@/types/raffle";

export interface IgAccount {
  kind: "instagram_login" | "facebook_login";
  base: string;
  igUserId: string;
  username: string;
}

export class IgApiError extends Error {
  constructor(
    message: string,
    public hint?: string,
    public status = 502
  ) {
    super(message);
  }
}

interface GraphError {
  error?: { message?: string; code?: number; error_subcode?: number };
}

async function graphGet<T>(url: string): Promise<T> {
  const res = await fetch(url, { cache: "no-store" });
  const json = (await res.json().catch(() => ({}))) as T & GraphError;
  if (!res.ok || json.error) {
    const code = json.error?.code;
    const raw = json.error?.message || `HTTP ${res.status}`;
    console.error("Instagram API error:", raw);
    if (code === 190) {
      throw new IgApiError(
        "Token geçersiz veya süresi dolmuş.",
        "Ayarlar (⚙) → Instagram Bağlantısı'ndan yeni token oluşturup yapıştır. Token'lar 60 gün geçerlidir.",
        401
      );
    }
    if (code === 10 || code === 200 || code === 3) {
      throw new IgApiError(
        "Token'ın yorumları okuma izni yok.",
        "Token oluştururken instagram_business_manage_comments iznine onay verdiğinden emin ol.",
        403
      );
    }
    throw new IgApiError("Instagram API isteği başarısız.", raw.slice(0, 160));
  }
  return json;
}

function withToken(url: string, token: string): string {
  const sep = url.includes("?") ? "&" : "?";
  return `${url}${sep}access_token=${encodeURIComponent(token)}`;
}

export async function resolveAccount(
  token: string,
  igUserIdHint?: string
): Promise<IgAccount> {
  const t = token.trim();
  if (!t) throw new IgApiError("Token girilmemiş.", undefined, 400);

  if (t.startsWith("IG")) {
    const base = "https://graph.instagram.com";
    const me = await graphGet<{ user_id?: string; id?: string; username?: string }>(
      withToken(`${base}/me?fields=user_id,username`, t)
    );
    return {
      kind: "instagram_login",
      base,
      igUserId: "me",
      username: me.username || "",
    };
  }

  const base = "https://graph.facebook.com";
  let igUserId = (igUserIdHint || "").trim();
  if (!igUserId) {
    const pages = await graphGet<{
      data?: { instagram_business_account?: { id: string } }[];
    }>(withToken(`${base}/me/accounts?fields=instagram_business_account`, t));
    igUserId =
      pages.data?.find((p) => p.instagram_business_account?.id)
        ?.instagram_business_account?.id || "";
    if (!igUserId) {
      throw new IgApiError(
        "Bu token'a bağlı bir Instagram işletme hesabı bulunamadı.",
        "Instagram hesabının Profesyonel olduğundan ve bir Facebook Sayfasına bağlı olduğundan emin ol, ya da Ayarlar'daki daha kolay 'Instagram ile giriş' yöntemini kullan.",
        404
      );
    }
  }
  const acc = await graphGet<{ username?: string }>(
    withToken(`${base}/${encodeURIComponent(igUserId)}?fields=username`, t)
  );
  return { kind: "facebook_login", base, igUserId, username: acc.username || "" };
}

interface MediaItem {
  id: string;
  shortcode?: string;
  permalink?: string;
}

interface Paged<T> {
  data?: T[];
  paging?: { next?: string };
}

/** Finds the post with this shortcode among the account's recent posts. */
export async function findMediaByShortcode(
  account: IgAccount,
  token: string,
  shortcode: string,
  maxPages = 10
): Promise<MediaItem | null> {
  let url: string | null = withToken(
    `${account.base}/${encodeURIComponent(account.igUserId)}/media?fields=id,shortcode,permalink&limit=100`,
    token
  );
  for (let page = 0; url && page < maxPages; page++) {
    const json: Paged<MediaItem> = await graphGet<Paged<MediaItem>>(url);
    const hit = (json.data || []).find(
      (m) =>
        m.shortcode === shortcode ||
        (m.permalink && m.permalink.includes(`/${shortcode}`))
    );
    if (hit) return hit;
    url = json.paging?.next || null;
  }
  return null;
}

interface CommentItem {
  id: string;
  username?: string;
  text?: string;
  timestamp?: string;
}

/** Reads every top-level comment of a post (follows pagination). */
export async function fetchAllComments(
  account: IgAccount,
  token: string,
  mediaId: string,
  maxPages = 60
): Promise<{ comments: Participant[]; truncated: boolean }> {
  const comments: Participant[] = [];
  let url: string | null = withToken(
    `${account.base}/${encodeURIComponent(mediaId)}/comments?fields=id,username,text,timestamp&limit=100`,
    token
  );
  let page = 0;
  for (; url && page < maxPages; page++) {
    const json: Paged<CommentItem> = await graphGet<Paged<CommentItem>>(url);
    for (const c of json.data || []) {
      const username = (c.username || "").trim().toLowerCase();
      if (!username) continue;
      comments.push({
        id: c.id,
        username,
        comment: (c.text || "").trim() || "Çekilişe katıldı",
        timestamp: c.timestamp,
        source: "api",
      });
    }
    url = json.paging?.next || null;
  }
  return { comments, truncated: Boolean(url) };
}
