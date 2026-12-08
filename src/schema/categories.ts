export type FieldKind = "text" | "textarea" | "number";

export type FieldDef = {
  key: string;
  label: string;
  kind: FieldKind;
};

export type Subcategory = {
  id: string;
  title: string;
  fields?: FieldDef[];
};

export type Category = {
  id: string;
  title: string;
  subcategories?: Subcategory[];
  fields: FieldDef[];
  rated?: boolean;
  /** Game tiers F→S instead of star ratings. */
  tiered?: boolean;
};

const altTitle: FieldDef = { key: "altTitle", label: "Альтернативное название", kind: "text" };

const released: FieldDef = { key: "released", label: "Дата выхода", kind: "text" };

const playtime: FieldDef = { key: "playtime", label: "Время прохождения", kind: "text" };

const author: FieldDef = { key: "author", label: "Автор", kind: "text" };

const director: FieldDef = { key: "director", label: "Режиссёр", kind: "text" };

const infoFields: FieldDef[] = [altTitle, released];

const bookFields: FieldDef[] = [altTitle, author, released];

const studio: FieldDef = { key: "studio", label: "Студия", kind: "text" };

const screenFields: FieldDef[] = [altTitle, director, released];

const animeFields: FieldDef[] = [altTitle, studio, released];

const developer: FieldDef = { key: "developer", label: "Разработчик", kind: "text" };

const publisher: FieldDef = { key: "publisher", label: "Издатель", kind: "text" };

const gameFields: FieldDef[] = [...infoFields, developer, publisher, playtime];

const queueSubs: Subcategory[] = [
  { id: "аниме", title: "Аниме", fields: animeFields },
  { id: "фильмы", title: "Фильмы", fields: screenFields },
  { id: "сериалы", title: "Сериалы", fields: screenFields },
  { id: "мультфильмы", title: "Мультфильмы", fields: screenFields },
  { id: "мультсериалы", title: "Мультсериалы", fields: screenFields },
  { id: "книги", title: "Книги", fields: bookFields },
];

export const RATINGS = [0, 1, 2, 3, 4, 5] as const;

/** Ascending quality: F < E < D < C < B < A < S. Stored rating is 1…7; 0 = none. */
export const TIERS = ["F", "E", "D", "C", "B", "A", "S"] as const;
export type Tier = (typeof TIERS)[number];

export const categories: Category[] = [
  {
    id: "игры",
    title: "Игры",
    rated: false,
    tiered: true,
    subcategories: [
      { id: "сюжетные", title: "Сюжетные" },
      { id: "без сюжета", title: "Без Сюжета" },
      { id: "условно", title: "Условно" },
      { id: "моды", title: "Моды" },
      { id: "dlc", title: "DLC" },
      { id: "брошено", title: "Брошено" },
    ],
    fields: gameFields,
  },
  {
    id: "аниме",
    title: "Аниме",
    subcategories: [
      { id: "сериалы", title: "Сериалы", fields: animeFields },
      { id: "фильмы", title: "Фильмы", fields: animeFields },
      { id: "ova", title: "OVA" },
      { id: "хентай", title: "Хентай" },
    ],
    fields: animeFields,
  },
  {
    id: "манга",
    title: "Манга",
    subcategories: [
      { id: "манга", title: "Манга" },
      { id: "хентай", title: "Хентай" },
    ],
    fields: bookFields,
  },
  {
    id: "кино",
    title: "Кино",
    subcategories: [
      { id: "фильмы", title: "Фильмы", fields: screenFields },
      { id: "сериалы", title: "Сериалы", fields: screenFields },
    ],
    fields: infoFields,
  },
  {
    id: "мульт",
    title: "Мульт",
    subcategories: [
      { id: "мультфильмы", title: "Мультфильмы", fields: screenFields },
      { id: "мультсериалы", title: "Мультсериалы", fields: screenFields },
    ],
    fields: infoFields,
  },
  {
    id: "стендап",
    title: "Стендап",
    fields: bookFields,
  },
  {
    id: "книги",
    title: "Книги",
    fields: bookFields,
  },
  ...[
    { id: "планы", title: "Планы" },
    { id: "ожидание", title: "Ожидание" },
    { id: "анонс", title: "Анонс" },
    { id: "пересмотр", title: "Пересмотр" },
    { id: "брошено", title: "Брошено" },
  ].map(
    (item): Category => ({
      id: item.id,
      title: item.title,
      rated: false,
      subcategories: queueSubs,
      fields: infoFields,
    }),
  ),
];

