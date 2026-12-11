import { manipulateAsync, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { istek } from "./client";
import { API_URL } from "./config";

// Backend dosya baytlarını almaz: imzalı adres verir, istemci görseli küçültüp doğrudan oraya yükler,
// sonra kaydı onaylatır (POST /api/assets/upload-url → PUT → POST /api/assets/{id}/confirm).
export type FotoAmaci = "BoatPhoto" | "RequestAttachment" | "JobLogPhoto";

export type YuklenenFoto = { assetId: string; yerelUri: string };

type YuklemeAdresi = {
  assetId: string;
  uploadUrl: string;
  httpMethod: string;
  requiredHeaders: Record<string, string>;
  maxImageDimension: number;
};

// Kamera ya da galeriden bir fotoğraf seçtirir; iptal edilirse null döner.
export async function fotografSec(kaynak: "kamera" | "galeri"): Promise<ImagePicker.ImagePickerAsset | null> {
  const izin =
    kaynak === "kamera"
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!izin.granted) {
    throw new Error(kaynak === "kamera" ? "Kamera izni verilmedi." : "Fotoğraf erişim izni verilmedi.");
  }
  const secenekler: ImagePicker.ImagePickerOptions = { mediaTypes: ["images"], quality: 1, exif: false };
  const sonuc =
    kaynak === "kamera"
      ? await ImagePicker.launchCameraAsync(secenekler)
      : await ImagePicker.launchImageLibraryAsync(secenekler);
  return sonuc.canceled ? null : sonuc.assets[0];
}

// Seçilen fotoğrafı uzun kenarı en çok `enUzunKenar` olacak şekilde küçültüp (EXIF de temizlenir) yükler.
export async function fotografYukle(
  foto: ImagePicker.ImagePickerAsset,
  amac: FotoAmaci,
  enUzunKenar = 1600,
): Promise<YuklenenFoto> {
  const buyuk = Math.max(foto.width, foto.height) > enUzunKenar;
  const kucuk = await manipulateAsync(
    foto.uri,
    buyuk ? [{ resize: foto.width >= foto.height ? { width: enUzunKenar } : { height: enUzunKenar } }] : [],
    { compress: 0.8, format: SaveFormat.JPEG },
  );

  const hedef = await istek<YuklemeAdresi>("/api/assets/upload-url", {
    method: "POST",
    body: JSON.stringify({ purpose: amac, contentType: "image/jpeg", fileName: `foto-${Date.now()}.jpg` }),
  });

  const adres = hedef.uploadUrl.startsWith("http") ? hedef.uploadUrl : `${API_URL}${hedef.uploadUrl}`;
  const govde = await (await fetch(kucuk.uri)).blob();
  const yanit = await fetch(adres, { method: hedef.httpMethod, headers: hedef.requiredHeaders, body: govde }).catch(() => null);
  if (!yanit?.ok) throw new Error("Fotoğraf yüklenemedi. İnternet bağlantınızı kontrol edip tekrar deneyin.");

  await istek(`/api/assets/${hedef.assetId}/confirm`, {
    method: "POST",
    body: JSON.stringify({ width: kucuk.width, height: kucuk.height }),
  });
  return { assetId: hedef.assetId, yerelUri: kucuk.uri };
}
