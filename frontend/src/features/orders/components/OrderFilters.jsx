import { FilterSelect } from "../../../shared/ui/Filters.jsx";

export function OrderFilters({ filter, setFilter, payment, setPayment, setPage }) {
  return (
    <div className="mb-5 grid gap-4 sm:grid-cols-2 [&_label]:mt-0 [&_[data-slot=field]]:mb-0 [&_[data-slot=field]]:max-w-none">
      <FilterSelect
        label="Status"
        value={filter}
        options={["PENDING", "PAID", "EXPIRED", "CANCELLED"]}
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