export function categoryById(id: string): Category | undefined {
  return categories.find((category) => category.id === id);
}

export function fieldsFor(categoryId: string | null | undefined, subcategoryId?: string | null): FieldDef[] {
  const category = categoryId ? categoryById(categoryId) : undefined;
  if (!category) return [];
  const sub = category.subcategories?.find((item) => item.id === subcategoryId);
  return sub?.fields ?? category.fields;
}

export function ratingLabel(rating: number): string {
  return rating === 0 ? "без оценки" : `${rating} из 5`;
}

export function tierOf(rating: number): Tier | null {
  if (rating < 1 || rating > TIERS.length) return null;
  return TIERS[rating - 1];
}

export function tierFolder(rating: number): string {
  return tierOf(rating) ?? "0";
}

export function tierLabel(rating: number): string {
  const tier = tierOf(rating);
  return tier ? `Tier ${tier}` : "без тира";
}

export function usesRating(categoryId: string | null | undefined): boolean {
  if (!categoryId) return true;
  const category = categoryById(categoryId);
  if (!category || category.tiered) return false;
  return category.rated !== false;
}

export function usesTier(categoryId: string | null | undefined): boolean {
  if (!categoryId) return false;
  return categoryById(categoryId)?.tiered === true;
}

export function usesScore(categoryId: string | null | undefined): boolean {
  return usesRating(categoryId) || usesTier(categoryId);
}

export function placement(
  category: string,
  subcategory: string | null,
  rating: number,
): string {
  const parts = [category, subcategory];
  if (usesTier(category)) parts.push(tierFolder(rating));
  else if (usesRating(category)) parts.push(String(rating));
  return parts.filter((part) => Boolean(part)).join("/");
}

/** Tier F is always linked to the dropped games shelf. */
export const GAME_DROPPED_SUB = "брошено";
export const GAME_TIER_F = 1;

export function isGameNtfs(fields: Record<string, string> | undefined): boolean {
  return (fields?.ntfs ?? "").trim() === "1";
}

export function isCinema(fields: Record<string, string> | undefined): boolean {
  return (fields?.cinema ?? "").trim() === "1";
}

export function filmFranchise(fields: Record<string, string> | undefined): string {
  return (fields?.franchise ?? "").trim();
}

export function isBook(category: string | null | undefined, subcategory: string | null | undefined): boolean {
  return category === "книги" || subcategory === "книги";
}

export function usesAuthor(category: string | null | undefined, subcategory: string | null | undefined): boolean {
  return isBook(category, subcategory) || category === "стендап" || category === "манга";
}

const SCREEN_SUBS = new Set(["фильмы", "сериалы", "мультфильмы", "мультсериалы"]);

export function usesStudio(category: string | null | undefined, subcategory: string | null | undefined): boolean {
  return category === "аниме" || subcategory === "аниме";
}

export function usesDirector(
  category: string | null | undefined,
  subcategory: string | null | undefined,
): boolean {
  if (category === "аниме") return false;
  return Boolean(subcategory && SCREEN_SUBS.has(subcategory));
}

export const FILM_SUB = "фильмы";
export const TOON_FILM_SUB = "мультфильмы";

export function usesCinema(category: string | null | undefined, subcategory: string | null | undefined): boolean {
  if (category === "кино" && subcategory === FILM_SUB) return true;
  return category === "мульт" && subcategory === TOON_FILM_SUB;
}

const SHOW_SUB = "сериалы";

export function usesFranchise(category: string | null | undefined, subcategory: string | null | undefined): boolean {
  if (!subcategory) return false;
  if (category === "аниме") return true;
  if (category === "кино") return subcategory === FILM_SUB || subcategory === SHOW_SUB;
  return subcategory === FILM_SUB;
}

export function inFranchiseShelf(category: string, subcategory: string | null | undefined): boolean {
  return usesFranchise(category, subcategory);
}

export type NtfsFilter = "on" | "off";
