import React from "react";

export function buttonStyle(secondary = false, placement) {
  const shape =
    placement === "zone"
      ? "flex w-full text-left my-1"
      : placement === "card"
        ? "flex justify-center text-center mt-panel"
        : "inline-flex justify-center text-center my-1 mr-1";
  const color = secondary
    ? "bg-transparent text-(color:--fp-primary) border-subdued [&:not(:disabled):hover]:bg-subdued/15"
    : "bg-(--fp-primary) text-(color:--fp-on-primary) border-transparent [&:not(:disabled):hover]:opacity-85";
  return `${shape} ${color} items-center gap-[7px] min-h-(--fp-control-height) max-w-full px-4 py-1.5 rounded-control border border-solid text-control leading-5 font-semibold [overflow-wrap:anywhere] cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 aria-busy:cursor-progress`;
}

export function Button({
  secondary = false,
  zone = false,
  busy = false,
  disabled,
  ...props
}) {
  return (
    <button
      className={buttonStyle(secondary, zone ? "zone" : undefined)}
      aria-busy={busy || undefined}
      disabled={busy || disabled}
      {...props}
    />
  );
}
