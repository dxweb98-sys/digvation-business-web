import { ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router';

import { useDashboardI18n } from '../dashboard-i18n';

export function DashboardCardHeader({
  title,
  subtitle,
  actionHref,
  actionLabel,
}: {
  title: string;
  subtitle?: string | undefined;
  actionHref?: string | undefined;
  actionLabel?: string | undefined;
}) {
  const { text } = useDashboardI18n();
  const resolvedActionLabel = actionLabel ?? text('seeAll');

  return (
    <div className="-mx-5 flex min-h-14.5 items-start gap-3 border-b border-(--color-border) px-5 pb-4">
      <div className="min-w-0 flex-1">
        <h2
          className="line-clamp-2 text-base font-semibold leading-5 tracking-tight text-(--color-text)"
          title={title}
        >
          {title}
        </h2>
        {subtitle ? (
          <p
            className="mt-1 line-clamp-2 text-xs leading-4 text-(--color-text-muted)"
            title={subtitle}
          >
            {subtitle}
          </p>
        ) : null}
      </div>
      {actionHref ? (
        <Link
          to={actionHref}
          className="inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1.5 text-[11px] font-semibold text-(--color-brand) transition-colors hover:bg-(--color-accent-sky)"
        >
          {resolvedActionLabel}
          <ArrowUpRight aria-hidden="true" className="size-3" />
        </Link>
      ) : null}
    </div>
  );
}
