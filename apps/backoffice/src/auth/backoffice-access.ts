import { hasSessionFeature, type AuthSession, type SessionFeature } from '@digvation/business-auth';

import { canAccessReport } from '../features/reporting/model/report-availability';
import { REPORT_CATALOG } from '../features/reporting/model/report-catalog';

export type BackofficeCapability =
  | 'dashboard'
  | 'catalog'
  | 'promotions'
  | 'employees'
  | 'memberships'
  | 'customers'
  | 'inventorySettings'
  | 'inventoryHome'
  | 'inventoryStock'
  | 'inventoryDocuments'
  | 'inventoryCounts'
  | 'suppliers'
  | 'purchaseOrders'
  | 'attendance'
  | 'finance'
  | 'expenses'
  | 'financialAccounts'
  | 'financialOperations'
  | 'reports'
  | 'transactions'
  | 'configuration'
  | 'accessControl'
  | 'activity';

export type BackofficeAction =
  | 'createRole'
  | 'readInventory'
  | 'configureInventory'
  | 'readStockCost'
  | 'receiveStock'
  | 'managePurchaseOrders'
  | 'editPurchaseOrders'
  | 'adjustStock'
  | 'countStock'
  | 'postStockCount'
  | 'updateRole'
  | 'manageRolePermissions'
  | 'viewUsers'
  | 'inviteUsers'
  | 'manageUserRoles'
  | 'updateUsers'
  | 'viewSecurityActivity'
  | 'viewOperationalAccess'
  | 'manageOperationalAccess'
  | 'viewBusinessProfile'
  | 'updateBusinessProfile'
  | 'viewSellingLocations'
  | 'createSellingLocation'
  | 'updateSellingLocation'
  | 'viewCatalog'
  | 'createCatalog'
  | 'updateCatalog'
  | 'viewPricing'
  | 'createPricing'
  | 'cancelPricing'
  | 'createPromotion'
  | 'updatePromotion'
  | 'createEmployee'
  | 'updateEmployee'
  | 'manageAttendance'
  | 'enrollMember'
  | 'manageMember'
  | 'manageCustomer'
  | 'viewLoyalty'
  | 'configureLoyalty'
  | 'viewCommission'
  | 'configureCommission'
  | 'createFinancialAccount'
  | 'updateFinancialAccount'
  | 'updatePaymentRouting'
  | 'moveCash'
  | 'createExpense'
  | 'updateExpense'
  | 'approveExpense'
  | 'rejectExpense'
  | 'createSettlement'
  | 'updateSettlement'
  | 'createReconciliation'
  | 'updateReconciliation';

const entitlementForArea: Partial<Record<BackofficeCapability, SessionFeature>> = {
  promotions: 'PROMOTIONS',
  memberships: 'MEMBERSHIP',
  attendance: 'WORKFORCE_ATTENDANCE',
  expenses: 'FINANCE_OPERATIONS',
  financialAccounts: 'FINANCE_OPERATIONS',
  financialOperations: 'FINANCE_OPERATIONS',
  purchaseOrders: 'INVENTORY_PURCHASING',
};

export const BACKOFFICE_ACCESS_PERMISSION = 'backoffice:access';

const INVENTORY_CAPABILITIES: ReadonlySet<BackofficeCapability> = new Set([
  'inventorySettings',
  'inventoryHome',
  'inventoryStock',
  'inventoryDocuments',
  'inventoryCounts',
  'suppliers',
  'purchaseOrders',
]);

interface PermissionRequirement {
  allOf?: readonly string[];
  anyOf?: readonly string[];
}

const capabilityPermissions: Record<BackofficeCapability, PermissionRequirement> = {
  dashboard: { allOf: ['auth:self'] },
  catalog: { allOf: ['catalog:read'] },
  promotions: { allOf: ['promotions:read'] },
  employees: { allOf: ['employees:read'] },
  memberships: { allOf: ['membership:read'] },
  customers: { allOf: ['customers:read'] },
  inventorySettings: { allOf: ['inventory:read'] },
  inventoryHome: { anyOf: ['inventory:read', 'inventory:count', 'inventory:count-post'] },
  inventoryStock: { allOf: ['inventory:read'] },
  inventoryDocuments: { allOf: ['inventory:read'] },
  inventoryCounts: { anyOf: ['inventory:count', 'inventory:count-post'] },
  // Suppliers are stock core: receiving staff read them, inventory:configure manages them.
  suppliers: { anyOf: ['inventory:receive', 'inventory:configure'] },
  // Receiving staff read orders and receive against them; inventory:purchase manages them.
  purchaseOrders: { anyOf: ['inventory:purchase', 'inventory:receive'] },
  attendance: { allOf: ['attendance:read'] },
  finance: { allOf: ['payments:read'] },
  expenses: { allOf: ['expenses:read'] },
  financialAccounts: {
    allOf: ['financial-accounts:read', 'payment-routing:read'],
  },
  financialOperations: {
    allOf: ['cash:read', 'settlements:read', 'reconciliations:read'],
  },
  // Evaluated above using the published REPORT_CATALOG; no permissive any-of shortcut.
  reports: {},
  // History shows completed transactions in full, which Runtime grants only with sales:read-completed.
  transactions: { allOf: ['sales:read', 'sales:read-completed'] },
  configuration: { anyOf: ['business-profile:read', 'locations:read'] },
  accessControl: { allOf: ['roles:read'] },
  activity: { allOf: ['activity:read'] },
};

