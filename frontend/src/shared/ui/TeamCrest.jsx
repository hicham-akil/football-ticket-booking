import { useState } from "react";
export function TeamCrest({ src, name, large = false }) {
  const [failed, setFailed] = useState(null);
  const size = large ? "size-17.5 max-[651px]:size-13.5 text-meta" : "size-8 text-[10px]";
  if (src && failed !== src)
    return (
      <img
        className={size + " object-contain shrink-0"}
        loading="lazy"
        alt=""
        src={src}
        onError={() => setFailed(src)}
      />
    );
  const words = name?.trim().split(/\s+/) ?? [];
  const initials =
    words.length > 1
      ? words
          .slice(0, 3)
          .map((word) => word[0])
          .join("")
      : words[0]?.slice(0, 3);
  return (
    <span
      aria-hidden="true"
      className={
        size +
        " grid shrink-0 place-items-center rounded-full bg-soft text-ink-soft border border-divider font-bold"
      }
    >
      {initials?.toUpperCase()}
    </span>
  );
}
