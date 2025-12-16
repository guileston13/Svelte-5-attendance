/**
 * Check Face API
 * 
 * Checks face orientation for registration guidance.
 * POST: Receives face image, returns orientation (front/left/right/none).
 */

import type { RequestHandler } from './$types';
import { handleCheckFace } from '../_faceApiHandler.js';

export const POST: RequestHandler = async ({ request }) => {
	return handleCheckFace(request);
};
