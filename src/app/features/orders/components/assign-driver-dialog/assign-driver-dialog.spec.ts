import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { of } from 'rxjs';

import { AssignDriverDialog } from './assign-driver-dialog';
import { DriverService } from '../../../drivers/services/driver.service';
import { Order } from '../../models/order.model';

describe('AssignDriverDialog', () => {
  let component: AssignDriverDialog;
  let fixture: ComponentFixture<AssignDriverDialog>;
  const driverServiceStub = {
    drivers: signal([]),
    loadDrivers: () =>
      of({ success: true, message: 'Drivers loaded', data: [], timestamp: '', error: null }),
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AssignDriverDialog],
      providers: [{ provide: DriverService, useValue: driverServiceStub }],
    })
    .compileComponents();

    fixture = TestBed.createComponent(AssignDriverDialog);
    component = fixture.componentInstance;
    const order: Order = {
      id: 100,
      code: 'ORD-100',
      buyerId: 2,
      status: 'PLACED',
      subtotal: 100,
      deliveryFee: 10,
      total: 110,
      paymentStatus: 'PAID',
      items: [],
    };
    fixture.componentRef.setInput('order', order);
    fixture.componentRef.setInput('jobs', [
      { id: 7, orderId: 100, status: 'PENDING_ASSIGNMENT' },
    ]);
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
