"use client";

import { COLOR_META } from "@dreamkit/shared/lib/products";
import type { ColorKey } from "@dreamkit/shared/lib/types";
import { cn } from "@dreamkit/shared/lib/cn";

/** True for pale swatches that need a dark check mark and a visible border. */
function isLight(hex: string): boolean {
  const value = Number.parseInt(hex.slice(1), 16);
  const r = (value >> 16) & 255;
  const g = (value >> 8) & 255;
  const b = value & 255;
  return 0.299 * r + 0.587 * g + 0.114 * b > 170;
}

type ColorPickerProps = {
  options: readonly ColorKey[];
  /** Accessible name for the group, e.g. "Màu sắc". */
  label: string;
  size?: "sm" | "md";
  className?: string;
} & (
  | { multiple: true; value: readonly ColorKey[]; onChange: (color: ColorKey) => void }
  | { multiple?: false; value: ColorKey; onChange: (color: ColorKey) => void }
);

/**
 * Row of colour circles. In `multiple` mode each circle toggles (aria-pressed);
 * otherwise the row behaves as a radio group with one selected colour.
 */
export function ColorPicker(props: ColorPickerProps) {
  const { options, label, size = "md", className, onChange } = props;
  const isSelected = (color: ColorKey) =>
    props.multiple ? props.value.includes(color) : props.value === color;

  return (
    <div
      role={props.multiple ? "group" : "radiogroup"}
      aria-label={label}
      className={cn("flex flex-wrap items-center", size === "sm" ? "gap-1.5" : "gap-2.5", className)}
    >
      {options.map((color) => {
        const meta = COLOR_META[color];
        const selected = isSelected(color);
        const light = isLight(meta.hex);
        return (
          <button
            key={color}
            type="button"
            title={meta.label}
            aria-label={meta.label}
            {...(props.multiple
              ? { "aria-pressed": selected }
              : { role: "radio", "aria-checked": selected })}
            onClick={() => onChange(color)}
            style={{ backgroundColor: meta.hex }}
            className={cn(
              "relative grid shrink-0 place-items-center rounded-full transition-transform hover:scale-110 hover:cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
              size === "sm" ? "size-6" : "size-8",
              light ? "border border-border" : "border border-black/10",
              selected && "ring-2 ring-foreground ring-offset-2 ring-offset-background",
            )}
          >
            {selected ? (
              <svg
                viewBox="0 0 24 24"
                aria-hidden="true"
                className={cn(size === "sm" ? "size-3.5" : "size-4", light ? "text-foreground" : "text-white")}
              >
                <path
                  d="m5 12.5 4.5 4.5L19 7.5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
