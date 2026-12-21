export function Crest({ src, name }) {
  return src ? (
    <img
      className="size-[70px] max-[651px]:size-[54px] object-contain"
      src={src}
      alt={name}
      loading="lazy"
      onError={(e) => {
        e.currentTarget.style.visibility = "hidden";
      }}
    />
  ) : (
    <span
      className="size-[70px] max-[651px]:size-[54px] object-contain grid place-items-center rounded-full border border-solid border-legacy-crest-border bg-legacy-crest"
      aria-label={name}
    >
      {name?.slice(0, 3).toUpperCase()}
    </span>
  );
}
