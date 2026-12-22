import { filterStyle } from "../../../shared/ui/card.jsx";
import { FilterSelect } from "../../../shared/ui/Filters.jsx";

export function OrderFilters({ filter, setFilter, payment, setPayment, setPage }) {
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
