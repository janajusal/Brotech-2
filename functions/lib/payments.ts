export interface PaymentPreparationInput {
  orderNumber: string;
  amountInr: number;
  customerEmail: string;
  customerName: string;
}

export interface PaymentPreparationResult {
  providerKey: string;
  paymentMode: string;
  paymentStatus: string;
  paymentIntentRef: string;
  clientInstructions: string;
}

/**
 * Extensible payment provider interface.
 * Payment gateways (e.g., Razorpay, Cashfree, Stripe) remain intentionally
 * unintegrated in this phase; orders are confirmed directly via DeferredCheckoutAdapter.
 */
export interface PaymentProviderAdapter {
  readonly key: string;
  prepareOrder(input: PaymentPreparationInput): Promise<PaymentPreparationResult>;
}

export class DeferredCheckoutAdapter implements PaymentProviderAdapter {
  readonly key = 'deferred_offline';

  async prepareOrder(input: PaymentPreparationInput): Promise<PaymentPreparationResult> {
    return {
      providerKey: this.key,
      paymentMode: 'deferred_offline',
      paymentStatus: 'pending_integration',
      paymentIntentRef: `DEF-${input.orderNumber}`,
      clientInstructions:
        'Order recorded without online payment collection. Payment gateway integration is scheduled for a future release; our BRO TECH Jaleswar desk will confirm dispatch and settlement options.',
    };
  }
}

export function getActivePaymentAdapter(): PaymentProviderAdapter {
  return new DeferredCheckoutAdapter();
}
