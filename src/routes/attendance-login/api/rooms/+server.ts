/**
 * Rooms API
 * 
 * Returns list of available rooms for attendance login configuration.
 * GET: Returns array of rooms with RoomID and RoomName.
 */

import type { RequestHandler } from './$types';
import { handleGetRooms } from '../_faceApiHandler.js';

export const GET: RequestHandler = async () => {
	return handleGetRooms();
};
