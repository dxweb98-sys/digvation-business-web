import {
  DButton,
  DCheckbox,
  DDatePicker,
  DDialog,
  DSelect,
  DSkeleton,
  DTimePicker,
  useToast,
} from '@digvation/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarClock, CalendarDays, Repeat } from 'lucide-react';
import { useState } from 'react';

import { normalizeBackofficeApiError } from '../../app/api/backoffice-api-error';
import { useBackofficeLocalization } from '../../app/localization/backoffice-localization';
import { isSessionExpiredError } from '../../auth/backoffice-auth-context';
import {
  RecordInfoTile,
  RecordPanel,
  RecordPanelBody,
  RecordPanelHeader,
} from '../../shared/ui/record-dialog';
import type {
  LoyaltyApi,
  LoyaltyResetPreview,
  LoyaltyResetRun,
  LoyaltyResetScheduleChange,
} from './loyalty-api';

const scheduleKey = ['loyalty', 'reset-schedule'] as const;
const historyKey = ['loyalty', 'reset-schedule', 'history'] as const;
const runsKey = ['loyalty', 'reset-schedule', 'runs'] as const;
const NEVER = 'NEVER';
const INTERVALS = [1, 3, 6, 12];

/** Localization keys; render through `copy()`. */
const changeCopy: Record<LoyaltyResetScheduleChange['changeType'], string> = {
  ACTIVATED: 'Reset switched on',
  SCHEDULE_CHANGED: 'Schedule changed',
  DEACTIVATED: 'Reset switched off',
  REACTIVATED: 'Reset switched on again',
};

const runCopy: Record<LoyaltyResetRun['status'], string> = {
  PENDING: 'Waiting',
  RUNNING: 'Running',
  FAILED: 'Failed, needs attention',
  COMPLETED: 'Completed',
};

const clock = (time: string) => time.replace(':', '.');
const points = (value: string) => value.replace(/\.?0+$/, '');

