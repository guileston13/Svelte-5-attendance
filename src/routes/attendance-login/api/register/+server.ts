/**
 * Face Registration API
 * 
 * Handles student face registration.
 * POST: Receives student info and face images, creates face descriptors.
 */

import type { RequestHandler } from './$types';
import { handleRegister } from '../_faceApiHandler.js';

export const POST: RequestHandler = async ({ request }) => {
	return handleRegister(request);
};
