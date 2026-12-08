import { useEffect, useMemo, useState, type DragEvent, type FormEvent } from "react";
import { convertFileSrc } from "@tauri-apps/api/core";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { open } from "@tauri-apps/plugin-dialog";
import { addEntry, errorText, updateCard } from "../api";
import { PlacementPicker } from "./PlacementPicker";
import { Stars } from "./Stars";
import { TierPicker } from "./TierPicker";
import {
  categories,
  categoryById,
  usesAuthor,
  usesDirector,
  usesStudio,
  usesCinema,
  usesFranchise,
  GAME_DROPPED_SUB,
  GAME_TIER_F,
  placement,
  usesRating,
  usesTier,
} from "../schema/categories";
import type { Entry } from "../types";
import { fileStem as archiveStem, releaseYear } from "../title";

type AddDialogProps = {
  initialCategory?: string;
  initialSubcategory?: string;
  initialCinema?: boolean;
  initialNtfs?: boolean;
  initialFranchise?: string;
  franchises?: string[];
  onClose: () => void;
  onAdded: (entry: Entry) => Promise<void>;
};

function fileStem(path: string): string {
  const name = path.split(/[/\\]/).pop() ?? "";
  return name.replace(/\.[^.]+$/, "");
}

function filePreview(path: string): string {
  try {
    return convertFileSrc(path);
  } catch {
    return "";
  }
}

const IMAGE_FILE = /\.(png|jpe?g|webp|gif|bmp|jfif)$/i;

function firstImage(paths: string[]): string | undefined {
  return paths.find((path) => IMAGE_FILE.test(path));
}

function PhotoPreview({ src }: { src: string }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setFailed(false);
  }, [src]);
  if (!src || failed) return <span className="add-empty">Обложка</span>;
  return <img src={src} alt="" onError={() => setFailed(true)} />;
}

