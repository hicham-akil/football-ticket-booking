import React from "react";

export function buttonStyle(secondary = false, placement) {
  const shape =
    placement === "zone"
      ? "inline-block w-full text-left px-3 py-4 my-[5px] leading-[1.5]"
      : placement === "card"
        ? "block mt-[18px] mr-1 mb-1 px-5 py-3 text-center"
        : "inline-block my-1 mr-1 px-5 py-3";
  const color = secondary
    ? "bg-[#191919] text-[#eee] border border-solid border-[#38352c]"
    : "bg-transparent bg-[linear-gradient(110deg,#f5d976,#b28a2b)] text-[#161208] border-0";
  return `${shape} ${color} rounded-[28px] font-extrabold cursor-pointer [&:not(:disabled):hover]:brightness-[.93] disabled:cursor-not-allowed disabled:opacity-45`;
}
export function Button({ secondary = false, zone = false, ...props }) {
  return (
    <button
      className={buttonStyle(secondary, zone ? "zone" : undefined)}
      {...props}
    />
  );
}
