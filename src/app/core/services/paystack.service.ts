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

const PAYSTACK_SCRIPT_URL = 'https://js.paystack.co/v1/inline.js';
const PAYSTACK_LOAD_TIMEOUT_MS = 20_000;

function paystackReady(): boolean {
  return typeof PaystackPop !== 'undefined' && !!PaystackPop?.setup;
}

@Injectable({ providedIn: 'root' })
export class PaystackService {
  // Replace with your live Paystack PUBLIC key when deploying
  private readonly PUBLIC_KEY = 'pk_live_3a9b0cab4490107de6b54719ddd59d480f5134fb';

  private loading?: Promise<boolean>;

  /**
   * Loads Paystack's checkout script on demand (it is no longer in index.html, so it doesn't slow down
   * every page view). Safe to call many times. Resolves false if the script can't load, e.g. offline
   * or blocked; a later call tries again.
   */
  load(): Promise<boolean> {
    if (paystackReady()) return Promise.resolve(true);
    if (typeof document === 'undefined') return Promise.resolve(false);
    if (this.loading) return this.loading;

    this.loading = new Promise<boolean>(resolve => {
      const script = document.createElement('script');
      script.src = PAYSTACK_SCRIPT_URL;
      script.async = true;
      const finish = (ok: boolean) => {
        window.clearTimeout(timer);
        script.onload = script.onerror = null;
        if (!ok) {
          script.remove();
          this.loading = undefined; // allow a retry
        }
        resolve(ok);
      };
      const timer = window.setTimeout(() => finish(paystackReady()), PAYSTACK_LOAD_TIMEOUT_MS);
      script.onload = () => finish(paystackReady());
      script.onerror = () => finish(false);
      document.head.appendChild(script);
    });
    return this.loading;
  }

  /**
   * Opens the Paystack checkout. If the script isn't loaded yet it is loaded first, and onUnavailable
   * runs if that fails. Returns false only when checkout can't be attempted at all (no browser).
   */
  pay(config: PaystackConfig): boolean {
    if (paystackReady()) {
      this.open(config);
      return true;
    }
    if (typeof document === 'undefined') {
      config.onUnavailable?.();
      return false;
    }
    void this.load().then(ok => (ok ? this.open(config) : config.onUnavailable?.()));
    return true;
  }

  private open(config: PaystackConfig): void {
    if (!PaystackPop?.setup) {
      config.onUnavailable?.();
      return;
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
  }

  generateRef(prefix = 'MS'): string {
    return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
  }
}
