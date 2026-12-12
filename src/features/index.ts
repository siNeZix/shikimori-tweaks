import type { Feature } from "./types";
import { rutrackerSearch } from "./rutracker-search";
import { settingsPanel } from "./settings-panel";
import { detectHost } from "@/utils/host";
import { detectPage } from "@/utils/page";

const features: Feature[] = [rutrackerSearch, settingsPanel];

export function runFeatures(): void {
  const host = detectHost();
  const page = detectPage();

  for (const feature of features) {
    if (feature.hosts && !feature.hosts.includes(host)) continue;
    if (feature.pages && !feature.pages.includes(page)) continue;

    try {
      Promise.resolve(feature.run())
        .then(() => console.debug(`[shikimori-tweaks] ${feature.id}: ok`))
        .catch((err) => console.error(`[shikimori-tweaks] ${feature.id}: failed`, err));
    } catch (err) {
      console.error(`[shikimori-tweaks] ${feature.id}: failed`, err);
    }
  }
}

export { features };
