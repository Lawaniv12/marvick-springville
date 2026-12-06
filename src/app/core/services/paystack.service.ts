import { Injectable } from '@angular/core';

declare const PaystackPop: {
  setup: (options: Record<string, unknown>) => { openIframe: () => void };
} | undefined;

export interface PaystackConfig {
  email: string;
  amount: number; // in kobo
  name: string;
  phone?: string;
  ref: string;
  metadata?: Record<string, unknown>;
  /** Paystack subaccount (e.g. an affiliate) that shares in this payment. */
  subaccount?: string;
  /** Amount in kobo that stays with the main account when splitting with a subaccount. */
  transactionCharge?: number;
  onSuccess: (response: { reference: string }) => void;
  onCancel: () => void;
  onUnavailable?: () => void;
}

@Injectable({ providedIn: 'root' })
export class PaystackService {
  // Replace with your live Paystack PUBLIC key when deploying
  private readonly PUBLIC_KEY = 'pk_live_3a9b0cab4490107de6b54719ddd59d480f5134fb';

  pay(config: PaystackConfig): boolean {
    if (typeof PaystackPop === 'undefined' || !PaystackPop?.setup) {
      config.onUnavailable?.();
      return false;
    }

    const handler = PaystackPop.setup({
      key: this.PUBLIC_KEY,
      email: config.email || `${config.phone}@marvicspringville.com`,
      amount: config.amount,
      currency: 'NGN',
      ref: config.ref,
      ...(config.subaccount
        ? {
            subaccount: config.subaccount,
            bearer: 'account',
            ...(config.transactionCharge != null ? { transaction_charge: config.transactionCharge } : {}),
          }
        : {}),
      metadata: {
        custom_fields: [
          { display_name: 'Customer Name', variable_name: 'customer_name', value: config.name },
          { display_name: 'Phone', variable_name: 'phone', value: config.phone ?? '' },
          ...(config.metadata
            ? Object.entries(config.metadata).map(([k, v]) => ({
                display_name: k,
                variable_name: k.toLowerCase().replace(/ /g, '_'),
                value: String(v),
              }))
            : []),
        ],
      },
      callback: (response: { reference: string }) => {
        config.onSuccess(response);
      },
      onClose: () => {
        config.onCancel();
      },
    });
    handler.openIframe();
    return true;
  }

  generateRef(prefix = 'MS'): string {
    return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
  }
}
