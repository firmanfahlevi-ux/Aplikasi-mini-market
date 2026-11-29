import React from 'react';
import { AccountingTab } from './components/AccountingTab';
import { ApArTab } from './components/ApArTab';
import { AuthScreen } from './components/AuthScreen';
import { DashboardTab } from './components/DashboardTab';
import { InventoryTab } from './components/InventoryTab';
import { Layout } from './components/Layout';
import { MonthlySoTab } from './components/MonthlySoTab';
import { PosTab } from './components/PosTab';
import { PrintDocuments } from './components/PrintDocuments';
import { SettingsAuditTab } from './components/SettingsAuditTab';
import { ShiftTab } from './components/ShiftTab';
import { TransactionsTab } from './components/TransactionsTab';
import { VouchersTab } from './components/VouchersTab';
import { ErpProvider, useErp } from './context/ErpContext';

const ErpShell: React.FC = () => {
  const { currentUser, activeTab } = useErp();

  if (!currentUser) {
    return <AuthScreen />;
  }

  const renderTab = () => {
    switch (activeTab) {
      case 'dashboard':
        return <DashboardTab />;
      case 'pos':
        return <PosTab />;
      case 'transactions':
        return <TransactionsTab />;
      case 'shift':
        return <ShiftTab />;
      case 'vouchers':
        return <VouchersTab />;
      case 'inventory':
        return <InventoryTab />;
      case 'monthly-so':
        return <MonthlySoTab />;
      case 'accounting':
        return <AccountingTab />;
      case 'ap-ar':
        return <ApArTab />;
      case 'audit':
        return <SettingsAuditTab />;
      default:
        return <PosTab />;
    }
  };

  return (
    <>
      <div className="screen-only">
        <Layout>{renderTab()}</Layout>
      </div>
      <PrintDocuments />
    </>
  );
};

export default function App() {
  return (
    <ErpProvider>
      <ErpShell />
    </ErpProvider>
  );
}
