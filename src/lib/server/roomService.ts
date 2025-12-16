/**
 * Room Service
 * 
 * Handles CRUD operations for rooms/classrooms.
 */

import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { executeQuery } from './database';
import type { Room } from '$lib/types';

// ============================================================================
// TYPE DEFINITIONS
// ============================================================================

interface RoomRow extends RowDataPacket, Room {
	StatusName?: string;
}

// ============================================================================
// ROOM CRUD
// ============================================================================

/**
 * Get all rooms
 * 
 * @returns Array of rooms with status names
 */
export async function getAllRooms(): Promise<Room[]> {
	return executeQuery<RoomRow[]>(`
		SELECT 
			r.RoomID,
			r.RoomName,
			r.StatusID,
			s.StatusName
		FROM room r
		LEFT JOIN status s ON r.StatusID = s.StatusID
		ORDER BY r.RoomName
	`);
}

/**
 * Get a single room by ID
 * 
 * @param roomId - Room ID
 * @returns Room object or null if not found
 */
export async function getRoomById(roomId: number): Promise<Room | null> {
	const rooms = await executeQuery<RoomRow[]>(`
		SELECT 
			r.RoomID,
			r.RoomName,
			r.StatusID,
			s.StatusName
		FROM room r
		LEFT JOIN status s ON r.StatusID = s.StatusID
		WHERE r.RoomID = ?
	`, [roomId]);

	return rooms.length > 0 ? rooms[0] : null;
}

/**
 * Create a new room
 * 
 * @param roomName - Room name
 * @param statusId - Status ID (default: 1 = Active)
 * @returns Insert result with insertId
 */
export async function createRoom(
	roomName: string,
	statusId = 1
): Promise<ResultSetHeader> {
	return executeQuery<ResultSetHeader>(
		'INSERT INTO room (RoomName, StatusID) VALUES (?, ?)',
		[roomName, statusId]
	);
}

/**
 * Update a room
 * 
 * @param roomId - Room ID
 * @param roomName - New room name
 * @param statusId - New status ID (optional)
 * @returns Update result
 */
export async function updateRoom(
	roomId: number,
	roomName: string,
	statusId?: number
): Promise<ResultSetHeader> {
	if (statusId !== undefined) {
		return executeQuery<ResultSetHeader>(
			'UPDATE room SET RoomName = ?, StatusID = ? WHERE RoomID = ?',
			[roomName, statusId, roomId]
		);
	}

	return executeQuery<ResultSetHeader>(
		'UPDATE room SET RoomName = ? WHERE RoomID = ?',
		[roomName, roomId]
	);
}

/**
 * Delete a room
 * 
 * @param roomId - Room ID
 * @returns Delete result
 */
export async function deleteRoom(roomId: number): Promise<ResultSetHeader> {
	return executeQuery<ResultSetHeader>(
		'DELETE FROM room WHERE RoomID = ?',
		[roomId]
	);
}

/**
 * Get available rooms (not in use at a specific time)
 * 
 * This is useful for scheduling to avoid room conflicts.
 * 
 * @param dayOfWeek - Day (Monday, Tuesday, etc.)
 * @param startTime - Start time (HH:MM)
 * @param endTime - End time (HH:MM)
 * @returns Array of available rooms
 */
export async function getAvailableRooms(
	dayOfWeek: string,
	startTime: string,
	endTime: string
): Promise<Room[]> {
	// Map day name to column names
	const dayColumnMap: Record<string, { flag: string; start: string; end: string; room: string }> = {
		Monday: { flag: 'Monday', start: 'MondayStart', end: 'MondayEnd', room: 'MondayRoom' },
		Tuesday: { flag: 'Tuesday', start: 'TuesdayStart', end: 'TuesdayEnd', room: 'TuesdayRoom' },
		Wednesday: { flag: 'Wednesday', start: 'WednesdayStart', end: 'WednesdayEnd', room: 'WednesdayRoom' },
		Thursday: { flag: 'Thursday', start: 'ThursdayStart', end: 'ThursdayEnd', room: 'ThursdayRoom' },
		Friday: { flag: 'Friday', start: 'FridayStart', end: 'FridayEnd', room: 'FridayRoom' },
		Saturday: { flag: 'Saturday', start: 'SaturdayStart', end: 'SaturdayEnd', room: 'SaturdayRoom' }
	};

	const dayConfig = dayColumnMap[dayOfWeek];
	if (!dayConfig) {
		// If invalid day, return all active rooms
		return executeQuery<RoomRow[]>(`
			SELECT RoomID, RoomName, StatusID
			FROM room
			WHERE StatusID = 1
			ORDER BY RoomName
		`);
	}

	// Find rooms that are NOT scheduled during this time slot
	return executeQuery<RoomRow[]>(`
		SELECT r.RoomID, r.RoomName, r.StatusID
		FROM room r
		WHERE r.StatusID = 1
			AND r.RoomID NOT IN (
				SELECT DISTINCT COALESCE(ss.${dayConfig.room}, ss.RoomID) as UsedRoom
				FROM section_subjects ss
				WHERE ss.${dayConfig.flag} = 1
					AND ss.${dayConfig.start} IS NOT NULL
					AND ss.${dayConfig.end} IS NOT NULL
					AND NOT (ss.${dayConfig.end} <= ? OR ss.${dayConfig.start} >= ?)
			)
		ORDER BY r.RoomName
	`, [startTime, endTime]);
}
