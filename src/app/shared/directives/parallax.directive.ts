import { Directive, ElementRef, HostListener, OnDestroy } from '@angular/core';
import { gsap } from 'gsap';

@Directive({
  selector: '[appParallax]',
  standalone: true,
})
export class ParallaxDirective implements OnDestroy {
  private readonly reducedMotion = typeof window !== 'undefined'
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : undefined;
  private animation?: gsap.Context;
  private move?: (x: number, y: number) => void;
  private reset?: () => void;

  constructor(private readonly element: ElementRef<HTMLElement>) {
    if (this.reducedMotion?.matches || typeof window === 'undefined') return;

    const target = this.element.nativeElement.querySelector<HTMLElement>(
      '.gateway-hero__art, .brand-hero__art',
    );
    if (!target) return;

    this.animation = gsap.context(() => {
      const moveX = gsap.quickTo(target, 'x', { duration: 0.7, ease: 'power3.out' });
      const moveY = gsap.quickTo(target, 'y', { duration: 0.7, ease: 'power3.out' });
      this.move = (x, y) => {
        moveX(x);
        moveY(y);
      };
      this.reset = () => {
        moveX(0);
        moveY(0);
      };
    }, target);
  }

  @HostListener('pointermove', ['$event'])
  onPointerMove(event: PointerEvent) {
    if (this.reducedMotion?.matches || event.pointerType === 'touch' || !this.move) return;
    const rect = this.element.nativeElement.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
    const y = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
    this.move(x * 7, y * 5);
  }

  @HostListener('pointerleave')
  onPointerLeave() {
    this.reset?.();
  }

  ngOnDestroy() {
    this.animation?.revert();
  }
}
