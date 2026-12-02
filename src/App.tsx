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
  isGameNtfs,
  tierOf,
  usesRating,
  usesScore,
  usesTier,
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

const bottomMenu = new Set(["планы", "ожидание", "пересмотр", "брошено"]);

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
  const [ntfsFilter, setNtfsFilter] = useState<NtfsFilter>("on");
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
  const filterSub =
    subs.length === 0
      ? null
      : subs.some((item) => item.id === subcategory)
        ? subcategory
        : subs[0].id;
  const addSub = filterSub ?? undefined;

  const counts = useMemo(() => {
    const map = new Map<string, number>();
    for (const entry of entries) {
      map.set(entry.category, (map.get(entry.category) ?? 0) + 1);
    }
    return map;
  }, [entries]);

  const categoryEntries = useMemo(() => {
    if (!current) return [];
    let list = entries.filter((entry) => entry.category === current.id);
    if (current.id === "игры" && ntfsFilter !== "on") {
      list = list.filter((entry) => {
        const flagged = isGameNtfs(entry.fields);
        return ntfsFilter === "only" ? flagged : !flagged;
      });
    }
    return list;
  }, [entries, current, ntfsFilter]);

  const subCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const entry of categoryEntries) {
      const id = entry.subcategory ?? "";
      map.set(id, (map.get(id) ?? 0) + 1);
    }
    return map;
  }, [categoryEntries]);

  const pageEntries = useMemo(() => {
    const filtered = filterSub
      ? categoryEntries.filter((entry) => entry.subcategory === filterSub)
      : categoryEntries;
    return filtered.slice().sort((left, right) => compareEntries(left, right, sortKey, sortDir));
  }, [categoryEntries, filterSub, sortKey, sortDir]);

  const catalogNeedle = catalogQuery.trim().toLocaleLowerCase("ru");
  const visibleEntries = useMemo(() => {
    if (!catalogNeedle) return pageEntries;
    return pageEntries.filter((entry) => {
      const shown = displayTitle(entry.title).toLocaleLowerCase("ru");
      const stored = entry.title.toLocaleLowerCase("ru");
      const alt = (entry.fields.altTitle ?? "").toLocaleLowerCase("ru");
      return (
        shown.includes(catalogNeedle) ||
        stored.includes(catalogNeedle) ||
        alt.includes(catalogNeedle)
      );
    });
  }, [pageEntries, catalogNeedle]);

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
  const ntfsShortLabel =
    ntfsFilter === "off" ? "без NTFS" : ntfsFilter === "only" ? "только NTFS" : "NTFS";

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

  function cycleNtfs() {
    setNtfsFilter((mode) => (mode === "on" ? "off" : mode === "off" ? "only" : "on"));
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

  useEffect(() => {
    if (!filterSub) return;
    const node = document.querySelector<HTMLElement>(
      `.catalog-tab[aria-selected="true"], .catalog-subs .place-sub.on`,
    );
    node?.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
  }, [filterSub, categoryId]);

  const homeNeedle = homeQuery.trim().toLocaleLowerCase("ru");
  const homeResults = useMemo(() => {
    if (!homeNeedle) return [];
    return entries
      .filter((entry) => {
        const shown = displayTitle(entry.title).toLocaleLowerCase("ru");
        const stored = entry.title.toLocaleLowerCase("ru");
        const alt = (entry.fields.altTitle ?? "").toLocaleLowerCase("ru");
        return shown.includes(homeNeedle) || stored.includes(homeNeedle) || alt.includes(homeNeedle);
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
    setNavOpen(false);
  }

  function openCategory(id: string) {
    setCategoryId(id);
    setCatalogQuery("");
    setSortMenuOpen(false);
    setSubcategory(categoryById(id)?.subcategories?.[0]?.id ?? "");
    if (usesScore(id)) {
      setSortKey("rating");
      setSortDir("desc");
    } else {
      setSortKey("title");
      setSortDir("asc");
    }
    setEditing(false);
    setSelectedPath(null);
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
    const subline = [year ? String(year) : null, scoreBit].filter(Boolean).join(" · ");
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
      <aside className="rail">
        <nav className="rail-nav" role="tablist" aria-label="Категории">
          <button
            type="button"
            role="tab"
            id="tab-home"
            className={current ? "rail-item" : "rail-item on"}
            aria-selected={!current}
            aria-controls="category-page"
            title="Главная"
            aria-label="Главная"
            onClick={openHome}
          >
            <HomeIcon />
          </button>
          {categories
            .filter((item) => !bottomMenu.has(item.id))
            .map((item) => {
              const count = counts.get(item.id) ?? 0;
              const selectedTab = item.id === current?.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  id={`tab-${item.id}`}
                  className={selectedTab ? "rail-item on" : "rail-item"}
                  aria-selected={selectedTab}
                  aria-controls="category-page"
                  title={item.title}
                  aria-label={`${item.title}, ${count}`}
                  onClick={() => openCategory(item.id)}
                >
                  <CategoryIcon id={item.id} />
                </button>
              );
            })}
          <div className="rail-tail">
            {categories
              .filter((item) => bottomMenu.has(item.id))
              .map((item) => {
                const count = counts.get(item.id) ?? 0;
                const selectedTab = item.id === current?.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    id={`tab-${item.id}`}
                    className={selectedTab ? "rail-item on" : "rail-item"}
                    aria-selected={selectedTab}
                    aria-controls="category-page"
                    title={item.title}
                    aria-label={`${item.title}, ${count}`}
                    onClick={() => openCategory(item.id)}
                  >
                    <CategoryIcon id={item.id} />
                  </button>
                );
              })}
          </div>
        </nav>
      </aside>

      <div className="main">
        {current && (
          <header className="topbar">
            <div className="title-row topbar-desktop">
              <h1>{current.title}</h1>
              <p className="brand">
                {`${pageEntries.length} ${recordsLabel(pageEntries.length)}`}
              </p>
            </div>

            <label className="catalog-search topbar-mobile">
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

            {subs.length > 0 && (
              <div className="catalog-tabs topbar-mobile" role="tablist" aria-label="Подкатегория">
                {subs.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    className={filterSub === item.id ? "catalog-tab on" : "catalog-tab"}
                    aria-selected={filterSub === item.id}
                    onClick={() => setSubcategory(item.id)}
                  >
                    {item.title}
                  </button>
                ))}
              </div>
            )}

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
              {subs.length > 0 && (
                <div className="place-subs catalog-subs" role="tablist" aria-label="Подкатегория">
                  {subs.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      className={filterSub === item.id ? "place-sub on" : "place-sub"}
                      aria-selected={filterSub === item.id}
                      onClick={() => setSubcategory(item.id)}
                    >
                      {item.title}
                      <span className="catalog-sub-qty">{subCounts.get(item.id) ?? 0}</span>
                    </button>
                  ))}
                </div>
              )}
              {current.id === "игры" && (
                <div className="catalog-sort catalog-ntfs" role="group" aria-label="Показывать NTFS">
                  {(
                    [
                      ["on", "NTFS вкл", "Вкл"],
                      ["off", "NTFS выкл", "Выкл"],
                      ["only", "только NTFS", "Только"],
                    ] as const
                  ).map(([mode, full, short]) => (
                    <button
                      key={mode}
                      type="button"
                      className={ntfsFilter === mode ? "catalog-sort-btn on" : "catalog-sort-btn"}
                      aria-pressed={ntfsFilter === mode}
                      aria-label={full}
                      onClick={() => setNtfsFilter(mode)}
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
                <ul className="grid">
                  {visibleEntries.map((entry) => (
                    <li key={entry.relativePath}>{posterCard(entry, { menu: true })}</li>
                  ))}
                </ul>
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
            key={current ? `${current.id}:${addSub ?? "none"}` : "home"}
            initialCategory={current?.id ?? categories[0].id}
            initialSubcategory={current ? addSub : undefined}
            onClose={() => setAdding(false)}
            onAdded={async (entry) => {
              setCategoryId(entry.category);
              setSubcategory(entry.subcategory ?? "");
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
          <button
            type="button"
            role="menuitem"
            className={current ? "nav-menu-item" : "nav-menu-item on"}
            onClick={openHome}
          >
            <HomeIcon />
            <span className="nav-menu-label">Главная</span>
            <span className="nav-menu-qty">{entries.length}</span>
          </button>
          {mainCategories.map((item) => {
            const count = counts.get(item.id) ?? 0;
            const selected = item.id === current?.id;
            return (
              <button
                key={item.id}
                type="button"
                role="menuitem"
                className={selected ? "nav-menu-item on" : "nav-menu-item"}
                onClick={() => openCategory(item.id)}
              >
                <CategoryIcon id={item.id} />
                <span className="nav-menu-label">{item.title}</span>
                <span className="nav-menu-qty">{count}</span>
              </button>
            );
          })}
          {tailCategories.length > 0 && <hr className="nav-menu-sep" />}
          {tailCategories.map((item) => {
            const count = counts.get(item.id) ?? 0;
            const selected = item.id === current?.id;
            return (
              <button
                key={item.id}
                type="button"
                role="menuitem"
                className={selected ? "nav-menu-item on" : "nav-menu-item"}
                onClick={() => openCategory(item.id)}
              >
                <CategoryIcon id={item.id} />
                <span className="nav-menu-label">{item.title}</span>
                <span className="nav-menu-qty">{count}</span>
              </button>
            );
          })}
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
