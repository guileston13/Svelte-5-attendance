/**
 * Students Page - Server Load Function
 * 
 * Loads all students and status list for the students management page.
 * Only accessible to Admin and Teacher roles.
 */
import { redirect } from '@sveltejs/kit';
import { getSessionFromCookies, isAuthenticated, hasRole } from '$lib/server/auth';
import { getAllStudents } from '$lib/server/studentService';
import { executeQuery } from '$lib/server/database';

import type { PageServerLoad } from './$types';
import type { Student } from '$lib/types/models';

interface StudentStatus {
	StatusID: number;
	StatusName: string;
}

export const load: PageServerLoad = async ({ request }) => {
	const session = getSessionFromCookies(request.headers.get('cookie'));

	// Authentication check
	if (!isAuthenticated(session)) {
		throw redirect(302, '/login');
	}

	// Authorization check - only Admin and Teacher can manage students
	if (!hasRole(session, ['Admin', 'Teacher'])) {
		throw redirect(302, '/dashboard');
	}

	try {
		// Load students and status list in parallel
		const [students, statusList] = await Promise.all([
			getAllStudents(),
			executeQuery<StudentStatus[]>('SELECT * FROM status ORDER BY StatusName')
		]);

		return {
			session,
			students: students as Student[],
			statusList: statusList ?? []
		};
	} catch (error) {
		console.error('[Students Load Error]:', error);
		
		return {
			session,
			students: [],
			statusList: [],
			error: 'Failed to load students data'
		};
	}
};
