import {
  DAutocomplete,
  DButton,
  DConfirmDialog,
  DCurrencyInput,
  DDataTable,
  DDialog,
  useToast,
  type TableColumn,
} from '@digvation/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CircleOff, Pencil, Plus } from 'lucide-react';
import { useState } from 'react';

import { normalizeBackofficeApiError } from '../../app/api/backoffice-api-error';
import { useBackofficeLocalization } from '../../app/localization/backoffice-localization';
import { isSessionExpiredError } from '../../auth/backoffice-auth-context';
import {
  RecordCallout,
  RecordDialogFooter,
  RecordDialogTitle,
  RecordEmptyState,
  RecordPanel,
  RecordSectionTitle,
} from '../../shared/ui/record-dialog';
import type { ProductCommissionApi, ProductCommissionRule } from './product-commission-api';
import {
  commissionAmountLabel,
  selectableProducts,
  tenTimesCommission,
  trimCommissionAmount,
  validateCommissionAmount,
} from './product-commission-model';

const key = ['commission', 'product-rules'] as const;
const pageSize = 20;

export interface CommissionProductCandidate {
  id: string;
  code: string;
  name: string;
  type: string;
}

interface Editor {
  /** The configuration being changed, or null when adding a Product. */
  rule: ProductCommissionRule | null;
}

/**
 * Product Commission configuration. A Product earns commission for future finalized Sales only
 * while it has a configuration row here: there is no enabled toggle. Removing a row never
 * changes commission that was already recorded.
 */
export function ProductCommissionSection({
  api,
  loadProducts,
  canConfigure,
}: {
  api: ProductCommissionApi;
  /** Catalog Product search; the surface itself never lists Services. */
  loadProducts: (q: string) => Promise<{ items: CommissionProductCandidate[] }>;
  canConfigure: boolean;
}) {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const { copy } = useBackofficeLocalization();
  const [offset, setOffset] = useState(0);
  const rules = useQuery({
    queryKey: [...key, offset],
    queryFn: () => api.listRules({ limit: pageSize, offset }),
  });
  const [editor, setEditor] = useState<Editor | null>(null);
  const [removeTarget, setRemoveTarget] = useState<ProductCommissionRule | null>(null);
  const [removing, setRemoving] = useState(false);

  const refresh = () => void queryClient.invalidateQueries({ queryKey: key });
  const fail = (error: unknown) => {
    if (isSessionExpiredError(error)) return;
    showToast({
      variant: 'danger',
      title: normalizeBackofficeApiError(error, copy('Product commission could not be saved.'))
        .safeMessage,
    });
    refresh();
  };

  const remove = async () => {
    if (!removeTarget || removing) return;
    setRemoving(true);
    try {
      await api.removeRule(removeTarget);
      showToast({ variant: 'success', title: copy('Product commission stopped.') });
      setRemoveTarget(null);
      if ((rules.data?.items.length ?? 0) === 1 && offset > 0) setOffset(offset - pageSize);
      refresh();
    } catch (error) {
      fail(error);
    } finally {
      setRemoving(false);
    }
  };

  const columns: TableColumn<ProductCommissionRule>[] = [
    {
      key: 'itemName',
      label: copy('Product'),
      render: (rule) => <span className="font-medium text-(--color-text)">{rule.itemName}</span>,
    },
    {
      key: 'commissionPerUnit',
      label: copy('Commission'),
      render: (rule) => (
        <span className="whitespace-nowrap tabular-nums">
          {commissionAmountLabel(rule.commissionPerUnit, rule.currency)}
        </span>
      ),
    },
  ];

  return (
    <section aria-label={copy('Product commission')} className="space-y-3">
      <div>
        <DDataTable
          columns={columns}
          data={rules.data?.items ?? []}
          loading={rules.isLoading}
          rowKey="catalogItemId"
          emptyMessage={
            <RecordEmptyState
              title={copy('No products with commission yet')}
              description={copy('Add a product to give commission for every item sold.')}
            />
          }
          headerActions={
            canConfigure ? (
              <DButton
                leftIcon={<Plus className="size-4" />}
                onClick={() => setEditor({ rule: null })}
              >
                {copy('Add product')}
              </DButton>
            ) : null
          }
          pagination={{
            page: Math.floor(offset / pageSize) + 1,
            pageSize,
            total: rules.data?.total ?? 0,
          }}
          onPageChange={(page) => setOffset((page - 1) * pageSize)}
          actions={[
            {
              label: copy('Change amount'),
              icon: <Pencil className="size-4" />,
              onClick: (rule) => setEditor({ rule }),
              show: () => canConfigure,
            },
            {
              label: copy('Stop commission'),
              icon: <CircleOff className="size-4" />,
              variant: 'danger',
              onClick: (rule) => setRemoveTarget(rule),
              show: () => canConfigure,
            },
          ]}
        />
      </div>

      {editor ? (
        <CommissionEditor
          key={editor.rule?.catalogItemId ?? 'new'}
          rule={editor.rule}
          configured={rules.data?.items ?? []}
          api={api}
          loadProducts={loadProducts}
          onClose={() => setEditor(null)}
          onSaved={() => {
            setEditor(null);
            refresh();
          }}
          onError={fail}
        />
      ) : null}

      <DConfirmDialog
        open={removeTarget !== null}
        onClose={() => {
          if (!removing) setRemoveTarget(null);
        }}
        onConfirm={() => void remove()}
        title={copy('Stop commission?')}
        message={
          removeTarget ? (
            <>
              <span className="block font-semibold text-(--color-text)">
                {copy('Stop commission')} {removeTarget.itemName}?
              </span>
              <span className="mt-1 block">
                {copy(
                  'This product gives no commission on later transactions. Commissions from earlier transactions stay recorded.',
                )}
              </span>
            </>
          ) : null
        }
        confirmLabel={copy('Stop commission')}
        variant="danger"
        loading={removing}
      />
    </section>
  );
}

