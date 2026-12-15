import { TestBed } from '@angular/core/testing';
import { AboutView } from './about-view';

describe('AboutView', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [AboutView] }).compileComponents();
  });

  it('should create', () => {
    const fixture = TestBed.createComponent(AboutView);
    expect(fixture.componentInstance).toBeTruthy();
  });
});
