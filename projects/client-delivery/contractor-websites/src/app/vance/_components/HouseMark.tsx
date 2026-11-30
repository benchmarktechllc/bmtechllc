/** Small house glyph that inherits the surrounding text colour. */
export function HouseMark({ className = "" }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="currentColor"
      className={`size-5 shrink-0 ${className}`.trim()}
    >
      <path d="M12 3 2 11h2v9h6v-6h4v6h6v-9h2L12 3Z" />
    </svg>
  );
}
