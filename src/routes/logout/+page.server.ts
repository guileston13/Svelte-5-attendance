/**
 * Logout Route
 * 
 * Clears the session cookie and redirects to login.
 */

import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ cookies }) => {
	// Clear the session cookie
	cookies.delete('session', { path: '/' });

	// Redirect to login page
	throw redirect(302, '/login');
};
