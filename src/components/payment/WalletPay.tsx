import { Elements, ExpressCheckoutElement, useElements, useStripe } from '@stripe/react-stripe-js';
import type { StripeExpressCheckoutElementConfirmEvent } from '@stripe/stripe-js';
import { getStripe } from '../../services/payment/stripeClient';

// Apple Pay and Google Pay for the website's checkouts (Stripe's Express
// Checkout Element). They're picked from the method tiles like a card or Bank
// Transfer; the wallet's own button then takes the place of the Pay button
// (Apple and Google require their button to start a payment). Apple Pay is
// set to "always", so it also works in Chrome, Edge and Firefox on a computer,
// where it shows a code to scan with an iPhone.
//
// Both buttons load hidden as soon as the checkout opens, so the one picked is
// ready at once, and a wallet this browser can't use drops out of the tiles.
//
// The wallet only hands back a card PaymentMethod. The page charges it the
// same way as a saved card (its own PaymentIntent, then confirmCardPayment), so
// prices, fees, coupons and what happens after payment don't change.
// Wallet domains are registered in Stripe (Settings → Payment method domains),
// currently www.nextstarsoccer.com.

export type Wallet = 'applepay' | 'gpay';
export const WALLETS: Wallet[] = ['applepay', 'gpay'];
export const isWallet = (selection: string): selection is Wallet => (WALLETS as string[]).includes(selection);

const STRIPE_NAME = { applepay: 'applePay', gpay: 'googlePay' } as const;

interface WalletButtonProps {
  wallet: Wallet;
  /** Picked in the tiles: the button shows. Otherwise it waits, hidden. */
  active: boolean;
  /** The order isn't ready to pay yet: the button shows but can't be pressed. */
  disabled?: boolean;
  /**
   * Charge this wallet PaymentMethod. Resolve true when paid. Resolve false
   * when it failed (the page shows why); the wallet sheet then shows a failure.
   */
  onPaymentMethod: (paymentMethodId: string) => Promise<boolean>;
  /** This browser can't use the wallet. */
  onUnavailable: (wallet: Wallet) => void;
}

const Button = ({ wallet, active, disabled, onPaymentMethod, onUnavailable }: WalletButtonProps) => {
  const stripe = useStripe();
  const elements = useElements();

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

  return (
    // Hidden with no height rather than unmounted, so it keeps its place loaded.
    <div className={active ? 'relative' : 'h-0 overflow-hidden'} aria-hidden={!active}>
      <div className={disabled ? 'opacity-40' : ''}>
        <ExpressCheckoutElement
          options={{
            paymentMethods: {
              applePay: wallet === 'applepay' ? 'always' : 'never',
              googlePay: wallet === 'gpay' ? 'always' : 'never',
              link: 'never',
              amazonPay: 'never',
              paypal: 'never',
              klarna: 'never',
            },
            buttonType: { applePay: 'plain', googlePay: 'plain' },
            buttonTheme: { applePay: 'black', googlePay: 'black' },
            // The page's Pay button is 56px tall; Stripe allows up to 55.
            buttonHeight: 55,
          }}
          onReady={({ availablePaymentMethods }) => {
            if (!availablePaymentMethods?.[STRIPE_NAME[wallet]]) onUnavailable(wallet);
          }}
          onConfirm={onConfirm}
        />
      </div>
      {/* The button is in Stripe's iframe, so this cover is what stops a press. */}
      {active && disabled && <div className="absolute inset-0 cursor-not-allowed" aria-hidden="true" />}
    </div>
  );
};

interface WalletPayProps {
  /** The current selection from the method tiles. */
  selection: string;
  /** The total in cents, shown in the Apple Pay / Google Pay sheet. */
  amount: number;
  disabled?: boolean;
  onPaymentMethod: (paymentMethodId: string) => Promise<boolean>;
  onUnavailable: (wallet: Wallet) => void;
}

/** The Apple Pay and Google Pay buttons, where the page's Pay button goes. */
const WalletPay = ({ selection, amount, disabled, onPaymentMethod, onUnavailable }: WalletPayProps) => (
  // While no wallet is picked this takes no room, including the gap a page's
  // spacing (space-y) would put above it, so the Pay button sits where it would
  // without it.
  <div className={isWallet(selection) ? '' : '!mt-0'}>
    {WALLETS.map((wallet) => (
      // Each in its own Elements group: one Express Checkout Element per group,
      // and the wallet needs the amount up front, while the page's card field
      // is confirmed against a PaymentIntent made at pay time. Stripe needs a
      // positive amount even before the order is priced.
      <Elements
        key={wallet}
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
        <Button
          wallet={wallet}
          active={selection === wallet}
          disabled={disabled || amount <= 0}
          onPaymentMethod={onPaymentMethod}
          onUnavailable={onUnavailable}
        />
      </Elements>
    ))}
  </div>
);

export default WalletPay;
