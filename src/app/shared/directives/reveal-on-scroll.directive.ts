import { Directive, ElementRef, Input, OnDestroy, OnInit } from '@angular/core';

@Directive({
  selector: '[appReveal]',
  standalone: true,
})
export class RevealOnScrollDirective implements OnInit, OnDestroy {
  @Input() revealDelay = 0;

  private observer?: IntersectionObserver;
  private readonly reducedMotion = typeof window !== 'undefined'
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : undefined;

  constructor(private readonly element: ElementRef<HTMLElement>) {}

  ngOnInit(): void {
    const node = this.element.nativeElement;

    if (
      typeof window === 'undefined'
      || this.reducedMotion?.matches
      || typeof IntersectionObserver === 'undefined'
    ) {
      node.classList.add('ms-reveal--visible');
      return;
    }

    const delayMs = Math.max(0, this.revealDelay);
    node.style.setProperty('--reveal-delay', `${delayMs}ms`);
    node.classList.add('ms-reveal');

    // If already well inside the viewport on initial paint, reveal immediately.
    const rect = node.getBoundingClientRect();
    if (rect.top < window.innerHeight * 0.92) {
      requestAnimationFrame(() => node.classList.add('ms-reveal--visible'));
      return;
    }

    this.observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            node.classList.add('ms-reveal--visible');
            this.observer?.disconnect();
            this.observer = undefined;
            break;
          }
        }
      },
      {
        rootMargin: '0px 0px -8% 0px',
        threshold: 0.08,
      },
    );

    this.observer.observe(node);
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
  }
}
