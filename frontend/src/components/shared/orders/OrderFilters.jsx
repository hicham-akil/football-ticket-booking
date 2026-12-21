import { filterStyle } from "../../ui/card.js";

export function OrderFilters({
  filter,
  setFilter,
  payment,
  setPayment,
  setPage,
}) {
  return (
    <div className={filterStyle}>
      <label>
        Status
        <select
          value={filter}
          onChange={(e) => {
            setFilter(e.target.value);
            setPage(0);
          }}
        >
          {["", "PENDING", "PAID", "CANCELLED"].map((x) => (
            <option key={x} value={x}>
              {x || "All"}
            </option>
          ))}
        </select>
      </label>
      <label>
        Payment
        <select
          value={payment}
          onChange={(e) => {
            setPayment(e.target.value);
            setPage(0);
          }}
        >
          {["", "NOT_ATTEMPTED", "ACCEPTED", "DECLINED", "REFUNDED"].map(
            (x) => (
              <option key={x} value={x}>
                {x || "All"}
              </option>
            ),
          )}
        </select>
      </label>
    </div>
  );
}
