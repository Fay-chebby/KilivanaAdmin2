import { ComponentFixture, TestBed } from '@angular/core/testing';

import { OrderPipeline } from './order-pipeline';

describe('OrderPipeline', () => {
  let component: OrderPipeline;
  let fixture: ComponentFixture<OrderPipeline>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [OrderPipeline]
    })
    .compileComponents();

    fixture = TestBed.createComponent(OrderPipeline);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('status', 'CONFIRMED');
    fixture.componentRef.setInput('deliveryStatus', 'ACCEPTED');
    fixture.componentRef.setInput('driverAssigned', true);
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should show the requested delivery stages in order', () => {
    const labels = Array.from(
      fixture.nativeElement.querySelectorAll('.step-label'),
      (element: HTMLElement) => element.textContent?.trim(),
    );

    expect(labels).toEqual([
      'PLACED',
      'ACCEPTED',
      'PICKED UP',
      'IN TRANSIT',
      'DELIVERED',
      'COMPLETE',
    ]);
  });

  it('should emit PICKED_UP when the pickup stage is selected', () => {
    const emitted: string[] = [];
    component.statusChange.subscribe((status) => emitted.push(status));

    const pickupStep = Array.from(
      fixture.nativeElement.querySelectorAll('button.pipeline-step'),
    ).find((button: HTMLButtonElement) => button.textContent?.includes('PICKED UP'));

    expect(pickupStep?.disabled).toBeFalse();
    pickupStep?.click();

    expect(emitted).toEqual(['PICKED_UP']);
  });

  it('should not allow delivery completion from an order status update', () => {
    fixture.componentRef.setInput('deliveryStatus', 'IN_TRANSIT');
    fixture.detectChanges();

    const deliveredStep = Array.from(
      fixture.nativeElement.querySelectorAll('button.pipeline-step'),
    ).find((button: HTMLButtonElement) => button.textContent?.includes('DELIVERED'));

    expect(deliveredStep?.disabled).toBeTrue();
  });

  it('should check the final stage when the order is completed', () => {
    fixture.componentRef.setInput('status', 'COMPLETED');
    fixture.componentRef.setInput('deliveryStatus', 'DELIVERED');
    fixture.detectChanges();

    const finalStep = fixture.nativeElement.querySelector(
      'button.pipeline-step:last-of-type',
    ) as HTMLButtonElement;

    expect(finalStep.classList).toContain('completed');
    expect(finalStep.classList).toContain('current');
    expect(finalStep.querySelector('.check')).not.toBeNull();
  });
});
