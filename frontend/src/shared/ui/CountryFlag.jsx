import { cn } from "../lib/utils.js";

const FLAGS = {
  "gb-eng": (
    <>
      <rect width="24" height="16" fill="#ffffff" />
      <rect x="10" width="4" height="16" fill="#ce1124" />
      <rect y="6" width="24" height="4" fill="#ce1124" />
    </>
  ),
  es: (
    <>
      <rect width="24" height="16" fill="#c60b1e" />
      <rect y="4" width="24" height="8" fill="#ffc400" />
    </>
  ),
  de: (
    <>
      <rect width="24" height="5.34" fill="#111111" />
      <rect y="5.34" width="24" height="5.33" fill="#dd0000" />
      <rect y="10.67" width="24" height="5.33" fill="#ffce00" />
    </>
  ),
  it: (
    <>
      <rect width="8" height="16" fill="#009246" />
      <rect x="8" width="8" height="16" fill="#ffffff" />
      <rect x="16" width="8" height="16" fill="#ce2b37" />
    </>
  ),
  mc: (
    <>
      <rect y="0" width="24" height="8" fill="#ce1126" />
      <rect y="8" width="24" height="8" fill="#ffffff" />
    </>
  ),
  fr: (
    <>
      <rect width="8" height="16" fill="#0055a4" />
      <rect x="8" width="8" height="16" fill="#ffffff" />
      <rect x="16" width="8" height="16" fill="#ef4135" />
    </>
  ),
};

export function CountryFlag({ flagKey, className }) {
  const artwork = flagKey && FLAGS[flagKey];
  if (!artwork) return null;
  return (
    <svg
      viewBox="0 0 24 16"
      aria-hidden="true"
      className={cn(
        "h-3 w-4.5 shrink-0 rounded-xs border border-divider/70 object-cover",
        className,
      )}
    >
      {artwork}
    </svg>
  );
}
