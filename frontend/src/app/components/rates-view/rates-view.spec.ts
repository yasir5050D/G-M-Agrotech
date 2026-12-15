import { TestBed } from '@angular/core/testing';
import { RatesView } from './rates-view';

describe('RatesView', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [RatesView] }).compileComponents();
  });

  it('should create', () => {
    const fixture = TestBed.createComponent(RatesView);
    expect(fixture.componentInstance).toBeTruthy();
  });
});
