import { subtractDecimalStrings } from '@digvation/business-money';
import {
  DBadge,
  DButton,
  DConnectionError,
  DDataTable,
  DDialog,
  DRangeDatePicker,
  DSelectFilter,
  DSkeleton,
  type TableColumn,
} from '@digvation/ui';
import { RotateCcw } from 'lucide-react';

import { useFormState } from '../../../shared/forms/use-form-state';
import { useListQuery } from '../../../shared/query/use-list-query';
import { usePaginationState } from '../../../shared/query/use-pagination-state';
import type {
  FinancialAccount,
  FinancialAccountsApi,
  FinancialAccountStatementMovement,
} from '../api/financial-accounts-api';
import { useFinancialAccountsLocalization } from '../localization/use-financial-accounts-localization';
import { ACCOUNT_TYPE_LABELS, EMPTY_VALUE } from '../model/financial-account-model';
import {
  EMPTY_STATEMENT_FILTERS,
  hasStatementFilters,
  MOVEMENT_SOURCE_LABELS,
  STATEMENT_DIRECTION_LABELS,
  toStatementFilterQuery,
  type StatementFilterState,
} from '../model/financial-account-statement-filters';

/**
 * Recorded movements of one Financial Account. Statement data is requested only while this
 * dialog is mounted; the caller keys it by account so filters and paging start fresh.
 */
