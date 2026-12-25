import { Input, Field } from "./controls.jsx";
import { Select } from "./select.jsx";
import { Search } from "lucide-react";
import { Button } from "./button.jsx";
import { filterStyle } from "./card.jsx";
import { enumLabel } from "../lib/formatters.js";
import { list } from "../api/services.js";
import { Status } from "./Status.jsx";

export function FilterForm({ params, setParams, children, compact, grid3 }) {
  function submit(event) {
    event.preventDefault();
    const next = new URLSearchParams();
    for (const [name, value] of new FormData(event.currentTarget)) {
      if (value) next.set(name, value);
    }
    setParams(next);
  }

  // Remount uncontrolled fields when browser history changes the query.
  return (
    <form
      className={
        compact
          ? "mb-5 grid grid-cols-[repeat(4,minmax(0,1fr))_auto] gap-3 items-end [&>label]:m-0 max-tablet:grid-cols-2 max-tablet:[&>button]:col-span-full max-tablet:[&>button]:justify-self-end"
          : grid3
            ? "mb-5 grid grid-cols-[repeat(3,minmax(0,1fr))_auto] gap-3 items-end [&>label]:m-0 max-tablet:grid-cols-1 max-tablet:[&>button]:justify-self-end"
            : filterStyle
      }
      key={params.toString()}
      onSubmit={submit}
    >
      {children}
      <Button type="submit" aria-label="Filter" title="Filter" className="ml-auto">
        <Search aria-hidden="true" />
        Filter
      </Button>
    </form>
  );
}

export function FilterOptions({
  label,
  state,
  name,
  value,
  optionLabel = (item) => item.name,
}) {
  const options = list(state.data ?? state.stale);
  const unavailable = !options.length && (state.loading || !!state.error);
  return (
    <>
      <Field label={label} className="flex-1 min-w-[min(100%,150px)]">
        <Select
          key={unavailable}
          name={name}
          defaultValue={value || ""}
          disabled={unavailable}
          options={[
            {
              value: "",
              label: unavailable ? (state.loading ? "Loading…" : "Unavailable") : "All",
            },
            ...options.map((item) => ({
              value: String(item.id),
              label: optionLabel(item),
            })),
          ]}
        />
      </Field>
      {/* Disabled selects are omitted from FormData. Preserve an active URL filter. */}
      {unavailable && value && <Input type="hidden" name={name} value={value} />}
      {(state.error || state.refreshing) && (
        <div className="order-last w-full">
          <Status
            state={state}
            layout="compact"
            subject={label.toLowerCase() + " options"}
            showStale
          />
        </div>
      )}
    </>
  );
}

export function FilterSelect({ label, value, options, setValue, setPage }) {
  return (
    <Field label={label} className="mb-3 max-w-72 flex-1 min-w-[min(100%,150px)]">
      <Select
        value={value}
        onValueChange={(next) => {
          setValue(next);
          setPage(0);
        }}
        options={[
          { value: "", label: "All" },
          ...options.map((option) => ({ value: option, label: enumLabel(option) })),
        ]}
      />
    </Field>
  );
}
