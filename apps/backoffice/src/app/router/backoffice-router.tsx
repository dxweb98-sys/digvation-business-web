import { SystemStatePage } from '@digvation/business-system-states';
import { DButton } from '@digvation/ui';
import { createBrowserRouter, useNavigate } from 'react-router';

import { AuthenticatedRoute } from '../../auth/authenticated-route';
import { useBackofficeLocalization } from '../localization/backoffice-localization-base';
import {
  ACCOUNT_ACTIVATION_PATH,
  BackofficeAccountActivationPage,
} from '../../auth/backoffice-account-activation-page';
import { AuthorizedRoute } from '../../auth/authorized-route';
import { BackofficeLoginPage, PASSWORD_RECOVERY_PATH } from '../../auth/backoffice-login-page';
import {
  BackofficeEmailVerificationPage,
  EMAIL_VERIFICATION_PATH,
} from '../../auth/backoffice-email-verification-page';
import { BackofficePasswordRecoveryPage } from '../../auth/backoffice-password-recovery-page';
import {
  BackofficePasswordResetPage,
  PASSWORD_RESET_PATH,
} from '../../auth/backoffice-password-reset-page';
import { UnauthorizedPage } from '../../routes/authorization/unauthorized-page';
import { DashboardPage } from '../../modules/dashboard/dashboard-page';
import { BackofficeShell } from '../shell/backoffice-shell';
import { AccessControlPage } from '../../modules/identity';
import { BusinessSettingsPage } from '../../modules/organization';
import { CatalogPage } from '../../features/catalog';
import { CustomersPage } from '../../features/customers';
import { PromotionsPage } from '../../modules/promotions';
import { EmployeesPage } from '../../modules/workforce';
import { MembersPage } from '../../modules/membership';
import { FinancialAccountsPage } from '../../features/financial-accounts';
import { ExpensesPage } from '../../features/expenses';
import {
  InventorySettingsPage,
  StockCountsPage,
  InventorySuppliersPage,
  PurchaseOrdersPage,
  StockDocumentsPage,
  StockPage,
} from '../../features/inventory';
import { TransactionHistoryPage } from '../../features/transaction-history';
import { ReportsPage } from '../../features/reporting';
import { ActivityPage } from '../../features/activity';
import { NotificationsPage } from '../../modules/notifications';

function BackofficeNotFoundRoute() {
  const navigate = useNavigate();
  const { copy } = useBackofficeLocalization();
  return (
    <SystemStatePage
      state="not-found"
      variant="content"
      action={
        <DButton variant="secondary" size="sm" onClick={() => navigate('/')}>
          {copy('Back to dashboard')}
        </DButton>
      }
    />
  );
}

function BackofficeApplicationErrorRoute() {
  const { copy } = useBackofficeLocalization();
  return (
    <SystemStatePage
      state="application-error"
      action={
        <DButton variant="secondary" size="sm" onClick={() => window.location.reload()}>
          {copy('Try again')}
        </DButton>
      }
    />
  );
}

export const backofficeRouter = createBrowserRouter([
  { path: '/login', element: <BackofficeLoginPage /> },
  { path: PASSWORD_RECOVERY_PATH, element: <BackofficePasswordRecoveryPage /> },
  { path: PASSWORD_RESET_PATH, element: <BackofficePasswordResetPage /> },
  { path: EMAIL_VERIFICATION_PATH, element: <BackofficeEmailVerificationPage /> },
  { path: ACCOUNT_ACTIVATION_PATH, element: <BackofficeAccountActivationPage /> },
  {
    element: <AuthenticatedRoute />,
    errorElement: <BackofficeApplicationErrorRoute />,
    children: [
      {
        element: <BackofficeShell />,
        children: [
          {
            element: <AuthorizedRoute capability="dashboard" />,
            children: [{ index: true, element: <DashboardPage /> }],
          },
          {
            element: <AuthorizedRoute capability="catalog" />,
            children: [{ path: '/catalog', element: <CatalogPage /> }],
          },
          {
            element: <AuthorizedRoute capability="promotions" />,
            children: [{ path: '/promotions', element: <PromotionsPage /> }],
          },
          {
            element: <AuthorizedRoute capability="employees" />,
            children: [{ path: '/employees', element: <EmployeesPage /> }],
          },
          {
            element: <AuthorizedRoute capability="memberships" />,
            children: [{ path: '/memberships', element: <MembersPage /> }],
          },
          {
            element: <AuthorizedRoute capability="customers" />,
            children: [{ path: '/customers', element: <CustomersPage /> }],
          },
          {
            element: <AuthorizedRoute capability="financialAccounts" />,
            children: [
              {
                path: '/financial-accounts',
                element: <FinancialAccountsPage />,
              },
            ],
          },
          {
            element: <AuthorizedRoute capability="inventorySettings" />,
            children: [{ path: '/inventory/settings', element: <InventorySettingsPage /> }],
          },
          {
            element: <AuthorizedRoute capability="inventoryStock" />,
            children: [{ path: '/inventory/stock', element: <StockPage /> }],
          },
          {
            element: <AuthorizedRoute capability="inventoryDocuments" />,
            children: [{ path: '/inventory/documents', element: <StockDocumentsPage /> }],
          },
          {
            element: <AuthorizedRoute capability="suppliers" />,
            children: [{ path: '/inventory/suppliers', element: <InventorySuppliersPage /> }],
          },
          {
            element: <AuthorizedRoute capability="purchaseOrders" />,
            children: [{ path: '/inventory/purchase-orders', element: <PurchaseOrdersPage /> }],
          },
          {
            element: <AuthorizedRoute capability="inventoryCounts" />,
            children: [{ path: '/inventory/counts', element: <StockCountsPage /> }],
          },
          {
            element: <AuthorizedRoute capability="expenses" />,
            children: [{ path: '/expenses', element: <ExpensesPage /> }],
          },
          {
            element: <AuthorizedRoute capability="reports" />,
            children: [{ path: '/reports', element: <ReportsPage /> }],
          },
          {
            element: <AuthorizedRoute capability="transactions" />,
            children: [{ path: '/transactions', element: <TransactionHistoryPage /> }],
          },
          {
            element: <AuthorizedRoute capability="configuration" />,
            children: [
              { path: '/business', element: <BusinessSettingsPage /> },
              { path: '/business/locations', element: <BusinessSettingsPage view="locations" /> },
              { path: '/business/numbering', element: <BusinessSettingsPage view="numbering" /> },
              { path: '/business/commission', element: <BusinessSettingsPage view="commission" /> },
            ],
          },
          {
            element: <AuthorizedRoute capability="activity" />,
            children: [{ path: '/activity', element: <ActivityPage /> }],
          },
          {
            element: <AuthorizedRoute capability="accessControl" />,
            children: [{ path: '/access-control', element: <AccessControlPage /> }],
          },
          { path: '/notifications', element: <NotificationsPage /> },
          { path: '/unauthorized', element: <UnauthorizedPage /> },
        ],
      },
    ],
  },
  { path: '*', element: <BackofficeNotFoundRoute /> },
]);
