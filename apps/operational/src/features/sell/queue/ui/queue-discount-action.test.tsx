import {
  DeploymentBootstrapProvider,
  type DeploymentBootstrapConfig,
} from '@digvation/business-runtime';
import { cleanup, fireEvent, render, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ReferenceQueueCard } from './reference-queue-card';
import type { Sale } from '../../transaction/model/cashier-transaction.types';
import { offersSubmittedDiscount } from '../../adjustment/model/sale-adjustment-access';

const bootstrap = {
  apiBaseUrl: '',
  deploymentProfile: 'DEDICATED',
  workspaceResolution: { mode: 'FIXED', workspace: 'staging' },
  applications: { backoffice: true, operational: true },
  branding: { mode: 'DIGVATION_DEFAULT', productName: 'Digvation Business' },
  theme: { preset: 'DIGVATION_LIGHT', radius: 'SOFT' },
  defaults: { locale: 'id-ID', country: 'ID' },
} satisfies DeploymentBootstrapConfig;

const queuedSale = (
  operationalState: 'QUEUED' | 'IN_PROGRESS',
  payments: Array<{ status: string; appliedAmount?: string }> = [],
) =>
  ({
    id: 'sale-1',
    saleNumber: 'TRX-20261207-000001',
    currency: 'IDR',
    status: 'OPEN',
    operationalState,
    version: 4,
    totalAmount: '100000.0000',
    grossAmount: '100000.0000',
    discountAmount: '0.0000',
    taxAmount: '0.0000',
    netPreTaxAmount: '100000.0000',
    createdAt: '2026-12-07T03:00:00.000Z',
    customer: { type: 'NON_MEMBER', referenceId: null, name: 'Rina', phoneE164: '+628123456789' },
    payments,
    lines: [],
  }) as unknown as Sale;

afterEach(cleanup);

function menuOf(sale: Sale, status: 'QUEUED' | 'PROGRESS', permissions: string[]) {
  const noop = vi.fn();
  const onDiscount = vi.fn();
  const { container } = render(
    <DeploymentBootstrapProvider config={bootstrap}>
      <ReferenceQueueCard
        sale={sale}
        status={status}
        locale="id-ID"
        issues={[]}
        onStartWork={noop}
        onAdjust={noop}
        canAdjust={false}
        onDiscount={onDiscount}
        canDiscount={offersSubmittedDiscount(sale, permissions)}
        onPay={noop}
        onCancel={noop}
        onView={noop}
        onViewReceipt={noop}
        onSendReceipt={noop}
      />
    </DeploymentBootstrapProvider>,
  );
  fireEvent.click(within(container).getByRole('button', { name: /TRX-20261207-000001/ }));
  return { menu: within(document.body), onDiscount };
}

describe('queue card "Diskon & promo" gating', () => {
  it('is offered on an unpaid QUEUED Sale to a session with the permission', () => {
    const sale = queuedSale('QUEUED');
    const { menu, onDiscount } = menuOf(sale, 'QUEUED', ['sales:discount-submitted']);
    fireEvent.click(menu.getByRole('menuitem', { name: /Diskon & promo/ }));
    expect(onDiscount).toHaveBeenCalledWith(sale);
  });

  it('is offered on an unpaid IN_PROGRESS Sale to a session with the permission', () => {
    const { menu } = menuOf(queuedSale('IN_PROGRESS'), 'PROGRESS', ['sales:discount-submitted']);
    expect(menu.getByRole('menuitem', { name: /Diskon & promo/ })).not.toBeNull();
  });

  it('is hidden from a cashier without the permission', () => {
    const { menu } = menuOf(queuedSale('QUEUED'), 'QUEUED', ['sales:discount', 'sales:update']);
    expect(menu.queryByRole('menuitem', { name: /Diskon & promo/ })).toBeNull();
  });

  it('is hidden once the Sale has a successful payment', () => {
    const { menu } = menuOf(
      queuedSale('QUEUED', [{ status: 'SUCCEEDED', appliedAmount: '40000.0000' }]),
      'QUEUED',
      ['sales:discount-submitted'],
    );
    expect(menu.queryByRole('menuitem', { name: /Diskon & promo/ })).toBeNull();
  });
});
