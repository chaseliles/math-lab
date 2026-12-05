/**
 * Turn common video page URLs into iframe embed URLs.
 * Returns null if we should only offer an external link.
 */

export type VideoEmbedInfo = {
  provider: "youtube" | "vimeo" | "other";
  embedUrl: string;
  /** Prefer privacy-enhanced / nocookie when available */
  title?: string;
};

export function parseVideoEmbed(rawUrl: string): VideoEmbedInfo | null {
  const url = String(rawUrl || "").trim();
  if (!url) return null;

  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return null;
  }

  const host = u.hostname.replace(/^www\./, "").toLowerCase();

  // YouTube: watch, youtu.be, embed, shorts
  if (
    host === "youtube.com" ||
    host === "m.youtube.com" ||
    host === "music.youtube.com" ||
    host === "youtube-nocookie.com"
  ) {
    let id = u.searchParams.get("v") || "";
    if (!id && u.pathname.startsWith("/embed/")) {
      id = u.pathname.split("/")[2] || "";
    }
    if (!id && u.pathname.startsWith("/shorts/")) {
      id = u.pathname.split("/")[2] || "";
    }
    if (!id && u.pathname.startsWith("/live/")) {
      id = u.pathname.split("/")[2] || "";
    }
    id = id.replace(/[^a-zA-Z0-9_-]/g, "");
    if (!id) return null;
    return {
      provider: "youtube",
      embedUrl: `https://www.youtube-nocookie.com/embed/${id}?rel=0`,
    };
  }

  if (host === "youtu.be") {
    const id = u.pathname.replace(/^\//, "").split("/")[0]?.replace(/[^a-zA-Z0-9_-]/g, "");
    if (!id) return null;
    return {
      provider: "youtube",
      embedUrl: `https://www.youtube-nocookie.com/embed/${id}?rel=0`,
    };
  }

  // Vimeo
  if (host === "vimeo.com" || host === "player.vimeo.com") {
    const parts = u.pathname.split("/").filter(Boolean);
    let id = "";
    if (host === "player.vimeo.com" && parts[0] === "video") {
      id = parts[1] || "";
    } else {
      // /123456789 or /channels/.../123 or /video/123
      id = parts.find((p) => /^\d+$/.test(p)) || "";
    }
    if (!id) return null;
    return {
      provider: "vimeo",
      embedUrl: `https://player.vimeo.com/video/${id}`,
    };
  }

  return null;
}

export function isProbablyVideoUrl(url: string): boolean {
  return parseVideoEmbed(url) != null;
}
