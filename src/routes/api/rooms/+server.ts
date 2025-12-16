/**
 * Rooms API Endpoints
 */
import { json } from '@sveltejs/kit';
import { getSessionFromCookies, isAuthenticated, hasRole } from '$lib/server/auth';
import {
	getAllRooms,
	createRoom,
	updateRoom,
	deleteRoom
} from '$lib/server/roomService';

import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ request }) => {
	const session = getSessionFromCookies(request.headers.get('cookie'));

	if (!isAuthenticated(session)) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}

	try {
		const rooms = await getAllRooms();
		return json({ rooms });
	} catch (error) {
		console.error('[API Rooms GET Error]:', error);
		return json({ error: 'Failed to fetch rooms' }, { status: 500 });
	}
};

export const POST: RequestHandler = async ({ request }) => {
	const session = getSessionFromCookies(request.headers.get('cookie'));

	if (!isAuthenticated(session) || !hasRole(session, ['Admin', 'Teacher'])) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}

	try {
		const data = await request.json();
		const { roomName, building, floor, capacity, statusId } = data;

		if (!roomName || !statusId) {
			return json({ error: 'Room name is required' }, { status: 400 });
		}

		const result = await createRoom({
			roomName,
			building: building || null,
			floor: floor || null,
			capacity: capacity || null,
			statusId
		});

		return json({ success: true, id: result.insertId });
	} catch (error: unknown) {
		console.error('[API Rooms POST Error]:', error);

		if (error && typeof error === 'object' && 'code' in error) {
			const dbError = error as { code: string };
			if (dbError.code === 'ER_DUP_ENTRY') {
				return json({ error: 'Room name already exists' }, { status: 400 });
			}
		}

		return json({ error: 'Failed to create room' }, { status: 500 });
	}
};

export const PUT: RequestHandler = async ({ request }) => {
	const session = getSessionFromCookies(request.headers.get('cookie'));

	if (!isAuthenticated(session) || !hasRole(session, ['Admin', 'Teacher'])) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}

	try {
		const data = await request.json();
		const { roomId, roomName, building, floor, capacity, statusId } = data;

		if (!roomId || !roomName || !statusId) {
			return json({ error: 'Missing required fields' }, { status: 400 });
		}

		await updateRoom(roomId, {
			roomName,
			building: building || null,
			floor: floor || null,
			capacity: capacity || null,
			statusId
		});

		return json({ success: true });
	} catch (error) {
		console.error('[API Rooms PUT Error]:', error);
		return json({ error: 'Failed to update room' }, { status: 500 });
	}
};

export const DELETE: RequestHandler = async ({ request }) => {
	const session = getSessionFromCookies(request.headers.get('cookie'));

	if (!isAuthenticated(session) || !hasRole(session, 'Admin')) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}

	try {
		const data = await request.json();
		const { roomId } = data;

		if (!roomId) {
			return json({ error: 'Room ID is required' }, { status: 400 });
		}

		await deleteRoom(roomId);
		return json({ success: true });
	} catch (error) {
		console.error('[API Rooms DELETE Error]:', error);
		return json({ error: 'Failed to delete room' }, { status: 500 });
	}
};
