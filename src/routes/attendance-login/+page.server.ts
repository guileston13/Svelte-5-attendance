/**
 * Attendance Login Page Server
 * 
 * Simple load function for the face recognition attendance system.
 * This page is used for kiosk-style attendance terminals with camera access.
 */

import type { PageServerLoad } from './$types';

// ============================================================================
// CONFIGURATION
// ============================================================================

/** Enable development mode to bypass IP checks */
const DEV_MODE = true;

// ============================================================================
// LOAD FUNCTION
// ============================================================================

export const load: PageServerLoad = async () => {
	// In dev mode, bypass all security checks
	if (DEV_MODE) {
		console.log('DEV_MODE: bypassing IP checks');
		return { 
			session: { user: 'dev' }
		};
	}

	// Production: Return empty session
	// IP-based access control can be added here if needed
	return {
		session: null
	};
};
