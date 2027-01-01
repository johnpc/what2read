import { useState } from "react";

type Props = {
  /** 0 = none; otherwise 0.5–5 in half steps. */
  value: number;
  onPick?: (n: number) => void;
  size?: string;
};

/** One star that can be empty, half or full, drawn as two clipped halves. */
function Star({ fill }: { fill: 0 | 0.5 | 1 }) {
  return (
    <span className="relative inline-block" aria-hidden="true">
      <span className="text-line">★</span>
      {fill > 0 && (
        <span className="absolute inset-0 overflow-hidden text-accent" style={{ width: fill === 1 ? "100%" : "50%" }}>
          ★
        </span>
      )}
    </span>
  );
}

const fillFor = (n: number, shown: number): 0 | 0.5 | 1 => (shown >= n ? 1 : shown >= n - 0.5 ? 0.5 : 0);

/**
 * Five stars, in half steps. Tapping the left half of a star gives n−½, the right half n; the
 * halves are real buttons (radios) so keyboards and tests can pick "3.5 stars" directly.
 */
export function Stars({ value, onPick, size = "text-2xl" }: Props) {
  const [hover, setHover] = useState(0);
  const shown = hover || value;
  if (!onPick)
    return (
      <span className={`inline-flex ${size} leading-none`}>
        {[1, 2, 3, 4, 5].map((n) => (
          <Star key={n} fill={fillFor(n, value)} />
        ))}
      </span>
    );
  return (
    <span
      className={`inline-flex ${size} leading-none`}
      role="radiogroup"
      aria-label="Your rating"
      onMouseLeave={() => setHover(0)}
    >
      {[1, 2, 3, 4, 5].map((n) => (
        <span key={n} className="relative inline-block transition hover:scale-110">
          <Star fill={fillFor(n, shown)} />
          {([n - 0.5, n] as const).map((v, i) => (
            <button
              key={v}
              type="button"
              role="radio"
              aria-checked={value === v}
              aria-label={`${v} star${v === 1 ? "" : "s"}`}
              className={`absolute inset-y-0 ${i === 0 ? "left-0" : "right-0"} w-1/2 cursor-pointer`}
              onMouseEnter={() => setHover(v)}
              onFocus={() => setHover(v)}
              onBlur={() => setHover(0)}
              onClick={() => onPick(v)}
            />
          ))}
        </span>
      ))}
    </span>
  );
}
