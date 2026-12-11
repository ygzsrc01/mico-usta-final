import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";

export type Rol = "Customer" | "Technician" | "Admin";

export interface AuthRequest extends Request {
  userId?: string;
  userRole?: Rol;
}

// Tüm yeni uçların kullandığı ortak yanıt biçimi: { success, data, error }
export function basari(res: Response, data: unknown, durum = 200) {
  return res.status(durum).json({ success: true, data, error: null });
}

export function hata(res: Response, durum: number, mesaj: string) {
  return res.status(durum).json({ success: false, data: null, error: { message: mesaj } });
}

// Bearer token'ı doğrular, kullanıcı kimliğini ve rolünü isteğe ekler.
export function kimlikDogrula(req: AuthRequest, res: Response, next: NextFunction) {
  const authorization = req.headers.authorization;

  if (!authorization?.startsWith("Bearer ")) {
    return hata(res, 401, "Oturum açmanız gerekiyor.");
  }

  const secret = process.env.JWT_SECRET;
  if (!secret) {
    return hata(res, 500, "JWT_SECRET tanımlanmamış.");
  }

  try {
    const decoded = jwt.verify(authorization.slice(7), secret) as jwt.JwtPayload;
    if (typeof decoded.sub !== "string") {
      return hata(res, 401, "Geçersiz oturum.");
    }
    req.userId = decoded.sub;
    req.userRole = decoded.role as Rol;
    return next();
  } catch {
    return hata(res, 401, "Geçersiz veya süresi dolmuş oturum.");
  }
}

// Belirtilen rollerden birine sahip olmayan isteği 403 ile durdurur.
export function rolGerekli(...roller: Rol[]) {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.userRole || !roller.includes(req.userRole)) {
      const mesaj =
        roller.length === 1 && roller[0] === "Customer"
          ? "Bu işlem müşteri hesabı gerektirir."
          : roller.length === 1 && roller[0] === "Technician"
            ? "Bu işlem usta hesabı gerektirir."
            : "Bu işlem için yetkiniz yok.";
      return hata(res, 403, mesaj);
    }
    return next();
  };
}

// Route içinde fırlatılıp tek yerde yakalanan, kullanıcıya gösterilecek hata.
export class IstekHatasi extends Error {
  constructor(public durum: number, mesaj: string) {
    super(mesaj);
  }
}
