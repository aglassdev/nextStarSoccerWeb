// Website accounts: the Account Center, the coach dashboard and buying video
// analysis. Set to `import.meta.env.DEV` to keep them local only.
// With them live, the account pages are still only for coaches and admins
// (services/accountAccess.ts); parents and players have the /user Payment
// Portal and the checkouts.
export const ACCOUNTS_LIVE = true;

/** Where signed-out visitors sign in: the /user screen, for everyone. */
export const SIGN_IN_PATH = '/user';
/** The Account Center's Payment Center (coaches and admins). Parents and players use PORTAL_PATH. */
export const PAYMENTS_PATH = '/account/payments';
