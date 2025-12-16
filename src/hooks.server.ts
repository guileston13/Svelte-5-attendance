/**
 * Server Hooks
 * 
 * SvelteKit server hooks for request handling, authentication,
 * CORS, and host validation.
 */

import { error, type Handle } from '@sveltejs/kit';
import { getSessionFromCookies } from '$lib/server/auth';

// ============================================================================
// HOST VALIDATION
// ============================================================================

/**
 * Allowed hostnames for accessing the application
 * 
 * This restricts access to known devices on the local network.
 * Add new hostnames/IPs as needed.
 */
const ALLOWED_HOSTS = [
	'localhost',
	'127.0.0.1',
	// Add your allowed hosts here
	'DESKTOP-R98PM6A.local',
	'raspberrypi.local',
	// Local network IPs (update as needed)
	'172.27.44.17',
	'172.27.44.73',
	'172.27.44.213',
	'10.136.35.91',
	'192.168.100.15',
	'192.168.56.1',
	'192.168.1.50',
	'192.168.1.49',
	'10.144.18.235'
];

/**
 * Check if the request host is allowed
 * 
 * @param clientHost - Host from request headers
 * @returns Whether the host is allowed
 */
function isHostAllowed(clientHost: string): boolean {
	return ALLOWED_HOSTS.some(allowed =>
		clientHost.toLowerCase().includes(allowed.toLowerCase())
	);
}

// ============================================================================
// CORS HEADERS
// ============================================================================

/**
 * CORS headers for cross-origin requests
 */
const CORS_HEADERS = {
	'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, PATCH, OPTIONS',
	'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With',
	'Access-Control-Allow-Credentials': 'true'
};

// ============================================================================
// MAIN HANDLE HOOK
// ============================================================================

/**
 * Main request handler hook
 * 
 * Responsibilities:
 * 1. Validate request host
 * 2. Handle CORS preflight requests
 * 3. Parse session from cookies
 * 4. Add CORS headers to responses
 */
export const handle: Handle = async ({ event, resolve }) => {
	// Get hostname from headers
	const forwardedHost = event.request.headers.get('x-forwarded-host');
	const hostHeader = event.request.headers.get('host');
	const clientHost = forwardedHost || hostHeader || 'unknown';

	// Validate host (skip in development)
	const isDev = import.meta.env.DEV;
	if (!isDev && !isHostAllowed(clientHost)) {
		console.warn(`🚫 Access denied for host: ${clientHost}`);
		throw error(403, 'Access denied. This system is restricted to authorized devices only.');
	}

	// Handle CORS preflight (OPTIONS) requests
	if (event.request.method === 'OPTIONS') {
		const origin = event.request.headers.get('origin') || '*';
		return new Response(null, {
			headers: {
				...CORS_HEADERS,
				'Access-Control-Allow-Origin': origin
			}
		});
	}

	// Parse session from cookies and add to locals
	const cookies = event.request.headers.get('cookie');
	const session = getSessionFromCookies(cookies);
	event.locals.session = session;

	// Process the request
	const response = await resolve(event);

	// Add CORS headers to response
	const origin = event.request.headers.get('origin');
	if (origin) {
		response.headers.set('Access-Control-Allow-Origin', origin);
		response.headers.set('Access-Control-Allow-Credentials', 'true');
	}

	return response;
};

// ============================================================================
// ERROR HANDLER (optional)
// ============================================================================

/**
 * Handle unexpected errors
 * 
 * Note: In SvelteKit 2.x, handleError signature changed.
 * Uncomment and adjust if needed.
 */
// export const handleError: HandleServerError = ({ error, event }) => {
// 	console.error('Server error:', error);
// 	
// 	return {
// 		message: 'An unexpected error occurred',
// 		code: 'INTERNAL_ERROR'
// 	};
// };
