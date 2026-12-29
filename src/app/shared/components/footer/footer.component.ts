import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { canShow, PAYMENT_METHODS, SITE_CONTACT } from '../../../core/config/book-content';

@Component({
  selector: 'app-footer',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './footer.component.html',
  styleUrls: ['./footer.component.scss'],
})
export class FooterComponent {
  year = new Date().getFullYear();
  readonly contact = SITE_CONTACT;
  readonly paymentMethods = PAYMENT_METHODS;
  /** Hidden in production until a real refund policy URL is set. */
  readonly showRefundLink = canShow(SITE_CONTACT.refundPolicyUrl);
}