/** Saves when points are reset. Runtime decides dates and eligibility and runs the reset. */
export function LoyaltyResetSection({ api }: { api: LoyaltyApi }) {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const { copy, formatDateTime, formatDateOnly } = useBackofficeLocalization();
  const schedule = useQuery({ queryKey: scheduleKey, queryFn: () => api.getResetSchedule() });
  const history = useQuery({
    queryKey: historyKey,
    queryFn: () => api.listResetScheduleHistory(),
  });
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [interval, setIntervalValue] = useState(NEVER);
  const [firstDate, setFirstDate] = useState('');
  const [time, setTime] = useState('00:00');
  const [preview, setPreview] = useState<LoyaltyResetPreview | null>(null);
  const [overdue, setOverdue] = useState<LoyaltyResetPreview | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  // One key per confirmation, so a repeated click or retry is the same request.
  const [requestKey, setRequestKey] = useState('');
  const runs = useQuery({
    queryKey: runsKey,
    queryFn: () => api.listResetRuns(),
    refetchInterval: (query) =>
      query.state.data?.some((run) => run.status === 'PENDING' || run.status === 'RUNNING')
        ? 3000
        : false,
  });

  const data = schedule.data;
  const intervalLabel = (months: number | null) =>
    months === null
      ? copy('Never')
      : copy('Every {months} months').replace('{months}', `${months}`);
  const off = interval === NEVER;
  const valid = off || firstDate !== '';
  const needsConfirmation = !off && !!preview?.pastDue;
  const forgetPreview = () => {
    setPreview(null);
    setConfirmed(false);
  };

  const edit = () => {
    if (!data) return;
    setIntervalValue(data.resetIntervalMonths?.toString() ?? NEVER);
    setFirstDate(data.firstResetDate ?? '');
    setTime(data.resetTime ?? '00:00');
    forgetPreview();
    setOpen(true);
  };
  const changeDate = (value: string) => {
    setFirstDate(value.slice(0, 10));
    forgetPreview();
  };

  const changeTime = (value: string) => {
    setTime(value || '00:00');
    forgetPreview();
  };

  const fail = (error: unknown, fallback: string) => {
    if (isSessionExpiredError(error)) return;
    const failure = normalizeBackofficeApiError(error, fallback);
    const refusals: Record<string, string> = {
      LOYALTY_RESET_REACTIVATION_DATE: copy(
        'Choose a date after the day the reset was switched off.',
      ),
      LOYALTY_RESET_DATE_ALREADY_RUN: copy(
        'The reset for that date is already done. Choose another date.',
      ),
      LOYALTY_RESET_PREVIEW_STALE: copy('Points or the schedule changed. Review the impact again.'),
      LOYALTY_RESET_OWNER_REQUIRED: copy('Only the Owner can run the reset.'),
      LOYALTY_RESET_NOTHING_DUE: copy('No reset is due right now.'),
      LOYALTY_RESET_HISTORY_AMBIGUOUS: copy(
        'The point history of a member needs checking before a reset can run.',
      ),
    };
    showToast({ variant: 'danger', title: refusals[failure.code] ?? failure.safeMessage });
    forgetPreview();
    setOverdue(null);
    void queryClient.invalidateQueries({ queryKey: scheduleKey });
  };

  const act = async (work: () => Promise<void>, fallback: string) => {
    if (saving) return;
    setSaving(true);
    try {
      await work();
    } catch (error) {
      fail(error, fallback);
    } finally {
      setSaving(false);
    }
  };

  const review = () =>
    act(async () => {
      setConfirmed(false);
      setPreview(
        await api.previewReset({
          resetIntervalMonths: Number(interval),
          firstResetDate: firstDate,
          resetTime: time,
        }),
      );
    }, copy('The impact could not be calculated.'));

  const save = () =>
    act(async () => {
      if (!data || !valid) return;
      await api.updateResetSchedule({
        expectedRevision: data.revision,
        resetIntervalMonths: off ? null : Number(interval),
        firstResetDate: off ? null : firstDate,
        ...(off ? {} : { resetTime: time }),
        ...(!off && preview
          ? { previewFingerprint: preview.fingerprint, previewExpiresAt: preview.expiresAt }
          : {}),
        ...(needsConfirmation && confirmed ? { confirmPastCutoff: true } : {}),
      });
      void queryClient.invalidateQueries({ queryKey: ['loyalty', 'reset-schedule'] });
      setOpen(false);
      showToast({ variant: 'success', title: copy('Reset schedule saved.') });
    }, copy('Reset schedule could not be saved.'));

  const reviewOverdue = () =>
    act(async () => {
      setConfirmed(false);
      setRequestKey(crypto.randomUUID());
      setOverdue(await api.previewReset({}));
    }, copy('The impact could not be calculated.'));

  const runOverdue = () =>
    act(async () => {
      if (!overdue) return;
      await api.runReset({
        idempotencyKey: requestKey,
        previewFingerprint: overdue.fingerprint,
        expiresAt: overdue.expiresAt,
        acknowledged: true,
      });
      void queryClient.invalidateQueries({ queryKey: ['loyalty', 'reset-schedule'] });
      setOverdue(null);
      showToast({ variant: 'success', title: copy('Reset is being processed.') });
    }, copy('The reset could not be run.'));

  const impact = (value: LoyaltyResetPreview) => (
    <div className="rounded-(--radius-control) border border-(--color-border) p-3 text-sm">
      <p className="font-semibold">{copy('Estimated impact')}</p>
      <p className="mt-1 text-(--color-text-muted)">
        {value.cutoffs
          .map((c) => `${formatDateOnly(c.cutoffDate)} ${clock(c.resetTime)}`)
          .join(', ')}{' '}
        {value.timezone}
      </p>
      <dl className="mt-2 grid grid-cols-3 gap-2">
        {[
          [copy('Members affected'), `${value.affectedMemberCount}`],
          [copy('Points expiring'), points(value.totalExpiredPoints)],
          [copy('Points remaining'), points(value.remainingPoints)],
        ].map(([label, amount]) => (
          <div key={label}>
            <dt className="text-xs text-(--color-text-muted)">{label}</dt>
            <dd className="font-semibold tabular-nums">{amount}</dd>
          </div>
        ))}
      </dl>
    </div>
  );

  const acknowledge = (label: string) => (
    <label className="flex items-start gap-2 text-sm">
      <DCheckbox checked={confirmed} onChange={() => setConfirmed((value) => !value)} />
      <span>{label}</span>
    </label>
  );

  const changes = [...(history.data ?? [])].reverse();
  const describe = (value: LoyaltyResetScheduleChange['schedule']) =>
    value
      ? `${intervalLabel(value.intervalMonths)}, ${copy('from')} ${formatDateOnly(value.firstResetDate)} ${clock(value.resetTime)}`
      : copy('Never');

  return (
    <RecordPanel padded={false} ariaLabel={copy('Periodic point reset')}>
      <RecordPanelHeader
        title={copy('Periodic point reset')}
        trailing={
          data?.changesAllowed && (data.resetEligible || data.resetIntervalMonths !== null) ? (
            <DButton variant="secondary" size="sm" onClick={edit}>
              {copy('Change schedule')}
            </DButton>
          ) : null
        }
      />
      <RecordPanelBody>
        {data ? (
          <p className="text-sm text-(--color-text-muted)">
            {data.changesAllowed
              ? copy('Runtime runs the reset by itself once the date and time are reached.')
              : copy('The schedule cannot be changed yet, and no points are reset.')}
          </p>
        ) : null}
        {schedule.isLoading ? (
          <div className="mt-4 grid gap-3 sm:grid-cols-3" role="status" aria-busy="true">
            {[0, 1, 2].map((tile) => (
              <DSkeleton key={tile} height={68} rounded="lg" />
            ))}
          </div>
        ) : schedule.isError ? (
          <p className="mt-4 text-sm" role="alert">
            {copy('The reset schedule could not be loaded.')}
          </p>
        ) : data ? (
          <>
            {!data.resetEligible ? (
              <p className="mt-3 text-sm font-medium">
                {copy('The point reset is not available for this business yet.')}
              </p>
            ) : null}
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <RecordInfoTile
                label={copy('Reset interval')}
                icon={<Repeat className="size-3.5" aria-hidden="true" />}
                value={intervalLabel(data.resetIntervalMonths)}
              />
              <RecordInfoTile
                label={copy('First reset date')}
                icon={<CalendarDays className="size-3.5" aria-hidden="true" />}
                value={data.firstResetDate ? formatDateOnly(data.firstResetDate) : null}
              />
              <RecordInfoTile
                label={copy('Next reset')}
                icon={<CalendarClock className="size-3.5" aria-hidden="true" />}
                value={
                  data.nextResetDate ? (
                    <>
                      {formatDateOnly(data.nextResetDate)}
                      <span className="mt-0.5 block text-xs font-normal text-(--color-text-muted)">
                        {clock(data.resetTime ?? '00:00')} {data.businessTimezone}
                      </span>
                    </>
                  ) : null
                }
              />
            </div>
          </>
        ) : null}
        {data?.ownerActionAllowed && data.resetEligible && data.resetIntervalMonths !== null ? (
          <div className="mt-4">
            <DButton variant="secondary" size="sm" onClick={() => void reviewOverdue()}>
              {copy('Run reset now')}
            </DButton>
          </div>
        ) : null}
        {runs.data?.length ? (
          <div className="mt-5">
            <h3 className="text-sm font-semibold">{copy('Reset history')}</h3>
            <ul className="mt-2 divide-y divide-(--color-border)">
              {runs.data.map((run) => (
                <li key={run.id} className="py-2.5 text-sm">
                  <p className="font-medium">
                    {formatDateTime(run.cutoffAt)} {run.timezone}: {copy(runCopy[run.status])}
                  </p>
                  <p className="text-(--color-text-muted)">
                    {run.status !== 'COMPLETED'
                      ? copy('Not finished yet.')
                      : run.affectedMemberCount
                        ? copy('{members} members, {points} points expired')
                            .replace('{members}', `${run.affectedMemberCount}`)
                            .replace('{points}', points(run.totalExpiredPoints ?? '0'))
                        : copy('No points expired.')}
                  </p>
                  <p className="text-xs text-(--color-text-muted)">
                    {copy(run.trigger === 'MANUAL' ? 'Run by the Owner' : 'Run on schedule')}
                    {run.completedAt ? `, ${formatDateTime(run.completedAt)}` : ''}
                  </p>
                  {(run.requests ?? []).map((request) => (
                    <p key={request.requestedAt} className="text-xs text-(--color-text-muted)">
                      {copy(request.recovery ? 'Resumed by {name}' : 'Requested by {name}').replace(
                        '{name}',
                        request.requestedByName,
                      )}
                      , {formatDateTime(request.requestedAt)}
                    </p>
                  ))}
                  {run.timeAdjusted ? (
                    <p className="text-xs text-(--color-text-muted)">
                      {copy('The clock skipped {requested}; the reset used {resolved}.')
                        .replace('{requested}', clock(run.requestedTime))
                        .replace('{resolved}', clock(run.resolvedTime))}
                    </p>
                  ) : null}
                  {run.members.length ? (
                    <details className="mt-1">
                      <summary className="cursor-pointer py-1">{copy('Affected members')}</summary>
                      <ul>
                        {run.members.map((member) => (
                          <li key={member.membershipId} className="flex justify-between gap-3">
                            <span>
                              {member.displayName} ({member.memberNumber})
                            </span>
                            <span className="tabular-nums">-{points(member.expiredPoints)}</span>
                          </li>
                        ))}
                      </ul>
                    </details>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        {changes.length > 0 ? (
          <div className="mt-5">
            <h3 className="text-sm font-semibold">{copy('Schedule change history')}</h3>
            <ul className="mt-2 divide-y divide-(--color-border)">
              {changes.map((change) => (
                <li key={change.id} className="py-2.5 text-sm">
                  <p className="font-medium">{copy(changeCopy[change.changeType])}</p>
                  <p className="text-(--color-text-muted)">
                    {describe(change.previous)} → {describe(change.schedule)}
                  </p>
                  <p className="text-xs text-(--color-text-muted)">
                    {change.actorName}, {formatDateTime(change.changedAt)}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </RecordPanelBody>
      <DDialog
        open={open}
        onClose={() => !saving && setOpen(false)}
        title={copy('Periodic point reset')}
        description={copy(
          'Points earned before the reset date and time expire. Points earned from then on are kept.',
        )}
        footer={
          <div className="flex justify-end gap-2">
            <DButton variant="secondary" onClick={() => setOpen(false)} disabled={saving}>
              {copy('Cancel')}
            </DButton>
            {!off && !preview ? (
              <DButton onClick={() => void review()} loading={saving} disabled={!valid}>
                {copy('Review impact')}
              </DButton>
            ) : (
              <DButton
                onClick={() => void save()}
                loading={saving}
                disabled={!valid || (needsConfirmation && !confirmed)}
              >
                {copy('Save')}
              </DButton>
            )}
          </div>
        }
      >
        <div className="space-y-5">
          <DSelect
            label={copy('Reset interval')}
            value={interval}
            clearable={false}
            options={[
              { value: NEVER, label: copy('Never') },
              ...(data?.resetEligible
                ? INTERVALS.map((months) => ({
                    value: `${months}`,
                    label: intervalLabel(months),
                  }))
                : []),
            ]}
            onValueChange={(value) => {
              if (typeof value === 'string') setIntervalValue(value);
            }}
          />
          {off ? null : (
            <DDatePicker
              label={copy('First reset date')}
              value={firstDate}
              onChange={changeDate}
              placeholder={copy('Select the first reset date')}
            />
          )}
          {off ? null : (
            <DTimePicker
              label={copy('Reset time')}
              value={time}
              onChange={changeTime}
              minuteStep={1}
              clearable={false}
              hint={copy('In the business timezone. The default is 00:00.')}
            />
          )}
          {!off && preview ? impact(preview) : null}
          {needsConfirmation ? (
            <div className="space-y-2">
              <p role="alert" className="text-sm font-semibold">
                {copy('This date has already passed.')}
              </p>
              {acknowledge(
                copy('I understand that points earned before that date will be due to expire.'),
              )}
            </div>
          ) : null}
        </div>
      </DDialog>
      <DDialog
        open={overdue !== null}
        onClose={() => !saving && setOverdue(null)}
        title={copy('Run reset now')}
        description={copy('Points earned from the reset date and time on are kept.')}
        footer={
          <div className="flex justify-end gap-2">
            <DButton variant="secondary" onClick={() => setOverdue(null)} disabled={saving}>
              {copy('Cancel')}
            </DButton>
            {overdue?.pastDue ? (
              <DButton onClick={() => void runOverdue()} loading={saving} disabled={!confirmed}>
                {copy('Run reset')}
              </DButton>
            ) : null}
          </div>
        }
      >
        {overdue?.pastDue ? (
          <div className="space-y-4">
            {impact(overdue)}
            {acknowledge(copy('I understand that expired points cannot be brought back.'))}
          </div>
        ) : (
          <p className="text-sm">{copy('No reset is due right now.')}</p>
        )}
      </DDialog>
    </RecordPanel>
  );
}
