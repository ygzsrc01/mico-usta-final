
// Backend sözleşmesinin mobilde kullanılan kısmı (docs/postman koleksiyonundan).
export type Kategori = {
  id: string;
  name: string;
  slug: string;
  description: string;
  iconKey: string;
  sortOrder: number;
  serviceTypeCount: number;
};

export type Hizmet = {
  id: string;
  name: string;
  slug: string;
  serviceCategoryId: string;
  categoryName: string;
  basePrice: number; // temsilidir, tahsil edilmez
  estimatedDurationLabel: string;
  tags: string[];
  requiresInspection?: boolean;
};

// Tek hizmet (GET /api/services/{slug}): listeden farklı olarak açıklama ve kapsam gelir.
export type HizmetDetayi = Omit<Hizmet, "tags"> & {
  description: string;
  categorySlug: string;
  scopeItems: string[];
  tags: { value: string; weight: number }[];
  sampleQuestions: string[];
  subscriptionAddOnMonthlyPrice?: number;
};

export type Sayfali<T> = {
  items: T[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
};

export type Fiyatlandirma = {
  standard: { totalAmount: number }; // KDV dahil keşif bedeli
  priority: { totalAmount: number };
  currency: string;
  cardPaymentsEnabled?: boolean;
  paymentMode?: "iyzico" | "demo" | "kapali"; // "iyzico": iyzico ödeme sayfası, "demo": test kartı, "kapali": ödemesiz onay
};

export type OtpSonucu = {
  expiresInSeconds: number;
  resendAfterSeconds: number;
  devCode?: string | null;
};

export type Kullanici = {
  id: string;
  fullName: string;
  phoneNumber: string | null;
  email: string | null;
  role: "Customer" | "Technician" | "Admin";
  isProfileComplete: boolean;
  approvalStatus?: OnayDurumu; // yalnız usta hesaplarında: yeni usta adayı yönetici onaylayana kadar "Pending"
};

export type OnayDurumu = "Pending" | "Approved" | "Rejected";

export type UstaBasvurusu = {
  approvalStatus: OnayDurumu;
  approvalNote: string | null;
  submitted: boolean;
  appliedAt: string | null;
  fullName: string;
  phoneNumber: string | null;
  city: string | null;
  about: string | null;
  experienceYears: number | null;
  categoryIds: string[];
  cvAssetId: string | null;
  cvUrl: string | null;
  cvFileName: string | null;
};

export type UstaBasvuruGovdesi = {
  fullName: string;
  experienceYears: number;
  city: string;
  about: string;
  categoryIds: string[];
  cvAssetId?: string | null;
};

export type Tokenlar = {
  accessToken: string;
  accessTokenExpiresAt: string;
  refreshToken: string;
  refreshTokenExpiresAt: string;
  user: Kullanici;
};

export type Dil = "Turkish" | "English";

// GET/PUT /api/users/me
export type Profil = {
  id: string;
  fullName: string;
  phoneNumber: string | null;
  phoneNumberVerified: boolean;
  email: string | null;
  emailVerified: boolean;
  role: string;
  avatarAssetId: string | null;
  avatarUrl: string | null;
  isProfileComplete: boolean;
  smsNotificationsEnabled: boolean;
  emailNotificationsEnabled: boolean;
  preferredLanguage: Dil;
  calendarDigestEnabled: boolean;
  pushNotificationsEnabled?: boolean; // kendi backend'imiz; eski canlı API göndermez
};

// PUT /api/users/me gövdesi
export type ProfilGuncelleme = Pick<
  Profil,
  | "fullName"
  | "avatarAssetId"
  | "smsNotificationsEnabled"
  | "preferredLanguage"
  | "pushNotificationsEnabled"
>;

export type Bildirim = {
  id: string;
  type: string;
  title: string;
  body: string;
  serviceRequestId: string | null;
  createdAt: string;
  readAt: string | null;
};

export type Marina = {
  id: string;
  name: string;
  slug: string;
  city: string;
  district: string | null;
  latitude: number | null;
  longitude: number | null;
  contactPhone: string | null;
  hasBoatyard: boolean;
};

// Çekek yerleri (GET /api/boatyards)
export type CekekYeri = {
  id: string;
  name: string;
  city: string;
  district: string | null;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  contactPhone: string | null;
  imageUrl: string | null;
  createdAt: string;
};

export type AbonelikPaketi = {
  id: string;
  name: string;
  slug: string;
  summary: string;
  billingCycle: string;
  features: string[];
  isHighlighted: boolean;
  canApplyOnline: boolean;
  autoRenews: boolean;
  monthlyPrice: number | null;
  priceNote: string | null;
  allowances?: PaketHakki[];
};

export type PaketHakki = {
  id: string;
  name: string;
  serviceCategoryId: string | null;
  categoryName: string | null;
  quantity: number;
  unitLabel: string;
  isUnlimited: boolean;
  period: string;
};

export type TekneAboneligi = {
  id: string;
  status: "Active";
  startedAt: string;
  periodStart: string;
  periodEnd: string;
  monthlyPrice: number;
  plan: AbonelikPaketi;
  allowances: (PaketHakki & { used: number; remaining: number | null; isExtra?: boolean; extraMonthlyPrice?: number | null })[];
};

export type AbonelikPaketiDetayi = AbonelikPaketi & {
  inspectionFeeDiscountRate: number;
  hasDedicatedTechnician: boolean;
  allowances: PaketHakki[];
};

// --- Tekneler ---
export type Tekne = {
  id: string;
  name: string;
  manufacturer: string | null;
  model: string | null;
  productionYear: number | null;
  lengthInMeters: number | null;
  boatType?: string | null;
  hullNumber?: string | null;
  registryPort?: string | null;
  engineManufacturer: string | null;
  engineModel: string | null;
  homeMarinaId: string | null;
  homeMarinaName: string | null;
  berthNumber: string | null;
  photoAssetId: string | null;
  photoUrl: string | null;
  thumbnailUrl: string | null;
  isPrimary: boolean;
  isActive: boolean;
  engineHours: { hours: number } | null;
};

export type TekneGirdisi = {
  name: string;
  manufacturer: string | null;
  model: string | null;
  productionYear: number | null;
  lengthInMeters: number | null;
  homeMarinaId: string | null;
  berthNumber: string | null;
  photoAssetId: string | null;
  isPrimary: boolean;
  engineManufacturer: string | null;
  engineModel: string | null;
  boatType: string | null;
  hullNumber: string | null;
  registryPort: string | null;
};

// --- Talepler ---
export type TalepDurumu =
  | "PendingPayment"
  | "Requested"
  | "Quoted"
  | "Approved"
  | "Started"
  | "Completed"
  | "Cancelled";

export type TalepOzeti = {
  id: string;
  code: string;
  status: TalepDurumu;
  serviceNameSnapshot: string;
  categoryName?: string | null;
  boatId?: string | null;
  boatNameSnapshot: string | null;
  marinaNameSnapshot: string | null;
  appointmentDate: string;
  isPriority?: boolean;
  subscriptionAllowanceName?: string | null;
  startedAt?: string | null;
  completedAt?: string | null;
  boatEngineHours?: number | null;
  customerName?: string | null;
  inspectionFeeTotal: number;
  quotedTotalAmount: number | null;
  currency: string;
  assignedTechnicianName: string | null;
  createdAt: string;
  serviceChargeDue: boolean;
  assignmentPendingUntil?: string | null;
};

export type Ek = {
  mediaAssetId: string;
  url: string;
  thumbnailUrl: string | null;
  caption: string | null;
  kind: string;
};

export type IsGunlugu = {
  id: string;
  description: string;
  loggedAt: string;
  authorName: string | null;
  isSystemGenerated: boolean;
  assets: Ek[];
};

export type ZamanCizelgesiKaydi = {
  status: TalepDurumu;
  fromStatus: TalepDurumu | null;
  changedAt: string;
  changedByName: string | null;
  isSystemGenerated: boolean;
  note: string | null;
  logs: IsGunlugu[];
};

export type TalepDetayi = TalepOzeti & {
  customerNote: string | null;
  locationNote: string | null;
  quoteNote: string | null;
  quotedAmount: number | null;
  cancellationReason: string | null;
  attachments: Ek[];
  pendingAppointmentChange?: BekleyenRandevuDegisikligi | null;
  timeline: ZamanCizelgesiKaydi[];
  payment?: OdemeBilgisi | null;
  workItems?: YapilanIs[];
  rating?: { rating: number; comment: string | null } | null;
};

export type YapilanIs = { id: string; text: string; loggedAt: string; authorName: string | null };

// Başarılı ödeme (kartın yalnız son 4 hanesi)
export type OdemeBilgisi = {
  status: "Succeeded";
  amount: number;
  currency: string;
  cardBrand: string;
  cardLast4: string;
  isDemo: boolean;
  paidAt: string;
};

// POST /api/requests/{id}/payment/demo yanıtı
export type DemoOdemeSonucu = {
  payment: {
    id: string;
    status: "RequiresAction" | "Succeeded" | "Failed";
    amount: number;
    currency: string;
    cardBrand: string;
    cardLast4: string;
    failureReason: string | null;
    isDemo: boolean;
    paidAt: string | null;
  };
  requiresAction: { type: "3DSecure"; bankName: string; hint: string } | null;
  request: TalepDetayi | null;
};

export type TakvimIsi = {
  id: string;
  code: string;
  status: TalepDurumu;
  serviceNameSnapshot: string;
  categoryName?: string | null;
  boatNameSnapshot: string | null;
  marinaNameSnapshot: string | null;
  appointmentDate: string;
  appointmentSlot: string | null;
  isPriority: boolean;
};

export type TalepGirdisi = {
  serviceCategoryId: string;
  boatId: string;
  marinaId: string;
  appointmentDate: string;
  appointmentSlot: null;
  locationNote: string | null;
  customerNote: string | null;
  isPriority: false;
  attachmentAssetIds: string[];
  useSubscription?: boolean;
};

export type TalepOlusturSonucu = {
  serviceRequestId: string;
  paymentId: string | null;
  htmlContent: string | null;
  boatId: string | null;
};

// --- Tekne karnesi ---
export type MotorSaatiKaydi = {
  id: string;
  hours: number;
  change: number | null;
  recordedAt: string;
  recordedByOwner: boolean;
  recordedByName: string | null;
  serviceRequestCode: string | null;
};

export type ServisKaydi = {
  id: string;
  source: "Manual" | "MicoUsta";
  title: string;
  serviceDate: string;
  description: string | null;
  notes: string | null;
  providerName: string | null;
  engineHours: number | null;
  parts: string[];
  cost: number | null;
  currency: string;
  serviceRequestCode: string | null;
  workItems?: string[];
};

export type ServisKaydiGirdisi = {
  title: string;
  serviceDate: string;
  cost: number;
  description: string | null;
  notes: string | null;
  providerName: string | null;
  engineHours: number | null;
  parts: string[];
  attachmentAssetIds: string[];
};

export type GiderKategorisi =
  | "Fuel"
  | "Marina"
  | "Maintenance"
  | "Insurance"
  | "Accessory"
  | "Utilities"
  | "Dues"
  | "Subscription"
  | "Other";

export type Gider = {
  id: string;
  category: GiderKategorisi;
  expenseDate: string;
  description: string;
  amount: number;
  currency: string;
  source: "Manual" | "MicoUsta" | "ServiceRecord";
  serviceRequestCode: string | null;
};

export type GiderGirdisi = {
  category: GiderKategorisi;
  expenseDate: string;
  description: string;
  amount: number;
  attachmentAssetIds: string[];
};

export type GiderOzeti = {
  totalAmount: number;
  totalCount: number;
  currency: string;
  categories: { category: GiderKategorisi; amount: number; count: number }[];
};

export type BekleyenRandevuDegisikligi = {
  requestedAppointmentDate: string;
  reason: string | null;
  requestedAt: string;
};

// --- Ana sayfa özetleri ---
export type UstaGenelBakis = {
  openCount: number;
  todayCount: number;
  awaitingAcceptanceCount: number;
  completedThisMonth: number;
  completedTotal: number;
  rating: number | null;
  ratingCount: number;
};

// --- Yönetici (operasyon) ---
export type YoneticiPanel = {
  boatCount: number;
  boatsAddedThisMonth: number;
  boatsInService: number;
  pendingCount: number;
  unassignedCount: number;
  appointmentChangeCount: number;
  customerCount: number;
  technicianCount: number;
  revenueThisMonth: number;
  revenueChangePercent: number | null;
  completedThisYear: number;
  statusDistribution: { status: TalepDurumu; count: number }[];
  subscriptionDistribution: { plan: string; count: number }[];
  recentActivity: {
    serviceRequestId: string;
    status: TalepDurumu;
    at: string;
    serviceName: string;
    boatName: string | null;
    technicianName: string | null;
    amount: number | null;
  }[];
};

export type YoneticiTalebi = TalepOzeti & { customerName: string | null; technicianId: string | null; assignmentAccepted: boolean };

export type YoneticiUsta = {
  id: string;
  fullName: string | null;
  phoneNumber: string | null;
  openJobCount: number;
  expertiseAreas: string[];
  city: string | null;
  experienceYears: number | null;
};

export type RandevuIstegi = {
  id: string;
  serviceRequestId: string;
  code: string;
  customerName: string | null;
  currentAppointmentDate: string;
  requestedAppointmentDate: string;
  reason: string | null;
  requestedAt: string;
};

export type YonetimHizmeti = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  categoryId: string | null;
  categoryName: string | null;
  basePrice: number | null;
  durationLabel: string | null;
  tags: string[];
  requiresInspection?: boolean;
  isActive: boolean;
};

