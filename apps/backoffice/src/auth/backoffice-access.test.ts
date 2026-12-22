import type { AuthSession } from '@digvation/business-auth';
import { describe, expect, it } from 'vitest';

import {
  BACKOFFICE_ACCESS_PERMISSION,
  canAccessBackoffice,
  canPerformBackofficeAction,
} from './backoffice-access';

function sessionWith(...permissions: string[]): AuthSession {
  return {
    identity: {
      userId: 'user-1',
      displayName: 'Test User',
      username: 'test-user',
      roles: [],
    },
    business: {
      tenantId: 'tenant-1',
      name: 'Test Business',
      currency: 'IDR',
    },
    access: {
      products: [],
      capabilities: [],
      foundations: ['IDENTITY_ACCESS', 'AUDIT_ACTIVITY'],
      permissions,
    },
    preferences: {
      locale: 'id-ID',
      timezone: 'Asia/Jakarta',
      dateFormat: 'DD/MM/YYYY',
      timeFormat: 'HH:mm',
    },
    deployment: { profile: 'SHARED' },
    contextVersion: 'test-context',
  };
}

function backofficeSessionWith(...permissions: string[]): AuthSession {
  return sessionWith(BACKOFFICE_ACCESS_PERMISSION, ...permissions);
}

describe('Backoffice effective permission access', () => {
  it('keeps the Customer directory independent of Membership entitlement and grants', () => {
    const base = backofficeSessionWith('customers:read');
    const customer = { ...base, access: { ...base.access, foundations: ['CUSTOMER_IDENTITY'] } };
    expect(canAccessBackoffice(customer, 'customers')).toBe(true);
    expect(canAccessBackoffice(customer, 'memberships')).toBe(false);
    expect(canPerformBackofficeAction(customer, 'manageCustomer')).toBe(false);
    expect(
      canPerformBackofficeAction(
        {
          ...customer,
          access: {
            ...customer.access,
            permissions: [...customer.access.permissions, 'customers:manage'],
          },
        },
        'manageCustomer',
      ),
    ).toBe(true);
    expect(
      canAccessBackoffice(
        { ...customer, access: { ...customer.access, foundations: [] } },
        'customers',
      ),
    ).toBe(false);
  });

  it('requires both Membership entitlement and read permission for Membership navigation', () => {
    const base = backofficeSessionWith('membership:read');
    expect(canAccessBackoffice(base, 'memberships')).toBe(false);
    const member = { ...base, access: { ...base.access, capabilities: ['MEMBERSHIP'] } };
    expect(canAccessBackoffice(member, 'memberships')).toBe(true);
    expect(canAccessBackoffice(member, 'customers')).toBe(false);
    expect(
      canAccessBackoffice(
        { ...member, access: { ...member.access, permissions: [BACKOFFICE_ACCESS_PERMISSION] } },
        'memberships',
      ),
    ).toBe(false);
  });

  it('shows a contribution when Runtime projected its read permission', () => {
    expect(
      canAccessBackoffice(
        backofficeSessionWith('sales:read', 'sales:read-completed'),
        'transactions',
      ),
    ).toBe(true);
    // Without completed-transaction access the history would only hold summaries.
    expect(canAccessBackoffice(backofficeSessionWith('sales:read'), 'transactions')).toBe(false);
    expect(canAccessBackoffice(backofficeSessionWith(), 'transactions')).toBe(false);
  });

  it('does not duplicate Finance entitlement rules in the Web layer', () => {
    expect(canAccessBackoffice(backofficeSessionWith('expenses:read'), 'expenses')).toBe(true);
    expect(canAccessBackoffice(backofficeSessionWith(), 'expenses')).toBe(false);
  });

  it('uses projected Attendance permission as the visibility authority', () => {
    expect(canAccessBackoffice(backofficeSessionWith('attendance:read'), 'attendance')).toBe(true);
    expect(canAccessBackoffice(backofficeSessionWith(), 'attendance')).toBe(false);
  });

  it('uses projected Promotion permission and keeps mutation grants granular', () => {
    const reader = backofficeSessionWith('promotions:read');
    const creator = backofficeSessionWith('promotions:read', 'promotions:create');
    const editor = backofficeSessionWith('promotions:read', 'promotions:update');

    expect(canAccessBackoffice(reader, 'promotions')).toBe(true);
    expect(canAccessBackoffice(backofficeSessionWith(), 'promotions')).toBe(false);
    expect(canPerformBackofficeAction(reader, 'createPromotion')).toBe(false);
    expect(canPerformBackofficeAction(creator, 'createPromotion')).toBe(true);
    expect(canPerformBackofficeAction(reader, 'updatePromotion')).toBe(false);
    expect(canPerformBackofficeAction(editor, 'updatePromotion')).toBe(true);
  });

  it('only exposes Reports navigation when the published catalog has a readable report', () => {
    const withPos = (session: AuthSession): AuthSession => ({
      ...session,
      access: { ...session.access, products: ['POS'] },
    });
    const employee = backofficeSessionWith('employees:read');
    expect(canAccessBackoffice(employee, 'reports')).toBe(false);
    expect(canAccessBackoffice(withPos(employee), 'reports')).toBe(true);
    expect(canAccessBackoffice(backofficeSessionWith('attendance:read'), 'reports')).toBe(true);
    expect(canAccessBackoffice(backofficeSessionWith(), 'reports')).toBe(false);

    // Dormant datasets exist server-side but must not open an empty page.
    const dormant = backofficeSessionWith('settlements:read', 'reconciliations:read');
    expect(canAccessBackoffice(dormant, 'reports')).toBe(false);

    // Tax Reporting alone opens Reporting only when POS and Tax visibility exist.
    const tax = backofficeSessionWith('tax:read');
    expect(canAccessBackoffice(tax, 'reports')).toBe(false);
    expect(canAccessBackoffice(withPos(tax), 'reports')).toBe(true);
  });

  it('does not treat an Operational role name or its permissions as Backoffice authority', () => {
    const operationalOnly = sessionWith(
      'sales:read',
      'sales:create',
      'sales:update',
      'locations:read',
      'catalog:read',
      'pricing:read',
    );
    operationalOnly.identity.roles = [
      {
        id: 'role-cashier',
        code: 'CASHIER',
        name: 'Cashier',
        systemKey: null,
      },
    ];

    expect(canAccessBackoffice(operationalOnly, 'dashboard')).toBe(false);
    expect(canAccessBackoffice(operationalOnly, 'catalog')).toBe(false);
    expect(canPerformBackofficeAction(operationalOnly, 'viewSellingLocations')).toBe(false);

    operationalOnly.identity.roles = [
      {
        id: 'role-mechanic',
        code: 'MECHANIC',
        name: 'Mechanic',
        systemKey: null,
      },
    ];
    expect(canAccessBackoffice(operationalOnly, 'dashboard')).toBe(false);
  });
});

