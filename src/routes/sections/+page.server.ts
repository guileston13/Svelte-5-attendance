/**
 * Sections Page - Server Load Function
 * 
 * Complex section management with subjects, teachers, and students.
 * Accessible to Admin and Teacher roles with different views.
 */
import { redirect } from '@sveltejs/kit';
import { getSessionFromCookies, isAuthenticated, hasRole } from '$lib/server/auth';
import {
	getAllSections,
	getSectionById,
	getSectionSubjects,
	getSectionsByTeacher
} from '$lib/server/sectionService';
import { getAllSubjects } from '$lib/server/subjectService';
import { getAllTeachers } from '$lib/server/teacherService';
import { getAllStudents } from '$lib/server/studentService';
import { executeQuery } from '$lib/server/database';

import type { PageServerLoad } from './$types';

interface Status {
	StatusID: number;
	StatusName: string;
}

interface Room {
	RoomID: number;
	RoomName: string;
}

export const load: PageServerLoad = async ({ request, url }) => {
	const session = getSessionFromCookies(request.headers.get('cookie'));

	if (!isAuthenticated(session)) {
		throw redirect(302, '/login');
	}

	if (!hasRole(session, ['Admin', 'Teacher'])) {
		throw redirect(302, '/dashboard');
	}

	try {
		const selectedSectionId = url.searchParams.get('section');
		let selectedSection = null;
		let sectionSubjects: unknown[] = [];

		// Load sections based on user role
		let sections = [];
		if (session.role === 'Admin') {
			sections = await getAllSections();
		} else if (session.role === 'Teacher' && session.teacherId) {
			sections = await getSectionsByTeacher(session.teacherId);
		}

		// If a section is selected, load its details
		if (selectedSectionId) {
			selectedSection = await getSectionById(parseInt(selectedSectionId, 10));
			if (selectedSection) {
				sectionSubjects = await getSectionSubjects(parseInt(selectedSectionId, 10));

				// For teachers, filter subjects to only show their assigned ones
				if (session.role === 'Teacher' && session.teacherId) {
					sectionSubjects = sectionSubjects.filter((sub: Record<string, unknown>) =>
						sub.TeacherID === session.teacherId ||
						sub.MondayTeacher === session.teacherId ||
						sub.TuesdayTeacher === session.teacherId ||
						sub.WednesdayTeacher === session.teacherId ||
						sub.ThursdayTeacher === session.teacherId ||
						sub.FridayTeacher === session.teacherId
					);
				}
			}
		}

		// Load additional data for admin operations
		let subjects: unknown[] = [];
		let teachers: unknown[] = [];
		let statuses: Status[] = [];
		let rooms: Room[] = [];
		let students: unknown[] = [];

		if (hasRole(session, 'Admin')) {
			const results = await Promise.all([
				getAllSubjects(),
				getAllTeachers(),
				executeQuery<Status[]>('SELECT * FROM status ORDER BY StatusName'),
				executeQuery<Room[]>('SELECT RoomID, RoomName FROM room ORDER BY RoomName'),
				getAllStudents()
			]);

			subjects = results[0] ?? [];
			teachers = results[1] ?? [];
			statuses = results[2] ?? [];
			rooms = results[3] ?? [];
			students = results[4] ?? [];
		}

		return {
			session: {
				...session,
				teacherId: session.teacherId || null
			},
			sections,
			selectedSection,
			sectionSubjects,
			subjects,
			teachers,
			statuses,
			rooms,
			students,
			currentSection: selectedSection ? (selectedSection as { SectionName: string }).SectionName : 'Sections'
		};
	} catch (error) {
		console.error('[Sections Load Error]:', error);

		return {
			session: {
				...session,
				teacherId: session.teacherId || null
			},
			sections: [],
			selectedSection: null,
			sectionSubjects: [],
			subjects: [],
			teachers: [],
			statuses: [],
			rooms: [],
			students: [],
			error: 'Failed to load sections data',
			currentSection: 'Sections'
		};
	}
};
