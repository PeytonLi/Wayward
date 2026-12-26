import { ChevronDown } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
export type Option = { value: string; label: string; extra?: ReactNode };
/** A dropdown that looks like the rest of the studio and still works by keyboard. */
export default function Menu({
  label,
  value,
  options,
  pick,
  look,
  footer,
}: {
  label: string;
  value: string;
  options: Option[];
  pick: (value: string) => void;
  look: "plate" | "word";
  footer?: (close: () => void) => ReactNode;
}) {
  const [open, set] = useState(false);
  const root = useRef<HTMLSpanElement>(null),
    trigger = useRef<HTMLButtonElement>(null);
  const items = () => [
    ...root.current!.querySelectorAll<HTMLElement>(".menu button"),
  ];
  useEffect(() => {
    if (!open) return;
    (
      root.current!.querySelector<HTMLElement>("[aria-selected=true]") ??
      items()[0]
    )?.focus();
    const away = (e: PointerEvent) => {
      if (!root.current!.contains(e.target as Element)) set(false);
    };
    addEventListener("pointerdown", away);
    return () => removeEventListener("pointerdown", away);
  }, [open]);
  function close() {
    set(false);
    trigger.current!.focus();
  }
  return (
    <span
      className={"picker " + look}
      ref={root}
      onBlur={(e) => {
        if (e.relatedTarget && !root.current!.contains(e.relatedTarget))
          set(false);
      }}
      onKeyDown={(e) => {
        if (!open) {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            set(true);
          }
          return;
        }
        if (e.key === "Escape") close();
        const list = items(),
          at = list.indexOf(document.activeElement as HTMLElement);
        const to = {
          ArrowDown: at + 1,
          ArrowUp: at - 1,
          Home: 0,
          End: list.length - 1,
        }[e.key];
        if (to === undefined) return;
        e.preventDefault();
        list[(to + list.length) % list.length].focus();
      }}
    >
      <button
        ref={trigger}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={
          label + ": " + options.find((o) => o.value === value)?.label
        }
        onClick={() => set(!open)}
      >
        {options.find((o) => o.value === value)?.label}
        <ChevronDown />
      </button>
      {open && (
        <span className="menu">
          <span role="listbox" aria-label={label}>
            {options.map((o) => (
              <button
                key={o.value}
                role="option"
                aria-selected={o.value === value}
                onClick={() => {
                  close();
                  if (o.value !== value) pick(o.value);
                }}
              >
                {o.label}
                {o.extra}
              </button>
            ))}
          </span>
          {footer?.(close)}
        </span>
      )}
    </span>
  );
}
