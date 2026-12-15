import { DestroyRef, Directive, ElementRef, PLATFORM_ID, inject, input } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

@Directive({
  selector: '[appCard3d]',
  host: {
    'class': 'card-3d-interactive',
    '(mouseenter)': 'onMouseEnter()',
    '(mousemove)': 'onMouseMove($event)',
    '(mouseleave)': 'onMouseLeave()'
  }
})
export class Card3d {
  private readonly el = inject(ElementRef<HTMLElement>);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly destroyRef = inject(DestroyRef);

  tiltMax = input<number>(7);

  private rafId: number | null = null;
  private prefersReducedMotion = false;

  constructor() {
    if (isPlatformBrowser(this.platformId)) {
      this.prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }

    this.destroyRef.onDestroy(() => {
      if (this.rafId !== null && isPlatformBrowser(this.platformId)) {
        cancelAnimationFrame(this.rafId);
      }
    });
  }

  onMouseEnter(): void {
    if (!isPlatformBrowser(this.platformId) || this.prefersReducedMotion) return;
    this.el.nativeElement.classList.add('is-tilting');
  }

  onMouseMove(event: MouseEvent): void {
    if (!isPlatformBrowser(this.platformId) || this.prefersReducedMotion) return;

    const host = this.el.nativeElement;
    const rect = host.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const px = (event.clientX - rect.left) / rect.width;
    const py = (event.clientY - rect.top) / rect.height;

    const max = this.tiltMax();
    const rotateX = ((0.5 - py) * 2 * max).toFixed(2);
    const rotateY = ((px - 0.5) * 2 * max).toFixed(2);
    const glowX = (px * 100).toFixed(1);
    const glowY = (py * 100).toFixed(1);

    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
    }

    this.rafId = requestAnimationFrame(() => {
      host.style.setProperty('--rx', `${rotateX}deg`);
      host.style.setProperty('--ry', `${rotateY}deg`);
      host.style.setProperty('--gx', `${glowX}%`);
      host.style.setProperty('--gy', `${glowY}%`);
      this.rafId = null;
    });
  }

  onMouseLeave(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    const host = this.el.nativeElement;
    host.classList.remove('is-tilting');
    host.style.setProperty('--rx', '0deg');
    host.style.setProperty('--ry', '0deg');
    host.style.setProperty('--gx', '50%');
    host.style.setProperty('--gy', '0%');
  }
}
