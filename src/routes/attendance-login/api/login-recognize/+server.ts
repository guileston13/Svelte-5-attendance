/**
 * Login Recognize API
 * 
 * Handles face recognition for attendance login.
 * POST: Receives face image and returns recognition result.
 */

import type { RequestHandler } from './$types';
import { handleLoginRecognize } from '../_faceApiHandler.js';

export const POST: RequestHandler = async ({ request }) => {
	return handleLoginRecognize(request);
};
