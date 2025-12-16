/**
 * Subjects Page - Server Load Function
 */
import { redirect } from '@sveltejs/kit';
import { getSessionFromCookies, isAuthenticated, hasRole } from '$lib/server/auth';
import { getAllSubjects } from '$lib/server/subjectService';
import { executeQuery } from '$lib/server/database';

import type { PageServerLoad } from './$types';

interface Status {
	StatusID: number;
	StatusName: string;
}

export const load: PageServerLoad = async ({ request }) => {
	const session = getSessionFromCookies(request.headers.get('cookie'));

	if (!isAuthenticated(session)) {
		throw redirect(302, '/login');
	}

	if (!hasRole(session, ['Admin', 'Teacher'])) {
		throw redirect(302, '/dashboard');
	}

	try {
		const [subjects, statusList] = await Promise.all([
			getAllSubjects(),
			executeQuery<Status[]>('SELECT * FROM status ORDER BY StatusName')
		]);

		return {
			session,
			subjects: subjects ?? [],
			statusList: statusList ?? []
		};
	} catch (error) {
		console.error('[Subjects Load Error]:', error);
		return {
			session,
			subjects: [],
			statusList: [],
			error: 'Failed to load subjects data'
		};
	}
};
