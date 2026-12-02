/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { ProductFilterModal } from './components/ProductFilterModal';
import { QuickStockModal } from './components/QuickStockModal';
import { AppProvider, useApp } from './context/AppContext';
import { AddProductScreen } from './screens/AddProductScreen';
import { DashboardScreen } from './screens/DashboardScreen';
import { EditProductScreen } from './screens/EditProductScreen';
import { EditStoreScreen } from './screens/EditStoreScreen';
import { ExpensesScreen } from './screens/ExpensesScreen';
import { GalleryScreen } from './screens/GalleryScreen';
import { GlobalAnalyticsScreen } from './screens/GlobalAnalyticsScreen';
import { LoginScreen } from './screens/LoginScreen';
import { NasiyaScreen } from './screens/NasiyaScreen';
import { OrderDetailScreen } from './screens/OrderDetailScreen';
import { OrdersScreen } from './screens/OrdersScreen';
import { PosScreen } from './screens/PosScreen';
import { ProductsScreen } from './screens/ProductsScreen';
import { ProfileScreen } from './screens/ProfileScreen';
import { QrCodeScreen } from './screens/QrCodeScreen';
import { ReviewsScreen } from './screens/ReviewsScreen';
import { SettlementsScreen } from './screens/SettlementsScreen';
import { StaffScreen } from './screens/StaffScreen';
import { StoreAnalyticsScreen } from './screens/StoreAnalyticsScreen';
import { StoreDetailScreen } from './screens/StoreDetailScreen';
import { StoresScreen } from './screens/StoresScreen';
import { WorkingHoursScreen } from './screens/WorkingHoursScreen';

const AppRouter: React.FC = () => {
  const { isAuthenticated, screen, toast } = useApp();

  const renderScreen = () => {
    if (!isAuthenticated || screen === 'login') {
      return <LoginScreen />;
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
      default:
        return <DashboardScreen />;
    }
  };

  return (
    <>
      {renderScreen()}
      <QuickStockModal />
      <ProductFilterModal />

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
    </>
  );
};

export default function App() {
  return (
    <AppProvider>
      <AppRouter />
    </AppProvider>
  );
}
