/**
 * Teacher Subjects API
 * 
 * Returns subjects assigned to a specific teacher.
 */

import { json, type RequestHandler } from '@sveltejs/kit';
import { pool } from '$lib/server/database';
import type { RowDataPacket } from 'mysql2';

export const GET: RequestHandler = async ({ params, cookies }) => {
	const sessionCookie = cookies.get('session');
	if (!sessionCookie) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}

	let session;
	try {
		session = JSON.parse(Buffer.from(sessionCookie, 'base64').toString());
	} catch {
		return json({ error: 'Invalid session' }, { status: 401 });
	}

	const teacherId = params.teacherId;
	if (!teacherId) {
		return json({ error: 'Teacher ID is required' }, { status: 400 });
	}

	// Check authorization
	const isOwnData = session.role === 'Teacher' && session.teacherId === parseInt(teacherId);
	const isAdmin = session.role === 'Admin';

	if (!isOwnData && !isAdmin) {
		return json({ error: 'Unauthorized to access this teacher\'s subjects' }, { status: 403 });
	}

	try {
		const [subjects] = await pool.query<RowDataPacket[]>(`
			SELECT 
				ss.SectionSubjectID,
				ss.SubjectID,
				ss.SectionID,
				sub.SubjectName,
				sub.SubjectCode,
				sec.SectionName,
				sec.YearLevel
			FROM section_subjects ss
			LEFT JOIN subjects sub ON ss.SubjectID = sub.SubjectID
			LEFT JOIN sections sec ON ss.SectionID = sec.SectionID
			WHERE ss.TeacherID = ?
			ORDER BY sec.YearLevel, sec.SectionName, sub.SubjectName
		`, [teacherId]);

		return json({ success: true, subjects, teacherId: parseInt(teacherId) });
	} catch (error) {
		console.error('Error fetching teacher subjects:', error);
		return json({ error: 'Failed to fetch teacher subjects' }, { status: 500 });
	}
};
