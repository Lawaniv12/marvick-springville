import { Directive, ElementRef, Input, OnDestroy, OnInit } from '@angular/core';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

@Directive({
  selector: '[appReveal]',
  standalone: true,
})
export class RevealOnScrollDirective implements OnInit, OnDestroy {
  @Input() revealDelay = 0;

  private animation?: gsap.Context;
  private readonly reducedMotion = typeof window !== 'undefined'
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : undefined;

  constructor(private readonly element: ElementRef<HTMLElement>) {}

  ngOnInit() {
    if (this.reducedMotion?.matches || typeof window === 'undefined') return;

    const node = this.element.nativeElement;
    gsap.registerPlugin(ScrollTrigger);
    this.animation = gsap.context(() => {
      gsap.fromTo(node, {
        autoAlpha: 0,
        y: 22,
      }, {
        autoAlpha: 1,
        y: 0,
        duration: 0.72,
        delay: Math.max(0, this.revealDelay) / 1000,
        ease: 'power2.out',
        scrollTrigger: {
          trigger: node,
          start: 'top 88%',
          once: true,
        },
      });
    }, node);
  }

  ngOnDestroy() {
    this.animation?.revert();
  }
}
