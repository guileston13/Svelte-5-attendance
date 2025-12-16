/**
 * Server-Sent Events (SSE) Utilities
 * 
 * Manages SSE connections for real-time attendance updates.
 * Used by the attendance login system to broadcast new attendance records
 * to connected clients (e.g., teachers viewing the attendance table).
 */

import type { ServerResponse } from 'http';

// ============================================================================
// TYPE DEFINITIONS
// ============================================================================

/**
 * SSE client response object
 */
type SSEClient = ServerResponse;

/**
 * Message broadcast to SSE clients
 */
export interface SSEMessage {
	type: string;
	data?: unknown;
	timestamp?: string;
}

// ============================================================================
// CLIENT MANAGEMENT
// ============================================================================

/**
 * Connected SSE clients
 * 
 * This is intentionally a module-level variable to maintain
 * state across requests in the Node.js process.
 */
export let clients: SSEClient[] = [];

/**
 * Last event broadcasted (for new clients to receive recent data)
 */
export let lastEvent: SSEMessage | null = null;

/**
 * Add a new SSE client
 * 
 * @param client - Server response object for the client
 */
export function addClient(client: SSEClient): void {
	clients.push(client);
}

/**
 * Remove an SSE client
 * 
 * @param client - Client to remove
 */
export function removeClient(client: SSEClient): void {
	clients = clients.filter(c => c !== client);
}

/**
 * Get current client count
 * 
 * @returns Number of connected clients
 */
export function getClientCount(): number {
	return clients.length;
}

// ============================================================================
// BROADCASTING
// ============================================================================

/**
 * Broadcast a message to all connected SSE clients
 * 
 * Failed clients are automatically removed from the list.
 * 
 * @param message - Message to broadcast
 */
export function broadcastToClients(message: SSEMessage): void {
	// Store as last event for new clients
	lastEvent = {
		...message,
		timestamp: new Date().toISOString()
	};

	const payload = JSON.stringify(lastEvent);

	// Create a copy of clients array to safely iterate
	for (const client of [...clients]) {
		try {
			client.write(`data: ${payload}\n\n`);
		} catch {
			// Remove failed clients
			clients = clients.filter(c => c !== client);
		}
	}
}

/**
 * Send the last event to a specific client
 * 
 * Useful for syncing new clients with the most recent state.
 * 
 * @param client - Client to send to
 */
export function sendLastEventTo(client: SSEClient): void {
	if (lastEvent) {
		try {
			const payload = JSON.stringify(lastEvent);
			client.write(`data: ${payload}\n\n`);
		} catch {
			// Ignore errors for individual sends
		}
	}
}

// ============================================================================
// ATTENDANCE-SPECIFIC EVENTS
// ============================================================================

/**
 * Broadcast an attendance update event
 * 
 * @param attendanceData - Attendance record data
 */
export function broadcastAttendanceUpdate(attendanceData: {
	studentId: string;
	studentName: string;
	status: string;
	time: string;
	sectionId?: number;
	subjectId?: number;
}): void {
	broadcastToClients({
		type: 'attendance-update',
		data: attendanceData
	});
}

/**
 * Broadcast a face recognition login event
 * 
 * @param loginData - Login event data
 */
export function broadcastFaceLogin(loginData: {
	studentId: string;
	studentName: string;
	success: boolean;
	confidence?: number;
	message?: string;
}): void {
	broadcastToClients({
		type: 'face-login',
		data: loginData
	});
}

// ============================================================================
// DEFAULT EXPORT
// ============================================================================

export default {
	clients,
	lastEvent,
	addClient,
	removeClient,
	getClientCount,
	broadcastToClients,
	sendLastEventTo,
	broadcastAttendanceUpdate,
	broadcastFaceLogin
};
