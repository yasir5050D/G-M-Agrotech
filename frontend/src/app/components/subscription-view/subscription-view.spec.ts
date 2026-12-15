import { TestBed } from '@angular/core/testing';
import { SubscriptionView } from './subscription-view';

describe('SubscriptionView', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [SubscriptionView] }).compileComponents();
  });

  it('should create', () => {
    const fixture = TestBed.createComponent(SubscriptionView);
    expect(fixture.componentInstance).toBeTruthy();
  });
});
