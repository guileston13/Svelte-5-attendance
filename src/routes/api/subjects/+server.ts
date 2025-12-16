/**
 * Subjects API Endpoints
 */
import { json } from '@sveltejs/kit';
import { getSessionFromCookies, isAuthenticated, hasRole } from '$lib/server/auth';
import {
	getAllSubjects,
	createSubject,
	updateSubject,
	deleteSubject
} from '$lib/server/subjectService';

import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ request }) => {
	const session = getSessionFromCookies(request.headers.get('cookie'));

	if (!isAuthenticated(session)) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}

	try {
		const subjects = await getAllSubjects();
		return json({ subjects });
	} catch (error) {
		console.error('[API Subjects GET Error]:', error);
		return json({ error: 'Failed to fetch subjects' }, { status: 500 });
	}
};

export const POST: RequestHandler = async ({ request }) => {
	const session = getSessionFromCookies(request.headers.get('cookie'));

	if (!isAuthenticated(session) || !hasRole(session, ['Admin', 'Teacher'])) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}

	try {
		const data = await request.json();
		const { subjectCode, subjectName, description, units, statusId } = data;

		if (!subjectCode || !subjectName || !statusId) {
			return json({ error: 'Missing required fields' }, { status: 400 });
		}

		const result = await createSubject({
			subjectCode,
			subjectName,
			description: description || null,
			units: units || 3,
			statusId
		});

		return json({ success: true, id: result.insertId });
	} catch (error: unknown) {
		console.error('[API Subjects POST Error]:', error);

		if (error && typeof error === 'object' && 'code' in error) {
			const dbError = error as { code: string };
			if (dbError.code === 'ER_DUP_ENTRY') {
				return json({ error: 'Subject code already exists' }, { status: 400 });
			}
		}

		return json({ error: 'Failed to create subject' }, { status: 500 });
	}
};

export const PUT: RequestHandler = async ({ request }) => {
	const session = getSessionFromCookies(request.headers.get('cookie'));

	if (!isAuthenticated(session) || !hasRole(session, ['Admin', 'Teacher'])) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}

	try {
		const data = await request.json();
		const { subjectId, subjectCode, subjectName, description, units, statusId } = data;

		if (!subjectId || !subjectCode || !subjectName || !statusId) {
			return json({ error: 'Missing required fields' }, { status: 400 });
		}

		await updateSubject(subjectId, {
			subjectCode,
			subjectName,
			description: description || null,
			units: units || 3,
			statusId
		});

		return json({ success: true });
	} catch (error) {
		console.error('[API Subjects PUT Error]:', error);
		return json({ error: 'Failed to update subject' }, { status: 500 });
	}
};

export const DELETE: RequestHandler = async ({ request }) => {
	const session = getSessionFromCookies(request.headers.get('cookie'));

	if (!isAuthenticated(session) || !hasRole(session, 'Admin')) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}

	try {
		const data = await request.json();
		const { subjectId } = data;

		if (!subjectId) {
			return json({ error: 'Subject ID is required' }, { status: 400 });
		}

		await deleteSubject(subjectId);
		return json({ success: true });
	} catch (error) {
		console.error('[API Subjects DELETE Error]:', error);
		return json({ error: 'Failed to delete subject' }, { status: 500 });
	}
};
