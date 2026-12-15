import { TestBed } from '@angular/core/testing';
import { ContactView } from './contact-view';

describe('ContactView', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [ContactView] }).compileComponents();
  });

  it('should create', () => {
    const fixture = TestBed.createComponent(ContactView);
    expect(fixture.componentInstance).toBeTruthy();
  });
});
