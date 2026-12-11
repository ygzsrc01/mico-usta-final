import type { NextFunction, Response } from "express";
import type { PoolClient } from "pg";
import { pool } from "../db.js";
import { hata, IstekHatasi, type AuthRequest } from "./kimlik.js";

// Route işleyicisini sarar: IstekHatasi kullanıcıya mesajıyla döner, diğer hatalar 500 olur ve loglanır.
export function sar(
  etiket: string,
  isleyici: (req: AuthRequest, res: Response, next: NextFunction) => Promise<unknown>,
) {
  return async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      await isleyici(req, res, next);
    } catch (e) {
      if (e instanceof IstekHatasi) {
        if (!res.headersSent) hata(res, e.durum, e.message);
        return;
      }
      console.error(`${etiket} HATASI:`, e);
      if (!res.headersSent) hata(res, 500, `${etiket.charAt(0)}${etiket.slice(1).toLocaleLowerCase("tr-TR")} sırasında bir hata oluştu.`);
    }
  };
}

// Verilen işi tek transaction içinde çalıştırır; hata olursa her şeyi geri alır.
export async function transaction<T>(is: (db: PoolClient) => Promise<T>): Promise<T> {
  const db = await pool.connect();
  try {
    await db.query("BEGIN");
    const sonuc = await is(db);
    await db.query("COMMIT");
    return sonuc;
  } catch (e) {
    await db.query("ROLLBACK").catch(() => undefined);
    throw e;
  } finally {
    db.release();
  }
}

// "YYYY-MM-DD" biçimini ve geçerli bir takvim günü olduğunu doğrular.
export function gunMu(deger: unknown): deger is string {
  if (typeof deger !== "string") return false;
  const eslesme = /^(\d{4})-(\d{2})-(\d{2})/.exec(deger);
  if (!eslesme) return false;
  const y = Number(eslesme[1]), a = Number(eslesme[2]), g = Number(eslesme[3]);
  const d = new Date(Date.UTC(y, a - 1, g));
  return d.getUTCFullYear() === y && d.getUTCMonth() === a - 1 && d.getUTCDate() === g;
}

// İstanbul saatine göre bugünün "YYYY-MM-DD" değeri.
export function bugunIstanbul() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul" }).format(new Date());
}

export const metinYaDaNull = (v: unknown, enFazla = 2000) =>
  typeof v === "string" && v.trim() ? v.trim().slice(0, enFazla) : null;
