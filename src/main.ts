import { isShikimoriHost } from "@/utils/host";
import { runFeatures } from "@/features";
import { startThemeBridge } from "@/theme";
import { version } from "../package.json";

function bootstrap(): void {
  console.info(`[shikimori-tweaks] v${version}`);
  runFeatures();
}

function startAll(): void {
  startThemeBridge();
  bootstrap();
}

/** document-start может прийти раньше, чем парсер создаст <html>. */
function whenDocumentElement(run: () => void): void {
  if (document.documentElement) {
    run();
    return;
  }

  const observer = new MutationObserver(() => {
    if (!document.documentElement) return;
    observer.disconnect();
    run();
  });
  observer.observe(document, { childList: true });
}

function whenBody(run: () => void): void {
  if (document.body) {
    run();
    return;
  }

  const observer = new MutationObserver(() => {
    if (!document.body) return;
    observer.disconnect();
    run();
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });
}

if (isShikimoriHost()) {
  whenDocumentElement(() => {
    whenBody(startAll);
  });
}
