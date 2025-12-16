/**
 * Register Page Server
 * 
 * Handles student registration form submissions.
 * Creates user account and associated student record.
 */

import { fail, redirect } from '@sveltejs/kit';
import type { Actions } from './$types';
import { registerUser } from '$lib/server/authService';

// ============================================================================
// FORM ACTIONS
// ============================================================================

export const actions: Actions = {
	/**
	 * Handle registration form submission
	 * 
	 * Validates form data, creates user account and student record.
	 * Redirects to login on success.
	 */
	default: async ({ request }) => {
		const formData = await request.formData();
		
		// Extract form fields
		const studentId = formData.get('studentId') as string;
		const firstName = formData.get('firstName') as string;
		const lastName = formData.get('lastName') as string;
		const middleName = formData.get('middleName') as string | null;
		const yearLevel = formData.get('yearLevel') as string;
		const email = formData.get('email') as string;
		const password = formData.get('password') as string;
		const confirmPassword = formData.get('confirmPassword') as string;
		
		// Store form values for repopulation on error
		const formValues = {
			studentId,
			firstName,
			lastName,
			middleName,
			yearLevel,
			email
		};

		// ====================================================================
		// VALIDATION
		// ====================================================================

		// Check required fields
		if (!studentId || !firstName || !lastName || !yearLevel || !email || !password) {
			return fail(400, {
				error: 'All required fields must be filled',
				...formValues
			});
		}

		// Validate email format
		const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
		if (!emailRegex.test(email)) {
			return fail(400, {
				error: 'Please enter a valid email address',
				...formValues
			});
		}

		// Validate password confirmation
		if (password !== confirmPassword) {
			return fail(400, {
				error: 'Passwords do not match',
				...formValues
			});
		}

		// Validate password length
		if (password.length < 6) {
			return fail(400, {
				error: 'Password must be at least 6 characters long',
				...formValues
			});
		}

		// ====================================================================
		// REGISTRATION
		// ====================================================================

		try {
			await registerUser({
				email,
				password,
				firstName,
				lastName,
				middleName: middleName || '',
				studentId,
				yearLevel
			});

			// Redirect to login page on successful registration
			throw redirect(302, '/login?registered=true');
			
		} catch (error: unknown) {
			// Handle redirect (not actually an error)
			if (error instanceof Response || (error as { status?: number })?.status === 302) {
				throw error;
			}

			console.error('Registration error:', error);

			// Handle duplicate entry errors
			const mysqlError = error as { code?: string; message?: string };
			
			if (mysqlError.code === 'ER_DUP_ENTRY') {
				if (mysqlError.message?.includes('Email') || mysqlError.message?.toLowerCase().includes('email')) {
					return fail(400, {
						error: 'Email address is already registered',
						...formValues
					});
				}
				
				if (mysqlError.message?.includes('StudentID') || mysqlError.message?.toLowerCase().includes('studentid')) {
					return fail(400, {
						error: 'Student ID is already registered',
						...formValues
					});
				}

				// Generic duplicate error
				return fail(400, {
					error: 'This account already exists',
					...formValues
				});
			}

			// Generic error
			return fail(500, {
				error: 'An error occurred during registration. Please try again.',
				...formValues
			});
		}
	}
};
