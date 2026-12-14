interface SectionHeadingProps {
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function SectionHeading({
  title,
  subtitle,
  actionLabel,
  onAction,
}: SectionHeadingProps) {
  return (
    <div className="mb-5 flex flex-wrap items-baseline justify-between gap-3 border-b border-ink pb-2.5">
      <div className="flex flex-wrap items-baseline gap-3">
        <h2 className="font-serif text-2xl font-bold tracking-tight text-ink sm:text-3xl">
          {title}
        </h2>
        {subtitle && (
          <p className="text-xs font-medium uppercase tracking-wider text-ink-muted">
            {subtitle}
          </p>
        )}
      </div>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="text-xs font-semibold uppercase tracking-wider text-accent hover:underline cursor-pointer"
        >
          {actionLabel} →
        </button>
      )}
    </div>
  );
}