export function FinancialAccountStatementDialog({
  account,
  api,
  onClose,
}: {
  account: FinancialAccount | null;
  api: Pick<FinancialAccountsApi, 'getStatement'>;
  onClose: () => void;
}) {
  const { copy, formatDate, formatMoney, businessTimezone } = useFinancialAccountsLocalization();
  const filters = useFormState<StatementFilterState>(EMPTY_STATEMENT_FILTERS);
  const pagination = usePaginationState();
  const filterQuery = toStatementFilterQuery(filters.values, businessTimezone);
  const statement = useListQuery({
    queryKey: ['financial-account-statement', account?.id, filterQuery],
    pagination: { page: pagination.page, pageSize: pagination.pageSize },
    queryFn: (page) =>
      api.getStatement(account!.id, { ...filterQuery, ...(page ?? pagination.request) }),
    enabled: Boolean(account),
  });
  if (!account) return null;
  const money = (amount: string) => formatMoney(amount, account.currency);
  const data = statement.data;
  const filtered = hasStatementFilters(filters.values);
  const changeFilter = (change: Partial<StatementFilterState>) => {
    pagination.resetPage();
    filters.patch(change);
  };
  const resetFilters = () => {
    pagination.resetPage();
    filters.patch(EMPTY_STATEMENT_FILTERS);
  };

  const columns: TableColumn<FinancialAccountStatementMovement>[] = [
    {
      key: 'occurredAt',
      label: copy('Date & time'),
      render: (movement) => (
        <span className="whitespace-nowrap tabular-nums">
          {formatDate(new Date(movement.occurredAt), { dateStyle: 'medium', timeStyle: 'short' })}
        </span>
      ),
    },
    {
      key: 'source',
      label: copy('Activity'),
      render: (movement) => (
        <div className="min-w-0">
          <p className="font-medium text-(--color-text)">
            {copy(MOVEMENT_SOURCE_LABELS[movement.source])}
          </p>
          {movement.nature === 'REATTRIBUTION' ? (
            <p className="mt-0.5 text-xs text-(--color-text-muted)">
              {copy('Adjusts which account an earlier payment was recorded to.')}
            </p>
          ) : null}
        </div>
      ),
    },
    {
      key: 'sourceId',
      label: copy('Reference'),
      render: (movement) => (
        <span
          className="block max-w-32 truncate text-sm text-(--color-text)"
          title={movement.sourceId}
        >
          {movement.sourceId}
        </span>
      ),
    },
    {
      key: 'incoming',
      label: copy('Money in'),
      align: 'right',
      render: (movement) => (
        <span className="whitespace-nowrap tabular-nums">
          {movement.direction === 'IN' ? money(movement.amount) : EMPTY_VALUE}
        </span>
      ),
    },
    {
      key: 'outgoing',
      label: copy('Money out'),
      align: 'right',
      render: (movement) => (
        <span className="whitespace-nowrap tabular-nums">
          {movement.direction === 'OUT' ? money(movement.amount) : EMPTY_VALUE}
        </span>
      ),
    },
  ];

  return (
    <DDialog
      open
      onClose={onClose}
      size="xl"
      title={copy('Account movements')}
      footer={
        <div className="flex justify-end">
          <DButton variant="secondary" onClick={onClose}>
            {copy('Close')}
          </DButton>
        </div>
      }
    >
      <div className="min-w-0 space-y-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-bold leading-tight wrap-anywhere text-(--color-text)">
              {account.name}
            </h2>
            <DBadge variant="secondary">{copy(ACCOUNT_TYPE_LABELS[account.type])}</DBadge>
            <DBadge variant="secondary">{account.currency}</DBadge>
          </div>
          {account.code ? (
            <p className="text-sm wrap-anywhere text-(--color-text-muted)">{account.code}</p>
          ) : null}
        </div>

        {statement.isError ? (
          <DConnectionError
            title={copy('Could not load account movements.')}
            message={copy('Try loading the account movements again.')}
            onRetry={() => void statement.refetch()}
            isRetrying={statement.isFetching}
          />
        ) : (
          <section
            aria-label={copy('Movement summary')}
            className="space-y-4 rounded-xl border border-(--color-border) bg-(--color-surface) p-4"
          >
            <div className="space-y-1 border-b border-(--color-border) pb-4">
              <h3 className="text-sm font-bold text-(--color-text)">{copy('Movement summary')}</h3>
              <p className="text-xs text-(--color-text-muted)">
                {copy('Movement difference note')}
              </p>
            </div>
            {data ? (
              <dl className="grid gap-y-3 divide-(--color-border) sm:grid-cols-3 sm:divide-x">
                <SummaryFigure label={copy('Money in')} value={money(data.totalIncoming)} />
                <SummaryFigure label={copy('Money out')} value={money(data.totalOutgoing)} />
                <SummaryFigure
                  label={copy('Movement difference')}
                  value={money(subtractDecimalStrings(data.totalIncoming, data.totalOutgoing))}
                  emphasis
                />
              </dl>
            ) : (
              <div role="status" aria-label={copy('Loading summary...')}>
                <DSkeleton height={74} rounded="lg" />
              </div>
            )}
          </section>
        )}

        <section aria-label={copy('Movement history')} className="space-y-4">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold tracking-tight text-(--color-text)">
              {copy('Movement history')}
            </h3>
            {data && !statement.isError ? (
              <span className="text-xs text-(--color-text-muted)">
                {data.total} {data.total === 1 ? copy('record') : copy('records')}
              </span>
            ) : null}
          </div>
          {statement.isError ? null : (
            <DDataTable
              columns={columns}
              data={data?.items ?? []}
              loading={statement.isLoading}
              rowKey="id"
              searchable
              searchPlaceholder={copy('Search reference...')}
              searchValue={filters.values.q}
              onSearchChange={(q) => changeFilter({ q })}
              emptyMessage={
                filtered
                  ? copy('No movements match these filters.')
                  : copy('No recorded movements for this account.')
              }
              pagination={{
                page: pagination.page,
                pageSize: pagination.pageSize,
                total: data?.total ?? 0,
              }}
              onPageChange={pagination.setPage}
              onPageSizeChange={pagination.setPageSize}
              filters={
                <>
                  <div className="w-72 max-w-full">
                    <DRangeDatePicker
                      placeholder={copy('Period')}
                      value={{
                        ...(filters.values.dateFrom ? { start: filters.values.dateFrom } : {}),
                        ...(filters.values.dateTo ? { end: filters.values.dateTo } : {}),
                      }}
                      clearable
                      onChange={(range) =>
                        changeFilter({
                          dateFrom: range.start ?? '',
                          dateTo: range.end ?? range.start ?? '',
                        })
                      }
                    />
                  </div>
                  <div className="w-72 max-w-full">
                    <DSelectFilter
                      label={copy('Activity')}
                      value={filters.values.source || null}
                      clearable
                      onChange={(source) =>
                        changeFilter({
                          source: (source ?? '') as StatementFilterState['source'],
                        })
                      }
                      options={Object.entries(MOVEMENT_SOURCE_LABELS).map(([value, label]) => ({
                        value,
                        label: copy(label),
                      }))}
                    />
                  </div>
                  <div className="w-56 max-w-full">
                    <DSelectFilter
                      label={copy('Direction')}
                      value={filters.values.direction || null}
                      clearable
                      onChange={(direction) =>
                        changeFilter({
                          direction: (direction ?? '') as StatementFilterState['direction'],
                        })
                      }
                      options={Object.entries(STATEMENT_DIRECTION_LABELS).map(([value, label]) => ({
                        value,
                        label: copy(label),
                      }))}
                    />
                  </div>
                </>
              }
              headerActions={
                filtered ? (
                  <DButton
                    variant="ghost"
                    size="sm"
                    leftIcon={<RotateCcw className="size-4" />}
                    onClick={resetFilters}
                  >
                    {copy('Reset filters')}
                  </DButton>
                ) : null
              }
            />
          )}
        </section>
      </div>
    </DDialog>
  );
}

function SummaryFigure({
  label,
  value,
  emphasis = false,
}: {
  label: string;
  value: string;
  emphasis?: boolean;
}) {
  return (
    <div className="min-w-0 sm:px-4 sm:first:pl-0 sm:last:pr-0">
      <dt className="text-xs text-(--color-text-muted)">{label}</dt>
      <dd
        className={`mt-1 font-bold tabular-nums wrap-anywhere ${
          emphasis ? 'text-[22px] text-(--color-brand)' : 'text-lg text-(--color-text)'
        }`}
      >
        {value}
      </dd>
    </div>
  );
}
