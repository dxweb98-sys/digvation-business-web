import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { Sale, SaleLine } from '../../transaction/model/cashier-transaction.types';
import { SaleLineTaskDialog } from './sale-line-task-dialog';

const state = vi.hoisted(() => ({ save: vi.fn<() => Promise<boolean>>() }));
vi.mock('../../transaction/ui/material-usage', async () => {
  const { forwardRef, useImperativeHandle } = await import('react');
  return { MaterialUsage: forwardRef((_props, ref) => {
    useImperativeHandle(ref, () => ({ save: state.save }));
    return <div>Material editor</div>;
  }) };
});
afterEach(() => { cleanup(); state.save.mockReset(); });

it('prevents dismissal and competing item actions while material commands are saving', async () => {
  let finish!: (saved: boolean) => void;
  state.save.mockImplementation(() => new Promise((resolve) => { finish = resolve; }));
  const close = vi.fn();
  const line = { id: 'line', itemNameSnapshot: 'Service', itemTypeSnapshot: 'SERVICE', participations: [], fulfillment: null, effectiveUnitPrice: '100', overrideAmount: null, overrideReason: null, discountType: null, discountValue: null, discountReason: null } as unknown as SaleLine;
  const sale = { id: 'sale', status: 'OPEN' } as Sale;
  render(<SaleLineTaskDialog line={line} sale={sale} canRecordMaterials onMaterialUpdated={vi.fn()} employees={[]} contributionPreview={null} locale="en-US" monetaryAvailability={{ state: 'AVAILABLE' }} operationalAvailability={{ state: 'AVAILABLE' }} isBusy={false} onClose={close} onSetPriceOverride={vi.fn()} onClearPriceOverride={vi.fn()} onSetLineDiscount={vi.fn()} onClearLineDiscount={vi.fn()} onSetAssignments={vi.fn()} onSetContributions={vi.fn()} onTransitionFulfillment={vi.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: /save materials/i }));
  await waitFor(() => expect(state.save).toHaveBeenCalledOnce());
  expect(screen.getByText('Material editor').parentElement?.closest('[inert]')).not.toBeNull();
  expect(screen.queryByRole('button', { name: /close dialog/i })).toBeNull();
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(close).not.toHaveBeenCalled();
  await act(async () => finish(false));
  expect(close).not.toHaveBeenCalled();
});
