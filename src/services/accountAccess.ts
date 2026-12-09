import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { isAdminUser } from '../constants/staffRoles';
import { homePathFor, resolveAccount, type AccountInfo } from './accountProfile';
import type { User } from '../types';

// Who gets the website's account pages. Coaches and admins keep all of them
// (the Account Center, the coach dashboard, the account menu in the site
// navigation). Parents and players get only the Payment Portal at
// /user/payments, signed in on the /user screen, plus the checkouts; every
// other account page sends them to the Payment Portal.

/** The Payment Portal: the one account page parents and players have. */
export const PORTAL_PATH = '/user/payments';

export const hasAccountPages = (user: User | null, info: AccountInfo | null) =>
  isAdminUser(user) || !!info?.isAdmin || !!info?.isCoach;

// One lookup per signed-in user, shared by every page.
const cache = new Map<string, Promise<AccountInfo>>();
export const accountInfoFor = (user: User) => {
  if (!cache.has(user.$id)) {
    cache.set(
      user.$id,
      resolveAccount(user.$id, user.labels).catch((e) => {
        cache.delete(user.$id);
        throw e;
      }),
    );
  }
  return cache.get(user.$id)!;
};

/** Where someone lands after signing in, when no page sent them to sign in. */
export async function landingPathFor(user: User): Promise<string> {
  if (isAdminUser(user)) return '/account';
  try {
    const info = await accountInfoFor(user);
    return hasAccountPages(user, info) ? homePathFor(info) : PORTAL_PATH;
  } catch {
    return PORTAL_PATH;
  }
}

/**
 * 'full': account pages (coaches, admins). 'payments': only the Payment Portal
 * (parents, players). 'signedOut', or 'loading' while it's being worked out.
 */
export type AccountAccess = 'loading' | 'signedOut' | 'full' | 'payments';

export function useAccountAccess(): AccountAccess {
  const { user, initialized } = useAuth();
  const [coachOrAdmin, setCoachOrAdmin] = useState<{ id: string; full: boolean } | null>(null);
  const admin = isAdminUser(user);

  useEffect(() => {
    if (!user || admin) return;
    let live = true;
    accountInfoFor(user)
      .then((info) => live && setCoachOrAdmin({ id: user.$id, full: hasAccountPages(user, info) }))
      .catch(() => live && setCoachOrAdmin({ id: user.$id, full: false }));
    return () => {
      live = false;
    };
  }, [user, admin]);

  if (!initialized) return 'loading';
  if (!user) return 'signedOut';
  if (admin) return 'full';
  if (!coachOrAdmin || coachOrAdmin.id !== user.$id) return 'loading';
  return coachOrAdmin.full ? 'full' : 'payments';
}
