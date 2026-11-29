import { Routes } from '@angular/router';
import { AdminFinancePage } from './pages/admin-finance';

export const ADMIN_WALLET_ROUTES: Routes = [
  { path: '', component: AdminFinancePage, data: { screen: 'overview' } },
  { path: 'wallets', component: AdminFinancePage, data: { screen: 'wallet-management' } },
  {
    path: 'farmer-wallets',
    component: AdminFinancePage,
    data: { screen: 'wallet-management', walletType: 'FARMER' },
  },
  {
    path: 'supplier-wallets',
    component: AdminFinancePage,
    data: { screen: 'wallet-management', walletType: 'SUPPLIER' },
  },
  { path: 'transport-wallets', component: AdminFinancePage, data: { screen: 'transport' } },
  { path: 'settlements', component: AdminFinancePage, data: { screen: 'settlements' } },
  { path: 'withdrawals', component: AdminFinancePage, data: { screen: 'withdrawals' } },
  { path: 'transactions', component: AdminFinancePage, data: { screen: 'transactions' } },
  { path: 'reconciliation', component: AdminFinancePage, data: { screen: 'reconciliation' } },
  { path: 'settings', component: AdminFinancePage, data: { screen: 'settings' } },
];
