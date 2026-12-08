import { useCallback, useEffect, useMemo, useRef, useState, type TouchEvent } from "react";
import { errorText, listEntries } from "./api";
import { AddDialog } from "./components/AddDialog";
import { CatalogMenu, DeleteDialog, MoveDialog } from "./components/CatalogMenu";
import { CardDialog } from "./components/CardDialog";
import { CategoryIcon, HomeIcon } from "./components/CategoryIcon";
import { Cover } from "./components/Cover";
import { CoverZoom } from "./components/CoverZoom";
import { HomeDrift } from "./components/HomeDrift";
import {
  categories,
  categoryById,
  FILM_SUB,
  TOON_FILM_SUB,
  filmFranchise,
  isCinema,
  isGameNtfs,
  ratingLabel,
  tierLabel,
  tierOf,
  inFranchiseShelf,
  usesCinema,
  usesRating,
  usesScore,
  usesTier,
  type Category,
  type NtfsFilter,
} from "./schema/categories";
import {
  compareEntries,
  defaultSortDir,
  type SortDir,
  type SortKey,
} from "./schema/sort";
import type { Entry } from "./types";
import { displayTitle, releaseYear } from "./title";
import "./App.css";

const bottomMenu = new Set(["планы", "ожидание", "анонс", "пересмотр", "брошено"]);
const CINEMA_VIEW = "кинотеатр";
const NTFS_VIEW = "ntfs";
const FRANCHISE_PREFIX = "franchise:";

type FranchiseShelf = { key: string; name: string; count: number };

function franchiseKey(name: string): string {
  return name.trim().toLocaleLowerCase("ru");
}

