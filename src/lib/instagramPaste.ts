import type { Participant } from "@/types/raffle";
import { makeId, parsePastedComments } from "@/lib/commentParser";

/**
 * Smart parser for text pasted from an Instagram post page.
 *
 * The easiest thing for a person to do is: open the post on instagram.com,
 * press Ctrl+A, Ctrl+C and paste everything here. That text contains the
 * menu, the footer, the caption, timestamps, "Reply" buttons and the
 * comments. This parser keeps only the people who commented.
 *
 * If the text does not look like an Instagram page (for example a typed
 * list of @usernames), it falls back to the simple line-by-line list parser.
 */

export interface SmartParseResult {
  participants: Participant[];
  mode: "instagram" | "list";
  /** Post owner detected in an Instagram page dump (excluded from results) */
  detectedOwner?: string;
}

const REPLY_RE = /^(yanıtla|yanitla|reply|responder|antworten|répondre)$/i;

// "2 g", "3 hf", "1 sa", "5 dk", "12 sn", "2h", "3w", "1 y", "4 gün önce", "2 hours ago"
const TIME_RE =
  /^\d+\s*(sn|saniye|dk|dakika|sa|saat|g|gün|gun|hf|hafta|ay|y|yıl|yil|s|m|h|d|w|mo|sec|secs|min|mins|hr|hrs|hour|hours|day|days|week|weeks|wk|month|months|year|years)\.?(\s*(önce|once|ago))?$/i;

const MONTHS =
  "ocak|şubat|subat|mart|nisan|mayıs|mayis|haziran|temmuz|ağustos|agustos|eylül|eylul|ekim|kasım|kasim|aralık|aralik|january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec";
const DATE_RE = new RegExp(
  `^(\\d{1,2}\\s+(${MONTHS})(\\s+\\d{4})?|(${MONTHS})\\s+\\d{1,2}(,?\\s+\\d{4})?|\\d{4}-\\d{2}-\\d{2})$`,
  "i"
);

const LIKES_RE =
  /^[\d.,]+\s*(b|bin|k|m|mn)?\s*(beğenme|beğeni|beğenim|begenme|begeni|like|likes)$/i;

const NOISE_PATTERNS: RegExp[] = [
  /^(tüm\s+)?yanıtları\s+(gör|gizle)/i,
  /^(view|hide)\s+(all\s+)?(\d+\s+)?(more\s+)?repl/i,
  /^[—–-]+\s*/, // "— Yanıtları gör (2)" style lines
  /^\d+\s+yorumun\s+tümünü\s+gör/i,
  /^(tüm\s+)?\d+\s+yorumu\s+gör/i,
  /^view\s+all\s+\d+\s+comments/i,
  /^(beğenen|liked by)\b/i,
  /^©/,
  /^(çeviriyi|ceviriyi)\s+gör/i,
  /^see\s+translation/i,
  /^yorum\s+ekle/i,
  /^add\s+a\s+comment/i,
  /^daha\s+fazla\s+yorum/i,
  /^load\s+more\s+comments/i,
  /^[•·…|]+$/,
];

const NOISE_EXACT = new Set(
  [
    // comment UI
    "beğen", "like", "takip et", "follow", "takip ediliyor", "following",
    "düzenlendi", "edited", "doğrulanmış", "dogrulanmis", "verified", "yazar",
    "author", "sabitlendi", "pinned", "paylaş", "share", "gönder", "send",
    "kaydet", "save", "daha fazla", "more", "diğer", "...", "devamı",
    "orijinal ses", "original audio", "ses", "audio", "sponsorlu", "sponsored",
    // left menu
    "instagram", "ana sayfa", "home", "ara", "search", "keşfet", "explore",
    "reels", "mesajlar", "messages", "bildirimler", "notifications", "oluştur",
    "create", "profil", "profile", "threads", "meta ai", "panel", "dashboard",
    // footer
    "meta", "hakkında", "about", "blog", "iş fırsatları", "jobs", "yardım",
    "help", "api", "gizlilik", "privacy", "koşullar", "terms", "konumlar",
    "locations", "instagram lite", "meta verified", "türkçe", "english",
    "kişi yükleme ve hesabı olmayan kişiler", "contact uploading & non-users",
    "giriş yap", "log in", "kaydol", "sign up", "şifreni mi unuttun?",
  ].map((s) => s.toLowerCase())
);

