import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createRef, useState } from 'react';
import { afterEach, expect, it, vi } from 'vitest';

import type { Sale } from '../model/cashier-transaction.types';
import { MaterialUsage, type MaterialUsageHandle } from './material-usage';

const post = vi.fn();
vi.mock('@digvation/business-api', () => ({
  ApiClient: class {
    post = post;
  },
}));
vi.mock('@digvation/business-auth', () => ({ hasSessionFeature: () => true }));
vi.mock('@digvation/pos-auth', () => ({
  useAuth: () => ({
    session: { access: { permissions: ['sales:record-material-usage'] } },
    authPort: {},
  }),
}));
vi.mock('@digvation/pos-runtime', () => ({ useRuntime: () => ({ apiBaseUrl: '' }) }));
vi.mock('../../../../app/localization/operational-localization', () => ({
  useOperationalLocalization: () => ({ copy: (value: string) => value }),
}));
vi.mock('../../catalog/model/use-inventory-stock', () => ({
  useInventoryStock: () => ({ data: { items: [] } }),
}));
afterEach(() => {
  cleanup();
  post.mockReset();
});

function setup(actual?: string) {
  const line = {
    id: 'line-1',
    itemTypeSnapshot: 'SERVICE',
    itemNameSnapshot: 'Colour',
    variantNameSnapshot: null,
    removedAt: null,
    quantity: '1',
    compositionComponents: [
      {
        id: 'component-1',
        componentSource: 'FIXED_BOM',
        itemNameSnapshot: 'Colour',
        variantNameSnapshot: null,
        componentItemId: 'item-1',
        componentVariantId: null,
        quantity: '30',
        stockUnitNameSnapshot: 'g',
      },
    ],
    materialUsages:
      actual === undefined
        ? []
        : [
            {
              id: 'usage-1',
              componentId: 'component-1',
              actualQuantity: actual,
              stockUnitNameSnapshot: 'g',
            },
          ],
  };
  const sale = {
    id: 'sale-1',
    sellingLocationId: 'location-1',
    version: 4,
    status: 'OPEN',
    lines: [line],
  } as unknown as Sale;
  const ref = createRef<MaterialUsageHandle>();
  const onError = vi.fn();
  post.mockResolvedValue({ ...sale, version: 5 });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MaterialUsage sale={sale} line={sale.lines[0]!} ref={ref} onError={onError} />
    </QueryClientProvider>,
  );
  return { ref, onError };
}

it('renders the selected service directly and unchanged BOM requires no request', async () => {
  const { ref } = setup();
  expect(screen.queryByLabelText('Service')).toBeNull();
  expect(screen.getByText('30 g')).toBeTruthy();
  expect(screen.getByLabelText('Actual Colour')).toHaveProperty('value', '30');
  expect(await ref.current!.save()).toBe(true);
  expect(post).not.toHaveBeenCalled();
});

it('requires a complete material when an additional row is opened', async () => {
  const { ref, onError } = setup();
  fireEvent.click(screen.getByRole('button', { name: 'Add material' }));
  expect(await ref.current!.save()).toBe(false);
  expect(onError).toHaveBeenCalledWith('Choose material and enter a valid quantity.');
  expect(post).not.toHaveBeenCalled();
});

it('requires a reason for a changed actual and records zero independently of reset', async () => {
  const { ref, onError } = setup();
  fireEvent.change(screen.getByLabelText('Actual Colour'), { target: { value: '0' } });
  expect(await ref.current!.save()).toBe(false);
  expect(onError).toHaveBeenCalledWith('Reason for the difference is required.');
  fireEvent.change(screen.getByLabelText('Reason for the difference'), {
    target: { value: 'Not used' },
  });
  expect(await ref.current!.save()).toBe(true);
  await waitFor(() =>
    expect(post).toHaveBeenCalledWith('/api/v1/sales/sale-1/lines/line-1/material-usage', {
      componentId: 'component-1',
      actualQuantity: '0',
      reason: 'Not used',
      expectedVersion: 4,
    }),
  );
});

it('reset removes an override without requiring a reason', async () => {
  const { ref } = setup('0');
  fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
  expect(await ref.current!.save()).toBe(true);
  expect(post).toHaveBeenCalledWith(
    '/api/v1/sales/sale-1/lines/line-1/material-usage/usage-1/remove',
    {
      expectedVersion: 4,
    },
  );
});

it('does not send a second save while the first is in flight', async () => {
  const { ref } = setup();
  let resolve!: (sale: Sale) => void;
  post.mockImplementationOnce(() => new Promise<Sale>((done) => { resolve = done; }));
  fireEvent.change(screen.getByLabelText('Actual Colour'), { target: { value: '2' } });
  fireEvent.change(screen.getByLabelText('Reason for the difference'), { target: { value: 'QA' } });
  const first = ref.current!.save();
  expect(await ref.current!.save()).toBe(false);
  expect(post).toHaveBeenCalledTimes(1);
  resolve({ id: 'sale-1', version: 5 } as Sale);
  expect(await first).toBe(true);
});

it('uses the returned version and retries only the remaining draft after a partial failure', async () => {
  const first = {
    id: 'one',
    componentSource: 'FIXED_BOM',
    itemNameSnapshot: 'One',
    componentItemId: 'one-item',
    componentVariantId: null,
    quantity: '1',
    stockUnitNameSnapshot: 'g',
  };
  const second = { ...first, id: 'two', itemNameSnapshot: 'Two', componentItemId: 'two-item' };
  const line = {
    id: 'line',
    itemTypeSnapshot: 'SERVICE',
    removedAt: null,
    quantity: '1',
    compositionComponents: [first, second],
    materialUsages: [],
  };
  const initial = {
    id: 'sale',
    sellingLocationId: 'location',
    status: 'OPEN',
    version: 4,
    lines: [line],
  } as unknown as Sale;
  const updated = {
    ...initial,
    version: 5,
    lines: [
      {
        ...line,
        materialUsages: [
          {
            id: 'usage-one',
            componentId: 'one',
            actualQuantity: '2',
            stockUnitNameSnapshot: 'g',
          },
        ],
      },
    ],
  } as unknown as Sale;
  post
    .mockResolvedValueOnce(updated)
    .mockRejectedValueOnce(new Error('temporary'))
    .mockResolvedValueOnce({ ...updated, version: 6 });
  const ref = createRef<MaterialUsageHandle>();
  function Harness() {
    const [sale, setSale] = useState(initial);
    return <MaterialUsage ref={ref} sale={sale} line={sale.lines[0]!} onUpdated={setSale} />;
  }
  render(
    <QueryClientProvider client={new QueryClient()}>
      <Harness />
    </QueryClientProvider>,
  );
  fireEvent.change(screen.getByLabelText('Actual One'), { target: { value: '2' } });
  fireEvent.change(screen.getByLabelText('Actual Two'), { target: { value: '3' } });
  fireEvent.change(screen.getByLabelText('Reason for the difference'), { target: { value: 'QA' } });
  expect(await ref.current!.save()).toBe(false);
  await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
  expect(post.mock.calls[1]![1]).toMatchObject({ componentId: 'two', expectedVersion: 5 });
  await waitFor(() => expect(screen.getByLabelText('Actual One')).toHaveProperty('value', '2'));
  expect(await ref.current!.save()).toBe(true);
  expect(post).toHaveBeenCalledTimes(3);
  expect(post.mock.calls[2]![1]).toMatchObject({ componentId: 'two', expectedVersion: 5 });
});
