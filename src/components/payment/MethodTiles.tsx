import { type Wallet } from './WalletPay';

// The checkouts' payment-method picker: plain logos, no backgrounds.
//   Bank Transfer · Apple Pay · G Pay
//   American Express · Mastercard · Discover
//   Visa · JCB · Diners Club · UnionPay
// Each row is spread across the middle 62.5% of the card (full width on a phone).
// Bank Transfer picks ACH, a wallet picks that wallet (its own pay button
// replaces the page's Pay button), and a card brand opens the card field.
// The card brands all do the same thing; they show what's accepted.

type Tile = { key: 'bank'; kind: 'ach' } | { key: Wallet; kind: 'wallet' } | { key: string; kind: 'card' };

const ROWS: Tile[][] = [
  [
    { key: 'bank', kind: 'ach' },
    { key: 'applepay', kind: 'wallet' },
    { key: 'gpay', kind: 'wallet' },
  ],
  [
    { key: 'amex', kind: 'card' },
    { key: 'mastercard', kind: 'card' },
    { key: 'discover', kind: 'card' },
  ],
  [
    { key: 'visa', kind: 'card' },
    { key: 'jcb', kind: 'card' },
    { key: 'dinersclub', kind: 'card' },
    { key: 'unionpay', kind: 'card' },
  ],
];

const LABELS: Record<string, string> = {
  bank: 'Bank Transfer',
  applepay: 'Apple Pay',
  gpay: 'Google Pay',
  amex: 'American Express',
  visa: 'Visa',
  mastercard: 'Mastercard',
  discover: 'Discover',
  jcb: 'JCB',
  dinersclub: 'Diners Club',
  unionpay: 'UnionPay',
};

interface MethodTilesProps {
  /** '' (nothing picked), 'card', 'ach', a wallet, or a saved method's id. */
  selection: string;
  /** The card brand picked, when selection is 'card'. */
  selectedBrand: string;
  /** 'ach', a wallet, or 'card' with the brand clicked. */
  onSelect: (selection: 'ach' | 'card' | Wallet, brand?: string) => void;
  /** Wallets this browser can't use: their tiles aren't shown. */
  unavailable?: Wallet[];
  disabled?: boolean;
}

const MethodTiles = ({ selection, selectedBrand, onSelect, unavailable = [], disabled }: MethodTilesProps) => (
  // At least 300px, so the widest row (Amex · Mastercard · Discover) still fits.
  <div className="space-y-5 mx-auto w-full sm:w-[62.5%] sm:min-w-[300px]">
    {ROWS.map((row, ri) => (
      // The 12px minimum gap keeps Amex · Mastercard · Discover on one line on a 375px phone.
      <div key={ri} className="flex items-center justify-between gap-x-3">
        {row
          .filter((tile) => !(tile.kind === 'wallet' && unavailable.includes(tile.key)))
          .map((tile) => {
            const active =
              tile.kind === 'card' ? selection === 'card' && selectedBrand === tile.key
              : tile.kind === 'ach' ? selection === 'ach'
              : selection === tile.key;
            return (
              <button
                key={tile.key}
                type="button"
                disabled={disabled}
                onClick={() =>
                  tile.kind === 'card' ? onSelect('card', tile.key) : onSelect(tile.kind === 'ach' ? 'ach' : tile.key)
                }
                className={`flex items-center gap-2 transition-opacity ${
                  selection === '' || active ? 'opacity-100' : 'opacity-40 hover:opacity-100'
                }`}
                title={LABELS[tile.key]}
                aria-label={LABELS[tile.key]}
                aria-pressed={active}
              >
                {tile.kind === 'ach' ? (
                  <>
                    <svg className="h-6 w-auto flex-shrink-0 text-gray-900" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 21h18M4 10h16M5 10V7l7-4 7 4v3M6 10v8m4-8v8m4-8v8m4-8v8" />
                    </svg>
                    <span className="text-gray-900 text-base font-medium whitespace-nowrap">Bank Transfer</span>
                  </>
                ) : (
                  <img src={`/assets/icons/payment/${tile.key}.png`} alt="" className="h-6 w-auto object-contain" />
                )}
              </button>
            );
          })}
      </div>
    ))}
  </div>
);

export default MethodTiles;
