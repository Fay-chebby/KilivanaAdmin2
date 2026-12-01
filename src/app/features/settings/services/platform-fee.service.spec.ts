import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { API_BASE } from '../../../core/config/api.config';
import { PlatformFeeService } from './platform-fee.service';

describe('PlatformFeeService', () => {
  let service: PlatformFeeService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    service = TestBed.inject(PlatformFeeService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('loads the saved percentage fee and calculates it from its value', async () => {
    const loaded = service.load();
    const request = http.expectOne(`${API_BASE}/admin/settings`);

    request.flush({
      success: true,
      message: 'Settings loaded',
      data: { platformFeeValue: 3, platformFeeType: 'PERCENTAGE' },
      timestamp: '',
    });
    await loaded;

    expect(service.calculate(1000)).toBe(30);
    expect(service.label()).toBe('3%');
  });

  it('uses the saved fixed fee amount', async () => {
    const loaded = service.load();
    http.expectOne(`${API_BASE}/admin/settings`).flush({
      success: true,
      message: 'Settings loaded',
      data: { platformFeeValue: 12, platformFeeType: 'FIXED' },
      timestamp: '',
    });
    await loaded;

    expect(service.calculate(1000)).toBe(12);
    expect(service.label()).toBe('KSh 12');
  });
});
