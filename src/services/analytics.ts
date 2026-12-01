import { Analytics, Tracking } from 'appwrite';
import { client } from './appwrite';

// Appwrite Analytics property for the website (Appwrite console → Analytics →
// "Next Star Soccer"). Not a secret: it ships in the bundle like the project ID.
const PROPERTY_ID = 'nss-web';

// Count only visitors on the live site, not localhost, Vercel previews or the
// appwrite.network preview. The property also only accepts these two origins.
const PRODUCTION_HOSTS = ['www.nextstarsoccer.com', 'nextstarsoccer.com'];

let tracking: Tracking | null = null;

// Pageviews (including React Router navigations), outbound links, scroll depth
// and engagement time. No cookies or browser storage; skipped under Do Not Track.
//
// This runs on whichever host serves the domain (Vercel now, Appwrite Sites
// after the switch), so leave the site's own "Web analytics" toggle off in
// Appwrite: it would add a second tracker and count every visit twice.
export function startAnalytics(): void {
  if (tracking || !PRODUCTION_HOSTS.includes(window.location.hostname)) return;
  tracking = new Tracking(new Analytics(client), PROPERTY_ID);
  tracking.start();
}
