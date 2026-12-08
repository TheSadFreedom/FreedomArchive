import { convertFileSrc } from "@tauri-apps/api/core";
import { useEffect } from "react";
import { categoryById, tierOf, usesRating, usesTier } from "../schema/categories";
import type { Entry } from "../types";
import { displayTitle, releaseYear } from "../title";

type CoverZoomProps = {
  entry: Entry;
  onClose: () => void;
};

export function CoverZoom({ entry, onClose }: CoverZoomProps) {
  const title = displayTitle(entry.title);
  const alt = entry.fields.altTitle?.trim() ?? "";
  const author = entry.fields.author?.trim() ?? "";
  const director = entry.fields.director?.trim() ?? "";
  const developer = entry.fields.developer?.trim() ?? "";
  const publisher = entry.fields.publisher?.trim() ?? "";
  const studio = entry.fields.studio?.trim() ?? "";
  const franchise = entry.fields.franchise?.trim() ?? "";
  const released = entry.fields.released?.trim() ?? "";
  const year = releaseYear(released);
  const shelf = categoryById(entry.category);
  const sub = shelf?.subcategories?.find((item) => item.id === entry.subcategory);
  const place = [shelf?.title, sub?.title].filter(Boolean).join(" · ");
  const tier = usesTier(entry.category) ? tierOf(entry.rating) : null;
  const stars = usesRating(entry.category) && entry.rating > 0 ? entry.rating : 0;
  const credits = [
    ["Автор", author],
    ["Режиссёр", director],
    ["Студия", studio],
    ["Разработчик", developer],
    ["Издатель", publisher],
    ["Франшиза", franchise],
  ].filter((pair): pair is [string, string] => Boolean(pair[1]));

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      onClose();
    }
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);

  return (
    <button
      type="button"
      className="cover-zoom"
      aria-label={`Закрыть: ${title}`}
      onClick={onClose}
    >
      <span className="cover-zoom-panel" onClick={(event) => event.stopPropagation()}>
        <span className="cover-zoom-stage">
          <img
            className="cover-zoom-image"
            src={convertFileSrc(entry.imagePath)}
            alt=""
            title={title}
          />
        </span>
        <span className="cover-zoom-info">
          {place ? <span className="cover-zoom-kicker">{place}</span> : null}
          <span className="cover-zoom-title">{title}</span>
          {alt ? <span className="cover-zoom-alt">{alt}</span> : null}
          {(year || stars || tier || released) && (
            <span className="cover-zoom-meta">
              {year ? <span className="cover-zoom-chip">{year}</span> : null}
              {released && released !== String(year ?? "") ? (
                <span className="cover-zoom-chip">{released}</span>
              ) : null}
              {stars > 0 ? (
                <span className="cover-zoom-chip" aria-label={`${stars} из 5`}>
                  {"★".repeat(stars)}
                </span>
              ) : null}
              {tier ? <span className="cover-zoom-chip">Tier {tier}</span> : null}
            </span>
          )}
          {credits.length > 0 && (
            <span className="cover-zoom-credits">
              {credits.map(([label, value]) => (
                <span key={label} className="cover-zoom-credit">
                  <span className="cover-zoom-credit-label">{label}</span>
                  <span>{value}</span>
                </span>
              ))}
            </span>
          )}
        </span>
      </span>
    </button>
  );
}
