/**
 * Teachers API Endpoints
 * 
 * RESTful API for teacher CRUD operations.
 * Admin only access for modifications.
 */
import { json } from '@sveltejs/kit';
import { getSessionFromCookies, isAuthenticated, hasRole } from '$lib/server/auth';
import {
	getAllTeachers,
	createTeacher,
	updateTeacher,
	deleteTeacher
} from '$lib/server/teacherService';

import type { RequestHandler } from './$types';

/**
 * GET /api/teachers
 * Retrieves all teachers
 */
export const GET: RequestHandler = async ({ request }) => {
	const session = getSessionFromCookies(request.headers.get('cookie'));

	if (!isAuthenticated(session)) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}

	try {
		const teachers = await getAllTeachers();
		return json({ teachers });
	} catch (error) {
		console.error('[API Teachers GET Error]:', error);
		return json({ error: 'Failed to fetch teachers' }, { status: 500 });
	}
};

/**
 * POST /api/teachers
 * Creates a new teacher (Admin only)
 */
export const POST: RequestHandler = async ({ request }) => {
	const session = getSessionFromCookies(request.headers.get('cookie'));

	if (!isAuthenticated(session) || !hasRole(session, 'Admin')) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}

	try {
		const data = await request.json();
		const { teacherId, firstName, lastName, middleName, email, phone, department, statusId } = data;

		if (!teacherId || !firstName || !lastName || !statusId) {
			return json({ error: 'Missing required fields' }, { status: 400 });
		}

		const result = await createTeacher({
			teacherId,
			firstName,
			lastName,
			middleName: middleName || null,
			email: email || null,
			phone: phone || null,
			department: department || null,
			statusId,
			userId: null
		});

		return json({ success: true, id: result.insertId });
	} catch (error: unknown) {
		console.error('[API Teachers POST Error]:', error);

		if (error && typeof error === 'object' && 'code' in error) {
			const dbError = error as { code: string };
			if (dbError.code === 'ER_DUP_ENTRY') {
				return json({ error: 'Teacher ID already exists' }, { status: 400 });
			}
		}

		return json({ error: 'Failed to create teacher' }, { status: 500 });
	}
};

/**
 * PUT /api/teachers
 * Updates an existing teacher (Admin only)
 */
export const PUT: RequestHandler = async ({ request }) => {
	const session = getSessionFromCookies(request.headers.get('cookie'));

	if (!isAuthenticated(session) || !hasRole(session, 'Admin')) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}

	try {
		const data = await request.json();
		const { teacherId, firstName, lastName, middleName, email, phone, department, statusId } = data;

		if (!teacherId || !firstName || !lastName || !statusId) {
			return json({ error: 'Missing required fields' }, { status: 400 });
		}

		await updateTeacher(teacherId, {
			firstName,
			lastName,
			middleName: middleName || null,
			email: email || null,
			phone: phone || null,
			department: department || null,
			statusId
		});

		return json({ success: true });
	} catch (error) {
		console.error('[API Teachers PUT Error]:', error);
		return json({ error: 'Failed to update teacher' }, { status: 500 });
	}
};

/**
 * DELETE /api/teachers
 * Deletes a teacher (Admin only)
 */
export const DELETE: RequestHandler = async ({ request }) => {
	const session = getSessionFromCookies(request.headers.get('cookie'));

	if (!isAuthenticated(session) || !hasRole(session, 'Admin')) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}

	try {
		const data = await request.json();
		const { teacherId } = data;

		if (!teacherId) {
			return json({ error: 'Teacher ID is required' }, { status: 400 });
		}

		await deleteTeacher(teacherId);
		return json({ success: true });
	} catch (error) {
		console.error('[API Teachers DELETE Error]:', error);
		return json({ error: 'Failed to delete teacher' }, { status: 500 });
	}
};
