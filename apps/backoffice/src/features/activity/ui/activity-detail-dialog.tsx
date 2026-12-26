import { DButton, DDialog } from '@digvation/ui';
import { ChevronDown } from 'lucide-react';
import { useState } from 'react';

import {
  activityCategoryLabel,
  humanReadableLabel,
} from '../../../app/localization/human-readable-labels';
import {
  RecordCard,
  RecordDetailBody,
  RecordFact,
  RecordStatusBadge,
  RecordSummaryCard,
} from '../../../shared/ui/record-detail';
import type { ActivityEvent } from '../api/activity-api';
import { useActivityLocalization } from '../localization/use-activity-localization';
import {
  actionLabel,
  actorContext,
  outcomeVariant,
  sourceLabel,
  targetSummary,
} from '../model/activity-presentation';

/**
 * One recorded event, read-only: what happened and its outcome first, then who did it, on what,
 * where and from which application. Request and event identifiers stay in a closed technical card.
 */
export function ActivityDetailDialog({
  item: current,
  onClose,
}: {
  item: ActivityEvent | null;
  onClose: () => void;
}) {
  const { text, formatDate, locale } = useActivityLocalization();
  // Keep showing the last event while the dialog animates out, so its content does not vanish first.
  const [last, setLast] = useState(current);
  if (current && current !== last) setLast(current);
  const item = current ?? last;
  const occurredAt = item ? new Date(item.occurredAt) : null;
  const actorName = item?.actor
    ? item.actor.displayName
    : item?.source === 'SYSTEM'
      ? text.system
      : text.unknown;
  const context = item?.actor ? actorContext(item.actor) : '';
  return (
    <DDialog
      open={Boolean(current)}
      onClose={onClose}
      size="lg"
      ariaLabel={text.activityDetails}
      title={text.activityDetails}
      footer={
        <div className="flex justify-end">
          <DButton variant="secondary" onClick={onClose}>
            {text.close}
          </DButton>
        </div>
      }
    >
      {item && occurredAt ? (
        <RecordDetailBody>
          <RecordSummaryCard
            ariaLabel={text.activityDetails}
            badge={
              <RecordStatusBadge variant={outcomeVariant(item.outcome)}>
                {humanReadableLabel(item.outcome, locale)}
              </RecordStatusBadge>
            }
            title={actionLabel(item.eventType, locale)}
            subtitle={activityCategoryLabel(item.category, locale)}
            asideLabel={formatDate(occurredAt, { dateStyle: 'medium' })}
            asideValue={
              <time dateTime={item.occurredAt}>
                {formatDate(occurredAt, { timeStyle: 'short' })}
              </time>
            }
            person={{
              label: [text.actor, context].filter(Boolean).join(' · '),
              name: actorName,
            }}
          />

          <RecordCard title={text.details}>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
              <RecordFact label={text.affectedItem}>
                {targetSummary(item, locale) ?? (
                  <span className="font-normal text-[var(--color-text-muted)]">
                    {text.noTarget}
                  </span>
                )}
              </RecordFact>
              <RecordFact label={text.location}>
                {item.locationName ?? (
                  <span className="font-normal text-[var(--color-text-muted)]">
                    {text.noLocation}
                  </span>
                )}
              </RecordFact>
              <RecordFact label={text.source}>{sourceLabel(item.source, locale)}</RecordFact>
            </dl>
          </RecordCard>

          {/* Secondary by design: identifiers for tracing, never the focus of the record. */}
          <details className="group overflow-hidden rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]">
            <summary className="flex min-h-[46px] cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-bold text-[var(--color-text)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-brand)]/30">
              <span>{text.technicalInformation}</span>
              <ChevronDown
                aria-hidden="true"
                className="size-4 shrink-0 text-[var(--color-text-muted)] transition-transform group-open:rotate-180"
              />
            </summary>
            <div className="border-t border-[var(--color-border)] p-4">
              <p className="text-xs text-[var(--color-text-muted)]">{text.technicalHint}</p>
              <dl className="mt-3 grid gap-3 text-xs sm:grid-cols-2">
                <TechnicalFact label={text.eventCode} value={item.eventType} />
                {item.correlationId ? (
                  <TechnicalFact label={text.requestId} value={item.correlationId} />
                ) : null}
              </dl>
            </div>
          </details>
        </RecordDetailBody>
      ) : null}
    </DDialog>
  );
}

function TechnicalFact({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-[var(--color-text-muted)]">{label}</dt>
      <dd className="mt-0.5 break-all font-mono text-[var(--color-text)]">{value}</dd>
    </div>
  );
}
