import type { ShikimoriHost } from "@/utils/host";
import type { ShikimoriPage } from "@/utils/page";

export interface Feature {
  /** Уникальный id фичи */
  id: string;
  /** Короткое описание */
  name: string;
  /** На каких хостах включать. Пусто = везде на shikimori.io */
  hosts?: readonly ShikimoriHost[];
  /** На каких типах страниц включать. Пусто = на всех */
  pages?: readonly ShikimoriPage[];
  /** Запуск фичи */
  run: () => void | Promise<void>;
}
