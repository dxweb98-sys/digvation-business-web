import { DAvatar, DBadge, DButton } from '@digvation/ui';
import {
  BadgePercent,
  Bell,
  BookOpen,
  Boxes,
  Building2,
  ChartNoAxesCombined,
  ChevronDown,
  CircleUserRound,
  ClipboardCheck,
  ClipboardList,
  ContactRound,
  FileStack,
  LayoutDashboard,
  LayoutGrid,
  LogOut,
  MapPin,
  Menu,
  PackageSearch,
  ReceiptText,
  Settings2,
  ShoppingCart,
  Tags,
  Truck,
  UserRound,
  Users,
  UsersRound,
  WalletCards,
  type LucideIcon,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { useT } from './i18n';

/* ------------------------------------------------------------------ */
/* Backoffice shell: markup copied from apps/backoffice/src/app/shell/backoffice-shell.tsx */
/* ------------------------------------------------------------------ */

interface NavItem {
  key: string;
  label: string;
  icon: LucideIcon;
  /** New Inventory entry (marked on the board). */
  added?: boolean;
}

export type BackofficeNavKey =
  | 'dashboard'
  | 'catalog'
  | 'stock'
  | 'documents'
  | 'counts'
  | 'purchase-orders'
  | 'suppliers'
  | 'inventory-settings'
  | 'expenses'
  | 'reports';

function NavLinkItem({ item, active }: { item: NavItem; active: boolean }) {
  const Icon = item.icon;
  return (
    <span
      className={[
        'flex h-9 items-center justify-start gap-2 rounded-(--radius-control) px-3 text-sm font-medium transition-colors duration-150',
        active
          ? 'bg-(--color-brand)/10 text-(--color-brand)'
          : 'text-(--color-text-muted) hover:bg-(--color-surface-muted) hover:text-(--color-text)',
      ].join(' ')}
    >
      <Icon className="size-4.5 shrink-0" />
      {item.label}
    </span>
  );
}

function BackofficeNavigation({
  active,
  inventory,
  purchasing,
}: {
  active: BackofficeNavKey;
  inventory: boolean;
  purchasing: boolean;
}) {
  const t = useT();
  const sections: Array<{ label: string; items: NavItem[] }> = [
    {
      label: t('Master Data'),
      items: [
        { key: 'catalog', label: t('Catalog'), icon: Tags },
        { key: 'promotions', label: t('Discounts & promotions'), icon: BadgePercent },
        { key: 'employees', label: t('Employees'), icon: UsersRound },
        { key: 'customers', label: t('Customers'), icon: UserRound },
        { key: 'memberships', label: t('Membership'), icon: ContactRound },
      ],
    },
    ...(inventory
      ? [
          {
            label: t('Inventory'),
            items: [
              { key: 'stock', label: t('Stock'), icon: Boxes, added: true },
              { key: 'documents', label: t('Stock documents'), icon: FileStack, added: true },
              { key: 'counts', label: t('Stock counts'), icon: ClipboardCheck, added: true },
              ...(purchasing
                ? [
                    {
                      key: 'purchase-orders',
                      label: t('Purchase orders'),
                      icon: ShoppingCart,
                      added: true,
                    },
                    { key: 'suppliers', label: t('Suppliers'), icon: Truck, added: true },
                  ]
                : []),
              {
                key: 'inventory-settings',
                label: t('Inventory settings'),
                icon: Settings2,
                added: true,
              },
            ],
          },
        ]
      : []),
    {
      label: t('Finance'),
      items: [
        { key: 'financial-accounts', label: t('Financial Accounts'), icon: WalletCards },
        { key: 'expenses', label: t('Expenses'), icon: BookOpen },
      ],
    },
    {
      label: t('Reporting'),
      items: [
        { key: 'transactions', label: t('Transaction history'), icon: BookOpen },
        { key: 'reports', label: t('Reports'), icon: ChartNoAxesCombined },
      ],
    },
    {
      label: t('Configuration'),
      items: [
        { key: 'business', label: t('Business'), icon: Building2 },
        { key: 'access', label: t('Access Control'), icon: CircleUserRound },
      ],
    },
  ];
  return (
    <>
      <div className="mb-3">
        <NavLinkItem
          item={{ key: 'dashboard', label: t('Dashboard'), icon: LayoutDashboard }}
          active={active === 'dashboard'}
        />
      </div>
      {sections.map((section) => (
        <div key={section.label} className="mt-3">
          <p className="px-3 pb-1 text-[12px] font-semibold text-(--color-text-muted)">
            {section.label}
          </p>
          <div className="space-y-0.5 pl-3">
            {section.items.map((item) => (
              <NavLinkItem key={item.key} item={item} active={item.key === active} />
            ))}
          </div>
        </div>
      ))}
      <div className="mt-3">
        <NavLinkItem
          item={{ key: 'activity', label: t('Activity'), icon: ClipboardList }}
          active={false}
        />
      </div>
    </>
  );
}

export function BackofficeShell({
  active,
  inventory = true,
  purchasing = true,
  children,
}: {
  active: BackofficeNavKey;
  inventory?: boolean;
  purchasing?: boolean;
  children: ReactNode;
}) {
  const t = useT();
  return (
    <div className="backoffice-shell flex h-screen w-full min-w-0 overflow-hidden bg-(--color-background)">
      <aside className="backoffice-shell__sidebar hidden min-h-0 shrink-0 flex-col border-r border-(--color-border) bg-(--color-surface) shadow-[1px_0_0_var(--color-border)] md:flex md:w-58 lg:w-70">
        <div className="flex min-h-16 items-center gap-3 border-b border-(--color-border) px-5 py-3">
          <div className="grid size-9 shrink-0 place-items-center overflow-hidden rounded-(--radius-control) bg-(--color-brand)/10 text-(--color-brand)">
            <Building2 className="size-4.5" strokeWidth={2.2} />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold leading-5 text-(--color-text)">
              Backoffice
            </p>
            <p className="truncate text-xs leading-4 text-(--color-text-muted)">
              Nova Beauty Salon
            </p>
          </div>
        </div>
        <nav className="min-h-0 overflow-y-auto px-3 py-3">
          <BackofficeNavigation active={active} inventory={inventory} purchasing={purchasing} />
        </nav>
        <div className="mt-auto hidden border-t border-(--color-border) md:block">
          <div className="px-4 py-3">
            <div className="flex min-w-0 items-center gap-3">
              <DAvatar
                alt=""
                name="Linda Hartono"
                size="sm"
                className="shrink-0 bg-(--color-brand)/10 text-xs font-bold text-(--color-brand)"
              />
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium leading-5 text-(--color-text)">
                  Linda Hartono
                </span>
                <span className="block truncate text-xs leading-4 text-(--color-text-muted)">
                  Owner
                </span>
              </span>
            </div>
          </div>
          <div className="border-t border-(--color-border) px-3 py-2">
            <DButton
              variant="ghost"
              type="button"
              leftIcon={<LogOut className="size-4 shrink-0" />}
              className="flex h-9 w-full items-center justify-start gap-2.5 px-3 text-(--color-text-muted) hover:bg-(--color-surface-muted) hover:text-(--color-text)"
            >
              {t('Logout')}
            </DButton>
          </div>
        </div>
      </aside>

      <main className="flex min-h-0 min-w-0 w-full flex-1 flex-col overflow-hidden">
        <header className="flex h-16 w-full shrink-0 items-center justify-between gap-4 border-b border-(--color-border) bg-(--color-surface) px-5 shadow-[0_1px_0_var(--color-border)] md:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-2">
            <div className="backoffice-shell__mobile-navigation md:hidden">
              <DButton variant="ghost" size="icon" aria-label={t('Open navigation menu')}>
                <Menu className="size-4.5" />
              </DButton>
            </div>
            <DButton
              variant="ghost"
              type="button"
              className="h-11 max-w-[min(380px,62vw)] justify-start gap-2 rounded-[var(--radius-control)] px-2.5"
              leftIcon={
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-[var(--color-accent-sky)] text-[var(--color-brand)]">
                  <Building2 className="size-4" />
                </span>
              }
            >
              <span className="min-w-0 text-left">
                <span className="block text-[9px] font-semibold uppercase tracking-[0.12em] text-[var(--color-text-muted)]">
                  {t('Active location')}
                </span>
                <span className="mt-0.5 flex min-w-0 items-center gap-2">
                  <span className="truncate text-sm font-semibold text-[var(--color-text)]">
                    Nova Kemang
                  </span>
                  <DBadge variant="outline" className="hidden shrink-0 lg:inline-flex">
                    {t('Main location')}
                  </DBadge>
                  <ChevronDown className="size-3.5 shrink-0 text-[var(--color-text-muted)]" />
                </span>
              </span>
            </DButton>
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            <p className="backoffice-shell__header-date hidden text-xs text-(--color-text-muted) md:block">
              {t('Wednesday, 9 December')}
            </p>
            <span className="backoffice-shell__header-metadata hidden h-5 w-px bg-(--color-border) md:block" aria-hidden="true" />
            <span className="backoffice-shell__header-status hidden items-center gap-1.5 text-xs text-(--color-text-muted) md:flex">
              <span className="size-1.5 rounded-full bg-(--color-success)" aria-hidden="true" />
              {t('Online')}
            </span>
            <DButton variant="ghost" size="icon" aria-label={t('Notifications')}>
              <Bell className="size-[18px]" />
            </DButton>
            <button
              type="button"
              className="flex h-9 items-center gap-1 rounded-full border-0 bg-(--color-surface-muted)/75 px-1.5"
              aria-label={t('Open account menu')}
            >
              <DAvatar
                alt=""
                name="Linda Hartono"
                size="sm"
                className="shrink-0 bg-transparent text-xs font-bold text-(--color-brand) [&_*]:border-0 [&_*]:bg-transparent"
              />
              <ChevronDown className="size-3.5 text-(--color-text-muted)" aria-hidden="true" />
            </button>
          </div>
        </header>
        <div className="min-h-0 min-w-0 w-full flex-1 overflow-y-auto overscroll-contain">
          {children}
        </div>
      </main>
    </div>
  );
}

/** apps/backoffice/src/app/layout/backoffice-page.tsx */
export function BackofficePage({ children }: { children: ReactNode }) {
  return <section className="px-5 py-6 sm:px-6 lg:px-8 lg:py-7">{children}</section>;
}

export function BackofficePageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        {eyebrow ? (
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-(--color-brand)">
            {eyebrow}
          </p>
        ) : null}
        <h1
          className={
            eyebrow
              ? 'mt-2 text-2xl font-bold tracking-[-0.02em]'
              : 'text-2xl font-bold tracking-[-0.02em]'
          }
        >
          {title}
        </h1>
        {description ? (
          <p className="mt-2 max-w-2xl text-sm leading-6 text-(--color-text-muted)">
            {description}
          </p>
        ) : null}
      </div>
      {actions}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Operational shell: markup copied from apps/operational/src/app/shell/operational-shell.tsx */
/* ------------------------------------------------------------------ */

export type OperationalNavKey = 'sell' | 'customers' | 'expenses' | 'stock' | 'receive' | 'count' | 'orders';

export interface OperationalNavOptions {
  inventory: boolean;
  /** Module placement: compact keeps receive, count and orders inside POS; separate keeps lookup only. */
  placement?: 'compact' | 'separate';
  canReceive?: boolean;
  canCount?: boolean;
  canPurchase?: boolean;
}

function OperationalNavigation({
  active,
  options,
}: {
  active: OperationalNavKey;
  options: OperationalNavOptions;
}) {
  const t = useT();
  const compact = (options.placement ?? 'compact') === 'compact';
  const sections: Array<{ label: string; items: NavItem[] }> = [
    { label: t('Sales'), items: [{ key: 'sell', label: t('Sell'), icon: LayoutGrid }] },
    { label: t('Customers'), items: [{ key: 'customers', label: t('Customers'), icon: Users }] },
    ...(options.inventory
      ? [
          {
            label: t('Inventory'),
            items: [
              { key: 'stock', label: t('Stock lookup'), icon: PackageSearch, added: true },
              ...(compact && (options.canReceive ?? true)
                ? [{ key: 'receive', label: t('Receive stock'), icon: Truck, added: true }]
                : []),
              ...(compact && (options.canCount ?? true)
                ? [{ key: 'count', label: t('Stock counts'), icon: ClipboardCheck, added: true }]
                : []),
              ...(compact && (options.canPurchase ?? true)
                ? [{ key: 'orders', label: t('Purchase orders'), icon: ShoppingCart, added: true }]
                : []),
            ],
          },
        ]
      : []),
    { label: t('Operations'), items: [{ key: 'expenses', label: t('Expenses'), icon: ReceiptText }] },
  ];
  return (
    <>
      {sections.map((section) => (
        <div key={section.label} className="mt-3 first:mt-0">
          <p className="px-3 pb-1 text-[12px] font-semibold text-(--color-text-muted)">
            {section.label}
          </p>
          <div className="space-y-0.5 pl-3">
            {section.items.map((item) => (
              <NavLinkItem key={item.key} item={item} active={item.key === active} />
            ))}
          </div>
        </div>
      ))}
    </>
  );
}

function BranchButton() {
  const t = useT();
  return (
    <button
      type="button"
      disabled
      className="flex min-w-0 w-full items-center gap-2.5 rounded-(--radius-control) border border-(--color-border) bg-(--color-surface-muted)/55 px-3 py-2.5 text-left disabled:cursor-default"
    >
      <MapPin className="size-3.5 shrink-0 text-(--color-brand)" />
      <span className="min-w-0 flex-1">
        <span className="block text-[9px] font-bold uppercase tracking-[0.12em] text-(--color-text-muted)">
          {t('Active location')}
        </span>
        <span className="mt-0.5 block truncate text-sm font-semibold text-(--color-text)">
          Nova Kemang
        </span>
      </span>
    </button>
  );
}

export function OperationalShell({
  active,
  nav,
  navOpen = false,
  children,
}: {
  active: OperationalNavKey;
  nav: OperationalNavOptions;
  /** Shows the mobile navigation menu open (phone boards). */
  navOpen?: boolean;
  children: ReactNode;
}) {
  const t = useT();
  return (
    <div className="operational-shell flex h-screen w-full min-w-0 overflow-hidden bg-(--color-background)">
      <aside className="operational-shell__sidebar hidden min-h-0 shrink-0 flex-col border-r border-(--color-border) bg-(--color-surface) shadow-[1px_0_0_var(--color-border)] md:flex md:w-58 lg:w-70">
        <div className="flex min-h-16 items-center gap-3 border-b border-(--color-border) px-5 py-3">
          <div className="grid size-9 shrink-0 place-items-center overflow-hidden rounded-(--radius-control) bg-(--color-brand)/10 text-(--color-brand)">
            <Building2 className="size-4.5" strokeWidth={2.2} />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold leading-5 text-(--color-text)">POS Salon</p>
            <p className="truncate text-xs leading-4 text-(--color-text-muted)">Nova Beauty Salon</p>
          </div>
        </div>
        <div className="px-3 pt-3">
          <BranchButton />
        </div>
        <nav className="min-h-0 flex-1 overflow-y-auto px-3 py-3">
          <OperationalNavigation active={active} options={nav} />
        </nav>
      </aside>

      <main className="relative flex min-h-0 min-w-0 w-full flex-1 flex-col overflow-hidden">
        <header className="flex h-16 w-full shrink-0 items-center justify-between gap-4 border-b border-(--color-border) bg-(--color-surface) px-5 shadow-[0_1px_0_var(--color-border)] md:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-2 md:gap-3">
            <div className="operational-shell__mobile-navigation md:hidden">
              <DButton variant="ghost" size="icon" aria-label={t('Open navigation')}>
                <Menu className="size-4.5" />
              </DButton>
            </div>
            <span className="inline-flex items-center gap-2 rounded-full bg-(--color-accent-mint)/55 px-3 py-1 text-xs font-bold">
              <span className="size-1.5 rounded-full bg-current" /> {t('Online')}
            </span>
            <span className="operational-shell__header-date hidden text-xs text-(--color-text-muted) md:inline">
              {t('Wed, 09 Dec 2026')}
            </span>
          </div>
          <div className="flex min-w-0 items-center gap-1.5">
            <DButton variant="ghost" size="icon" aria-label={t('Notifications')}>
              <Bell className="size-[18px]" />
            </DButton>
            <button
              type="button"
              className="flex h-9 items-center gap-1 rounded-full border-0 bg-(--color-surface-muted)/75 px-1.5"
              aria-label={t('Open account information')}
            >
              <DAvatar
                alt=""
                name="Sari Wulandari"
                fallback="SW"
                size="sm"
                className="shrink-0 bg-transparent text-xs font-bold text-(--color-brand) [&_*]:border-0 [&_*]:bg-transparent"
              />
              <ChevronDown className="size-3.5 text-(--color-text-muted)" aria-hidden="true" />
            </button>
          </div>
        </header>
        {navOpen ? (
          <div
            data-ds-surface="floating"
            className="absolute left-3 top-14 z-40 w-[min(320px,calc(100vw-24px))] overflow-hidden rounded-(--radius-panel) border border-(--color-border) bg-(--color-surface) shadow-(--shadow-panel) md:hidden"
          >
            <div className="border-b border-(--color-border) p-3">
              <BranchButton />
            </div>
            <nav className="p-3">
              <OperationalNavigation active={active} options={nav} />
            </nav>
          </div>
        ) : null}
        <div className="min-h-0 min-w-0 w-full flex-1 overflow-y-auto overscroll-contain">
          {children}
        </div>
      </main>
    </div>
  );
}
