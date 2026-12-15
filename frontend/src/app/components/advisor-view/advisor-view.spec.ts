import { TestBed } from '@angular/core/testing';
import { AdvisorView } from './advisor-view';

describe('AdvisorView', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [AdvisorView] }).compileComponents();
  });

  it('should create', () => {
    const fixture = TestBed.createComponent(AdvisorView);
    expect(fixture.componentInstance).toBeTruthy();
  });
});
