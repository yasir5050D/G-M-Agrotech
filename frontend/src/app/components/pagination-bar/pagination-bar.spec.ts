import { TestBed } from '@angular/core/testing';
import { PaginationBar } from './pagination-bar';

describe('PaginationBar', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [PaginationBar] }).compileComponents();
  });

  it('should create', () => {
    const fixture = TestBed.createComponent(PaginationBar);
    expect(fixture.componentInstance).toBeTruthy();
  });
});
