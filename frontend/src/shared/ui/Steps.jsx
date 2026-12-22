export function Steps({ current = 0 }) {
  return (
    <ol
      aria-label="Booking progress"
      className="my-6 flex flex-wrap items-center justify-center gap-7 text-meta max-tablet:gap-3 max-tablet:text-legend"
    >
      {["Seats", "Cart", "Payment", "Tickets"].map((label, index) => (
        <li
          key={label}
          aria-current={index === current ? "step" : undefined}
          className={
            "flex items-center gap-1.5 " +
            (index === current ? "font-semibold" : "text-ink-soft")
          }
        >
          <span
            className={
              "grid size-6 place-items-center rounded-full text-legend " +
              (index === current ? "bg-primary text-primary-foreground" : "bg-soft")
            }
          >
            {index + 1}
          </span>
          {label}
        </li>
      ))}
    </ol>
  );
}
