import { Injectable } from '@angular/core';

/** Paystack InlineJS v2 (used by the book checkout). */
interface PaystackPopV2 {
  resumeTransaction(
    accessCode: string,
    callbacks: {
      onSuccess?: (transaction: { reference?: string }) => void;
      onCancel?: () => void;
      onError?: (error: unknown) => void;
    },
  ): void;
}

/** Paystack InlineJS v1 (only the older pipeline checkout uses it). */
interface PaystackPopV1 {
  setup: (options: Record<string, unknown>) => { openIframe: () => void };
}

declare const PaystackPop: (PaystackPopV1 & (new () => PaystackPopV2)) | undefined;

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

export interface ResumeCallbacks {
  onSuccess: (reference: string) => void;
  onCancel: () => void;
  onUnavailable: () => void;
}

const PAYSTACK_V2_URL = 'https://js.paystack.co/v2/inline.js';
const PAYSTACK_V1_URL = 'https://js.paystack.co/v1/inline.js';
const PAYSTACK_LOAD_TIMEOUT_MS = 20_000;

@Injectable({ providedIn: 'root' })
export class PaystackService {
  /**
   * Public key for the older v1 checkout only (pipeline). The book checkout needs no key in the browser:
   * the server initialises the transaction (and decides the amount) and hands back an access code.
   */
  private readonly PUBLIC_KEY = 'pk_live_3a9b0cab4490107de6b54719ddd59d480f5134fb';

  private readonly loading = new Map<string, Promise<boolean>>();

  /**
   * Loads Paystack's checkout script on demand, so it doesn't slow down every page view. Safe to call many
   * times. Resolves false if the script can't load (offline or blocked); a later call tries again.
   */
  load(url: string = PAYSTACK_V2_URL): Promise<boolean> {
    const ready = () => (url === PAYSTACK_V2_URL ? this.v2Ready() : this.v1Ready());
    if (ready()) return Promise.resolve(true);
    if (typeof document === 'undefined') return Promise.resolve(false);
    const existing = this.loading.get(url);
    if (existing) return existing;

    const promise = new Promise<boolean>(resolve => {
      const script = document.createElement('script');
      script.src = url;
      script.async = true;
      const finish = (ok: boolean) => {
        window.clearTimeout(timer);
        script.onload = script.onerror = null;
        if (!ok) {
          script.remove();
          this.loading.delete(url); // allow a retry
        }
        resolve(ok);
      };
      const timer = window.setTimeout(() => finish(ready()), PAYSTACK_LOAD_TIMEOUT_MS);
      script.onload = () => finish(ready());
      script.onerror = () => finish(false);
      document.head.appendChild(script);
    });
    this.loading.set(url, promise);
    return promise;
  }

  /** Opens Paystack's checkout for a transaction the server has already initialised. */
  async resume(accessCode: string, callbacks: ResumeCallbacks): Promise<void> {
    if (!(await this.load(PAYSTACK_V2_URL)) || typeof PaystackPop === 'undefined') {
      callbacks.onUnavailable();
      return;
    }
    let settled = false;
    const once = (fn: () => void) => () => {
      if (settled) return;
      settled = true;
      fn();
    };
    try {
      new PaystackPop().resumeTransaction(accessCode, {
        onSuccess: transaction => once(() => callbacks.onSuccess(transaction?.reference ?? ''))(),
        onCancel: once(callbacks.onCancel),
        onError: once(callbacks.onUnavailable),
      });
    } catch {
      once(callbacks.onUnavailable)();
    }
  }

  /**
   * Older v1 checkout where the browser sets the amount. Not used by the book: kept for the pipeline
   * page only. Do not use it for new payments.
   */
  pay(config: PaystackConfig): boolean {
    if (typeof document === 'undefined') {
      config.onUnavailable?.();
      return false;
    }
    void this.load(PAYSTACK_V1_URL).then(ok => (ok ? this.openV1(config) : config.onUnavailable?.()));
    return true;
  }

  generateRef(prefix = 'MS'): string {
    return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
  }

  private v2Ready(): boolean {
    return typeof PaystackPop === 'function' && typeof (PaystackPop as unknown as { prototype?: PaystackPopV2 }).prototype?.resumeTransaction === 'function';
  }

  private v1Ready(): boolean {
    return typeof PaystackPop !== 'undefined' && !!PaystackPop?.setup;
  }

  private openV1(config: PaystackConfig): void {
    if (!this.v1Ready()) {
      config.onUnavailable?.();
      return;
    }
    const handler = PaystackPop!.setup({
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
      callback: (response: { reference: string }) => config.onSuccess(response),
      onClose: () => config.onCancel(),
    });
    handler.openIframe();
  }
}
