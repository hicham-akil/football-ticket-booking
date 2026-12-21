import { filterStyle } from "../../ui/card.js";
import { FilterSelect } from "../Filters.jsx";

export function OrderFilters({
  filter,
  setFilter,
  payment,
  setPayment,
  setPage,
}) {
  return (
    <div className={filterStyle}>
      <FilterSelect
        label="Status"
        value={filter}
        options={["PENDING", "PAID", "CANCELLED"]}
        setValue={setFilter}
        setPage={setPage}
      />
      <FilterSelect
        label="Payment"
        value={payment}
        options={["NOT_ATTEMPTED", "ACCEPTED", "DECLINED", "REFUNDED"]}
        setValue={setPayment}
        setPage={setPage}
      />
    </div>
  );
}
