import { Input, NativeSelect } from "./controls.jsx";
import { Button } from "./button.jsx";
import { filterStyle } from "./card.jsx";
import { enumLabel } from "../lib/formatters.js";
import { list } from "../api/services.js";
import { Status } from "./Status.jsx";

export function FilterForm({ params, setParams, children }) {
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
    <form className={filterStyle} key={params.toString()} onSubmit={submit}>
      {children}
      <Button type="submit">Filter</Button>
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
      <label>
        {label}
        <NativeSelect
          key={unavailable}
          name={name}
          defaultValue={value || ""}
          disabled={unavailable}
        >
          <option value="">
            {unavailable ? (state.loading ? "Loading…" : "Unavailable") : "All"}
          </option>
          {options.map((item) => (
            <option key={item.id} value={item.id}>
              {optionLabel(item)}
            </option>
          ))}
        </NativeSelect>
      </label>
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
    <label>
      {label}
      <NativeSelect
        value={value}
        onChange={(event) => {
          setValue(event.target.value);
          setPage(0);
        }}
      >
        <option value="">All</option>
        {options.map((option) => (
          <option key={option} value={option}>
            {enumLabel(option)}
          </option>
        ))}
      </NativeSelect>
    </label>
  );
}
