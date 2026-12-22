import { forwardRef, useId, useRef, useState, useLayoutEffect } from "react";
import { Check, ChevronDown } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { cn } from "../lib/utils.js";
import { controlStyle } from "./controls.jsx";

// Shadcn's trigger, content and checked items with a native form value.
// Focus stays on the combobox. Arrow navigation previews an item without committing it.
export const Select = forwardRef(function Select(
  {
    id,
    name,
    options,
    value,
    defaultValue = "",
    onValueChange,
    disabled,
    className,
    ...props
  },
  ref,
) {
  const uid = useId();
  const listId = uid + "-options";
  const [local, setLocal] = useState(defaultValue);
  const [popup, setPopup] = useState(null);
  const [cursor, setCursor] = useState(0);
  const list = useRef(null);
  const search = useRef({ text: "", time: 0 });
  const reduced = useReducedMotion();
  const selected = Math.max(
    0,
    options.findIndex((item) => item.value === String(value ?? local)),
  );
  const active = Math.min(cursor, options.length - 1);
  const open = !!popup && !disabled && options.length > 0;

  useLayoutEffect(() => {
    if (open) list.current?.children[active]?.scrollIntoView({ block: "nearest" });
  }, [open, active]);

  function show(trigger, index = selected) {
    const rect = trigger.getBoundingClientRect();
    const below = window.innerHeight - rect.bottom;
    const above = below < 240 && rect.top > below;
    setPopup({
      above,
      height: Math.min(288, Math.max(80, (above ? rect.top : below) - 12)),
    });
    setCursor(index);
  }
  function close() {
    setPopup(null);
    search.current = { text: "", time: 0 };
  }
  function choose(index) {
    const item = options[index];
    close();
    if (!item || index === selected) return;
    if (value === undefined) setLocal(item.value);
    onValueChange?.(item.value);
  }
  function keyboard(event) {
    if (event.ctrlKey || event.metaKey) return;
    const { key, currentTarget } = event;
    if (key === "Tab") {
      if (open) choose(active);
      return;
    }
    if (key === "Escape") {
      if (!open) return;
      event.stopPropagation();
      close();
    } else if (key === "Enter" || key === " ") {
      if (open) choose(active);
      else show(currentTarget);
    } else if (key === "ArrowDown" || key === "ArrowUp") {
      if (!open) show(currentTarget);
      else
        setCursor(
          Math.max(
            0,
            Math.min(options.length - 1, active + (key === "ArrowDown" ? 1 : -1)),
          ),
        );
    } else if (key === "Home" || key === "End") {
      show(currentTarget, key === "Home" ? 0 : options.length - 1);
    } else if (key.length === 1 && !event.altKey) {
      const text =
        (event.timeStamp - search.current.time < 700 ? search.current.text : "") +
        key.toLowerCase();
      search.current = { text, time: event.timeStamp };
      const index = options.findIndex((item) =>
        item.label.toLowerCase().startsWith(text),
      );
      if (index >= 0) show(currentTarget, index);
    } else return;
    event.preventDefault();
  }
  return (
    <div className="relative min-w-0" data-slot="select">
      <select
        hidden
        aria-hidden="true"
        tabIndex={-1}
        name={name}
        disabled={disabled}
        value={options[selected]?.value ?? ""}
        onChange={(event) => choose(event.target.selectedIndex)}
      >
        {options.map((item) => (
          <option key={item.value} value={item.value}>
            {item.label}
          </option>
        ))}
      </select>
      <button
        {...props}
        ref={ref}
        id={id ?? uid}
        type="button"
        role="combobox"
        data-slot="select-trigger"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open ? listId + "-" + active : undefined}
        disabled={disabled || !options.length}
        onBlur={close}
        onKeyDown={keyboard}
        onClick={(event) => (open ? close() : show(event.currentTarget))}
        className={cn(
          controlStyle,
          "relative flex cursor-pointer items-center text-left pr-9 border-divider hover:border-subdued aria-expanded:border-ink",
          className,
        )}
      >
        <span className="truncate">{options[selected]?.label}</span>
        <ChevronDown
          aria-hidden="true"
          size={16}
          className="absolute right-3 text-ink-soft motion-safe:transition-transform"
          style={{ transform: open ? "rotate(180deg)" : "none" }}
        />
      </button>
      <AnimatePresence>
        {open && (
          <motion.ul
            ref={list}
            id={listId}
            role="listbox"
            data-slot="select-content"
            aria-labelledby={id ?? uid}
            initial={{ opacity: 0, y: reduced ? 0 : popup.above ? 4 : -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{
              opacity: 0,
              y: reduced ? 0 : popup.above ? 4 : -4,
              pointerEvents: "none",
            }}
            transition={{ duration: 0.18, ease: "easeOut" }}
            style={{ maxHeight: popup.height }}
            className={cn(
              "absolute inset-x-0 z-50 min-w-full overflow-y-auto overscroll-contain rounded-control border border-divider bg-popover p-1 text-control text-popover-foreground shadow-overlay",
              popup.above ? "bottom-full mb-1" : "top-full mt-1",
            )}
          >
            {options.map((item, index) => (
              <li
                key={item.value}
                id={listId + "-" + index}
                role="option"
                data-value={item.value}
                data-slot="select-item"
                aria-selected={selected === index}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => choose(index)}
                className={cn(
                  "relative flex min-h-(--fp-control-height) cursor-pointer items-center rounded-badge py-1.5 pl-2 pr-8 wrap-anywhere hover:bg-soft",
                  index === active &&
                    "bg-soft outline-1 -outline-offset-1 outline-ink-soft",
                  selected === index &&
                    "bg-ink text-canvas font-medium hover:bg-ink-soft",
                )}
              >
                {item.label}
                {selected === index && (
                  <Check className="absolute right-2" size={16} aria-hidden="true" />
                )}
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
});
