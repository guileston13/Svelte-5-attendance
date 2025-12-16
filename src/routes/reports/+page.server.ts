/**
 * Reports Page Server Load
 * 
 * Admin/Teacher access to generate attendance reports.
 */

import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import type { RowDataPacket } from 'mysql2';
import { pool } from '$lib/server/database';
import { getSessionFromCookies, isAuthenticated, hasRole } from '$lib/server/auth';

export const load: PageServerLoad = async ({ request }) => {
	const session = getSessionFromCookies(request.headers.get('cookie'));

	if (!isAuthenticated(session)) {
		throw redirect(302, '/login');
	}

	if (!hasRole(session, ['Admin', 'Teacher'])) {
		throw redirect(302, '/dashboard');
	}

	try {
		const [sections] = await pool.query<RowDataPacket[]>(`
			SELECT s.SectionID, s.SectionName, s.YearLevel
			FROM sections s
			WHERE s.StatusID = 1
			ORDER BY s.YearLevel, s.SectionName
		`);

		return {
			session: {
				...session,
				teacherId: session.teacherId || null,
				firstName: session.firstName || null,
				lastName: session.lastName || null
			},
			sections,
			currentSection: 'Reports'
		};
	} catch (error) {
		console.error('Load reports error:', error);
		return {
			session: {
				...session,
				teacherId: session.teacherId || null,
				firstName: session.firstName || null,
				lastName: session.lastName || null
			},
			sections: [],
			error: 'Failed to load reports data',
			currentSection: 'Reports'
		};
	}
};