export type YonetimPaketi = AbonelikPaketi & { isActive: boolean; subscriberCount: number; allowances: PaketHakki[] };

export type YonetimUstasi = {
  id: string;
  fullName: string | null;
  phoneNumber: string | null;
  email: string | null;
  specialty: string | null;
  city: string | null;
  bio: string | null;
  certifications: string[];
  expertiseAreas: string[];
  isAvailable: boolean;
  isActive: boolean;
  memberSince: string;
  openJobCount: number;
  completedJobCount: number;
  rating: number | null;
  ratingCount: number;
  approvalStatus: OnayDurumu;
  approvalNote: string | null;
  experienceYears: number | null;
  appliedAt: string | null;
  cvUrl: string | null;
};

export type YonetimMusterisi = {
  id: string;
  fullName: string | null;
  phoneNumber: string | null;
  email: string | null;
  city: string | null;
  memberSince: string;
  isActive: boolean;
  boats: {
    id: string;
    name: string;
    model: string | null;
    year: number | null;
    engineHours: number | null;
    marinaName: string | null;
    lastServiceDate: string | null;
    nextServiceDate: string | null;
    planName: string;
    status: "InService" | "Active" | "Passive";
  }[];
};

export type UstaProfili = YonetimUstasi & {
  recentRatings?: { rating: number; comment: string | null; customerName: string | null; at: string }[];
};

export type Rapor = {
  title: string;
  summary: string;
  highlights: { label: string; value: string }[];
  rows: { title: string; subtitle: string; value: string; tone: "good" | "warn" | "bad" | "neutral" }[];
};
