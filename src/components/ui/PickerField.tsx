import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode, type Ref } from "react";
import Popover from "@mui/material/Popover";
import { useTranslation } from "@/i18n/useTranslation";
import FieldMessage from "./FieldMessage";
import { cn } from "./cn";

// Needle custom dropdown: looks like TextField (label on top, the 54px rounded box, a chevron at
// the end, one message line under it). Tapping it opens a card under the box with:
//   - a search box (when there are more than 7 options), which matches Arabic with or without
//     hamza / taa marbuta, and the `keywords` too (so "Cairo" finds القاهرة),
//   - the options, the chosen one in burgundy with a check, and an optional `meta` at the end
//     (the area's delivery fee).
// Keyboard: ↑ ↓ Home End to move, Enter to pick, Esc to close. Screen readers get a listbox.
//
//   <PickerField label={t("address.fields.governorate")} placeholder={t("address.fields.choose")}
//     options={[{ value: "cairo", label: "القاهرة", keywords: "Cairo" }]}
//     value={value} onChange={setValue} error={...} />
//
// Works with react-hook-form's <Controller> (`ref` goes to the box, so errors focus it; `onBlur`
// runs when the card closes).

export type PickerOption = {
  value: string;
  label: string;
  /** Searched too, not shown (e.g. the name in the other language). */
  keywords?: string;
  /** Shown at the end of the row (e.g. the delivery fee). */
  meta?: ReactNode;
};

export type PickerFieldProps = {
  label: string;
  options: PickerOption[];
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  /** Shown while nothing is picked. */
  placeholder?: string;
  disabled?: boolean;
  optional?: boolean;
  hint?: ReactNode;
  error?: ReactNode;
  id?: string;
  name?: string;
  ref?: Ref<HTMLButtonElement>;
  /** Layout only. */
  className?: string;
};

/** Lower case, no diacritics, one form of alef / yaa / taa marbuta, Western digits. */
function normalize(text: string) {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ًͯ-ٰٟـ]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .trim();
}

const SEARCH_FROM = 8;

