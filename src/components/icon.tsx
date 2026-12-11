type IconProps = {
  name: string;
  filled?: boolean;
  className?: string;
  size?: number | string;
};

/** Material Symbols Outlined — seluruh ikon UI memakai ini. */
export function Icon({ name, filled = false, className = "", size }: IconProps) {
  return (
    <span
      aria-hidden="true"
      className={`material-symbols-outlined ${filled ? "is-filled" : ""} ${className}`}
      style={size !== undefined ? { fontSize: typeof size === "number" ? `${size}px` : size } : undefined}
    >
      {name}
    </span>
  );
}
