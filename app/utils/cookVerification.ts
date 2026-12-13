/** Cook verification rows as the CRM shows them (from `/crm/cooks/verifications`). */

export type CookVerificationDoc = { label: string; url: string };

export type CookVerificationRow = {
  cookId: string;
  businessName: string;
  ownerName: string;
  phone: string;
  status: string;
  lat: number | null;
  lng: number | null;
  mapsUrl: string;
  submittedAt: string;
  submittedAtRaw: string;
  rejectionReason: string;
  photos: string[];
  docs: CookVerificationDoc[];
  hasDocuments: boolean;
};

function text(v: unknown): string {
  return typeof v === "string" ? v.trim() : "";
}

function coord(v: unknown): number | null {
  const n = typeof v === "number" ? v : Number(v);
  return v != null && v !== "" && Number.isFinite(n) ? n : null;
}

export function toCookVerificationRow(item: Record<string, unknown>, apiBase: string): CookVerificationRow {
  const user = (item.user ?? null) as Record<string, unknown> | null;
  const d = (item.documents ?? null) as Record<string, unknown> | null;
  const lat = coord(item.latitude);
  const lng = coord(item.longitude);
  const photos: string[] = [];
  const docs: CookVerificationDoc[] = [];
  if (d) {
    const raw = Array.isArray(d.kitchenPhotoUrls) ? d.kitchenPhotoUrls : [];
    for (const p of raw) {
      const url = crmAssetUrl(apiBase, p);
      if (!url) continue;
      if (crmIsPdf(url)) docs.push({ label: "Документ", url });
      else photos.push(url);
    }
    const cert = crmAssetUrl(apiBase, d.certificateUrl);
    if (cert) docs.push({ label: "Сертификат", url: cert });
    const health = crmAssetUrl(apiBase, d.healthCertUrl);
    if (health) docs.push({ label: "Санитарная книжка", url: health });
  }
  return {
    cookId: text(item.cookId) || text(item.id),
    businessName: text(item.businessName) || "—",
    ownerName: crmFullName(user),
    phone: text(user?.phone),
    status: text(item.verificationStatus),
    lat,
    lng,
    // 2GIS takes longitude first.
    mapsUrl: lat !== null && lng !== null ? `https://2gis.kz/almaty/geo/${lng}%2C${lat}` : "",
    submittedAt: d ? crmDate(d.submittedAt) : "—",
    submittedAtRaw: d ? text(d.submittedAt) : "",
    rejectionReason: text(d?.rejectionReason),
    photos,
    docs,
    hasDocuments: !!d,
  };
}
