import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import { NotificationSettings } from './notification-settings';
import { SettingsService } from '../../services/settings.service';

describe('NotificationSettings', () => {
  let component: NotificationSettings;
  let fixture: ComponentFixture<NotificationSettings>;
  let settingsService: jasmine.SpyObj<SettingsService>;

  beforeEach(async () => {
    settingsService = jasmine.createSpyObj<SettingsService>('SettingsService', [
      'getSettings',
      'getAuditLog',
      'updateSettings',
    ]);
    settingsService.getSettings.and.returnValue(
      of({
        platformFeeValue: 3,
        platformFeeType: 'PERCENTAGE' as const,
        payoutDelayDays: 3,
        notificationPreferences: {},
      }),
    );
    settingsService.getAuditLog.and.returnValue(of({ rows: [], totalPages: 1 }));
    settingsService.updateSettings.and.returnValue(
      of({
        platformFeeValue: 3,
        platformFeeType: 'PERCENTAGE' as const,
        payoutDelayDays: 3,
        notificationPreferences: {},
      }),
    );

    await TestBed.configureTestingModule({
      imports: [NotificationSettings],
      providers: [{ provide: SettingsService, useValue: settingsService }],
    }).compileComponents();

    fixture = TestBed.createComponent(NotificationSettings);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should display the saved fee and payout delay without undefined values', () => {
    const text = fixture.nativeElement.textContent as string;

    expect(text).toContain('3');
    expect(text).toContain('3 business days');
    expect(text).not.toContain('undefined');
  });

  it('should save the backend platform fee fields', () => {
    component.save();

    expect(settingsService.updateSettings).toHaveBeenCalledWith({
      platformFeeValue: 3,
      platformFeeType: 'PERCENTAGE',
      payoutDelayDays: 3,
      notificationPreferences: {
        NEW_FARMER_REGISTRATION: true,
        KYC_SUBMITTED: true,
        DISPUTE_OPENED: true,
        ORDER_PLACED: false,
        PAYOUT_PROCESSED: true,
      },
    });
  });
});
