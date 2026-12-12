export type ShikimoriHost = "main" | "other";

function isLocalPreviewHost(hostname = location.hostname): boolean {
  return (
    import.meta.env.DEV &&
    (hostname === "localhost" ||
      hostname === "127.0.0.1" ||
      hostname === "[::1]" ||
      hostname.endsWith(".local"))
  );
}

/** Реальный домен Шикимори, без dev-preview. */
export function isShikimoriDomain(hostname = location.hostname): boolean {
  return hostname === "shikimori.io";
}

export function detectHost(hostname = location.hostname): ShikimoriHost {
  if (isLocalPreviewHost(hostname) || isShikimoriDomain(hostname)) return "main";
  return "other";
}

export function isShikimoriHost(hostname = location.hostname): boolean {
  return isLocalPreviewHost(hostname) || isShikimoriDomain(hostname);
}
