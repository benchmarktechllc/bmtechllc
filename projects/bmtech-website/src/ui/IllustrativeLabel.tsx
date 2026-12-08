export interface IllustrativeLabelProps {
  className?: string;
}

/** Unstyled marker for case studies, credentials and articles; concepts style it via className or [data-illustrative]. */
export function IllustrativeLabel({ className }: IllustrativeLabelProps) {
  return (
    <span data-illustrative="" className={className}>
      Illustrative example
    </span>
  );
}