export function AddDialog({
  initialCategory,
  initialSubcategory,
  initialCinema = false,
  initialNtfs = false,
  initialFranchise = "",
  franchises = [],
  onClose,
  onAdded,
}: AddDialogProps) {
  const start = categoryById(initialCategory ?? "") ?? categories[0];
  const [sourcePath, setSourcePath] = useState("");
  const [link, setLink] = useState("");
  const [mode, setMode] = useState<"file" | "link">("file");
  const [title, setTitle] = useState("");
  const [altTitle, setAltTitle] = useState("");
  const [author, setAuthor] = useState("");
  const [director, setDirector] = useState("");
  const [studio, setStudio] = useState("");
  const [released, setReleased] = useState("");
  const [playtime, setPlaytime] = useState("");
  const [developer, setDeveloper] = useState("");
  const [publisher, setPublisher] = useState("");
  const [ntfs, setNtfs] = useState(initialNtfs);
  const [cinema, setCinema] = useState(initialCinema);
  const [franchise, setFranchise] = useState(initialFranchise);
  const [category, setCategory] = useState(start.id);
  const [subcategory, setSubcategory] = useState(
    initialSubcategory && start.subcategories?.some((item) => item.id === initialSubcategory)
      ? initialSubcategory
      : (start.subcategories?.[0].id ?? ""),
  );
  const [rating, setRating] = useState(() =>
    start.id === "игры" &&
    (initialSubcategory === GAME_DROPPED_SUB ||
      (!initialSubcategory && start.subcategories?.[0].id === GAME_DROPPED_SUB))
      ? GAME_TIER_F
      : 0,
  );
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);

  const current = categoryById(category);
  const subs = current?.subcategories ?? [];
  const rated = usesRating(category);
  const tiered = usesTier(category);
  const scored = rated || tiered;
  const droppedLocked = category === "игры" && subcategory === GAME_DROPPED_SUB;
  const place = [current?.title, subs.find((item) => item.id === subcategory)?.title]
    .filter(Boolean)
    .join(" · ");
  const folder = useMemo(
    () => placement(category, subs.length ? subcategory || null : null, scored ? rating : 0),
    [category, subcategory, subs.length, rating, scored],
  );
  const year = releaseYear(released);
  const stem = title.trim() ? archiveStem(title.trim(), year) : "";
  const linkValue = link.trim();
  const usingLink = mode === "link" && linkValue.length > 0;
  const preview = usingLink ? linkValue : sourcePath ? filePreview(sourcePath) : "";
  const ready = title.trim().length > 0 && (usingLink || sourcePath.length > 0);

  function chooseCategory(id: string) {
    setCategory(id);
    const next = categoryById(id);
    const nextSub = next?.subcategories?.[0].id ?? "";
    setSubcategory(nextSub);
    if (id === "игры" && nextSub === GAME_DROPPED_SUB) setRating(GAME_TIER_F);
    else if (usesTier(id)) setRating((value) => (value === GAME_TIER_F ? 0 : Math.min(7, value)));
    else if (usesRating(id)) setRating((value) => Math.min(5, value));
    else setRating(0);
    if (id !== "игры") {
      setNtfs(false);
      setDeveloper("");
      setPublisher("");
    }
    if (!usesCinema(id, nextSub)) setCinema(false);
    if (!usesFranchise(id, nextSub)) setFranchise("");
    if (!usesAuthor(id, nextSub)) setAuthor("");
    if (!usesDirector(id, nextSub)) setDirector("");
    if (!usesStudio(id, nextSub)) setStudio("");
  }

  function chooseSubcategory(id: string) {
    setSubcategory(id);
    if (category === "игры" && id === GAME_DROPPED_SUB) setRating(GAME_TIER_F);
    if (!usesCinema(category, id)) setCinema(false);
    if (!usesFranchise(category, id)) setFranchise("");
    if (!usesAuthor(category, id)) setAuthor("");
    if (!usesDirector(category, id)) setDirector("");
    if (!usesStudio(category, id)) setStudio("");
  }

  function chooseTier(value: number) {
    if (category === "игры" && value === GAME_TIER_F) {
      setSubcategory(GAME_DROPPED_SUB);
      setRating(GAME_TIER_F);
      return;
    }
    setRating(value);
  }

  function takeFile(path: string) {
    setError("");
    setMode("file");
    setSourcePath(path);
    setTitle((currentTitle) => currentTitle || fileStem(path));
  }

  const canDesktopDrop =
    typeof navigator !== "undefined" && !/Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

  useEffect(() => {
    if (!canDesktopDrop) return;
    let unlisten: (() => void) | undefined;
    let active = true;
    try {
      getCurrentWebview()
        .onDragDropEvent((event) => {
          const payload = event.payload;
          if (payload.type === "leave") {
            setDragging(false);
            return;
          }
          if (payload.type === "enter" || payload.type === "over") {
            setDragging(true);
            return;
          }
          setDragging(false);
          const image = firstImage(payload.paths);
          if (!image) {
            setError("нужен файл изображения");
            return;
          }
          takeFile(image);
        })
        .then((stop) => {
          if (active) unlisten = stop;
          else stop();
        })
        .catch(() => {});
    } catch {
      // В браузере без окна приложения перетаскивание с диска недоступно.
    }
    return () => {
      active = false;
      unlisten?.();
    };
  }, [canDesktopDrop]);

  function dropFile(event: DragEvent) {
    if (!canDesktopDrop) return;
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer.files[0] as (File & { path?: string }) | undefined;
    if (file?.path) takeFile(file.path);
  }

  async function chooseFile() {
    if (mode === "link") return;
    const selected = await open({
      multiple: false,
      directory: false,
      filters: [
        {
          name: "Изображения",
          extensions: ["png", "jpg", "jpeg", "webp", "gif", "bmp", "jfif"],
        },
      ],
    });
    if (typeof selected !== "string") return;
    takeFile(selected);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const nextTitle = title.trim();
    const nextYear = releaseYear(released);
    setError("");
    setBusy(true);
    try {
      let nextSub = subs.length ? subcategory || null : null;
      let nextRating = scored ? rating : 0;
      if (category === "игры") {
        if (nextRating === GAME_TIER_F) nextSub = GAME_DROPPED_SUB;
        if (nextSub === GAME_DROPPED_SUB) nextRating = GAME_TIER_F;
      }
      let entry = await addEntry({
        sourcePath: usingLink ? undefined : sourcePath,
        sourceUrl: usingLink ? linkValue : undefined,
        category,
        subcategory: nextSub,
        rating: nextRating,
        title: nextTitle,
        year: nextYear,
      });
      const card: Record<string, string> = {
        title: nextTitle,
        altTitle: altTitle.trim(),
        released: released.trim(),
      };
      if (category === "игры") {
        card.playtime = playtime.trim();
        card.developer = developer.trim();
        card.publisher = publisher.trim();
        card.ntfs = ntfs ? "1" : "";
      }
      if (usesAuthor(category, nextSub)) card.author = author.trim();
      if (usesDirector(category, nextSub)) card.director = director.trim();
      if (usesStudio(category, nextSub)) card.studio = studio.trim();
      if (usesFranchise(category, nextSub)) card.franchise = franchise.trim();
      if (usesCinema(category, nextSub)) card.cinema = cinema ? "1" : "";
      entry = await updateCard(entry.relativePath, card);
      await onAdded(entry);
    } catch (caught) {
      setError(errorText(caught));
      setBusy(false);
    }
  }

  const preferTouch =
    typeof navigator !== "undefined" && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

  return (
    <div className="backdrop" onMouseDown={onClose}>
      <form
        className="dialog add-dialog"
        role="dialog"
        aria-labelledby="add-title"
        onMouseDown={(event) => event.stopPropagation()}
        onSubmit={submit}
      >
        <header className="add-head">
          <div className="add-head-text">
            <p className="add-kicker">{place || "Freedom Archive"}</p>
            <h2 id="add-title">Новая запись</h2>
            <p className="editor-path edit-path">
              {folder}/{stem || "Название"}
            </p>
          </div>
          <button type="button" className="card-icon" aria-label="Закрыть" onClick={onClose}>
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
              <path
                fill="currentColor"
                d="M6.4 5 12 10.6 17.6 5 19 6.4 13.4 12 19 17.6 17.6 19 12 13.4 6.4 19 5 17.6 10.6 12 5 6.4 6.4 5Z"
              />
            </svg>
          </button>
        </header>

        <div className="add-body">
          <div className="add-layout">
            <div className="add-photo">
              <div className="add-source">
                <div className="place-subs add-modes-bar" role="group" aria-label="Источник обложки">
                  <button
                    type="button"
                    className={mode === "file" ? "place-sub on" : "place-sub"}
                    onClick={() => setMode("file")}
                  >
                    Файл
                  </button>
                  <button
                    type="button"
                    className={mode === "link" ? "place-sub on" : "place-sub"}
                    onClick={() => setMode("link")}
                  >
                    Ссылка
                  </button>
                </div>
                {mode === "link" ? (
                  <input
                    type="url"
                    inputMode="url"
                    className="add-link"
                    placeholder="https://"
                    value={link}
                    onChange={(event) => {
                      setLink(event.target.value);
                      setMode("link");
                    }}
                  />
                ) : sourcePath ? (
                  <p className="hint add-source-hint">{fileStem(sourcePath)}</p>
                ) : null}
              </div>

              <button
                type="button"
                className={[
                  "add-frame",
                  dragging ? "over" : "",
                  mode === "link" ? "link-mode" : "",
                  preview ? "has-image" : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
                onClick={chooseFile}
                disabled={mode === "link"}
                onDragEnter={(event) => {
                  event.preventDefault();
                  setDragging(true);
                }}
                onDragOver={(event) => {
                  event.preventDefault();
                  event.dataTransfer.dropEffect = "copy";
                  setDragging(true);
                }}
                onDragLeave={(event) => {
                  event.preventDefault();
                  setDragging(false);
                }}
                onDrop={dropFile}
              >
                <PhotoPreview src={preview} />
                {mode !== "link" && (
                  <span className="add-frame-caption">
                    {dragging
                      ? "Отпустите файл"
                      : sourcePath
                        ? "Сменить обложку"
                        : canDesktopDrop
                          ? "Выбрать или перетащить"
                          : "Выбрать из галереи"}
                  </span>
                )}
              </button>

              {rated && (
                <div className="add-score">
                  <Stars value={rating} onChange={setRating} />
                </div>
              )}
              {tiered && (
                <div className="add-score">
                  <TierPicker
                    value={rating}
                    onChange={droppedLocked ? undefined : chooseTier}
                    locked={droppedLocked}
                  />
                </div>
              )}
            </div>

            <div className="add-fields">
              <section className="add-sheet">
                <label className="add-field span">
                  <span className="editor-label">Название</span>
                  <input
                    className="add-title"
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    placeholder="Как называется"
                    required
                    autoFocus={!preferTouch}
                  />
                </label>

                <div className="add-pair">
                  <label className="add-field">
                    <span className="editor-label">Второе название</span>
                    <input
                      value={altTitle}
                      onChange={(event) => setAltTitle(event.target.value)}
                      placeholder="Альтернативное"
                    />
                  </label>
                  <label className="add-field">
                    <span className="editor-label">Дата выхода</span>
                    <input
                      value={released}
                      onChange={(event) => setReleased(event.target.value)}
                      placeholder="2024"
                      inputMode="numeric"
                    />
                  </label>
                </div>
                {usesAuthor(category, subcategory) && (
                  <label className="add-field span">
                    <span className="editor-label">Автор</span>
                    <input
                      value={author}
                      onChange={(event) => setAuthor(event.target.value)}
                      placeholder="Кто написал"
                    />
                  </label>
                )}
                {(usesDirector(category, subcategory) || usesStudio(category, subcategory)) && (
                  <div className="add-pair even">
                    {usesDirector(category, subcategory) && (
                      <label className="add-field">
                        <span className="editor-label">Режиссёр</span>
                        <input
                          value={director}
                          onChange={(event) => setDirector(event.target.value)}
                          placeholder="Кто снял"
                        />
                      </label>
                    )}
                    {usesStudio(category, subcategory) && (
                      <label className="add-field">
                        <span className="editor-label">Студия</span>
                        <input
                          value={studio}
                          onChange={(event) => setStudio(event.target.value)}
                          placeholder="Кто выпустил"
                        />
                      </label>
                    )}
                  </div>
                )}
                {category === "игры" && (
                  <>
                    <div className="add-pair even">
                      <label className="add-field">
                        <span className="editor-label">Разработчик</span>
                        <input
                          value={developer}
                          onChange={(event) => setDeveloper(event.target.value)}
                          placeholder="Кто сделал"
                        />
                      </label>
                      <label className="add-field">
                        <span className="editor-label">Издатель</span>
                        <input
                          value={publisher}
                          onChange={(event) => setPublisher(event.target.value)}
                          placeholder="Кто издал"
                        />
                      </label>
                    </div>
                    <label className="add-field span">
                      <span className="editor-label">Время прохождения</span>
                      <input
                        value={playtime}
                        onChange={(event) => setPlaytime(event.target.value)}
                        placeholder="например 40 ч"
                      />
                    </label>
                    <label className="add-check">
                      <input
                        type="checkbox"
                        checked={ntfs}
                        onChange={(event) => setNtfs(event.target.checked)}
                      />
                      <span>NTFS</span>
                    </label>
                  </>
                )}
                {usesFranchise(category, subcategory) && (
                  <>
                    <label className="add-field span">
                      <span className="editor-label">Франшиза</span>
                      <input
                        value={franchise}
                        list="film-franchises"
                        onChange={(event) => setFranchise(event.target.value)}
                        placeholder="Например Марвел"
                      />
                    </label>
                    <datalist id="film-franchises">
                      {franchises.map((name) => (
                        <option key={name} value={name} />
                      ))}
                    </datalist>
                    {usesCinema(category, subcategory) && (
                      <label className="add-check">
                        <input
                          type="checkbox"
                          checked={cinema}
                          onChange={(event) => setCinema(event.target.checked)}
                        />
                        <span>Кинотеатр</span>
                      </label>
                    )}
                  </>
                )}
              </section>

              <section className="add-sheet">
                <p className="editor-label">Полка</p>
                <PlacementPicker
                  category={category}
                  subcategory={subcategory}
                  onCategory={chooseCategory}
                  onSubcategory={chooseSubcategory}
                />
              </section>
            </div>
          </div>

          {error && <p className="error">{error}</p>}
        </div>

        <footer className="dialog-actions add-foot">
          <button type="button" className="ghost" disabled={busy} onClick={onClose}>
            Отмена
          </button>
          <button type="submit" className="primary" disabled={busy || !ready}>
            {busy ? (usingLink ? "Скачиваю…" : "Сохраняю…") : "Добавить"}
          </button>
        </footer>
      </form>
    </div>
  );
}