function CategoryTree({
  items,
  tail,
  currentId,
  currentSub,
  expandedId,
  counts,
  shelfCounts,
  cinemaCounts,
  cinemaActive,
  ntfsCount,
  ntfsActive,
  franchises,
  franchiseActive,
  homeCount,
  onHome,
  onCategory,
  onToggle,
  onSub,
  onCinema,
  onNtfs,
  onFranchise,
}: {
  items: Category[];
  tail: Category[];
  currentId?: string;
  currentSub: string | null;
  expandedId: string | null;
  counts: Map<string, number>;
  shelfCounts: Map<string, number>;
  cinemaCounts: Map<string, number>;
  cinemaActive: boolean;
  ntfsCount: number;
  ntfsActive: boolean;
  franchises: Map<string, FranchiseShelf[]>;
  franchiseActive: string | null;
  homeCount: number;
  onHome: () => void;
  onCategory: (id: string) => void;
  onToggle: (id: string) => void;
  onSub: (id: string, sub: string) => void;
  onCinema: (id: string) => void;
  onNtfs: (id: string) => void;
  onFranchise: (id: string, key: string) => void;
}) {
  const [franchiseOpen, setFranchiseOpen] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    if (!currentId || !franchiseActive) return;
    setFranchiseOpen((current) => {
      if (current.has(currentId)) return current;
      const next = new Set(current);
      next.add(currentId);
      return next;
    });
  }, [currentId, franchiseActive]);

  function toggleFranchiseFolder(categoryId: string) {
    setFranchiseOpen((current) => {
      const next = new Set(current);
      if (next.has(categoryId)) next.delete(categoryId);
      else next.add(categoryId);
      return next;
    });
  }

  function branch(item: Category) {
    const subs = item.subcategories ?? [];
    const open = expandedId === item.id;
    const selected = item.id === currentId;
    return (
      <div key={item.id} className="nav-branch">
        <div className={selected ? "nav-menu-item on" : "nav-menu-item"}>
          <button type="button" className="nav-menu-main" onClick={() => onCategory(item.id)}>
            <CategoryIcon id={item.id} />
            <span className="nav-menu-label">{item.title}</span>
            <span className="nav-menu-qty">{counts.get(item.id) ?? 0}</span>
          </button>
          {subs.length > 0 && (
            <button
              type="button"
              className={open ? "nav-chevron on" : "nav-chevron"}
              aria-expanded={open}
              aria-label={`Подкатегории: ${item.title}`}
              onClick={() => onToggle(item.id)}
            >
              <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
                <path fill="currentColor" d="M8.2 9.2 12 13l3.8-3.8 1.3 1.3L12 15.6 6.9 10.5l1.3-1.3Z" />
              </svg>
            </button>
          )}
        </div>
        {open && subs.length > 0 && (
          <div className="nav-subs">
            {subs.map((sub) => {
              const on = selected && currentSub === sub.id;
              return (
                <div key={sub.id} className="nav-sub-group">
                  <button
                    type="button"
                    className={on ? "nav-sub on" : "nav-sub"}
                    onClick={() => onSub(item.id, sub.id)}
                  >
                    <span className="nav-menu-label">{sub.title}</span>
                    <span className="nav-menu-qty">{shelfCounts.get(`${item.id}\0${sub.id}`) ?? 0}</span>
                  </button>
                  {usesCinema(item.id, sub.id) && (
                    <button
                      type="button"
                      className={selected && cinemaActive ? "nav-sub on" : "nav-sub"}
                      onClick={() => onCinema(item.id)}
                    >
                      <span className="nav-menu-label">Кинотеатр</span>
                      <span className="nav-menu-qty">{cinemaCounts.get(item.id) ?? 0}</span>
                    </button>
                  )}
                  {sub.id === FILM_SUB && item.id !== "кино" && item.id !== "аниме" && (
                    <FranchiseFolder
                      categoryId={item.id}
                      shelves={franchises.get(item.id) ?? []}
                      selected={selected}
                      franchiseActive={franchiseActive}
                      open={franchiseOpen.has(item.id)}
                      onToggle={toggleFranchiseFolder}
                      onFranchise={onFranchise}
                    />
                  )}
                </div>
              );
            })}
            {(item.id === "кино" || item.id === "аниме") && (
              <FranchiseFolder
                categoryId={item.id}
                shelves={franchises.get(item.id) ?? []}
                selected={selected}
                franchiseActive={franchiseActive}
                open={franchiseOpen.has(item.id)}
                onToggle={toggleFranchiseFolder}
                onFranchise={onFranchise}
              />
            )}
            {item.id === "игры" && (
              <button
                type="button"
                className={selected && ntfsActive ? "nav-sub on" : "nav-sub"}
                onClick={() => onNtfs(item.id)}
              >
                <span className="nav-menu-label">NTFS</span>
                <span className="nav-menu-qty">{ntfsCount}</span>
              </button>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <>
      <button
        type="button"
        className={currentId ? "nav-menu-item" : "nav-menu-item on"}
        onClick={onHome}
      >
        <HomeIcon />
        <span className="nav-menu-label">Главная</span>
        <span className="nav-menu-qty">{homeCount}</span>
      </button>
      {items.map(branch)}
      {tail.length > 0 && <hr className="nav-menu-sep" />}
      {tail.map(branch)}
    </>
  );
}

function FranchiseFolder({
  categoryId,
  shelves,
  selected,
  franchiseActive,
  open,
  onToggle,
  onFranchise,
}: {
  categoryId: string;
  shelves: FranchiseShelf[];
  selected: boolean;
  franchiseActive: string | null;
  open: boolean;
  onToggle: (categoryId: string) => void;
  onFranchise: (id: string, key: string) => void;
}) {
  if (shelves.length === 0) return null;
  const total = shelves.reduce((sum, shelf) => sum + shelf.count, 0);
  const active = selected && franchiseActive !== null;
  return (
    <div className="nav-franchise">
      <button
        type="button"
        className={active ? "nav-sub on" : "nav-sub"}
        aria-expanded={open}
        onClick={() => onToggle(categoryId)}
      >
        <span className="nav-menu-label">Франшиза</span>
        <span className="nav-menu-qty">{total}</span>
      </button>
      {open && (
        <div className="nav-franchises">
          {shelves.map((shelf) => (
            <button
              key={shelf.key}
              type="button"
              className={selected && franchiseActive === shelf.key ? "nav-sub on" : "nav-sub"}
              onClick={() => onFranchise(categoryId, shelf.key)}
            >
              <span className="nav-menu-label">{shelf.name}</span>
              <span className="nav-menu-qty">{shelf.count}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function recordsLabel(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return "запись";
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return "записи";
  return "записей";
}

function byTitle(left: Entry, right: Entry): number {
  return displayTitle(left.title).localeCompare(displayTitle(right.title), "ru");
}

export default function App() {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [homeQuery, setHomeQuery] = useState("");
  const [catalogQuery, setCatalogQuery] = useState("");
  const [error, setError] = useState("");
  const [adding, setAdding] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const [railOpen, setRailOpen] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [sortMenuOpen, setSortMenuOpen] = useState(false);
  const [selectedPath, setSelectedPath] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [menu, setMenu] = useState<{ path: string; x: number; y: number } | null>(null);
  const [movingPath, setMovingPath] = useState<string | null>(null);
  const [deletingPath, setDeletingPath] = useState<string | null>(null);
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [subcategory, setSubcategory] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("title");
  const [sortDir, setSortDir] = useState<SortDir>("asc");
  const [ntfsFilter, setNtfsFilter] = useState<NtfsFilter>("off");
  const swipeStart = useRef<{ x: number; y: number } | null>(null);

  const reload = useCallback(async (nextPath?: string) => {
    const next = await listEntries();
    setEntries(next);
    setSelectedPath((current) => {
      const preferred = nextPath === undefined ? current : nextPath;
      return preferred && next.some((entry) => entry.relativePath === preferred)
        ? preferred
        : null;
    });
  }, []);

  useEffect(() => {
    let active = true;
    listEntries()
      .then((next) => {
        if (active) setEntries(next);
      })
      .catch((caught) => {
        if (active) setError(errorText(caught));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      if (sortMenuOpen) {
        setSortMenuOpen(false);
        return;
      }
      if (navOpen) {
        setNavOpen(false);
        return;
      }
      setAdding(false);
      if (editing) {
        setEditing(false);
        setSelectedPath(null);
      } else if (selectedPath) {
        setSelectedPath(null);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [editing, selectedPath, navOpen, sortMenuOpen]);

  useEffect(() => {
    if (!navOpen) return;
    function onPointer(event: PointerEvent) {
      const target = event.target as Node | null;
      if (!target) return;
      if (document.getElementById("nav-menu")?.contains(target)) return;
      if (document.getElementById("menu-fab")?.contains(target)) return;
      setNavOpen(false);
    }
    window.addEventListener("pointerdown", onPointer);
    return () => window.removeEventListener("pointerdown", onPointer);
  }, [navOpen]);

  useEffect(() => {
    if (!sortMenuOpen) return;
    function onPointer(event: PointerEvent) {
      const target = event.target as Node | null;
      if (!target) return;
      if (document.getElementById("catalog-sort-wrap")?.contains(target)) return;
      setSortMenuOpen(false);
    }
    window.addEventListener("pointerdown", onPointer);
    return () => window.removeEventListener("pointerdown", onPointer);
  }, [sortMenuOpen]);

  const current = categoryId ? categoryById(categoryId) : undefined;
  const subs = current?.subcategories ?? [];
  const cinemaView = subcategory === CINEMA_VIEW;
  const ntfsView = subcategory === NTFS_VIEW;
  const franchiseActive = subcategory.startsWith(FRANCHISE_PREFIX)
    ? subcategory.slice(FRANCHISE_PREFIX.length)
    : null;
  const franchiseView = franchiseActive !== null;
  const filterSub =
    cinemaView || ntfsView || franchiseView || subs.length === 0
      ? null
      : subs.some((item) => item.id === subcategory)
        ? subcategory
        : null;
  const addSub = cinemaView
    ? current?.id === "мульт"
      ? TOON_FILM_SUB
      : FILM_SUB
    : franchiseView
      ? FILM_SUB
      : filterSub ?? subs[0]?.id;

  const counts = useMemo(() => {
    const map = new Map<string, number>();
    for (const entry of entries) {
      map.set(entry.category, (map.get(entry.category) ?? 0) + 1);
    }
    return map;
  }, [entries]);

  const shelfCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const entry of entries) {
      const key = `${entry.category}\0${entry.subcategory ?? ""}`;
      map.set(key, (map.get(key) ?? 0) + 1);
    }
    return map;
  }, [entries]);

  const cinemaCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const entry of entries) {
      if (!usesCinema(entry.category, entry.subcategory) || !isCinema(entry.fields)) continue;
      map.set(entry.category, (map.get(entry.category) ?? 0) + 1);
    }
    return map;
  }, [entries]);

  const ntfsCount = useMemo(
    () => entries.filter((entry) => entry.category === "игры" && isGameNtfs(entry.fields)).length,
    [entries],
  );

  const franchises = useMemo(() => {
    const grouped = new Map<string, Map<string, FranchiseShelf>>();
    for (const entry of entries) {
      if (!inFranchiseShelf(entry.category, entry.subcategory)) continue;
      const name = filmFranchise(entry.fields);
      const key = franchiseKey(name);
      if (!key) continue;
      let bucket = grouped.get(entry.category);
      if (!bucket) {
        bucket = new Map();
        grouped.set(entry.category, bucket);
      }
      const found = bucket.get(key);
      if (found) found.count += 1;
      else bucket.set(key, { key, name, count: 1 });
    }
    const result = new Map<string, FranchiseShelf[]>();
    for (const [category, bucket] of grouped) {
      result.set(
        category,
        [...bucket.values()].sort((left, right) => left.name.localeCompare(right.name, "ru")),
      );
    }
    return result;
  }, [entries]);

  const franchiseNames = useMemo(() => {
    const names = new Map<string, string>();
    for (const shelves of franchises.values()) {
      for (const shelf of shelves) names.set(shelf.key, shelf.name);
    }
    return [...names.values()].sort((left, right) => left.localeCompare(right, "ru"));
  }, [franchises]);

  const activeFranchise =
    franchiseActive === null
      ? ""
      : (franchises.get(current?.id ?? "") ?? []).find((shelf) => shelf.key === franchiseActive)?.name ??
        franchiseActive;

  const categoryEntries = useMemo(() => {
    if (!current) return [];
    let list = entries.filter((entry) => entry.category === current.id);
    if (current.id === "игры" && !ntfsView && ntfsFilter === "off") {
      list = list.filter((entry) => !isGameNtfs(entry.fields));
    }
    return list;
  }, [entries, current, ntfsFilter, ntfsView]);

  const pageEntries = useMemo(() => {
    const filtered = cinemaView
      ? categoryEntries.filter((entry) => usesCinema(entry.category, entry.subcategory) && isCinema(entry.fields))
      : franchiseView
        ? categoryEntries.filter(
            (entry) =>
              inFranchiseShelf(entry.category, entry.subcategory) &&
              franchiseKey(filmFranchise(entry.fields)) === franchiseActive,
          )
        : ntfsView
          ? categoryEntries.filter((entry) => isGameNtfs(entry.fields))
          : filterSub
            ? categoryEntries.filter((entry) => entry.subcategory === filterSub)
            : categoryEntries;
    return filtered.slice().sort((left, right) => compareEntries(left, right, sortKey, sortDir));
  }, [categoryEntries, filterSub, cinemaView, franchiseView, franchiseActive, ntfsView, sortKey, sortDir]);

  const catalogNeedle = catalogQuery.trim().toLocaleLowerCase("ru");
  const visibleEntries = useMemo(() => {
    if (!catalogNeedle) return pageEntries;
    return pageEntries.filter((entry) => {
      const shown = displayTitle(entry.title).toLocaleLowerCase("ru");
      const stored = entry.title.toLocaleLowerCase("ru");
      const alt = (entry.fields.altTitle ?? "").toLocaleLowerCase("ru");
      const franchise = filmFranchise(entry.fields).toLocaleLowerCase("ru");
      const author = (entry.fields.author ?? "").toLocaleLowerCase("ru");
      const director = (entry.fields.director ?? "").toLocaleLowerCase("ru");
      const developer = (entry.fields.developer ?? "").toLocaleLowerCase("ru");
      const publisher = (entry.fields.publisher ?? "").toLocaleLowerCase("ru");
      const studio = (entry.fields.studio ?? "").toLocaleLowerCase("ru");
      return (
        shown.includes(catalogNeedle) ||
        stored.includes(catalogNeedle) ||
        alt.includes(catalogNeedle) ||
        franchise.includes(catalogNeedle) ||
        author.includes(catalogNeedle) ||
        director.includes(catalogNeedle) ||
        developer.includes(catalogNeedle) ||
        publisher.includes(catalogNeedle) ||
        studio.includes(catalogNeedle)
      );
    });
  }, [pageEntries, catalogNeedle]);

  const catalogBands = useMemo(() => {
    if (!current || visibleEntries.length === 0) return null;

    if (sortKey === "released") {
      const bands: { key: string; label: string; entries: Entry[] }[] = [];
      for (const entry of visibleEntries) {
        const year = releaseYear(entry.fields.released?.trim() ?? "");
        const key = year == null ? 0 : year;
        const last = bands[bands.length - 1];
        if (last && last.key === String(key)) {
          last.entries.push(entry);
          continue;
        }
        bands.push({
          key: String(key),
          label: year == null ? "без года" : String(year),
          entries: [entry],
        });
      }
      return bands;
    }

    const tiered = usesTier(current.id);
    const byScore = sortKey === "rating";
    if (!tiered && !byScore) return null;

    if (tiered) {
      const groups = new Map<number, Entry[]>();
      for (const entry of visibleEntries) {
        const list = groups.get(entry.rating);
        if (list) list.push(entry);
        else groups.set(entry.rating, [entry]);
      }
      const keys = [...groups.keys()].sort((left, right) => {
        if (byScore && sortDir === "asc") return left - right;
        return right - left;
      });
      return keys.map((key) => ({
        key: `tier-${key}`,
        label: tierLabel(key),
        entries: groups.get(key) ?? [],
      }));
    }

    const bands: { key: string; label: string; entries: Entry[] }[] = [];
    for (const entry of visibleEntries) {
      const last = bands[bands.length - 1];
      if (last && last.key === String(entry.rating)) {
        last.entries.push(entry);
        continue;
      }
      bands.push({
        key: String(entry.rating),
        label: ratingLabel(entry.rating),
        entries: [entry],
      });
    }
    return bands;
  }, [visibleEntries, sortKey, sortDir, current]);

  const showRatingSort = !current || usesScore(current.id);
  const sortOptions: { key: SortKey; label: string }[] = [
    { key: "title", label: "Название" },
    { key: "released", label: "Дата" },
    ...(showRatingSort
      ? [{ key: "rating" as const, label: current && usesTier(current.id) ? "Tier" : "Оценка" }]
      : []),
  ];
  const activeSortLabel =
    sortOptions.find((item) => item.key === sortKey)?.label ?? "Название";
  const ntfsShortLabel = ntfsFilter === "off" ? "без NTFS" : "NTFS";

  useEffect(() => {
    if (!showRatingSort && sortKey === "rating") {
      setSortKey("title");
      setSortDir("asc");
    }
  }, [showRatingSort, sortKey]);

  function chooseSort(key: SortKey) {
    if (sortKey === key) {
      setSortDir((currentDir) => (currentDir === "asc" ? "desc" : "asc"));
      return;
    }
    setSortKey(key);
    setSortDir(defaultSortDir(key));
  }

  function chooseNtfs(mode: NtfsFilter) {
    setNtfsFilter(mode);
    if (subcategory === NTFS_VIEW) setSubcategory("");
  }

  function cycleNtfs() {
    chooseNtfs(ntfsFilter === "on" ? "off" : "on");
  }

  function onCatalogSwipeStart(event: TouchEvent<HTMLElement>) {
    if (subs.length < 2) return;
    const touch = event.changedTouches[0];
    if (!touch) return;
    swipeStart.current = { x: touch.clientX, y: touch.clientY };
  }

  function onCatalogSwipeEnd(event: TouchEvent<HTMLElement>) {
    const start = swipeStart.current;
    swipeStart.current = null;
    if (!start || subs.length < 2) return;
    const touch = event.changedTouches[0];
    if (!touch) return;
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) < 56 || Math.abs(dx) < Math.abs(dy) * 1.35) return;
    const index = subs.findIndex((item) => item.id === filterSub);
    if (index < 0) return;
    const next = dx < 0 ? Math.min(subs.length - 1, index + 1) : Math.max(0, index - 1);
    if (next !== index) setSubcategory(subs[next].id);
  }

  const homeNeedle = homeQuery.trim().toLocaleLowerCase("ru");
  const homeResults = useMemo(() => {
    if (!homeNeedle) return [];
    return entries
      .filter((entry) => {
        const shown = displayTitle(entry.title).toLocaleLowerCase("ru");
        const stored = entry.title.toLocaleLowerCase("ru");
        const alt = (entry.fields.altTitle ?? "").toLocaleLowerCase("ru");
        const author = (entry.fields.author ?? "").toLocaleLowerCase("ru");
        const director = (entry.fields.director ?? "").toLocaleLowerCase("ru");
        const developer = (entry.fields.developer ?? "").toLocaleLowerCase("ru");
        const publisher = (entry.fields.publisher ?? "").toLocaleLowerCase("ru");
        const studio = (entry.fields.studio ?? "").toLocaleLowerCase("ru");
        return (
          shown.includes(homeNeedle) ||
          stored.includes(homeNeedle) ||
          alt.includes(homeNeedle) ||
          author.includes(homeNeedle) ||
          director.includes(homeNeedle) ||
          developer.includes(homeNeedle) ||
          publisher.includes(homeNeedle) ||
          studio.includes(homeNeedle)
        );
      })
      .sort(byTitle);
  }, [entries, homeNeedle]);

  const selected = entries.find((entry) => entry.relativePath === selectedPath) ?? null;

  async function refreshArchive() {
    setRefreshing(true);
    setError("");
    try {
      await reload();
    } catch (caught) {
      setError(errorText(caught));
    } finally {
      setRefreshing(false);
    }
  }

  function openCard(relativePath: string) {
    setEditing(false);
    setSelectedPath(relativePath);
  }

  function openMenu(event: React.MouseEvent, relativePath: string) {
    event.preventDefault();
    event.stopPropagation();
    setMenu({ path: relativePath, x: event.clientX, y: event.clientY });
  }

  const menuEntry = entries.find((entry) => entry.relativePath === menu?.path) ?? null;
  const moving = entries.find((entry) => entry.relativePath === movingPath) ?? null;
  const deleting = entries.find((entry) => entry.relativePath === deletingPath) ?? null;

  function openHome() {
    setCategoryId(null);
    setCatalogQuery("");
    setSortMenuOpen(false);
    setEditing(false);
    setSelectedPath(null);
    setExpandedId(null);
    setNavOpen(false);
  }

  function toggleExpanded(id: string) {
    setExpandedId((value) => (value === id ? null : id));
  }

  function openSubcategory(id: string, sub: string) {
    setExpandedId(id);
    if (categoryId !== id) openCategory(id);
    else setNavOpen(false);
    setSubcategory(sub);
  }

  function openCinema(id: string) {
    setExpandedId(id);
    if (categoryId !== id) openCategory(id);
    else setNavOpen(false);
    setSubcategory(CINEMA_VIEW);
  }

  function openNtfs(id: string) {
    setExpandedId(id);
    if (categoryId !== id) openCategory(id);
    else setNavOpen(false);
    setSubcategory(NTFS_VIEW);
  }

  function openFranchise(id: string, key: string) {
    setExpandedId(id);
    if (categoryId !== id) openCategory(id);
    else setNavOpen(false);
    setSubcategory(`${FRANCHISE_PREFIX}${key}`);
  }

  function openCategory(id: string) {
    setCategoryId(id);
    setCatalogQuery("");
    setSortMenuOpen(false);
    setSubcategory("");
    if (usesScore(id)) {
      setSortKey("rating");
      setSortDir("desc");
    } else {
      setSortKey("title");
      setSortDir("asc");
    }
    setEditing(false);
    setSelectedPath(null);
    setExpandedId(id);
    setNavOpen(false);
  }

  const mainCategories = categories.filter((item) => !bottomMenu.has(item.id));
  const tailCategories = categories.filter((item) => bottomMenu.has(item.id));

  async function afterChange(nextPath?: string) {
    try {
      await reload(nextPath);
      setError("");
    } catch (caught) {
      setError(errorText(caught));
    }
  }

  function posterCard(entry: Entry, options?: { place?: string; menu?: boolean }) {
    const alt = entry.fields.altTitle?.trim() ?? "";
    const released = entry.fields.released?.trim() ?? "";
    const year = releaseYear(released);
    const rated = usesRating(entry.category);
    const tiered = usesTier(entry.category);
    const tier = tiered ? tierOf(entry.rating) : null;
    const scoreBit =
      rated && entry.rating > 0 ? String(entry.rating) : tier ? `Tier ${tier}` : null;
    const author = entry.fields.author?.trim() ?? "";
    const directorName = entry.fields.director?.trim() ?? "";
    const developer = entry.fields.developer?.trim() ?? "";
    const studioName = entry.fields.studio?.trim() ?? "";
    const subline = [author || directorName || developer || studioName || null, year ? String(year) : null, scoreBit]
      .filter(Boolean)
      .join(" · ");
    return (
      <button
        type="button"
        className={entry.relativePath === selectedPath ? "poster on" : "poster"}
        onClick={() => openCard(entry.relativePath)}
        onContextMenu={
          options?.menu ? (event) => openMenu(event, entry.relativePath) : undefined
        }
      >
        <span className="poster-frame">
          <Cover lazy imagePath={entry.imagePath} title={displayTitle(entry.title)} />
          <span className="poster-shade" aria-hidden="true" />
          {(rated || tier || year) && (
            <span className="poster-overlay">
              {rated && entry.rating > 0 && (
                <span className="poster-stars" aria-label={`${entry.rating} из 5`}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <svg
                      key={star}
                      className={star <= entry.rating ? "on" : undefined}
                      viewBox="0 0 16 16"
                      aria-hidden="true"
                    >
                      <path
                        fill="currentColor"
                        d="M8 1.2 9.85 5.55l4.7.4-3.58 3.1 1.1 4.6L8 11.25 3.93 13.65l1.1-4.6L1.45 5.95l4.7-.4L8 1.2Z"
                      />
                    </svg>
                  ))}
                </span>
              )}
              {tier && (
                <span className="poster-tier-chip" aria-label={`Tier ${tier}`}>
                  {tier}
                </span>
              )}
              {year && <span className="poster-year-chip">{year}</span>}
            </span>
          )}
        </span>
        <span className="poster-meta">
          <span className="poster-title">{displayTitle(entry.title)}</span>
          {subline ? <span className="poster-subline">{subline}</span> : null}
          {alt ? <span className="poster-alt">{alt}</span> : null}
          {options?.place ? <span className="poster-place">{options.place}</span> : null}
          {released && (!year || released !== String(year)) ? (
            <span className="poster-released">{released}</span>
          ) : null}
        </span>
      </button>
    );
  }

  return (
    <div className="app">
      <aside className={railOpen ? "rail" : "rail collapsed"}>
        <button
          type="button"
          className="rail-toggle"
          aria-label={railOpen ? "Свернуть меню" : "Развернуть меню"}
          aria-expanded={railOpen}
          onClick={() => setRailOpen((open) => !open)}
        >
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
            <path
              fill="currentColor"
              d="M4.5 6.75h15v1.8h-15v-1.8Zm0 4.35h15v1.8h-15v-1.8Zm0 4.35h15v1.8h-15v-1.8Z"
            />
          </svg>
        </button>
        <nav className="rail-nav" aria-label="Категории">
          <CategoryTree
            items={mainCategories}
            tail={tailCategories}
            currentId={current?.id}
            currentSub={filterSub}
            expandedId={expandedId}
            counts={counts}
            shelfCounts={shelfCounts}
            cinemaCounts={cinemaCounts}
            cinemaActive={cinemaView}
            ntfsCount={ntfsCount}
            ntfsActive={ntfsView}
            franchises={franchises}
            franchiseActive={current?.id ? franchiseActive : null}
            homeCount={entries.length}
            onHome={openHome}
            onCategory={openCategory}
            onToggle={toggleExpanded}
            onSub={openSubcategory}
            onCinema={openCinema}
            onNtfs={openNtfs}
            onFranchise={openFranchise}
          />
        </nav>
      </aside>

      <div className="main">
        {current && (
          <header className="topbar">
            <div className="title-row topbar-desktop">
              <h1>{current.title}</h1>
              <p className="brand">
                {`${visibleEntries.length} ${recordsLabel(visibleEntries.length)}`}
              </p>
            </div>

            <div className="catalog-head">
            <label className="catalog-search">
              <svg className="catalog-search-loupe" viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="10.2" cy="10.2" r="5.7" fill="none" stroke="currentColor" strokeWidth="1.8" />
                <path
                  d="M14.5 14.5 19.2 19.2"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
              </svg>
              <input
                value={catalogQuery}
                onChange={(event) => setCatalogQuery(event.target.value)}
                placeholder={`Поиск в «${current.title}»`}
                aria-label={`Поиск в ${current.title}`}
              />
            </label>

            <div className="catalog-toolbar topbar-mobile">
              <span className="catalog-toolbar-count">{`${visibleEntries.length} всего`}</span>
              <div className="catalog-toolbar-actions">
                {current.id === "игры" && (
                  <button
                    type="button"
                    className="catalog-toolbar-btn"
                    onClick={cycleNtfs}
                    aria-label={`NTFS: ${ntfsShortLabel}`}
                    title={ntfsShortLabel}
                  >
                    {ntfsShortLabel}
                  </button>
                )}
                <div id="catalog-sort-wrap" className="catalog-sort-wrap">
                  <button
                    type="button"
                    className="catalog-toolbar-btn catalog-sort-trigger"
                    aria-expanded={sortMenuOpen}
                    aria-haspopup="listbox"
                    onClick={() => setSortMenuOpen((open) => !open)}
                  >
                    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
                      <path
                        fill="currentColor"
                        d="M7 6h10v2H7V6Zm2 5h6v2H9v-2Zm2 5h2v2h-2v-2Z"
                      />
                    </svg>
                    <span>
                      {activeSortLabel}
                      <span className="catalog-sort-dir">{sortDir === "asc" ? " ↑" : " ↓"}</span>
                    </span>
                  </button>
                  {sortMenuOpen && (
                    <div className="catalog-sort-menu" role="listbox" aria-label="Сортировка">
                      {sortOptions.map((item) => {
                        const on = sortKey === item.key;
                        return (
                          <button
                            key={item.key}
                            type="button"
                            role="option"
                            aria-selected={on}
                            className={on ? "on" : undefined}
                            onClick={() => {
                              chooseSort(item.key);
                              setSortMenuOpen(false);
                            }}
                          >
                            {item.label}
                            {on ? (sortDir === "asc" ? " ↑" : " ↓") : ""}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="catalog-tools topbar-desktop">
              {current.id === "игры" && (
                <div className="catalog-sort catalog-ntfs" role="group" aria-label="Показывать NTFS">
                  {(
                    [
                      ["on", "NTFS вкл", "Вкл"],
                      ["off", "NTFS выкл", "Выкл"],
                    ] as const
                  ).map(([mode, full, short]) => (
                    <button
                      key={mode}
                      type="button"
                      className={ntfsFilter === mode ? "catalog-sort-btn on" : "catalog-sort-btn"}
                      aria-pressed={ntfsFilter === mode}
                      aria-label={full}
                      onClick={() => chooseNtfs(mode)}
                    >
                      <span className="catalog-label-full">{full}</span>
                      <span className="catalog-label-short">{short}</span>
                    </button>
                  ))}
                </div>
              )}
              <div className="catalog-sort catalog-order" role="group" aria-label="Сортировка">
                {sortOptions.map((item) => {
                  const on = sortKey === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      className={on ? "catalog-sort-btn on" : "catalog-sort-btn"}
                      aria-pressed={on}
                      onClick={() => chooseSort(item.key)}
                    >
                      {item.label}
                      {on && <span className="catalog-sort-dir">{sortDir === "asc" ? "↑" : "↓"}</span>}
                    </button>
                  );
                })}
              </div>
            </div>
            </div>
          </header>
        )}

        {!current ? (
          <section
            id="category-page"
            className="page home-page"
            role="tabpanel"
            aria-labelledby="tab-home"
          >
            {error && <p className="error banner">{error}</p>}
            {loading ? (
              <p className="empty-state">Открываю полку…</p>
            ) : homeNeedle ? (
              homeResults.length > 0 ? (
                <ul className="grid home-results">
                  {homeResults.map((entry) => {
                    const shelf = categoryById(entry.category);
                    const sub = shelf?.subcategories?.find((item) => item.id === entry.subcategory);
                    const place = [shelf?.title, sub?.title].filter(Boolean).join(" · ");
                    return (
                      <li key={entry.relativePath}>{posterCard(entry, { place })}</li>
                    );
                  })}
                </ul>
              ) : null
            ) : (
              <HomeDrift
                entries={entries}
                paused={Boolean(selectedPath) || adding}
                onOpen={openCard}
              />
            )}
            <div className={homeNeedle ? "home-finder querying" : "home-finder"}>
              {!homeNeedle && (
                <h1 className="home-brand">
                  <span className="home-brand-freedom">Freedom</span>
                  <span className="home-brand-archive">Archive</span>
                </h1>
              )}
              <label className="home-search">
                <input
                  value={homeQuery}
                  onChange={(event) => setHomeQuery(event.target.value)}
                  aria-label="Поиск"
                />
                <svg className="home-loupe" viewBox="0 0 24 24" aria-hidden="true">
                  <circle cx="10.2" cy="10.2" r="5.7" fill="none" stroke="currentColor" strokeWidth="1.8" />
                  <path d="M14.5 14.5 19.2 19.2" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                </svg>
              </label>
              {homeNeedle && homeResults.length === 0 && !loading && (
                <p className="home-miss">Ничего не найдено</p>
              )}
            </div>
          </section>
        ) : (
          <section
            key={current.id}
            id="category-page"
            className="page catalog"
            role="tabpanel"
            aria-labelledby={`tab-${current.id}`}
            onTouchStart={onCatalogSwipeStart}
            onTouchEnd={onCatalogSwipeEnd}
          >
            <div className="catalog-main">
              {error && <p className="error banner">{error}</p>}

              {loading ? (
                <p className="empty-state">Открываю полку…</p>
              ) : visibleEntries.length > 0 ? (
                catalogBands ? (
                  <div className="rating-bands">
                    {catalogBands.map((band) => (
                      <section key={band.key} className="rating-band" aria-label={band.label}>
                        <h3 className="rating-band-label">{band.label}</h3>
                        <ul className="grid">
                          {band.entries.map((entry) => (
                            <li key={entry.relativePath}>
                              {posterCard(entry, {
                                menu: true,
                                place:
                                  franchiseView || (!filterSub && !cinemaView)
                                    ? subs.find((item) => item.id === entry.subcategory)?.title
                                    : undefined,
                              })}
                            </li>
                          ))}
                        </ul>
                      </section>
                    ))}
                  </div>
                ) : (
                  <ul className="grid">
                    {visibleEntries.map((entry) => (
                      <li key={entry.relativePath}>
                        {posterCard(entry, {
                          menu: true,
                          place:
                            franchiseView || (!filterSub && !cinemaView)
                              ? subs.find((item) => item.id === entry.subcategory)?.title
                              : undefined,
                        })}
                      </li>
                    ))}
                  </ul>
                )
              ) : catalogNeedle ? (
                <p className="empty-state">Ничего не найдено</p>
              ) : null}
            </div>
          </section>
        )}

        {menu && menuEntry && (
          <CatalogMenu
            x={menu.x}
            y={menu.y}
            title={displayTitle(menuEntry.title)}
            imagePath={menuEntry.imagePath}
            onClose={() => setMenu(null)}
            onEdit={() => {
              setMenu(null);
              setSelectedPath(menuEntry.relativePath);
              setEditing(true);
            }}
            onMove={() => {
              setMovingPath(menuEntry.relativePath);
              setMenu(null);
            }}
            onDelete={() => {
              setDeletingPath(menuEntry.relativePath);
              setMenu(null);
            }}
          />
        )}
        {moving && (
          <MoveDialog
            entry={moving}
            onClose={() => setMovingPath(null)}
            onMoved={async (entry) => {
              await afterChange(entry.relativePath);
              setMovingPath(null);
              setEditing(false);
              setSelectedPath(null);
            }}
          />
        )}
        {deleting && (
          <DeleteDialog
            entry={deleting}
            onClose={() => setDeletingPath(null)}
            onDeleted={async () => {
              await afterChange();
              setDeletingPath(null);
              setEditing(false);
              setSelectedPath(null);
            }}
          />
        )}
        {adding && (
          <AddDialog
            key={current ? `${current.id}:${cinemaView ? CINEMA_VIEW : ntfsView ? NTFS_VIEW : franchiseView ? subcategory : (addSub ?? "none")}` : "home"}
            initialCategory={current?.id ?? categories[0].id}
            initialSubcategory={current ? addSub : undefined}
            initialCinema={cinemaView}
            initialNtfs={ntfsView}
            initialFranchise={franchiseView ? activeFranchise : ""}
            franchises={franchiseNames}
            onClose={() => setAdding(false)}
            onAdded={async (entry) => {
              setCategoryId(entry.category);
              if (subcategory !== CINEMA_VIEW && subcategory !== NTFS_VIEW && !subcategory.startsWith(FRANCHISE_PREFIX)) {
                setSubcategory(entry.subcategory ?? "");
              }
              await afterChange(entry.relativePath);
              setAdding(false);
              setEditing(false);
              setSelectedPath(null);
            }}
          />
        )}
        {selected && !editing && (
          <CoverZoom entry={selected} onClose={() => setSelectedPath(null)} />
        )}
        {selected && editing && (
          <CardDialog
            entry={selected}
            entries={entries}
            onClose={() => {
              setEditing(false);
              setSelectedPath(null);
            }}
            onSaved={async (relativePath) => {
              await afterChange(relativePath);
              setEditing(false);
              setSelectedPath(null);
            }}
            onDeleted={async () => {
              await afterChange();
              setEditing(false);
              setSelectedPath(null);
            }}
          />
        )}
      </div>
      {navOpen && (
        <div id="nav-menu" className="nav-menu" role="menu" aria-label="Категории">
          <CategoryTree
            items={mainCategories}
            tail={tailCategories}
            currentId={current?.id}
            currentSub={filterSub}
            expandedId={expandedId}
            counts={counts}
            shelfCounts={shelfCounts}
            cinemaCounts={cinemaCounts}
            cinemaActive={cinemaView}
            ntfsCount={ntfsCount}
            ntfsActive={ntfsView}
            franchises={franchises}
            franchiseActive={current?.id ? franchiseActive : null}
            homeCount={entries.length}
            onHome={openHome}
            onCategory={openCategory}
            onToggle={toggleExpanded}
            onSub={openSubcategory}
            onCinema={openCinema}
            onNtfs={openNtfs}
            onFranchise={openFranchise}
          />
        </div>
      )}
      <div className="corner-actions">
        <button type="button" className="add-fab" aria-label="Добавить" onClick={() => setAdding(true)}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path fill="currentColor" d="M11 4.5h2v6.5h6.5v2H13v6.5h-2V13H4.5v-2H11V4.5Z" />
          </svg>
        </button>
        {!current && (
          <button
            type="button"
            className={refreshing ? "refresh-fab busy" : "refresh-fab"}
            onClick={() => void refreshArchive()}
            disabled={refreshing || loading}
            aria-label="Обновить"
            title="Обновить"
          >
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0 3.181 3.183a8.25 8.25 0 0 0 13.803-3.7M4.031 9.865a8.25 8.25 0 0 1 13.803-3.7l3.181 3.182m0-4.991v4.99"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        )}
        <button
          type="button"
          id="menu-fab"
          className="menu-fab"
          aria-label="Меню"
          title="Меню"
          aria-expanded={navOpen}
          aria-controls="nav-menu"
          onClick={() => setNavOpen((open) => !open)}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="currentColor"
              d="M4.5 6.75h15v1.8h-15v-1.8Zm0 4.35h15v1.8h-15v-1.8Zm0 4.35h15v1.8h-15v-1.8Z"
            />
          </svg>
        </button>
      </div>
    </div>
  );
}
