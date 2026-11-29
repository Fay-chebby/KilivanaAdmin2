import { NavSection } from '../models/nav-item.model';

/** Sidebar menu. Routes must match the paths registered in app.routes.ts. */
export const NAV_SECTIONS: NavSection[] = [
  {
    label: 'Overview',
    items: [{ label: 'Dashboard', icon: 'grid', route: '/dashboard' }],
  },
  {
    label: 'People',
    items: [
      { label: 'Farmers', icon: 'user', route: '/farmers' },
      { label: 'Buyers', icon: 'cart', route: '/buyers' },
      { label: 'Suppliers', icon: 'box', route: '/suppliers' },
      { label: 'Inspectors', icon: 'shield-check', route: '/inspectors' },
      { label: 'Delivery Agents', icon: 'send', route: '/drivers' },
    ],
  },
  {
    label: 'Catalog',
    items: [
      { label: 'Farms & Crops', icon: 'leaf', route: '/farms-crops' },
      { label: 'Product Catalog', icon: 'cart', route: '/products' },
    ],
  },
  {
    label: 'Operations',
    items: [
      { label: 'Orders', icon: 'cart', route: '/orders' },
      { label: 'Payments & Finance', icon: 'card', route: '/payments' },
      { label: 'Financial overview', icon: 'grid', route: '/admin/wallet' },
      { label: 'Wallet management', icon: 'wallet', route: '/admin/wallet/farmer-wallets' },
      { label: 'Pending settlements', icon: 'clock', route: '/admin/wallet/settlements' },
      { label: 'Transport finance', icon: 'truck', route: '/admin/wallet/transport-wallets' },
      { label: 'Withdrawals', icon: 'smartphone', route: '/admin/wallet/withdrawals' },
      { label: 'Transactions', icon: 'arrow-down-left', route: '/admin/wallet/transactions' },
      { label: 'Reconciliation', icon: 'shield-check', route: '/admin/wallet/reconciliation' },
      { label: 'Fee settings', icon: 'settings', route: '/admin/wallet/settings' },
      { label: 'KYC & Verification', icon: 'shield-check', route: '/kyc' },
      { label: 'Logistics', icon: 'compass', route: '/logistics' },
      { label: 'Disputes & Support', icon: 'flag', route: '/disputes' },
    ],
  },
  {
    label: 'Insights',
    items: [{ label: 'Reports & Analytics', icon: 'chart', route: '/reports' }],
  },
  {
    label: 'Admin',
    items: [
      { label: 'Pickup station', icon: 'lock', route: '/Pickup-Sation' },
      { label: 'Notifications ', icon: 'bell', route: '/Notifications' },
      { label: 'Settings', icon: 'bell', route: '/settings' },
    ],
  },
];
