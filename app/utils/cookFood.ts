/** Dishes and menus as the CRM shows them (auto-imported by Nuxt from app/utils). */

type Rec = Record<string, unknown>;

export type CrmCookInfo = {
  id: string;
  /** Kitchen name, or the person's name when it is empty. */
  name: string;
  person: string;
  phone: string;
};

export type CrmDishRow = {
  id: string;
  name: string;
  description: string;
  price: string;
  image: string;
  category: string;
  tags: string[];
  isAvailable: boolean | null;
  preparationType: string;
  cookingMin: number;
  portions: number;
  calories: number | null;
  createdAt: string;
  cook: CrmCookInfo;
};

export type CrmMenuRow = {
  id: string;
  date: string;
  dishes: CrmDishRow[];
  createdAt: string;
  cook: CrmCookInfo;
};

function str(v: unknown): string {
  return typeof v === "string" ? v.trim() : "";
}

function num(v: unknown): number | null {
  if (v == null || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function toCook(item: Rec): CrmCookInfo {
  const cook = (item.cook ?? null) as Rec | null;
  const user = (cook?.user ?? null) as Rec | null;
  const person = crmFullName(user);
  return {
    id: str(item.cookId) || str(cook?.id),
    name: str(cook?.businessName) || person || "—",
    person,
    phone: str(user?.phone),
  };
}

export function toDishRow(item: Rec, apiBase: string, cook: CrmCookInfo = toCook(item)): CrmDishRow {
  const category = str(item.category);
  return {
    id: String(item.id ?? ""),
    name: str(item.name) || "—",
    description: str(item.description),
    price: crmMoney(item.price),
    image: crmAssetUrl(apiBase, item.imageUrl),
    // "general" is what the API stores when the cook chose no category.
    category: category === "general" ? "" : category,
    tags: Array.isArray(item.tags) ? item.tags.map(str).filter(Boolean) : [],
    isAvailable: typeof item.isAvailable === "boolean" ? item.isAvailable : null,
    preparationType: str(item.preparationType),
    cookingMin: Math.max(0, num(item.cookingTime) ?? 0),
    portions: Math.max(1, num(item.portionCount) ?? 1),
    calories: num(item.calories),
    createdAt: crmDate(item.createdAt),
    cook,
  };
}

export function toMenuRow(item: Rec, apiBase: string): CrmMenuRow {
  const cook = toCook(item);
  const dishes = Array.isArray(item.dishes) ? (item.dishes as Rec[]) : [];
  return {
    id: String(item.id ?? ""),
    date: crmDay(item.date),
    dishes: dishes.map((d) => toDishRow(d, apiBase, cook)),
    createdAt: crmDate(item.createdAt),
    cook,
  };
}

/** A calendar day the API stores as UTC midnight: read it in UTC so it never shifts. */
export function crmDay(value: unknown): string {
  const d = new Date(typeof value === "string" ? value : Number.NaN);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    weekday: "short",
    timeZone: "UTC",
  }).format(d);
}

export function crmPreparationLabel(type: string): string {
  if (type === "FAST") return "Быстрое";
  if (type === "LONG") return "Долгое";
  return type || "—";
}

export function crmDishesCount(n: number): string {
  return `${n} ${crmPlural(n, ["блюдо", "блюда", "блюд"])}`;
}
