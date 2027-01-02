/** Types and names for the "Аналитика сайта" page (GET /api/v1/crm/site-analytics). */

export type SiteRange = "today" | "7d" | "30d" | "90d";

export type SiteTotals = {
  visitors: number;
  views: number;
  /** Visitors who pressed at least one button */
  clickers: number;
  clicks: number;
};

export type SiteAnalytics = {
  range: SiteRange;
  from: number;
  to: number;
  bucketSeconds: number;
  totals: SiteTotals;
  /** `t` is the start of the hour or day, unix seconds */
  points: (SiteTotals & { t: number })[];
  /** `place` is null on the row that sums a button over the whole site */
  buttons: { button: string; place: string | null; clicks: number; visitors: number }[];
  pages: { page: string; lang: string; views: number; visitors: number }[];
  sources: { source: string; visitors: number }[];
};

export const SITE_BUTTONS: Record<string, string> = {
  app_store: "App Store",
  google_play: "Google Play",
  cook_open: "Стать поваром (открыть анкету)",
  cook_form: "Заполнить анкету (на странице повара)",
  cook_send: "Отправить анкету повара",
  contact_send: "Отправить сообщение",
  phone: "Позвонить",
  email: "Написать на почту",
};

export const SITE_PLACES: Record<string, string> = {
  header: "шапка",
  hero: "первый экран",
  app: "блок о приложении",
  cook: "блок для поваров",
  contact: "контакты",
  form: "анкета",
  footer: "подвал",
};

const PAGES: Record<string, string> = { home: "Главная", cook: "Анкета повара" };

export function sitePage(page: string, lang: string): string {
  return `${PAGES[page] ?? page}, ${lang === "kk" ? "казахский" : "русский"}`;
}

const SOURCES: Record<string, string> = {
  direct: "Прямой заход",
  instagram: "Instagram",
  facebook: "Facebook",
  tiktok: "TikTok",
  whatsapp: "WhatsApp",
  telegram: "Telegram",
  google: "Google",
  yandex: "Яндекс",
  "2gis": "2ГИС",
};

/** A known service, or the address of another site as is. */
export function siteSource(source: string): string {
  return SOURCES[source] ?? source;
}
