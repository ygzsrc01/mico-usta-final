
import { istek } from "./client";
import type { Marina } from "./tipler";

// Herkese açık uç. "Diğer" kaydı gösterilmez.
export const marinalariGetir = async () =>
  (await istek<Marina[]>("/api/marinas")).filter(
    (m) => m.slug !== "diger"
  );
