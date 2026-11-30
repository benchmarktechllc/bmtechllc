/** Short label with a leading rule. Body font, not display, so it reads as supporting text. */
export function Eyebrow({
  children,
  className = "",
}: {
  children: React.ReactNode;
  /** Colour classes for the text; the rule follows via currentColor. */
  className?: string;
}) {
  return (
    <p
      className={`font-sans flex items-center gap-3 text-xs font-bold tracking-[0.18em] uppercase ${className}`.trim()}
    >
      <span aria-hidden="true" className="inline-block h-0.5 w-8 bg-current" />
      {children}
    </p>
  );
}
