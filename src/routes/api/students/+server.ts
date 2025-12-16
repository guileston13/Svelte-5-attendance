/**
 * Students API Endpoints
 * 
 * RESTful API for student CRUD operations.
 * GET - List all students
 * POST - Create new student
 * PUT - Update existing student
 * DELETE - Delete student
 */
import { json } from '@sveltejs/kit';
import { getSessionFromCookies, isAuthenticated, hasRole } from '$lib/server/auth';
import {
	getAllStudents,
	createStudent,
	updateStudent,
	deleteStudent
} from '$lib/server/studentService';

import type { RequestHandler } from './$types';

/**
 * GET /api/students
 * Retrieves all students
 */
export const GET: RequestHandler = async ({ request }) => {
	const session = getSessionFromCookies(request.headers.get('cookie'));

	if (!isAuthenticated(session)) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}

	try {
		const students = await getAllStudents();
		return json({ students });
	} catch (error) {
		console.error('[API Students GET Error]:', error);
		return json({ error: 'Failed to fetch students' }, { status: 500 });
	}
};

/**
 * POST /api/students
 * Creates a new student
 */
export const POST: RequestHandler = async ({ request }) => {
	const session = getSessionFromCookies(request.headers.get('cookie'));

	// Only Admin and Teacher can create students
	if (!isAuthenticated(session) || !hasRole(session, ['Admin', 'Teacher'])) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}

	try {
		const data = await request.json();
		const { studentId, firstName, lastName, middleName, statusId, yearLevel } = data;

		// Validate required fields
		if (!studentId || !firstName || !lastName || !statusId || !yearLevel) {
			return json({ error: 'Missing required fields' }, { status: 400 });
		}

		const result = await createStudent({
			studentId,
			firstName,
			lastName,
			middleName: middleName || null,
			statusId,
			yearLevel,
			userId: null
		});

		return json({ success: true, id: result.insertId });
	} catch (error: unknown) {
		console.error('[API Students POST Error]:', error);

		// Handle duplicate entry error
		if (error && typeof error === 'object' && 'code' in error) {
			const dbError = error as { code: string };
			if (dbError.code === 'ER_DUP_ENTRY') {
				return json({ error: 'Student ID already exists' }, { status: 400 });
			}
		}

		return json({ error: 'Failed to create student' }, { status: 500 });
	}
};

/**
 * PUT /api/students
 * Updates an existing student
 */
export const PUT: RequestHandler = async ({ request }) => {
	const session = getSessionFromCookies(request.headers.get('cookie'));

	// Only Admin and Teacher can update students
	if (!isAuthenticated(session) || !hasRole(session, ['Admin', 'Teacher'])) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}

	try {
		const data = await request.json();
		const { studentId, firstName, lastName, middleName, statusId, yearLevel } = data;

		// Validate required fields
		if (!studentId || !firstName || !lastName || !statusId || !yearLevel) {
			return json({ error: 'Missing required fields' }, { status: 400 });
		}

		await updateStudent(studentId, {
			firstName,
			lastName,
			middleName: middleName || null,
			statusId,
			yearLevel
		});

		return json({ success: true });
	} catch (error) {
		console.error('[API Students PUT Error]:', error);
		return json({ error: 'Failed to update student' }, { status: 500 });
	}
};

/**
 * DELETE /api/students
 * Deletes a student (Admin only)
 */
export const DELETE: RequestHandler = async ({ request }) => {
	const session = getSessionFromCookies(request.headers.get('cookie'));

	// Only Admin can delete students
	if (!isAuthenticated(session) || !hasRole(session, 'Admin')) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}

	try {
		const data = await request.json();
		const { studentId } = data;

		if (!studentId) {
			return json({ error: 'Student ID is required' }, { status: 400 });
		}

		await deleteStudent(studentId);
		return json({ success: true });
	} catch (error) {
		console.error('[API Students DELETE Error]:', error);
		return json({ error: 'Failed to delete student' }, { status: 500 });
	}
};
