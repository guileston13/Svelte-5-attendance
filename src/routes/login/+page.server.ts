/**
 * Login Page Server Actions
 * 
 * Handles user authentication via form submission.
 * Sets session cookie on successful login.
 */

import { fail, redirect } from '@sveltejs/kit';
import type { Actions } from './$types';
import { authenticateUser } from '$lib/server/authService';
import { setSessionCookie } from '$lib/server/auth';

export const actions: Actions = {
	/**
	 * Default login action - authenticates user and creates session.
	 */
	default: async ({ request, cookies }) => {
		console.log('=== LOGIN ATTEMPT ===');

		const data = await request.formData();
		const email = data.get('email') as string | null;
		const password = data.get('password') as string | null;

		console.log('Email:', email);

		// Validate required fields
		if (!email || !password) {
			return fail(400, {
				error: 'Email and password are required',
				email: email || ''
			});
		}

		try {
			// Attempt to authenticate user
			const user = await authenticateUser(email, password);

			console.log('User returned from authenticateUser:', user);

			if (!user) {
				return fail(400, {
					error: 'Invalid email or password',
					email
				});
			}

			console.log('Authentication successful, setting cookie...');
			console.log('User teacherId:', user.teacherId);

			// Create session data
			const sessionData = {
				userId: user.UserID,
				email: user.Email,
				role: user.Role,
				teacherId: user.teacherId || null,
				firstName: user.firstName || null,
				lastName: user.lastName || null,
				timestamp: Date.now()
			};

			// Set session cookie
			setSessionCookie(cookies, sessionData);

			console.log('Cookie set successfully');
			console.log('Session data:', sessionData);
			console.log('About to redirect to /dashboard');

			// Redirect to dashboard
			redirect(302, '/dashboard');

		} catch (error) {
			// Handle redirect (SvelteKit throws redirect as an error)
			if ((error as { status?: number })?.status === 302) {
				console.log('Redirect caught and re-throwing');
				throw error;
			}

			console.error('Login error:', error);
			return fail(500, {
				error: 'An error occurred during login. Please try again.',
				email
			});
		}
	}
};
