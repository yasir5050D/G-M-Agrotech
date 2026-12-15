import { TestBed } from '@angular/core/testing';
import { GrowerBookingsView } from './grower-bookings-view';

describe('GrowerBookingsView', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [GrowerBookingsView] }).compileComponents();
  });

  it('should create', () => {
    const fixture = TestBed.createComponent(GrowerBookingsView);
    expect(fixture.componentInstance).toBeTruthy();
  });
});
