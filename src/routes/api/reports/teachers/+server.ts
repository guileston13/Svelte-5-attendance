/**
 * Reports Teachers API
 * 
 * Returns all teachers for report generation (Admin only).
 */

import { json, type RequestHandler } from '@sveltejs/kit';
import { pool } from '$lib/server/database';
import type { RowDataPacket } from 'mysql2';

export const GET: RequestHandler = async ({ cookies }) => {
	const sessionCookie = cookies.get('session');
	if (!sessionCookie) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}

	try {
		const [teachers] = await pool.query<RowDataPacket[]>(`
			SELECT t.TeacherID, t.FirstName, t.MiddleName, t.LastName, t.StatusID,
			       (SELECT COUNT(DISTINCT ss.SectionSubjectID) FROM tblsectionsubjects ss WHERE ss.TeacherID = t.TeacherID) as SubjectCount
			FROM tblteachers t
			WHERE t.StatusID = 1
			ORDER BY t.LastName, t.FirstName
		`);

		return json({ success: true, teachers });
	} catch (error) {
		console.error('Error fetching teachers for reports:', error);
		return json({ error: 'Failed to fetch teachers' }, { status: 500 });
	}
};
