export function Pitch() {
  return (
    <div
      className="mt-3 mb-5 rounded-xl p-4 text-center text-[11px] bg-legacy-pitch text-legacy-pitch-text"
      aria-hidden="true"
    >
      <div className="relative mx-auto mb-2 w-[min(100%,300px)] h-[130px] rounded-[5px] [background:var(--legacy-pitch-fill)] border-[5px] border-legacy-pitch-border outline outline-legacy-pitch-outline before:absolute before:inset-2 before:[border:1px_solid_white] after:absolute after:left-1/2 after:inset-y-2 after:[border-left:1px_solid_white]">
        <i className="absolute top-1/2 left-1/2 size-[38px] -translate-1/2 rounded-full border border-solid border-white" />
        <b className="absolute top-1/2 left-2 w-[34px] h-[58px] -translate-y-1/2 border border-solid border-white" />
        <em className="absolute top-1/2 right-2 w-[34px] h-[58px] -translate-y-1/2 border border-solid border-white" />
      </div>
      <span>Pitch illustration</span>
    </div>
  );
}
