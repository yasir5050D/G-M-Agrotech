import { TestBed } from '@angular/core/testing';
import { OrchardMapView } from './orchard-map-view';

describe('OrchardMapView', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [OrchardMapView] }).compileComponents();
  });

  it('should create', () => {
    const fixture = TestBed.createComponent(OrchardMapView);
    expect(fixture.componentInstance).toBeTruthy();
  });
});
