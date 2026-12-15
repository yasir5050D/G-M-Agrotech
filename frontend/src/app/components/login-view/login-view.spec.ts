import { TestBed } from '@angular/core/testing';
import { LoginView } from './login-view';

describe('LoginView', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [LoginView] }).compileComponents();
  });

  it('should create', () => {
    const fixture = TestBed.createComponent(LoginView);
    expect(fixture.componentInstance).toBeTruthy();
  });
});
