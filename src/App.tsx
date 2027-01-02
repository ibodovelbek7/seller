/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ExpenseFilterModal } from './components/ExpenseFilterModal';
import { LogoutConfirmModal } from './components/LogoutConfirmModal';
import { ProductFilterModal } from './components/ProductFilterModal';
import { QuickStockModal } from './components/QuickStockModal';
import { AppProvider, useApp } from './context/AppContext';
import { ScreenId } from './types';
import { AddDebtScreen } from './screens/AddDebtScreen';
import { AddExpenseScreen } from './screens/AddExpenseScreen';
import { AddProductScreen } from './screens/AddProductScreen';
import { ChangePasswordScreen } from './screens/ChangePasswordScreen';
import { CommunicationHistoryScreen } from './screens/CommunicationHistoryScreen';
import { CustomRoleEditorScreen } from './screens/CustomRoleEditorScreen';
import { DashboardScreen } from './screens/DashboardScreen';
import { DebtCalendarScreen } from './screens/DebtCalendarScreen';
import { DebtDetailScreen } from './screens/DebtDetailScreen';
import { DebtDisputesScreen } from './screens/DebtDisputesScreen';
import { DebtorProfileScreen } from './screens/DebtorProfileScreen';
import { DebtRepaymentReceiptScreen } from './screens/DebtRepaymentReceiptScreen';
import { EditProductScreen } from './screens/EditProductScreen';
import { EditStoreScreen } from './screens/EditStoreScreen';
import { ExpenseAnalyticsScreen } from './screens/ExpenseAnalyticsScreen';
import { ExpenseCategoriesScreen } from './screens/ExpenseCategoriesScreen';
import { ExpenseDetailScreen } from './screens/ExpenseDetailScreen';
import { ExpenseObligationsScreen } from './screens/ExpenseObligationsScreen';
import { ExpensesScreen } from './screens/ExpensesScreen';
import { GalleryScreen } from './screens/GalleryScreen';
import { StoreLogoScreen } from './screens/StoreLogoScreen';
import { GlobalAnalyticsScreen } from './screens/GlobalAnalyticsScreen';
import { LoginScreen } from './screens/LoginScreen';
import { MasterCatalogScreen } from './screens/MasterCatalogScreen';
import { NasiyaScreen } from './screens/NasiyaScreen';
import { OrderDetailScreen } from './screens/OrderDetailScreen';
import { OrdersScreen } from './screens/OrdersScreen';
import { OwnerPersonalInfoScreen } from './screens/OwnerPersonalInfoScreen';
import { PayrollDashboardScreen } from './screens/PayrollDashboardScreen';
import { PosAnalyticsScreen } from './screens/PosAnalyticsScreen';
import { PosCardPaymentScreen } from './screens/PosCardPaymentScreen';
import { PosPaymentQrScreen } from './screens/PosPaymentQrScreen';
import { PosCartScreen } from './screens/PosCartScreen';
import { PosCashPaymentScreen } from './screens/PosCashPaymentScreen';
import { PosCheckoutScreen } from './screens/PosCheckoutScreen';
import { PosDebtorSearchScreen } from './screens/PosDebtorSearchScreen';
import { PosHistoryScreen } from './screens/PosHistoryScreen';
import { PosNasiyaConfirmScreen } from './screens/PosNasiyaConfirmScreen';
import { PosNasiyaSetupScreen } from './screens/PosNasiyaSetupScreen';
import { PosNewDebtorScreen } from './screens/PosNewDebtorScreen';
import { PosReceiptScreen } from './screens/PosReceiptScreen';
import { PosScannerScreen } from './screens/PosScannerScreen';
import { PosScreen } from './screens/PosScreen';
import { PosSearchScreen } from './screens/PosSearchScreen';
import { PosShiftDetailScreen } from './screens/PosShiftDetailScreen';
import { PosShiftScreen } from './screens/PosShiftScreen';
import { PosShiftsScreen } from './screens/PosShiftsScreen';
import { PosTransactionDetailScreen } from './screens/PosTransactionDetailScreen';
import { ProductAnalyticsScreen } from './screens/ProductAnalyticsScreen';
import { ProductsScreen } from './screens/ProductsScreen';
import { ProfileScreen } from './screens/ProfileScreen';
import { ProfitLossScreen } from './screens/ProfitLossScreen';
import { QrCodeScreen } from './screens/QrCodeScreen';
import { RecurringExpensesScreen } from './screens/RecurringExpensesScreen';
import { RepayDebtScreen } from './screens/RepayDebtScreen';
import { ReviewsScreen } from './screens/ReviewsScreen';
import { SalaryPaymentScreen } from './screens/SalaryPaymentScreen';
import { SalaryPaymentHistoryScreen } from './screens/SalaryPaymentHistoryScreen';
import { SalarySettingsScreen } from './screens/SalarySettingsScreen';
import { SettlementDetailScreen } from './screens/SettlementDetailScreen';
import { SettlementsScreen } from './screens/SettlementsScreen';
import { SmsDashboardScreen } from './screens/SmsDashboardScreen';
import { SmsDetailScreen } from './screens/SmsDetailScreen';
import { SmsRecipientsScreen } from './screens/SmsRecipientsScreen';
import { StaffAuditScreen } from './screens/StaffAuditScreen';
import { StaffInvitationScreen } from './screens/StaffInvitationScreen';
import { StaffInviteScreen } from './screens/StaffInviteScreen';
import { StaffOfferPreviewScreen } from './screens/StaffOfferPreviewScreen';
import { StaffProfileScreen } from './screens/StaffProfileScreen';
import { StaffRolesScreen } from './screens/StaffRolesScreen';
import { StaffScreen } from './screens/StaffScreen';
import { StoreAnalyticsScreen } from './screens/StoreAnalyticsScreen';
import { StoreDetailScreen } from './screens/StoreDetailScreen';
import { StoreFinancialOverviewScreen } from './screens/StoreFinancialOverviewScreen';
import { StoreNotificationsScreen } from './screens/StoreNotificationsScreen';
import { StoresScreen } from './screens/StoresScreen';
import { SuppliersScreen } from './screens/SuppliersScreen';
import { TelegramBotScreen } from './screens/TelegramBotScreen';
import { UnsettledOrdersScreen } from './screens/UnsettledOrdersScreen';
import { WarehouseInsightsScreen } from './screens/WarehouseInsightsScreen';
import { WarehouseIntakeScreen } from './screens/WarehouseIntakeScreen';
import { WarehouseProductScreen } from './screens/WarehouseProductScreen';
import { WarehouseScreen } from './screens/WarehouseScreen';
import { WorkingHoursScreen } from './screens/WorkingHoursScreen';

