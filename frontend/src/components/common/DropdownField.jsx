import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { getDropdownTriggerStyle } from "../../utils/dropdownStyle";

/* Dropdown bersama form sidang & yudisium (alasan style inline: lihat utils/dropdownStyle.js) */

/** Chevron di sisi kanan trigger. */
export const DropdownChevron = ({ open = false }) => (
  <ChevronDown
    size={16}
    color="#94A3B8"
    aria-hidden="true"
    style={{ flexShrink: 0, transform: open ? "rotate(180deg)" : "none", transition: "0.2s" }}
  />
);

/** <select> bawaan dengan border merah saat hover. */
export const NativeSelectField = ({ value, onChange, disabled = false, isPlaceholder = false, children, style, ...rest }) => {
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const base = getDropdownTriggerStyle({ hovered, open: focused, disabled });

  return (
    <div
      style={{ position: "relative", width: "100%" }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <select
        {...rest}
        value={value}
        onChange={onChange}
        disabled={disabled}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={{
          ...base,
          display: "block",
          appearance: "none",
          WebkitAppearance: "none",
          MozAppearance: "none",
          backgroundImage: "none",
          outline: "none",
          paddingRight: "38px",
          fontSize: "15.6px",
          color: isPlaceholder ? "#71717A" : "#1E293B",
          ...style,
        }}
      >
        {children}
      </select>
      <span
        aria-hidden="true"
        style={{ position: "absolute", right: "12px", top: "50%", transform: "translateY(-50%)", display: "flex", pointerEvents: "none" }}
      >
        <DropdownChevron />
      </span>
    </div>
  );
};
