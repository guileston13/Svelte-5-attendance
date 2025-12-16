/**
 * Dashboard Page Server Load
 * 
 * Loads dashboard data based on user role.
 * - Admin: All sections, students, teachers, subjects with stats
 * - Teacher: Assigned sections and student counts
 * - Student: Enrolled sections
 */

import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { getSessionFromCookies, isAuthenticated } from '$lib/server/auth';
import { getAllSections } from '$lib/server/sectionService';
import { getAllStudents } from '$lib/server/studentService';
import { getAllTeachers } from '$lib/server/teacherService';
import { getAllSubjects } from '$lib/server/subjectService';

export const load: PageServerLoad = async ({ request }) => {
	const session = getSessionFromCookies(request.headers.get('cookie'));

	// Require authentication
	if (!isAuthenticated(session)) {
		redirect(302, '/login');
	}

	try {
		// Base dashboard data
		const dashboardData: Record<string, unknown> = { session };

		if (session?.role === 'Admin') {
			// Admin sees everything
			const [sections, students, teachers, subjects] = await Promise.all([
				getAllSections(),
				getAllStudents(),
				getAllTeachers(),
				getAllSubjects()
			]);

			return {
				...dashboardData,
				sections,
				students,
				teachers,
				subjects,
				stats: {
					totalSections: sections.length,
					totalStudents: students.length,
					totalTeachers: teachers.length,
					totalSubjects: subjects.length
				}
			};
		}

		if (session?.role === 'Teacher') {
			// Teacher sees their sections
			const sections = await getAllSections();
			// In a real app, filter by teacher assignment
			const teacherSections = sections.slice(0, 5);

			return {
				...dashboardData,
				sections: teacherSections,
				stats: {
					mySections: teacherSections.length,
					myStudents: teacherSections.reduce(
						(total, section) => total + (section.StudentCount || 0),
						0
					)
				}
			};
		}

		if (session?.role === 'Student') {
			// Student sees their enrolled sections
			const sections = await getAllSections();
			// In a real app, filter by student enrollment
			const enrolledSections = sections.slice(0, 3);

			return {
				...dashboardData,
				sections: enrolledSections,
				stats: {
					enrolledSections: enrolledSections.length
				}
			};
		}

		// Default fallback
		return dashboardData;

	} catch (error) {
		console.error('Dashboard load error:', error);
		return {
			session,
			error: 'Unable to load dashboard data'
		};
	}
};
