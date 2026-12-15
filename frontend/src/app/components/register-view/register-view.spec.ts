import { TestBed } from '@angular/core/testing';
import { RegisterView } from './register-view';

describe('RegisterView', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [RegisterView] }).compileComponents();
  });

  it('should create', () => {
    const fixture = TestBed.createComponent(RegisterView);
    expect(fixture.componentInstance).toBeTruthy();
  });
});
