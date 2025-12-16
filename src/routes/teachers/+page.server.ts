/**
 * Teachers Page - Server Load Function
 * 
 * Loads all teachers and status list for the teachers management page.
 * Only accessible to Admin role.
 */
import { redirect } from '@sveltejs/kit';
import { getSessionFromCookies, isAuthenticated, hasRole } from '$lib/server/auth';
import { getAllTeachers } from '$lib/server/teacherService';
import { executeQuery } from '$lib/server/database';

import type { PageServerLoad } from './$types';
import type { Teacher } from '$lib/types/models';

interface Status {
	StatusID: number;
	StatusName: string;
}

export const load: PageServerLoad = async ({ request }) => {
	const session = getSessionFromCookies(request.headers.get('cookie'));

	// Authentication check
	if (!isAuthenticated(session)) {
		throw redirect(302, '/login');
	}

	// Authorization check - only Admin can manage teachers
	if (!hasRole(session, 'Admin')) {
		throw redirect(302, '/dashboard');
	}

	try {
		// Load teachers and status list in parallel
		const [teachers, statusList] = await Promise.all([
			getAllTeachers(),
			executeQuery<Status[]>('SELECT * FROM status ORDER BY StatusName')
		]);

		return {
			session,
			teachers: teachers as Teacher[],
			statusList: statusList ?? []
		};
	} catch (error) {
		console.error('[Teachers Load Error]:', error);

		return {
			session,
			teachers: [],
			statusList: [],
			error: 'Failed to load teachers data'
		};
	}
};
