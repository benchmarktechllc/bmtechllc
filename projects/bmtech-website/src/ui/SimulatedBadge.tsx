export interface SimulatedBadgeProps {
  className?: string;
  label?: string;
}

/** Unstyled marker for any simulated surface; concepts style it via className or [data-simulated]. */
export function SimulatedBadge({ className, label = "Simulated" }: SimulatedBadgeProps) {
  return (
    <span data-simulated="" className={className}>
      {label}
    </span>
  );
}
