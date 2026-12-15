import { TestBed } from '@angular/core/testing';
import { PortalView } from './portal-view';

describe('PortalView', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [PortalView] }).compileComponents();
  });

  it('should create', () => {
    const fixture = TestBed.createComponent(PortalView);
    expect(fixture.componentInstance).toBeTruthy();
  });
});
