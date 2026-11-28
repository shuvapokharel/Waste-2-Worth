
import { useState } from "react";
import { Star } from "lucide-react";

/*
  Display when onChange is omitted.
  Accessible radio-style picker when provided.
*/

export default function Stars({
  value = 0,
  onChange,
  size = 18
}) {
  const [hov, setHov] = useState(0);

  const shown = hov || value;

  // Display-only star rating
  if (!onChange) {
    return (
      <span
        className="stars"
        aria-label={`${value} out of 5 stars`}
      >
        {[1, 2, 3, 4, 5].map((i) => (
          <Star
            key={i}
            size={size}
            color="#b7791f"
            fill={
              i <= Math.round(value)
                ? "#b7791f"
                : "none"
            }
          />
        ))}
      </span>
    );
  }

  // Interactive star rating
  return (
    <span
      className="stars"
      role="radiogroup"
      aria-label="Star rating"
      onMouseLeave={() => setHov(0)}
    >
      {[1, 2, 3, 4, 5].map((i) => (
        <button
          type="button"
          key={i}
          role="radio"
          aria-checked={value === i}
          aria-label={`${i} star${i > 1 ? "s" : ""}`}
          onMouseEnter={() => setHov(i)}
          onClick={() => onChange(i)}
        >
          <Star
            size={size + 6}
            color="#b7791f"
            fill={
              i <= shown
                ? "#b7791f"
                : "none"
            }
          />
        </button>
      ))}
    </span>
  );
}