import { EmptyStateCard, ErrorRetryBanner } from './components/ApiStateNotice';
import { AppShell } from './components/AppShell';
import { KpiRowSkeleton, ListRowSkeleton } from './components/Skeleton';

const STORE_INDEPENDENT_SCREENS = new Set<ScreenId>([
  'login',
  'dashboard',
  'stores',
  'orders',
  'order-detail',
  'global-analytics',
  'profile',
  'owner-profile',
  'change-password',
  'sms-history',
  'sms-detail',
  'sms-recipients',
  'telegram-bot',
  'staff-offer-preview',
]);

const AppRouter: React.FC = () => {
  const {
    isAuthenticated,
    screen,
    toast,
    navigate,
    stores,
    storesLoading,
    storesError,
    refreshStores,
    bootstrapLoading,
  } = useApp();

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const onTestNav = (e: Event) => {
      const detail = (e as CustomEvent<{ screen: ScreenId; storeId?: string }>).detail;
      if (detail?.screen) {
        navigate(detail.screen, detail.storeId ? { storeId: detail.storeId } : undefined);
      }
    };
    window.addEventListener('olibkel:dev-navigate', onTestNav);
    return () => window.removeEventListener('olibkel:dev-navigate', onTestNav);
  }, [navigate]);

  const renderScreen = () => {
    if (!isAuthenticated || screen === 'login') {
      return <LoginScreen />;
    }

    if (!STORE_INDEPENDENT_SCREENS.has(screen) && stores.length === 0) {
      if (storesLoading || bootstrapLoading) {
        return (
          <AppShell mode="stack" title="Yuklanmoqda...">
            <div className="space-y-4">
              <KpiRowSkeleton count={3} />
              <ListRowSkeleton rows={4} />
            </div>
          </AppShell>
        );
      }
      if (storesError) {
        return (
          <AppShell mode="stack" title="Do‘konlar yuklanmadi">
            <ErrorRetryBanner message={storesError} onRetry={refreshStores} />
          </AppShell>
        );
      }
      return (
        <AppShell mode="stack" title="Do‘kon tanlanmagan">
          <EmptyStateCard
            icon="storefront"
            title="Do‘kon topilmadi"
            description="Bu bo‘limni ochish uchun avval faol do‘koningiz mavjud bo‘lishi kerak."
            actionLabel="Do‘konlar ro‘yxatiga o‘tish"
            onAction={() => navigate('stores')}
          />
        </AppShell>
      );
    }

    switch (screen) {
      case 'dashboard':
        return <DashboardScreen />;
      case 'stores':
        return <StoresScreen />;
      case 'store-detail':
        return <StoreDetailScreen />;
      case 'working-hours':
        return <WorkingHoursScreen />;
      case 'gallery':
        return <GalleryScreen />;
      case 'store-logo':
        return <StoreLogoScreen />;
      case 'qr-code':
        return <QrCodeScreen />;
      case 'products':
        return <ProductsScreen />;
      case 'add-product':
        return <AddProductScreen />;
      case 'edit-product':
        return <EditProductScreen />;
      case 'orders':
        return <OrdersScreen />;
      case 'order-detail':
        return <OrderDetailScreen />;
      case 'global-analytics':
        return <GlobalAnalyticsScreen />;
      case 'store-analytics':
        return <StoreAnalyticsScreen />;
      case 'product-analytics':
        return <ProductAnalyticsScreen />;
      case 'nasiya':
        return <NasiyaScreen />;
      case 'pos':
        return <PosScreen />;
      case 'expenses':
        return <ExpensesScreen />;
      case 'settlements':
        return <SettlementsScreen />;
      case 'staff':
        return <StaffScreen />;
      case 'reviews':
        return <ReviewsScreen />;
      case 'edit-store':
        return <EditStoreScreen />;
      case 'profile':
        return <ProfileScreen />;
      case 'warehouse':
        return <WarehouseScreen />;
      case 'warehouse-product':
        return <WarehouseProductScreen />;
      case 'suppliers':
        return <SuppliersScreen />;
      case 'warehouse-intake':
        return <WarehouseIntakeScreen />;
      case 'owner-profile':
        return <OwnerPersonalInfoScreen />;
      case 'settlement-detail':
        return <SettlementDetailScreen />;
      case 'unsettled-orders':
        return <UnsettledOrdersScreen />;
      case 'store-financials':
        return <StoreFinancialOverviewScreen />;
      case 'sms-dashboard':
        return <SmsDashboardScreen />;
      case 'sms-recipients':
        return <SmsRecipientsScreen />;
      case 'sms-history':
        return <CommunicationHistoryScreen />;
      case 'sms-detail':
        return <SmsDetailScreen />;
      case 'staff-roles':
        return <StaffRolesScreen />;
      case 'custom-role-editor':
        return <CustomRoleEditorScreen />;
      case 'salary-settings':
        return <SalarySettingsScreen />;
      case 'payroll':
        return <PayrollDashboardScreen />;
      case 'salary-payment':
        return <SalaryPaymentScreen />;
      case 'salary-payment-history':
        return <SalaryPaymentHistoryScreen />;
      case 'staff-audit':
        return <StaffAuditScreen />;
      case 'store-notifications':
        return <StoreNotificationsScreen />;
      case 'telegram-bot':
        return <TelegramBotScreen />;
      case 'staff-profile':
        return <StaffProfileScreen />;
      case 'staff-invite':
        return <StaffInviteScreen />;
      case 'staff-invitation':
        return <StaffInvitationScreen />;
      case 'staff-offer-preview':
        return <StaffOfferPreviewScreen />;
      case 'add-expense':
        return <AddExpenseScreen />;
      case 'expense-categories':
        return <ExpenseCategoriesScreen />;
      case 'expense-detail':
        return <ExpenseDetailScreen />;
      case 'recurring-expenses':
        return <RecurringExpensesScreen />;
      case 'expense-analytics':
        return <ExpenseAnalyticsScreen />;
      case 'debtor-profile':
        return <DebtorProfileScreen />;
      case 'debt-detail':
        return <DebtDetailScreen />;
      case 'debt-disputes':
        return <DebtDisputesScreen />;
      case 'add-debt':
        return <AddDebtScreen />;
      case 'repay-debt':
        return <RepayDebtScreen />;
      case 'debt-repayment-receipt':
        return <DebtRepaymentReceiptScreen />;
      case 'debt-calendar':
        return <DebtCalendarScreen />;
      case 'pos-history':
        return <PosHistoryScreen />;
      case 'pos-shift':
        return <PosShiftScreen />;
      case 'pos-shifts':
        return <PosShiftsScreen />;
      case 'pos-shift-detail':
        return <PosShiftDetailScreen />;
      case 'pos-analytics':
        return <PosAnalyticsScreen />;
      case 'pos-transaction-detail':
        return <PosTransactionDetailScreen />;
      case 'pos-scanner':
        return <PosScannerScreen />;
      case 'pos-search':
        return <PosSearchScreen />;
      case 'pos-cart':
        return <PosCartScreen />;
      case 'pos-checkout':
        return <PosCheckoutScreen />;
      case 'pos-cash':
        return <PosCashPaymentScreen />;
      case 'pos-card-payment':
        return <PosCardPaymentScreen />;
      case 'pos-payment-qr':
        return <PosPaymentQrScreen />;
      case 'pos-receipt':
        return <PosReceiptScreen />;
      case 'pos-nasiya-setup':
        return <PosNasiyaSetupScreen />;
      case 'pos-debtor-search':
        return <PosDebtorSearchScreen />;
      case 'pos-new-debtor':
        return <PosNewDebtorScreen />;
      case 'pos-nasiya-confirm':
        return <PosNasiyaConfirmScreen />;
      case 'profit-loss':
        return <ProfitLossScreen />;
      case 'change-password':
        return <ChangePasswordScreen />;
      case 'master-catalog':
        return <MasterCatalogScreen />;
      case 'expense-obligations':
        return <ExpenseObligationsScreen />;
      case 'warehouse-insights':
        return <WarehouseInsightsScreen />;
      default:
        return <DashboardScreen />;
    }
  };

  return (
    <ErrorBoundary resetKey={screen} onGoHome={() => navigate('dashboard')}>
      {renderScreen()}
      <QuickStockModal />
      <ProductFilterModal />
      <ExpenseFilterModal />
      <LogoutConfirmModal />

      {/* Global Toast Notification Pill */}
      {toast && (
        <div
          key={toast.id}
          role="status"
          aria-live="polite"
          className="fixed top-20 left-1/2 -translate-x-1/2 z-[70] flex items-center gap-2 px-4 py-2.5 rounded-full bg-inverse-surface text-inverse-on-surface text-xs font-semibold shadow-2xl pointer-events-none max-w-[90vw]"
        >
          <span className="material-symbols-outlined material-symbols-filled text-[18px] text-inverse-primary shrink-0">
            {toast.icon}
          </span>
          <span className="truncate">{toast.message}</span>
        </div>
      )}
    </ErrorBoundary>
  );
};

export default function App() {
  return (
    <AppProvider>
      <AppRouter />
    </AppProvider>
  );
}
