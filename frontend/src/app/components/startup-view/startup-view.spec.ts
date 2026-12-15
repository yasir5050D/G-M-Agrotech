import { TestBed } from '@angular/core/testing';
import { StartupView } from './startup-view';

describe('StartupView', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [StartupView] }).compileComponents();
  });

  it('should create', () => {
    const fixture = TestBed.createComponent(StartupView);
    expect(fixture.componentInstance).toBeTruthy();
  });
});