const actionPermissions: Record<BackofficeAction, readonly string[]> = {
  createRole: ['roles:create'],
  readInventory: ['inventory:read'],
  configureInventory: ['inventory:configure'],
  readStockCost: ['inventory:read-cost'],
  receiveStock: ['inventory:receive'],
  managePurchaseOrders: ['inventory:purchase'],
  // Creating or changing an order sets prices, so it also needs cost access.
  editPurchaseOrders: ['inventory:purchase', 'inventory:read-cost'],
  adjustStock: ['inventory:adjust'],
  countStock: ['inventory:count'],
  postStockCount: ['inventory:count-post'],
  updateRole: ['roles:update'],
  manageRolePermissions: ['roles:permissions'],
  viewUsers: ['users:read'],
  inviteUsers: ['users:invite'],
  manageUserRoles: ['users:roles'],
  updateUsers: ['users:update'],
  viewSecurityActivity: ['users:read', 'activity:read'],
  viewOperationalAccess: ['operational-access:read'],
  manageOperationalAccess: ['operational-access:update'],
  viewBusinessProfile: ['business-profile:read'],
  updateBusinessProfile: ['business-profile:update'],
  viewSellingLocations: ['locations:read'],
  createSellingLocation: ['locations:create'],
  updateSellingLocation: ['locations:update'],
  viewCatalog: ['catalog:read'],
  createCatalog: ['catalog:create'],
  updateCatalog: ['catalog:update'],
  viewPricing: ['pricing:read'],
  createPricing: ['pricing:create'],
  cancelPricing: ['pricing:cancel'],
  createPromotion: ['promotions:create'],
  updatePromotion: ['promotions:update'],
  createEmployee: ['employees:create'],
  updateEmployee: ['employees:update'],
  manageAttendance: ['attendance:manage'],
  enrollMember: ['membership:enroll'],
  manageMember: ['customers:manage', 'membership:update'],
  manageCustomer: ['customers:manage'],
  viewLoyalty: ['loyalty:read'],
  configureLoyalty: ['loyalty:configure'],
  viewCommission: ['commission:read'],
  configureCommission: ['commission:configure'],
  createFinancialAccount: ['financial-accounts:create'],
  updateFinancialAccount: ['financial-accounts:update'],
  updatePaymentRouting: ['payment-routing:update'],
  moveCash: ['cash:move'],
  createExpense: ['expenses:create'],
  updateExpense: ['expenses:update'],
  approveExpense: ['expenses:approve'],
  rejectExpense: ['expenses:reject'],
  createSettlement: ['settlements:create'],
  updateSettlement: ['settlements:update'],
  createReconciliation: ['reconciliations:create'],
  updateReconciliation: ['reconciliations:update'],
};

export function canAccessBackoffice(
  session: AuthSession,
  capability: BackofficeCapability,
): boolean {
  if (!session.access.permissions.includes(BACKOFFICE_ACCESS_PERMISSION)) return false;
  // Navigation must use the same *published* catalog and entitlement/permission
  // filtering as the report selector. Dormant finance report permissions alone
  // must not expose an empty Reports page.
  if (capability === 'reports')
    return REPORT_CATALOG.some(({ type }) => canAccessReport(session, type));
  // Inventory follows the INVENTORY grant alone; without it Backoffice stays exactly as today.
  if (INVENTORY_CAPABILITIES.has(capability) && !hasSessionFeature(session.access, 'INVENTORY'))
    return false;
  if (capability === 'customers' && !session.access.foundations.includes('CUSTOMER_IDENTITY'))
    return false;
  // Employee management belongs to the shared Workforce foundation,
  // not the Attendance feature. Retail-only POS without Commission need not show it.
  if (capability === 'employees' && !session.access.foundations.includes('WORKFORCE')) return false;
  if (capability === 'employees' && !hasSessionFeature(session.access, 'EMPLOYEE_WORKFORCE'))
    return false;
  const feature = entitlementForArea[capability];
  if (
    feature &&
    (capability === 'memberships' ||
      capability === 'purchaseOrders' ||
      session.access.entitlements) &&
    !hasSessionFeature(session.access, feature)
  )
    return false;
  const requirement = capabilityPermissions[capability];
  const permissions = session.access.permissions;
  const hasAll = (requirement.allOf ?? []).every((permission) => permissions.includes(permission));
  const hasAny =
    !requirement.anyOf || requirement.anyOf.some((permission) => permissions.includes(permission));
  return hasAll && hasAny;
}

export function canPerformBackofficeAction(
  session: AuthSession,
  action: BackofficeAction,
): boolean {
  if (!session.access.permissions.includes(BACKOFFICE_ACCESS_PERMISSION)) return false;
  return actionPermissions[action].every((permission) =>
    session.access.permissions.includes(permission),
  );
}
