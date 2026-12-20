import type { Participant } from "@/types/raffle";

export function makeId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `p_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export function normalizeUsername(raw: string): string {
  return raw
    .trim()
    .replace(/^@+/, "")
    .replace(/[\s,;:]+$/, "")
    .replace(/[^\w.]/g, "");
}

export function extractInstagramShortcode(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const match = trimmed.match(
    /instagram\.com\/(?:p|reel|reels|tv)\/([A-Za-z0-9_-]+)/i
  );
  if (match?.[1]) return match[1];
  // Direct shortcode fallback
  if (/^[A-Za-z0-9_-]{6,20}$/.test(trimmed)) return trimmed;
  return null;
}

/**
 * Parses pasted Instagram comments in multiple flexible formats:
 * - `@kullanici harika oyun!`
 * - `kullanici: katıldım`
 * - `kullanici\tharika oyun!`
 * - Alternating lines copied directly from Instagram web UI
 */
export function parsePastedComments(rawText: string): Participant[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) return [];

  const results: Participant[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Skip common Instagram UI noise lines
    if (
      /^(yanıtla|reply|beğen|like|\d+\s*(b|beğeni|gün|sa|hf|dk|sn|h|d|w)|tüm yanıtları gör|view all replies|düzenlendi|edited)$/i.test(
        line
      )
    ) {
      continue;
    }

    // Format 1: Tab-separated (from spreadsheets / Excel copy)
    if (line.includes("\t")) {
      const parts = line.split("\t").map((p) => p.trim());
      const user = normalizeUsername(parts[0] || "");
      const comment = parts.slice(1).join(" ").trim();
      if (user) {
        results.push({
          id: makeId(),
          username: user,
          comment: comment || "Çekilişe katıldı",
          source: "paste",
        });
        continue;
      }
    }

    // Format 2: @username followed by optional comment
    const atMatch = line.match(/^@([A-Za-z0-9._]{1,30})(?:\s*[:\-–—]\s*|\s+)?(.*)$/);
    if (atMatch) {
      const user = normalizeUsername(atMatch[1]);
      if (user) {
        results.push({
          id: makeId(),
          username: user,
          comment: atMatch[2]?.trim() || "Çekilişe katıldı",
          source: "paste",
        });
        continue;
      }
    }

    // Format 3: username: comment (colon / dash separated)
    const sepMatch = line.match(/^([A-Za-z0-9._]{2,30})\s*[:\-–—]\s*(.+)$/);
    if (sepMatch && !sepMatch[1].toLowerCase().startsWith("http")) {
      const user = normalizeUsername(sepMatch[1]);
      if (user) {
        results.push({
          id: makeId(),
          username: user,
          comment: sepMatch[2].trim(),
          source: "paste",
        });
        continue;
      }
    }

    // Format 4: Plain username on its own line (optionally followed by comment on next line)
    if (/^[A-Za-z0-9._]{2,30}$/.test(line) && !line.includes("..")) {
      const user = normalizeUsername(line);
      let comment = "Çekilişe katıldı";
      const next = lines[i + 1];
      if (
        next &&
        !/^@/.test(next) &&
        !/^[A-Za-z0-9._]{2,30}$/.test(next) &&
        !/^(yanıtla|reply|beğen|like|\d+\s*(gün|sa|hf|dk|sn|h|d|w))$/i.test(next)
      ) {
        comment = next;
        i++; // consume next line as comment
      }
      if (user) {
        results.push({
          id: makeId(),
          username: user,
          comment,
          source: "paste",
        });
      }
    }
  }

  return results;
}

function splitCsvLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export function parseCsvComments(csvText: string): Participant[] {
  const lines = csvText
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) return [];

  const first = lines[0];
  const delimiter =
    (first.match(/;/g)?.length || 0) > (first.match(/,/g)?.length || 0)
      ? ";"
      : ",";

  const headerCols = splitCsvLine(first, delimiter).map((h) =>
    h.toLowerCase().replace(/["']/g, "").trim()
  );

  const userIdx = headerCols.findIndex((h) =>
    /(username|user|kullanici|kullanıcı|author|owner|handle|nick|hesap)/i.test(h)
  );
  const commentIdx = headerCols.findIndex((h) =>
    /(comment|text|yorum|message|mesaj|content|icerik|içerik)/i.test(h)
  );
  const timeIdx = headerCols.findIndex((h) =>
    /(date|time|timestamp|tarih|created)/i.test(h)
  );

  const hasHeader = userIdx !== -1 || commentIdx !== -1;
  const startRow = hasHeader ? 1 : 0;
  const resolvedUserIdx = userIdx !== -1 ? userIdx : 0;
  const resolvedCommentIdx = commentIdx !== -1 ? commentIdx : 1;

  const results: Participant[] = [];

  for (let i = startRow; i < lines.length; i++) {
    const cols = splitCsvLine(lines[i], delimiter);
    const username = normalizeUsername(cols[resolvedUserIdx] || "");
    if (!username) continue;
    const comment = (cols[resolvedCommentIdx] || "").trim() || "Çekilişe katıldı";
    const timestamp = timeIdx !== -1 ? cols[timeIdx] : undefined;

    results.push({
      id: makeId(),
      username,
      comment,
      timestamp,
      source: "csv",
    });
  }

  return results;
}

export function parseJsonComments(jsonText: string): Participant[] {
  const parsed: unknown = JSON.parse(jsonText);
  let rows: unknown[] = [];

  if (Array.isArray(parsed)) {
    rows = parsed;
  } else if (parsed && typeof parsed === "object") {
    const obj = parsed as Record<string, unknown>;
    if (Array.isArray(obj.comments)) rows = obj.comments;
    else if (Array.isArray(obj.data)) rows = obj.data;
    else if (Array.isArray(obj.items)) rows = obj.items;
    else rows = [obj];
  }

  const results: Participant[] = [];

  for (const row of rows) {
    if (!row || typeof row !== "object") continue;
    const item = row as Record<string, unknown>;

    const fromObj =
      item.from && typeof item.from === "object"
        ? (item.from as Record<string, unknown>)
        : null;
    const ownerObj =
      item.owner && typeof item.owner === "object"
        ? (item.owner as Record<string, unknown>)
        : null;

    const rawUser =
      (typeof item.username === "string" && item.username) ||
      (typeof item.user === "string" && item.user) ||
      (typeof item.ownerUsername === "string" && item.ownerUsername) ||
      (typeof item.author === "string" && item.author) ||
      (typeof item.handle === "string" && item.handle) ||
      (fromObj && typeof fromObj.username === "string" ? fromObj.username : "") ||
      (ownerObj && typeof ownerObj.username === "string" ? ownerObj.username : "") ||
      "";

    const rawComment =
      (typeof item.comment === "string" && item.comment) ||
      (typeof item.text === "string" && item.text) ||
      (typeof item.body === "string" && item.body) ||
      (typeof item.message === "string" && item.message) ||
      "Çekilişe katıldı";

    const rawTime =
      (typeof item.timestamp === "string" && item.timestamp) ||
      (typeof item.created_at === "string" && item.created_at) ||
      undefined;

    const username = normalizeUsername(String(rawUser));
    if (!username) continue;

    results.push({
      id: makeId(),
      username,
      comment: rawComment.trim() || "Çekilişe katıldı",
      timestamp: rawTime,
      source: "json",
    });
  }

  return results;
}

export function dedupeParticipants(list: Participant[]): Participant[] {
  const seen = new Set<string>();
  const out: Participant[] = [];
  for (const p of list) {
    const key = p.username.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(p);
  }
  return out;
}

export function getDemoParticipants(): Participant[] {
  const samples: Array<[string, string]> = [
    ["burak.okey", "Kıraathaneden geldik, bilardo masasına kurulduk. Katıldım!"],
    ["zeynep_games", "Arkadaşlarla 101 atmak için sabırsızlanıyoruz, bol şans!"],
    ["emirhan.fps", "Beğendim, takip ettim, yorumumu da bıraktım. Haydi bakalım!"],
    ["elif.kaya", "Game with Friends tayfasına selamlar, çekilişte yerimizi aldık."],
    ["kerem.istaka", "8 topu cebe sokan bu çekilişi de kazanır!"],
    ["selin_plays", "Tavla ve dama ekibi burada, herkese bol şans."],
    ["mertcan.gg", "Çaylar bizden, anahtar sizden olsun! Katıldım."],
    ["ayse.nur", "Uzun zamandır beklediğimiz oyun, şans bizden yana olsun."],
    ["batuhan.tr", "Satrançta mat edemedim bari çekilişte güleyim."],
    ["deniz_ak", "Takip + beğeni + yorum tamam. İyi şanslar herkese!"],
    ["furkan.dev", "Kafede okey parası vermekten kurtulduk, katıldım!"],
    ["ecem.v", "Ekipçe toplandık bu geceye hazırız, bol şanslar."],
    ["yusuf.k", "İyi olan kazansın ama bana çıkarsa fena olmaz."],
    ["berfin.m", "Bilardo güncellemesi çok güzel görünüyor, katıldım!"],
    ["caner_34", "Sonunda etiket şartı olmayan tertemiz çekiliş, helal olsun."],
    ["irem.oz", "Şansımı deniyorum, herkese bol şans arkadaşlar!"],
    ["onur.tas", "Taşlar dizildi, ıstaka hazır, çekilişi bekliyoruz."],
    ["tugce.s", "Hem takip ettim hem beğendim, hadi çık artık!"],
  ];

  return samples.map(([username, comment]) => ({
    id: makeId(),
    username,
    comment,
    source: "demo",
  }));
}