describe('Inventory settings access', () => {
  const withProducts = (session: AuthSession, products: string[]): AuthSession => ({
    ...session,
    access: { ...session.access, products },
  });

  it('shows suppliers to receiving staff and managers of inventory, never without the grant', () => {
    const receiver = withProducts(backofficeSessionWith('inventory:receive'), ['INVENTORY']);
    const manager = withProducts(backofficeSessionWith('inventory:configure'), ['INVENTORY']);
    const reader = withProducts(backofficeSessionWith('inventory:read'), ['INVENTORY']);
    expect(canAccessBackoffice(receiver, 'suppliers')).toBe(true);
    expect(canAccessBackoffice(manager, 'suppliers')).toBe(true);
    expect(canAccessBackoffice(reader, 'suppliers')).toBe(false);
    expect(canAccessBackoffice(backofficeSessionWith('inventory:receive'), 'suppliers')).toBe(
      false,
    );
  });

  it('shows purchase orders only with the purchasing capability and an inventory permission', () => {
    const withPurchasing = (session: AuthSession, capabilities: string[]): AuthSession => ({
      ...session,
      access: { ...session.access, products: ['INVENTORY'], capabilities },
    });
    const purchaser = withPurchasing(backofficeSessionWith('inventory:purchase'), [
      'INVENTORY_PURCHASING',
    ]);
    const receiver = withPurchasing(backofficeSessionWith('inventory:receive'), [
      'INVENTORY_PURCHASING',
    ]);
    const reader = withPurchasing(backofficeSessionWith('inventory:read'), [
      'INVENTORY_PURCHASING',
    ]);
    expect(canAccessBackoffice(purchaser, 'purchaseOrders')).toBe(true);
    expect(canAccessBackoffice(receiver, 'purchaseOrders')).toBe(true);
    expect(canAccessBackoffice(reader, 'purchaseOrders')).toBe(false);
    expect(canAccessBackoffice(withPurchasing(purchaser, []), 'purchaseOrders')).toBe(false);
    expect(canPerformBackofficeAction(purchaser, 'managePurchaseOrders')).toBe(true);
    // Prices are set on an order, so creating or changing one also needs cost access.
    expect(canPerformBackofficeAction(purchaser, 'editPurchaseOrders')).toBe(false);
    expect(
      canPerformBackofficeAction(
        backofficeSessionWith('inventory:purchase', 'inventory:read-cost'),
        'editPurchaseOrders',
      ),
    ).toBe(true);
  });

  it('keeps stock navigation, count posting, and cost visibility permission scoped', () => {
    const counter = withProducts(backofficeSessionWith('inventory:count'), ['INVENTORY']);
    const reviewer = withProducts(backofficeSessionWith('inventory:count-post'), ['INVENTORY']);
    const reader = withProducts(backofficeSessionWith('inventory:read'), ['INVENTORY']);
    const costReader = withProducts(
      backofficeSessionWith('inventory:read', 'inventory:read-cost'),
      ['INVENTORY'],
    );
    expect(canAccessBackoffice(counter, 'inventoryHome')).toBe(true);
    expect(canAccessBackoffice(counter, 'inventoryStock')).toBe(false);
    expect(canAccessBackoffice(counter, 'inventoryCounts')).toBe(true);
    expect(canPerformBackofficeAction(counter, 'postStockCount')).toBe(false);
    expect(canPerformBackofficeAction(reviewer, 'postStockCount')).toBe(true);
    expect(canPerformBackofficeAction(reader, 'readStockCost')).toBe(false);
    expect(canPerformBackofficeAction(costReader, 'readStockCost')).toBe(true);
    expect(canAccessBackoffice(backofficeSessionWith('inventory:count'), 'inventoryHome')).toBe(
      false,
    );
  });

  it('needs the INVENTORY grant and inventory:read', () => {
    const reader = backofficeSessionWith('inventory:read');
    expect(
      canAccessBackoffice(withProducts(reader, ['POS', 'INVENTORY']), 'inventorySettings'),
    ).toBe(true);
    expect(canAccessBackoffice(withProducts(reader, ['POS']), 'inventorySettings')).toBe(false);
    expect(
      canAccessBackoffice(
        withProducts(backofficeSessionWith('catalog:read'), ['POS', 'INVENTORY']),
        'inventorySettings',
      ),
    ).toBe(false);
  });

  it('respects a disabled INVENTORY product in the entitlement hierarchy', () => {
    const session = withProducts(backofficeSessionWith('inventory:read'), ['INVENTORY']);
    const disabled = {
      ...session,
      access: {
        ...session.access,
        entitlements: {
          products: {
            POS: {
              enabled: true,
              selling: { PRODUCT: true, SERVICE: true },
              features: { PRODUCT_COMMISSION: false },
            },
            INVENTORY: { enabled: false, features: { PURCHASING: false, TRANSFER: false } },
          },
        },
      },
    } as unknown as AuthSession;
    expect(canAccessBackoffice(disabled, 'inventorySettings')).toBe(false);
  });

  it('separates configure from read', () => {
    const reader = backofficeSessionWith('inventory:read');
    expect(canPerformBackofficeAction(reader, 'readInventory')).toBe(true);
    expect(canPerformBackofficeAction(reader, 'configureInventory')).toBe(false);
    expect(
      canPerformBackofficeAction(
        backofficeSessionWith('inventory:read', 'inventory:configure'),
        'configureInventory',
      ),
    ).toBe(true);
  });
});
