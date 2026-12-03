import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import { Notifications } from './notifications';
import { NotificationService } from '../../services/notification.service';
import { AdminWalletService } from '../../../payments/wallets/services/wallet.service';

describe('Notifications', () => {
  let component: Notifications;
  let fixture: ComponentFixture<Notifications>;
  let notificationService: jasmine.SpyObj<NotificationService>;
  let walletService: jasmine.SpyObj<AdminWalletService>;

  beforeEach(async () => {
    notificationService = jasmine.createSpyObj<NotificationService>('NotificationService', [
      'getNotifications',
    ]);
    notificationService.getNotifications.and.returnValue(of([]));

    walletService = jasmine.createSpyObj<AdminWalletService>('AdminWalletService', [
      'adminWithdrawals',
      'sellerWallet',
    ]);
    walletService.adminWithdrawals.and.returnValue(
      Promise.resolve({
        content: [
          {
            id: 'payout-1',
            reference: 'WD-1001',
            amount: 1250,
            method: 'M-Pesa',
            phone: '0712345678',
            status: 'PENDING',
            requestedAt: '2025-03-01T10:00:00',
            metadata: { sellerId: 'seller-1' },
          },
        ],
        totalElements: 1,
        totalPages: 1,
        number: 0,
        size: 20,
      }),
    );
    walletService.sellerWallet.and.returnValue(
      Promise.resolve({
        sellerId: 'seller-1',
        sellerName: 'Jane Seller',
        sellerType: 'FARMER',
        availableBalance: 3000,
        pendingBalance: 0,
        totalEarned: 3000,
        totalPaidOut: 0,
        status: 'ACTIVE',
      }),
    );

    await TestBed.configureTestingModule({
      imports: [Notifications],
      providers: [
        { provide: NotificationService, useValue: notificationService },
        { provide: AdminWalletService, useValue: walletService },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Notifications);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('shows pending withdrawal approval details', async () => {
    await fixture.whenStable();
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('New Withdrawal Request Requires Approval');
    expect(text).toContain('Jane Seller');
    expect(text).toContain('WD-1001');
    expect(text).toContain('0712345678');
    expect(text).toContain('Seller available balance');
    expect(walletService.sellerWallet).toHaveBeenCalledWith('seller-1');
  });
});