function CommissionEditor({
  rule,
  configured,
  api,
  loadProducts,
  onClose,
  onSaved,
  onError,
}: {
  rule: ProductCommissionRule | null;
  configured: readonly ProductCommissionRule[];
  api: ProductCommissionApi;
  loadProducts: (q: string) => Promise<{ items: CommissionProductCandidate[] }>;
  onClose: () => void;
  onSaved: () => void;
  onError: (error: unknown) => void;
}) {
  const { showToast } = useToast();
  const { copy } = useBackofficeLocalization();
  const [search, setSearch] = useState('');
  const [productId, setProductId] = useState<string | null>(rule?.catalogItemId ?? null);
  const [amount, setAmount] = useState(trimCommissionAmount(rule?.commissionPerUnit));
  const [touched, setTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const currency = rule?.currency ?? 'IDR';

  const products = useQuery({
    queryKey: ['commission', 'product-candidates', search],
    queryFn: () => loadProducts(search),
    enabled: rule === null,
  });
  const options = selectableProducts(products.data?.items ?? [], configured).map((product) => ({
    value: product.id,
    label: `${product.name} (${product.code})`,
  }));
  const error = validateCommissionAmount(amount);

  const save = async () => {
    setTouched(true);
    if (!productId || error || saving) return;
    setSaving(true);
    try {
      await api.setRule(productId, {
        expectedVersion: rule?.version ?? 0,
        commissionPerUnit: amount.trim(),
      });
      showToast({ variant: 'success', title: copy('Product commission saved.') });
      onSaved();
    } catch (failure) {
      onError(failure);
    } finally {
      setSaving(false);
    }
  };

  const close = () => {
    if (!saving) onClose();
  };

  const preview = error === null ? amount.trim() : '5000';

  return (
    <DDialog
      open
      onClose={close}
      title={
        <RecordDialogTitle
          title={rule ? copy('Edit product commission') : copy('Add commission product')}
        />
      }
      footer={
        <RecordDialogFooter
          onClose={close}
          onSave={() => void save()}
          disabled={!productId}
          saving={saving}
        />
      }
    >
      <RecordPanel>
        <RecordSectionTitle>{copy('Product commission')}</RecordSectionTitle>
        <div className="mt-4 space-y-4">
          {rule ? (
            <div className="min-w-0">
              <p className="text-sm font-medium text-(--color-text)">{copy('Product')}</p>
              <div className="mt-1.5 flex h-10 min-w-0 items-center rounded-lg border border-(--color-border) bg-(--color-surface-muted) px-3">
                <span className="min-w-0 truncate text-sm text-(--color-text-muted)">
                  {rule.itemName} ({rule.itemCode})
                </span>
              </div>
            </div>
          ) : (
            <DAutocomplete
              label={copy('Product')}
              ariaLabel={copy('Commission product')}
              placeholder={copy('Choose a product')}
              options={options}
              value={productId}
              loading={products.isFetching}
              disabled={saving}
              hint={copy('Only active products that have no commission yet.')}
              onSearchChange={setSearch}
              onChange={(value) => setProductId(value === null ? null : String(value))}
            />
          )}
          <DCurrencyInput
            label={`${copy('Commission per item')} (${currency === 'IDR' ? 'Rp' : currency})`}
            value={amount}
            onValueChange={setAmount}
            placeholder="5000"
            disabled={saving}
            error={touched && error ? copy(error) : undefined}
            hint={copy('Paid for every item sold.')}
          />
          <RecordCallout
            rule={`${commissionAmountLabel(preview, currency)} ${copy('per item sold')}`}
            example={`${copy('Example')}: 10 ${copy('items sold earn a commission of')} ${commissionAmountLabel(tenTimesCommission(preview), currency)}`}
            note={copy(
              'Applies to later transactions. Commission from earlier transactions does not change.',
            )}
          />
        </div>
      </RecordPanel>
    </DDialog>
  );
}
