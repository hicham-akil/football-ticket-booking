export function StadiumHeader({ catalogue = false, children }) {
  const layout = catalogue
    ? "flex min-h-[580px] flex-col items-center justify-center px-6 pt-[70px] pb-[30px] text-left max-[521px]:min-h-0 max-[521px]:p-[40px_18px] max-[521px]:[&_p]:text-[15px] [&_h1]:text-[clamp(36px,5vw,68px)] [&_h1]:font-[950] [&_h1]:leading-[1.06] [&_em]:not-italic [&_em]:text-gold"
    : "p-[clamp(28px,5vw,64px)] [&_h1]:text-[clamp(30px,4.8vw,58px)] [&_h1]:leading-[1.1] [&>div]:justify-start";
  return (
    <header
      className={`relative overflow-hidden rounded-[18px] max-[761px]:rounded-xl border border-solid border-[#393021] text-white [background:linear-gradient(90deg,#0b0b0bc9,#0b0b0b55,#0b0b0bc9),linear-gradient(0deg,#0b0b0b,transparent_65%),url('/stadium.svg')_center/cover] [&_p]:text-[#d1d0ca] [&_p]:text-[18px] [&_p]:leading-[1.6] [&_h1]:relative [&_h1]:z-[1] [&_h1]:my-3.5 [&_h1]:tracking-[-0.045em] ${layout}`}
    >
      {children}
    </header>
  );
}
