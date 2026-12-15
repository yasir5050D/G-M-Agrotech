import { TestBed } from '@angular/core/testing';
import { HomeView } from './home-view';

describe('HomeView', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [HomeView] }).compileComponents();
  });

  it('should create', () => {
    const fixture = TestBed.createComponent(HomeView);
    expect(fixture.componentInstance).toBeTruthy();
  });
});
