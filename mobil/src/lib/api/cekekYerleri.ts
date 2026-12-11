
import { istek } from "./client";
import type { CekekYeri } from "./tipler";

// Backend üzerinden çekek yerlerini getirir.
export const cekekYerleriniGetir = async () =>
  istek<CekekYeri[]>("/api/boatyards");
