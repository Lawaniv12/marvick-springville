import { Injectable } from '@angular/core';
import { Subject } from 'rxjs';

/**
 * Lets components outside the book page (e.g. the header's "Get the book" button) open the book page's
 * existing checkout. The book page (GatewayComponent) listens and runs its own openCheckout(), so the
 * payment flow itself lives in one place.
 */
@Injectable({ providedIn: 'root' })
export class BookCheckoutService {
  private readonly requests = new Subject<void>();
  readonly openRequests$ = this.requests.asObservable();

  open(): void {
    this.requests.next();
  }
}