function cleanLine(line: string): string {
  return line
    .replace(/[\u200B-\u200F\u202A-\u202E\u2060\uFEFF]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function isTime(line: string): boolean {
  return TIME_RE.test(line) || DATE_RE.test(line);
}

function isNoise(line: string): boolean {
  if (!line) return true;
  const lower = line.toLowerCase();
  if (NOISE_EXACT.has(lower)) return true;
  if (REPLY_RE.test(line)) return true;
  if (LIKES_RE.test(line)) return true;
  if (isTime(line)) return true;
  return NOISE_PATTERNS.some((re) => re.test(line));
}

/**
 * Instagram usernames are always shown in lowercase: letters, digits,
 * "." and "_", at most 30 characters, no leading/trailing dot, no "..".
 */
function asUsername(line: string): string | null {
  // Strip trailing verified/follow labels that may share the line
  const stripped = line
    .replace(/\s*[•·]\s*(takip et|follow|takip ediliyor|following)$/i, "")
    .replace(/\s+(doğrulanmış|dogrulanmis|verified)$/i, "")
    .trim();
  if (!/^[a-z0-9._]{2,30}$/.test(stripped)) return null;
  if (/^\./.test(stripped) || /\.$/.test(stripped)) return null;
  if (stripped.includes("..")) return null;
  if (!/[a-z]/.test(stripped)) return null;
  if (NOISE_EXACT.has(stripped)) return null;
  return stripped;
}

function looksLikeInstagramPage(lines: string[]): boolean {
  const replies = lines.filter((l) => REPLY_RE.test(l)).length;
  const times = lines.filter((l) => isTime(l)).length;
  return replies >= 2 || times >= 3;
}

interface Block {
  lines: string[];
  /** Text after the last delimiter (page footer when splitting on Reply) */
  trailing?: boolean;
}

function splitBlocks(lines: string[], useReplies: boolean): Block[] {
  const blocks: Block[] = [];
  let current: string[] = [];
  for (const line of lines) {
    const isDelimiter = useReplies ? REPLY_RE.test(line) : isTime(line);
    if (isDelimiter) {
      if (!useReplies) current.push(line);
      blocks.push({ lines: current });
      current = [];
    } else {
      current.push(line);
    }
  }
  if (current.length) blocks.push({ lines: current, trailing: true });
  return blocks;
}

/** Picks the commenter + comment text from one comment block. */
function readCommentBlock(
  lines: string[],
  isFirst: boolean
): { username: string; comment: string; owner?: string } | null {
  let startIdx = 0;
  let owner: string | undefined;

  if (isFirst) {
    // The first block also holds the page header and the caption.
    // The caption ends with its own timestamp: the first comment begins
    // after the second-to-last timestamp in this block.
    const timeIdx = lines
      .map((l, i) => (isTime(l) ? i : -1))
      .filter((i) => i >= 0);
    if (timeIdx.length >= 2) {
      startIdx = timeIdx[timeIdx.length - 2] + 1;
    } else if (timeIdx.length === 1) {
      // Post without a caption: header (owner) then the first comment
      const candidates = lines
        .slice(0, timeIdx[0])
        .map((l, i) => (asUsername(l) ? i : -1))
        .filter((i) => i >= 0);
      const hasHeader = candidates.length >= 2 && candidates[0] >= 3;
      if (hasHeader) startIdx = candidates[candidates.length - 1];
    }
    // First username-like line on the page is the post owner
    for (let i = 0; i < startIdx; i++) {
      const u = asUsername(lines[i]);
      if (u) {
        owner = u;
        break;
      }
    }
  }

  for (let i = startIdx; i < lines.length; i++) {
    const line = lines[i];
    if (isNoise(line)) continue;

    const user = asUsername(line);
    if (user) {
      const rest = lines
        .slice(i + 1)
        .filter((l) => !isNoise(l))
        .join(" ")
        .trim();
      return { username: user, comment: rest, owner };
    }

    // Inline format: "username comment text" on one line
    const firstSpace = line.indexOf(" ");
    if (firstSpace > 0) {
      const inlineUser = asUsername(line.slice(0, firstSpace));
      if (inlineUser) {
        const rest = [line.slice(firstSpace + 1)]
          .concat(lines.slice(i + 1).filter((l) => !isNoise(l)))
          .join(" ")
          .trim();
        return { username: inlineUser, comment: rest, owner };
      }
    }
    // Comment blocks after the first always start with the commenter.
    // Accept a looser match there (e.g. a name copied with capitals).
    if (!isFirst && /^[A-Za-z0-9._]{2,30}$/.test(line)) {
      const rest = lines
        .slice(i + 1)
        .filter((l) => !isNoise(l))
        .join(" ")
        .trim();
      return { username: line.toLowerCase(), comment: rest, owner };
    }
    // Not a username: keep scanning (e.g. "Yanıtları gör" leftovers)
  }
  return null;
}

function parseInstagramPage(lines: string[]): SmartParseResult {
  const useReplies = lines.filter((l) => REPLY_RE.test(l)).length >= 2;
  const blocks = splitBlocks(lines, useReplies);

  // With "Reply" delimiters, the text after the last "Reply" is the footer.
  const commentBlocks = useReplies
    ? blocks.filter((b) => !b.trailing)
    : blocks;

  const participants: Participant[] = [];
  let detectedOwner: string | undefined;

  commentBlocks.forEach((block, idx) => {
    const res = readCommentBlock(block.lines, idx === 0);
    if (!res) return;
    if (idx === 0 && res.owner && res.owner !== res.username) {
      detectedOwner = res.owner;
    }
    participants.push({
      id: makeId(),
      username: res.username,
      comment: res.comment || "Çekilişe katıldı",
      source: "paste",
    });
  });

  const filtered = detectedOwner
    ? participants.filter((p) => p.username !== detectedOwner)
    : participants;

  return { participants: filtered, mode: "instagram", detectedOwner };
}

export function parseSmartPaste(rawText: string): SmartParseResult {
  const lines = rawText
    .split(/\r?\n/)
    .map(cleanLine)
    .filter(Boolean);

  if (lines.length === 0) return { participants: [], mode: "list" };

  if (looksLikeInstagramPage(lines)) {
    const res = parseInstagramPage(lines);
    if (res.participants.length > 0) return res;
  }

  const list = parsePastedComments(rawText).map((p) => ({
    ...p,
    username: p.username.toLowerCase(),
  }));
  return { participants: list, mode: "list" };
}

export function isInstagramLink(text: string): boolean {
  return /instagram\.com\/(p|reel|reels|tv)\//i.test(text.trim());
}
