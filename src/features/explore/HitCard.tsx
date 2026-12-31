import { Link } from "react-router";
import type { SearchHit } from "@shared/types";
import { formatAuthors, formatDuration, formatRating } from "@shared/format";

type Props = { hit: SearchHit; onShelf: boolean };

/** One Explore result; "Nominate" opens the nomination form pre-filled from Hardcover. */
export function HitCard({ hit, onShelf }: Props) {
  const length = formatDuration(hit.audioSeconds);
  const rating = formatRating(hit.rating, hit.ratingsCount);
  return (
    <li className="card flex overflow-hidden" data-testid="explore-hit">
      {hit.coverUrl ? (
        <img src={hit.coverUrl} alt="" loading="lazy" className="w-20 shrink-0 self-stretch bg-panel-2 object-cover" />
      ) : (
        <div className="w-20 shrink-0 self-stretch bg-panel-2" />
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-1.5 p-3">
        <h3 className="title-serif font-semibold leading-tight">{hit.title}</h3>
        <p className="text-xs text-muted">
          {formatAuthors(hit.authors)}
          {hit.releaseYear ? ` · ${hit.releaseYear}` : ""}
        </p>
        <div className="flex flex-wrap gap-1.5">
          {length ? (
            <span className="chip border-accent/40 text-accent">🎧 {length}</span>
          ) : hit.hasAudiobook ? (
            <span className="chip">🎧</span>
          ) : null}
          {hit.pages && <span className="chip">{hit.pages} pages</span>}
          {rating && <span className="chip">{rating}</span>}
          {hit.genres.slice(0, 2).map((g) => (
            <span key={g} className="chip">
              {g}
            </span>
          ))}
        </div>
        <div className="mt-auto flex items-center justify-between pt-1 text-xs">
          <a
            href={`https://hardcover.app/books?q=${encodeURIComponent(hit.title)}`}
            target="_blank"
            rel="noreferrer"
            className="text-muted underline hover:text-fg"
          >
            Hardcover ↗
          </a>
          {onShelf ? (
            <span className="text-muted">on the shelf</span>
          ) : (
            <Link to={`/nominate?hardcoverId=${hit.hardcoverId}`} className="btn-primary px-3 py-1 text-xs">
              Nominate
            </Link>
          )}
        </div>
      </div>
    </li>
  );
}
