import { TestBed } from '@angular/core/testing';
import { DriverView } from './driver-view';

describe('DriverView', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [DriverView] }).compileComponents();
  });

  it('should create', () => {
    const fixture = TestBed.createComponent(DriverView);
    expect(fixture.componentInstance).toBeTruthy();
  });
});
