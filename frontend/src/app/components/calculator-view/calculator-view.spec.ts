import { TestBed } from '@angular/core/testing';
import { CalculatorView } from './calculator-view';

describe('CalculatorView', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [CalculatorView] }).compileComponents();
  });

  it('should create', () => {
    const fixture = TestBed.createComponent(CalculatorView);
    expect(fixture.componentInstance).toBeTruthy();
  });
});
