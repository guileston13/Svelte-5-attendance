/**
 * Root Layout Server Load
 * 
 * Provides session data to all pages via the layout.
 * Handles session validation and expiration.
 */

import type { LayoutServerLoad } from './$types';
import { getSessionFromCookies, isAuthenticated, parseSessionToken } from '$lib/server/auth';
import type { UserSession } from '$lib/types';

// Session expiration time (24 hours in milliseconds)
const SESSION_EXPIRATION_MS = 24 * 60 * 60 * 1000;

/**
 * Layout server load function
 * 
 * Parses and validates the session from cookies.
 * Returns null session for unauthenticated users or expired sessions.
 */
export const load: LayoutServerLoad = async ({ request, cookies, url }) => {
	// If on logout page, ensure session is cleared
	if (url.pathname === '/logout') {
		cookies.delete('session', { path: '/' });
		return { session: null };
	}

	// Try to get session from cookie header first
	const cookieHeader = request.headers.get('cookie');
	let session = getSessionFromCookies(cookieHeader);

	// Also try SvelteKit cookies API as fallback
	if (!session) {
		const sessionToken = cookies.get('session');
		if (sessionToken) {
			try {
				const sessionData = parseSessionToken(sessionToken);
				
				// Check if session is expired
				if (sessionData && sessionData.timestamp) {
					const sessionAge = Date.now() - sessionData.timestamp;
					if (sessionAge <= SESSION_EXPIRATION_MS) {
						session = sessionData;
					} else {
						// Session expired, clear it
						cookies.delete('session', { path: '/' });
					}
				}
			} catch {
				// Invalid session token, clear it
				cookies.delete('session', { path: '/' });
			}
		}
	}

	// Validate session is authenticated
	const authenticated = session && isAuthenticated(session);

	return {
		session: authenticated ? session : null
	};
};
