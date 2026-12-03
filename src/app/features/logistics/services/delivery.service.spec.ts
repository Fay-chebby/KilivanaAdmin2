import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { DeliveryService } from './delivery.service';
import { API_BASE } from '../../../core/config/api.config';
import { JobStatus, toDelivery } from '../models/delivery.model';

describe('DeliveryService', () => {
  let service: DeliveryService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(DeliveryService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('maps backend delivery statuses to their admin delivery stages', () => {
    const stages: [JobStatus, string][] = [
      ['PENDING_ASSIGNMENT', 'pending'],
      ['ARRIVED_AT_PICKUP', 'assigned'],
      ['PICKED_UP', 'in_transit'],
      ['ARRIVED_AT_DESTINATION', 'arrived'],
      ['DELIVERED', 'delivered'],
      ['CANCELLED', 'failed'],
    ];

    for (const [status, stage] of stages) {
      expect(toDelivery({ id: 1, orderId: 100, status }).status).toBe(stage);
    }
  });

  it('loads delivery jobs for an order', async () => {
    const resultPromise = service.getJobsForOrder(100);
    const request = http.expectOne(`${API_BASE}/logistics/jobs/order/100`);

    expect(request.request.method).toBe('GET');
    request.flush({
      success: true,
      message: 'Delivery jobs loaded',
      data: [
        { id: 7, orderId: 100, status: 'PENDING_ASSIGNMENT' },
        { id: 8, orderId: 100, status: 'ASSIGNED', driverId: 31 },
      ],
      timestamp: '2026-12-01T09:00:00Z',
      error: null,
    });

    await expectAsync(resultPromise).toBeResolvedTo([
      { id: 7, orderId: 100, status: 'PENDING_ASSIGNMENT' },
      { id: 8, orderId: 100, status: 'ASSIGNED', driverId: 31 },
    ]);
  });

  it('files proof of delivery without issuing a status-only delivered update', async () => {
    const resultPromise = service.confirmDelivery('7', '123456', 'Buyer');
    const proofRequest = http.expectOne(
      `${API_BASE}/logistics/jobs/7/proof-of-delivery?otp=123456`,
    );

    expect(proofRequest.request.method).toBe('POST');
    expect(proofRequest.request.body).toEqual({
      logisticsJobId: 7,
      recipientName: 'Buyer',
    });
    proofRequest.flush({
      success: true,
      message: 'Proof accepted',
      data: { logisticsJobId: 7, recipientName: 'Buyer' },
      timestamp: '2026-12-01T09:00:00Z',
      error: null,
    });

    await Promise.resolve();
    http.expectOne(`${API_BASE}/admin/drivers`).flush(
      { success: false, message: 'Driver list unavailable', data: null, timestamp: '', error: null },
      { status: 500, statusText: 'Server Error' },
    );
    await Promise.resolve();
    http.expectOne(`${API_BASE}/logistics/jobs/7`).flush(
      { success: false, message: 'Job reload unavailable', data: null, timestamp: '', error: null },
      { status: 500, statusText: 'Server Error' },
    );

    await expectAsync(resultPromise).toBeResolvedTo({
      ok: true,
      message: 'Delivery confirmed. The order is now delivered.',
    });
    http.expectNone(
      (request) =>
        request.url === `${API_BASE}/logistics/jobs/7/status` &&
        request.params.get('status') === 'DELIVERED',
    );
  });
});
