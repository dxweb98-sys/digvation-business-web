import { DBadge, DConfirmDialog, useToast } from '@digvation/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { X } from 'lucide-react';
import { useState } from 'react';

import { normalizeBackofficeApiError } from '../../../app/api/backoffice-api-error';
import { useBackofficeLocalization } from '../../../app/localization/backoffice-localization';
import { isSessionExpiredError } from '../../../auth/backoffice-auth-context';
import { RecordPanel, RecordSectionTitle } from '../../../shared/ui/record-dialog';
import type {
  AccessControlApi,
  PasswordResetChallenge,
  PasswordResetStatus,
} from '../access-control-api';

export const passwordResetsKey = (userId: string) =>
  ['access-control', 'password-resets', userId] as const;

const statusBadge: Record<
  PasswordResetStatus,
  { label: string; variant: 'success' | 'warning' | 'danger' | 'secondary' | 'info' }
> = {
  PENDING: { label: 'Waiting for the user', variant: 'warning' },
  DELIVERY_FAILED: { label: 'Not delivered', variant: 'danger' },
  EXPIRED: { label: 'Expired', variant: 'secondary' },
  COMPLETED: { label: 'Password set', variant: 'success' },
  CANCELLED: { label: 'Cancelled', variant: 'secondary' },
  SUPERSEDED: { label: 'Replaced', variant: 'secondary' },
  CLOSED: { label: 'Closed', variant: 'secondary' },
};

/**
 * Password link history for one user: when each link was requested and by whom, how it ended, and
 * the actions that still make sense (cancel a pending link). Sending a new link lives in the
 * Security panel above and replaces whatever is pending. Links and tokens are never shown.
 */
export function SecurityActivityPanel({
  userId,
  api,
  canCancel,
}: {
  userId: string;
  api: Pick<AccessControlApi, 'listPasswordResets' | 'cancelPasswordReset'>;
  canCancel: boolean;
}) {
  const { copy, formatDate } = useBackofficeLocalization();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const [cancelling, setCancelling] = useState<PasswordResetChallenge | null>(null);
  const [busy, setBusy] = useState(false);
  const history = useQuery({
    queryKey: passwordResetsKey(userId),
    queryFn: () => api.listPasswordResets(userId),
  });

  const when = (value: string) =>
    formatDate(new Date(value), { dateStyle: 'medium', timeStyle: 'short' });

  const cancel = async () => {
    if (!cancelling || busy) return;
    setBusy(true);
    try {
      await api.cancelPasswordReset(userId, cancelling.id);
      await queryClient.invalidateQueries({ queryKey: passwordResetsKey(userId) });
      showToast({ variant: 'success', title: copy('Password link cancelled.') });
      setCancelling(null);
    } catch (error) {
      if (isSessionExpiredError(error)) return;
      const failure = normalizeBackofficeApiError(
        error,
        copy('Could not cancel the password link.'),
      );
      setCancelling(null);
      await queryClient.invalidateQueries({ queryKey: passwordResetsKey(userId) });
      showToast({
        variant: 'danger',
        title:
          failure.code === 'PASSWORD_RESET_NOT_PENDING'
            ? copy('This link is no longer pending.')
            : failure.safeMessage,
      });
    } finally {
      setBusy(false);
    }
  };

  const items = history.data ?? [];
  const actionable = (item: PasswordResetChallenge) =>
    canCancel && (item.status === 'PENDING' || item.status === 'DELIVERY_FAILED');

  return (
    <RecordPanel>
      <RecordSectionTitle>{copy('Security activity')}</RecordSectionTitle>
      {history.isError ? (
        <p role="alert" className="mt-3 text-xs text-[var(--color-danger)]">
          {copy('Could not load password link history.')}
        </p>
      ) : history.isLoading ? (
        <p role="status" className="mt-3 text-xs text-[var(--color-text-muted)]">
          {copy('Loading...')}
        </p>
      ) : items.length === 0 ? (
        <p className="mt-3 text-xs leading-5 text-[var(--color-text-muted)]">
          {copy('No password links have been requested for this user.')}
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-[var(--color-border)]">
          {items.map((item) => {
            const badge = statusBadge[item.status];
            const requester =
              item.requestedVia === 'ADMIN'
                ? `${copy('Requested by')} ${item.requestedBy ?? copy('an administrator')}`
                : item.requestedVia === 'SELF'
                  ? copy('Requested by the user')
                  : item.requestedVia === 'PUBLIC'
                    ? copy('Requested from the sign-in page')
                    : copy('Requester not recorded');
            const outcome: [string, string] | null =
              item.status === 'COMPLETED' && item.completedAt
                ? [copy('Password set on'), when(item.completedAt)]
                : item.status === 'CANCELLED' && item.cancelledAt
                  ? [copy('Cancelled on'), when(item.cancelledAt)]
                  : item.status === 'EXPIRED'
                    ? [copy('Expired on'), when(item.expiresAt)]
                    : item.status === 'PENDING'
                      ? [copy('Valid until'), when(item.expiresAt)]
                      : null;
            const note =
              item.status === 'SUPERSEDED'
                ? copy('Replaced by a newer link.')
                : item.status === 'CLOSED'
                  ? copy('Closed before outcomes were recorded.')
                  : item.status === 'DELIVERY_FAILED'
                    ? copy('The message provider did not accept this link. Send a new one.')
                    : null;
            return (
              <li key={item.id} className="py-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-[var(--color-text)]">
                      {copy('Password link')}
                    </span>
                    <DBadge variant={badge.variant}>{copy(badge.label)}</DBadge>
                  </div>
                  <span className="shrink-0 text-sm font-semibold tabular-nums text-[var(--color-text)]">
                    {when(item.requestedAt)}
                  </span>
                </div>
                <p className="mt-1 break-words text-xs text-[var(--color-text-muted)]">
                  {requester}
                </p>
                {outcome || note || item.cancelledBy ? (
                  <dl className="ml-0.5 mt-2 space-y-1 border-l border-[var(--color-border)] pl-3 text-xs text-[var(--color-text-muted)]">
                    {outcome ? (
                      <div className="flex justify-between gap-4">
                        <dt>{outcome[0]}</dt>
                        <dd className="tabular-nums">{outcome[1]}</dd>
                      </div>
                    ) : null}
                    {item.status === 'CANCELLED' && item.cancelledBy ? (
                      <div className="flex justify-between gap-4">
                        <dt>{copy('by')}</dt>
                        <dd>{item.cancelledBy}</dd>
                      </div>
                    ) : null}
                    {note ? <p>{note}</p> : null}
                  </dl>
                ) : null}
                {actionable(item) ? (
                  <div className="mt-4 flex justify-end">
                    <button
                      type="button"
                      onClick={() => setCancelling(item)}
                      className="inline-flex items-center gap-1.5 rounded-sm text-xs font-medium text-[var(--color-danger)] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-danger)]"
                    >
                      <X aria-hidden="true" className="size-3.5" />
                      {copy('Cancel link')}
                    </button>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
      <p className="mt-3 text-xs leading-5 text-[var(--color-text-muted)]">
        {copy('Provider acceptance is not proof that the user read the message.')}
      </p>
      <DConfirmDialog
        open={Boolean(cancelling)}
        onClose={() => (busy ? undefined : setCancelling(null))}
        onConfirm={() => void cancel()}
        loading={busy}
        title={copy('Cancel this password link?')}
        message={copy('The link stops working immediately. The user keeps their current password.')}
        confirmLabel={copy('Cancel link')}
        cancelLabel={copy('Keep link')}
        variant="danger"
      />
    </RecordPanel>
  );
}
