/**
 * Attendance Sections API Endpoint
 * 
 * Returns subjects for a specific section, filtered by teacher role if applicable.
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

	if (!['Admin', 'Teacher'].includes(session.role)) {
		return json({ error: 'Unauthorized' }, { status: 403 });
	}

	const sectionId = params.sectionId;
	if (!sectionId) {
		return json({ error: 'Section ID is required' }, { status: 400 });
	}

	try {
		let subjects: RowDataPacket[];

		if (session.role === 'Admin') {
			// Admin sees all subjects for the section
			[subjects] = await pool.query<RowDataPacket[]>(`
				SELECT 
					ss.SectionSubjectID,
					ss.SubjectID,
					ss.TeacherID,
					ss.TimeStart,
					ss.TimeEnd,
					ss.Day,
					sub.SubjectName as subject_name,
					sub.SubjectCode as subject_code,
					CONCAT(t.FirstName, ' ', t.LastName) as TeacherName
				FROM section_subjects ss
				LEFT JOIN subjects sub ON ss.SubjectID = sub.SubjectID
				LEFT JOIN teachers t ON ss.TeacherID = t.TeacherID
				WHERE ss.SectionID = ?
				ORDER BY sub.SubjectName
			`, [sectionId]);
		} else {
			// Teacher sees only their subjects
			[subjects] = await pool.query<RowDataPacket[]>(`
				SELECT 
					ss.SectionSubjectID,
					ss.SubjectID,
					ss.TeacherID,
					ss.TimeStart,
					ss.TimeEnd,
					ss.Day,
					sub.SubjectName as subject_name,
					sub.SubjectCode as subject_code,
					CONCAT(t.FirstName, ' ', t.LastName) as TeacherName
				FROM section_subjects ss
				LEFT JOIN subjects sub ON ss.SubjectID = sub.SubjectID
				LEFT JOIN teachers t ON ss.TeacherID = t.TeacherID
				WHERE ss.SectionID = ? AND ss.TeacherID = ?
				ORDER BY sub.SubjectName
			`, [sectionId, session.teacherId]);
		}

		return json({ subjects });
	} catch (error) {
		console.error('Error fetching section subjects:', error);
		return json({ error: 'Failed to fetch subjects' }, { status: 500 });
	}
};
