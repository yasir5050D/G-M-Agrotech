import { TestBed } from '@angular/core/testing';
import { DispatchView } from './dispatch-view';

describe('DispatchView', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [DispatchView] }).compileComponents();
  });

  it('should create', () => {
    const fixture = TestBed.createComponent(DispatchView);
    expect(fixture.componentInstance).toBeTruthy();
  });
});
