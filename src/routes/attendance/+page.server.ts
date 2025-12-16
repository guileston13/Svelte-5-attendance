/**
 * Attendance Page Server Load
 * 
 * Handles authentication and initial data loading for attendance module.
 * Admin and Teacher access with role-based section filtering.
 */

import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import type { RowDataPacket } from 'mysql2';
import { pool } from '$lib/server/database';
import { getSessionFromCookies, isAuthenticated, hasRole } from '$lib/server/auth';

export const load: PageServerLoad = async ({ request, url }) => {
	const session = getSessionFromCookies(request.headers.get('cookie'));

	// Require authentication
	if (!isAuthenticated(session)) {
		throw redirect(302, '/login');
	}

	// Only Admin and Teacher have access to attendance module
	if (!hasRole(session, ['Admin', 'Teacher'])) {
		throw redirect(302, '/dashboard');
	}

	try {
		// Get URL parameters for navigation state
		const selectedSectionId = url.searchParams.get('section');
		const selectedSubjectId = url.searchParams.get('subject');
		const selectedMonth = url.searchParams.get('month');
		const selectedYear = url.searchParams.get('year') || new Date().getFullYear().toString();

		// Load sections based on user role
		let availableSections: RowDataPacket[] = [];

		if (session.role === 'Admin') {
			// Admin sees all sections
			const [sections] = await pool.query<RowDataPacket[]>(`
				SELECT s.SectionID, s.SectionName, s.YearLevel,
				       (SELECT COUNT(*) FROM students st WHERE st.SectionID = s.SectionID AND st.StatusID = 1) as StudentCount
				FROM sections s
				WHERE s.StatusID = 1
				ORDER BY s.YearLevel, s.SectionName
			`);
			availableSections = sections;
		} else if (session.role === 'Teacher' && session.teacherId) {
			// Teacher sees only sections where they teach
			const [sections] = await pool.query<RowDataPacket[]>(`
				SELECT DISTINCT s.SectionID, s.SectionName, s.YearLevel,
				       (SELECT COUNT(*) FROM students st WHERE st.SectionID = s.SectionID AND st.StatusID = 1) as StudentCount
				FROM sections s
				INNER JOIN section_subjects ss ON s.SectionID = ss.SectionID
				WHERE ss.TeacherID = ? AND s.StatusID = 1
				ORDER BY s.YearLevel, s.SectionName
			`, [session.teacherId]);
			availableSections = sections;
		}

		// Load subject counts for each section
		for (const section of availableSections) {
			try {
				if (session.role === 'Admin') {
					const [subjects] = await pool.query<RowDataPacket[]>(
						'SELECT COUNT(*) as count FROM section_subjects WHERE SectionID = ?',
						[section.SectionID]
					);
					section.subjectCount = subjects[0]?.count || 0;
				} else if (session.role === 'Teacher' && session.teacherId) {
					const [subjects] = await pool.query<RowDataPacket[]>(
						'SELECT COUNT(*) as count FROM section_subjects WHERE SectionID = ? AND TeacherID = ?',
						[section.SectionID, session.teacherId]
					);
					section.subjectCount = subjects[0]?.count || 0;
				}
			} catch (error) {
				console.error(`Failed to load subjects for section ${section.SectionID}:`, error);
				section.subjectCount = 0;
			}
		}

		// Load subjects if a section is selected
		let availableSubjects: RowDataPacket[] = [];
		if (selectedSectionId) {
			if (session.role === 'Admin') {
				const [subjects] = await pool.query<RowDataPacket[]>(`
					SELECT ss.*, sub.SubjectName, sub.SubjectCode,
					       CONCAT(t.FirstName, ' ', t.LastName) as TeacherName
					FROM section_subjects ss
					LEFT JOIN subjects sub ON ss.SubjectID = sub.SubjectID
					LEFT JOIN teachers t ON ss.TeacherID = t.TeacherID
					WHERE ss.SectionID = ?
					ORDER BY sub.SubjectName
				`, [selectedSectionId]);
				availableSubjects = subjects;
			} else if (session.role === 'Teacher' && session.teacherId) {
				const [subjects] = await pool.query<RowDataPacket[]>(`
					SELECT ss.*, sub.SubjectName, sub.SubjectCode,
					       CONCAT(t.FirstName, ' ', t.LastName) as TeacherName
					FROM section_subjects ss
					LEFT JOIN subjects sub ON ss.SubjectID = sub.SubjectID
					LEFT JOIN teachers t ON ss.TeacherID = t.TeacherID
					WHERE ss.SectionID = ? AND ss.TeacherID = ?
					ORDER BY sub.SubjectName
				`, [selectedSectionId, session.teacherId]);
				availableSubjects = subjects;
			}
		}

		// Generate current section name for layout
		let currentSection = 'Attendance';
		if (selectedSectionId) {
			const section = availableSections.find(s => s.SectionID.toString() === selectedSectionId);
			if (section) {
				currentSection = `Attendance - ${section.SectionName}`;
			}
		}

		return {
			session: {
				...session,
				teacherId: session.teacherId || null
			},
			availableSections,
			availableSubjects,
			selectedSectionId,
			selectedSubjectId,
			selectedMonth,
			selectedYear,
			currentSection
		};
	} catch (error) {
		console.error('Attendance load error:', error);
		return {
			session,
			availableSections: [],
			availableSubjects: [],
			selectedSectionId: null,
			selectedSubjectId: null,
			selectedMonth: null,
			selectedYear: new Date().getFullYear().toString(),
			error: 'Failed to load attendance data',
			currentSection: 'Attendance'
		};
	}
};
