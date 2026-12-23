/*
 * Style trigger dropdown form sidang & yudisium: border merah + pointer saat hover/terbuka.
 * Inline, bukan class form-input: <select>/<button> selalu :read-only sehingga hover CSS tidak berlaku.
 */
const RED = "#C0182A";

export const getDropdownTriggerStyle = ({ hovered = false, open = false, disabled = false } = {}) => {
  const active = !disabled && (open || hovered);
  return {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "8px",
    width: "100%",
    minHeight: "42px",
    padding: "10px 14px",
    boxSizing: "border-box",
    border: `1px solid ${active ? RED : "#E4E4E7"}`,
    borderRadius: "8px",
    background: open && !disabled ? "#fff" : "#F4F4F5",
    boxShadow: open && !disabled ? "0 0 0 3px rgba(192, 24, 42, 0.08)" : "none",
    cursor: disabled ? "not-allowed" : "pointer",
    opacity: disabled ? 0.75 : 1,
    font: "inherit",
    textAlign: "left",
    transition: "background 0.15s, border-color 0.15s, box-shadow 0.15s",
  };
};
