import { convertFileSrc } from "@tauri-apps/api/core";
import { useEffect } from "react";
import type { Entry } from "../types";
import { displayTitle } from "../title";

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
  const released = entry.fields.released?.trim() ?? "";

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.stopPropagation();
        onClose();
      }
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
        <img
          className="cover-zoom-image"
          src={convertFileSrc(entry.imagePath)}
          alt=""
          title={title}
        />
        <span className="cover-zoom-info">
          <span className="cover-zoom-title">{title}</span>
          {author ? <span className="cover-zoom-alt">{author}</span> : null}
          {director ? <span className="cover-zoom-alt">{director}</span> : null}
          {developer ? <span className="cover-zoom-alt">{developer}</span> : null}
          {publisher ? <span className="cover-zoom-alt">{publisher}</span> : null}
          {studio ? <span className="cover-zoom-alt">{studio}</span> : null}
          {alt ? <span className="cover-zoom-alt">{alt}</span> : null}
          {released ? <span className="cover-zoom-date">{released}</span> : null}
        </span>
      </span>
    </button>
  );
}
