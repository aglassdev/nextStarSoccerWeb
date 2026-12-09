import { useState } from 'react';
import { Elements, ExpressCheckoutElement, useElements, useStripe } from '@stripe/react-stripe-js';
import type { StripeExpressCheckoutElementConfirmEvent } from '@stripe/stripe-js';
import { getStripe } from '../../services/payment/stripeClient';

// Apple Pay and Google Pay buttons for the website's checkouts (Stripe's
// Express Checkout Element). Apple Pay is set to "always", so it also shows in
// Chrome, Edge and Firefox on a computer, where it puts up a code to scan with
// an iPhone.
//
// The wallet only hands back a card PaymentMethod. The page charges it the
// same way as a saved card (its own PaymentIntent, then confirmCardPayment), so
// prices, fees, coupons and what happens after payment don't change.
// Wallet domains are registered in Stripe (Settings → Payment method domains),
// currently www.nextstarsoccer.com.

interface WalletPayProps {
  /** The total in cents, shown in the Apple Pay / Google Pay sheet. */
  amount: number;
  /** The order isn't ready to pay yet: the buttons show but can't be pressed. */
  disabled?: boolean;
  /**
   * Charge this wallet PaymentMethod. Resolve true when paid. Resolve false
   * when it failed (the page shows why); the wallet sheet then shows a failure.
   */
  onPaymentMethod: (paymentMethodId: string) => Promise<boolean>;
}

const WalletButtons = ({ disabled, onPaymentMethod }: Omit<WalletPayProps, 'amount'>) => {
  const stripe = useStripe();
  const elements = useElements();
  const [available, setAvailable] = useState(false);

  const onConfirm = async (event: StripeExpressCheckoutElementConfirmEvent) => {
    if (!stripe || !elements || disabled) {
      event.paymentFailed({ reason: 'fail' });
      return;
    }
    const { error: submitError } = await elements.submit();
    if (submitError) {
      event.paymentFailed({ reason: 'fail' });
      return;
    }
    const { error, paymentMethod } = await stripe.createPaymentMethod({ elements });
    if (error || !paymentMethod) {
      event.paymentFailed({ reason: 'fail' });
      return;
    }
    if (!(await onPaymentMethod(paymentMethod.id))) event.paymentFailed({ reason: 'fail' });
  };

  // The element draws nothing when no wallet can show; the divider waits for it.
  return (
    <div>
      <div className="relative">
        <div className={disabled ? 'opacity-40' : ''}>
          <ExpressCheckoutElement
            options={{
              paymentMethods: {
                applePay: 'always',
                googlePay: 'always',
                link: 'never',
                amazonPay: 'never',
                paypal: 'never',
                klarna: 'never',
              },
              buttonType: { applePay: 'plain', googlePay: 'plain' },
              buttonTheme: { applePay: 'black', googlePay: 'black' },
              buttonHeight: 48,
              // Not overflow: 'never': with maxRows 1, Stripe never finishes
              // loading the element and no button shows (checked on the live site).
              layout: { maxColumns: 2, maxRows: 1 },
            }}
            onReady={({ availablePaymentMethods }) => setAvailable(!!availablePaymentMethods)}
            onConfirm={onConfirm}
          />
        </div>
        {/* The buttons are in Stripe's iframe, so this cover is what stops a press. */}
        {disabled && available && <div className="absolute inset-0 cursor-not-allowed" aria-hidden="true" />}
      </div>
      {available && (
        <div className="flex items-center gap-3 mt-4" aria-hidden="true">
          <span className="h-px flex-1 bg-black/10" />
          <span className="text-gray-500 text-xs">or pay with card or bank</span>
          <span className="h-px flex-1 bg-black/10" />
        </div>
      )}
    </div>
  );
};

const WalletPay = ({ amount, disabled, onPaymentMethod }: WalletPayProps) => (
  // Its own Elements group: the wallet needs the amount up front, while the
  // page's card field is confirmed against a PaymentIntent made at pay time.
  // Stripe needs a positive amount even before the order is priced.
  <Elements
    stripe={getStripe()}
    options={{
      mode: 'payment',
      amount: amount > 0 ? amount : 100,
      currency: 'usd',
      paymentMethodCreation: 'manual',
      paymentMethodTypes: ['card'],
      appearance: { variables: { borderRadius: '12px' } },
    }}
  >
    <WalletButtons disabled={disabled || amount <= 0} onPaymentMethod={onPaymentMethod} />
  </Elements>
);

export default WalletPay;
