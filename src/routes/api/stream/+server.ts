import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

// Store connected clients
const clients = new Set<{
	id: string;
	controller: ReadableStreamDefaultController;
}>();

// Broadcast function to send messages to all connected clients
function _broadcast(message: any, targetDevice?: string) {
	const messageStr = JSON.stringify(message);

	clients.forEach(client => {
		try {
			// If targetDevice is specified, only send to matching clients
			if (targetDevice && targetDevice !== 'all' && !message.device?.includes(client.id)) {
				return;
			}

			client.controller.enqueue(`data: ${messageStr}\n\n`);
		} catch (error) {
			// Client might be disconnected, remove it
			clients.delete(client);
		}
	});
}

export const GET: RequestHandler = async ({ request }) => {
	// Create a unique client ID
	const clientId = crypto.randomUUID();

	// Create a ReadableStream for Server-Sent Events
	const stream = new ReadableStream({
		start(controller) {
			// Add client to the set
			clients.add({ id: clientId, controller });

			// Send initial connection message
			const welcomeMessage = JSON.stringify({
				status: 'connected',
				clientId: clientId,
				timestamp: new Date().toISOString()
			});
			controller.enqueue(`data: ${welcomeMessage}\n\n`);
		},
		cancel() {
			// Remove client when connection is closed
			clients.forEach(client => {
				if (client.id === clientId) {
					clients.delete(client);
				}
			});
		}
	});

	return new Response(stream, {
		headers: {
			'Content-Type': 'text/event-stream',
			'Cache-Control': 'no-cache',
			'Connection': 'keep-alive',
			'Access-Control-Allow-Origin': '*',
			'Access-Control-Allow-Headers': 'Cache-Control'
		}
	});
};

// Optional: POST endpoint to send messages (for testing/admin purposes)
export const POST: RequestHandler = async ({ request }) => {
	try {
		const body = await request.json();
		const { message, targetDevice } = body;

		if (!message) {
			return json({ error: 'Message is required' }, { status: 400 });
		}

		_broadcast(message, targetDevice);
		return json({ success: true, clients: clients.size });
	} catch (error) {
		console.error('Error broadcasting message:', error);
		return json({ error: 'Failed to broadcast message' }, { status: 500 });
	}
};