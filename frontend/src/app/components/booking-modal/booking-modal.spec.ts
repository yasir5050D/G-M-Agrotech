import { TestBed } from '@angular/core/testing';
import { BookingModal } from './booking-modal';

describe('BookingModal', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [BookingModal] }).compileComponents();
  });

  it('should create', () => {
    const fixture = TestBed.createComponent(BookingModal);
    expect(fixture.componentInstance).toBeTruthy();
  });
});
