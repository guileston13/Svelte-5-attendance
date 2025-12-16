/**
 * Rooms Page - Server Load Function
 */
import { redirect } from '@sveltejs/kit';
import { getSessionFromCookies, isAuthenticated, hasRole } from '$lib/server/auth';
import { getAllRooms } from '$lib/server/roomService';

import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ request }) => {
	const session = getSessionFromCookies(request.headers.get('cookie'));

	if (!isAuthenticated(session)) {
		throw redirect(302, '/login');
	}

	if (!hasRole(session, ['Admin', 'Teacher'])) {
		throw redirect(302, '/dashboard');
	}

	try {
		const rooms = await getAllRooms();

		return {
			session,
			rooms: rooms ?? []
		};
	} catch (error) {
		console.error('[Rooms Load Error]:', error);
		return {
			session,
			rooms: [],
			error: 'Failed to load rooms data'
		};
	}
};
