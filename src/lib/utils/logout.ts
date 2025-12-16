/**
 * Logout Utility
 * 
 * Client-side logout handling with proper cleanup.
 */

import { goto, invalidateAll } from '$app/navigation';
import { browser } from '$app/environment';

/**
 * Handle logout process
 * 
 * Clears client-side data (localStorage, sessionStorage),
 * invalidates all cached data, and redirects to the logout endpoint
 * which will clear the server-side session.
 */
export async function handleLogout(): Promise<void> {
	// Only run in browser
	if (!browser) return;

	try {
		// Clear any client-side storage
		localStorage.clear();
		sessionStorage.clear();

		// Invalidate all data to force re-fetch after login
		await invalidateAll();

		// Navigate to logout endpoint which clears server-side session
		await goto('/logout', { replaceState: true });
	} catch (error) {
		console.error('Logout error:', error);

		// Fallback: directly redirect to login
		window.location.href = '/login';
	}
}

/**
 * Handle session expiration
 * 
 * Called when a 401 response is received, indicating
 * the session has expired.
 */
export async function handleSessionExpired(): Promise<void> {
	if (!browser) return;

	try {
		// Clear local storage
		localStorage.clear();
		sessionStorage.clear();

		// Redirect to login with expiration message
		await goto('/login?expired=true', { replaceState: true });
	} catch {
		window.location.href = '/login?expired=true';
	}
}

export default {
	handleLogout,
	handleSessionExpired
};