export default function PickerField({
  label,
  options,
  value,
  onChange,
  onBlur,
  placeholder,
  disabled,
  optional,
  hint,
  error,
  id,
  name,
  ref,
  className,
}: PickerFieldProps) {
  const { t, dir } = useTranslation();
  const autoId = useId();
  const fieldId = id ?? autoId;
  const labelId = `${fieldId}-label`;
  const valueId = `${fieldId}-value`;
  const listId = `${fieldId}-list`;
  const message = error ?? hint;
  const messageId = message ? `${fieldId}-msg` : undefined;

  const boxRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  // The box the card opens under (null = closed), and its width when it opened.
  const [anchor, setAnchor] = useState<HTMLDivElement | null>(null);
  const [width, setWidth] = useState(0);
  const open = anchor !== null;
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);

  const selected = options.find((o) => o.value === value);
  const searchable = options.length >= SEARCH_FROM;

  const shown = useMemo(() => {
    const q = normalize(query);
    if (!q) return options;
    return options.filter((o) => normalize(`${o.label} ${o.keywords ?? ""}`).includes(q));
  }, [options, query]);

  function openList() {
    if (disabled) return;
    setQuery("");
    setActive(Math.max(0, options.findIndex((o) => o.value === value)));
    const box = boxRef.current;
    if (!box) return;
    setWidth(box.offsetWidth);
    setAnchor(box);
  }

  function close() {
    setAnchor(null);
    onBlur?.();
  }

  function pick(option: PickerOption) {
    if (option.value !== value) onChange(option.value);
    close();
  }

  // Keep the highlighted row in view (the chosen one is centred when the card opens).
  useEffect(() => {
    if (!open) return;
    const row = listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`);
    row?.scrollIntoView({ block: "nearest" });
  }, [open, active]);

  function onKeyDown(e: KeyboardEvent) {
    const last = shown.length - 1;
    const moves: Record<string, number> = {
      ArrowDown: Math.min(active + 1, last),
      ArrowUp: Math.max(active - 1, 0),
      Home: 0,
      End: last,
      PageDown: Math.min(active + 6, last),
      PageUp: Math.max(active - 6, 0),
    };
    if (e.key in moves && last >= 0) {
      // Home / End move the caret in the search box.
      if ((e.key === "Home" || e.key === "End") && searchable) return;
      e.preventDefault();
      setActive(moves[e.key]);
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (shown[active]) pick(shown[active]);
    } else if (e.key === "Tab") {
      close();
    }
  }

  const activeId = shown[active] ? `${fieldId}-opt-${active}` : undefined;
  // Popover places itself with physical left/right; open from the box's start edge.
  const side = dir === "rtl" ? "right" : "left";

  return (
    <div className={cn("grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-2", className)}>
      <label id={labelId} htmlFor={fieldId} className="flex justify-between gap-2 text-sm font-medium text-ink">
        <span>{label}</span>
        {optional && <span className="font-normal text-ink-muted">{t("auth.fields.optional")}</span>}
      </label>

      <div
        ref={boxRef}
        className={cn(
          "relative flex min-h-[54px] min-w-0 items-stretch rounded-field border transition-[border-color,box-shadow,background-color] duration-150",
          disabled
            ? "border-ink/10 bg-ink/[0.04]"
            : error
              ? "border-danger bg-danger/[0.03] focus-within:ring-4 focus-within:ring-danger/12"
              : open
                ? "border-burgundy bg-white ring-4 ring-burgundy/10"
                : "border-ink/[0.18] bg-white hover:border-ink/[0.36] focus-within:border-burgundy focus-within:ring-4 focus-within:ring-burgundy/10",
        )}
      >
        <button
          ref={ref}
          id={fieldId}
          name={name}
          type="button"
          disabled={disabled}
          onClick={openList}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              openList();
            }
          }}
          role="combobox"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={open ? listId : undefined}
          aria-labelledby={`${labelId} ${valueId}`}
          aria-invalid={error ? true : undefined}
          aria-describedby={messageId}
          className="flex w-full min-w-0 flex-1 cursor-pointer items-center rounded-[inherit] ps-4 pe-11 text-start text-base outline-none disabled:cursor-not-allowed"
        >
          <span id={valueId} className={cn("truncate", selected ? "text-ink" : disabled ? "text-ink/45" : "text-ink-muted/60")}>
            {selected?.label ?? placeholder}
          </span>
        </button>
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute end-4 top-1/2 -translate-y-1/2 text-ink-muted transition-transform duration-150",
            open && "rotate-180",
          )}
        >
          <path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>

      {message && (
        <FieldMessage id={messageId} tone={error ? "error" : "hint"}>
          {message}
        </FieldMessage>
      )}

      <Popover
        open={open}
        anchorEl={anchor}
        onClose={close}
        anchorOrigin={{ vertical: "bottom", horizontal: side }}
        transformOrigin={{ vertical: "top", horizontal: side }}
        marginThreshold={12}
        slotProps={{
          paper: {
            className: "mt-1.5 flex flex-col overflow-hidden rounded-field border border-ink/10 bg-white",
            sx: {
              width: Math.max(width, 260),
              maxWidth: "calc(100% - 24px)",
              maxHeight: "min(380px, 60vh)",
            },
          },
        }}
      >
        <div dir={dir} className="flex min-h-0 flex-1 flex-col" onKeyDown={onKeyDown}>
          {searchable && (
            <div className="shrink-0 border-b border-ink/[0.08] p-2">
              <div className="flex min-h-11 items-center gap-2 rounded-[10px] bg-ivory px-3 text-ink-muted focus-within:ring-2 focus-within:ring-burgundy/20">
                <SearchIcon />
                <input
                  autoFocus
                  type="search"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setActive(0);
                  }}
                  placeholder={t("common.search")}
                  aria-label={t("common.search")}
                  role="combobox"
                  aria-expanded
                  aria-controls={listId}
                  aria-activedescendant={activeId}
                  aria-autocomplete="list"
                  className="w-full min-w-0 flex-1 bg-transparent text-base text-ink outline-none placeholder:text-ink-muted/60 [&::-webkit-search-cancel-button]:hidden"
                />
              </div>
            </div>
          )}

          <ul
            ref={listRef}
            id={listId}
            role="listbox"
            aria-labelledby={labelId}
            aria-activedescendant={searchable ? undefined : activeId}
            tabIndex={searchable ? -1 : 0}
            autoFocus={!searchable}
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-1.5 outline-none"
          >
            {shown.length === 0 && (
              <li role="presentation" className="px-3 py-4 text-center text-sm text-ink-muted">
                {t("common.noMatches")}
              </li>
            )}
            {shown.map((option, index) => {
              const isSelected = option.value === value;
              return (
                <li
                  key={option.value}
                  id={`${fieldId}-opt-${index}`}
                  data-index={index}
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => pick(option)}
                  onMouseMove={() => index !== active && setActive(index)}
                  className={cn(
                    "flex min-h-11 cursor-pointer items-center gap-3 rounded-[10px] px-3 text-base",
                    index === active && "bg-burgundy/[0.06]",
                    isSelected ? "font-medium text-burgundy" : "text-ink",
                  )}
                >
                  <span className="min-w-0 flex-1 py-2.5 leading-snug">{option.label}</span>
                  {option.meta != null && <span className="shrink-0 text-sm font-normal text-ink-muted">{option.meta}</span>}
                  <span aria-hidden="true" className="grid w-4 shrink-0 place-items-center">
                    {isSelected && <TickIcon />}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      </Popover>
    </div>
  );
}

function SearchIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true" className="shrink-0">
      <circle cx="11" cy="11" r="6.5" />
      <path d="m20 20-4.2-4.2" strokeLinecap="round" />
    </svg>
  );
}

function TickIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="m5 12.5 4.5 4.5L19 7.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
