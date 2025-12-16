/**
 * Users Page Server Load
 * 
 * Handles authentication verification and data loading for user management.
 * Admin-only access.
 */

import { redirect } from '@sveltejs/kit';
import type { PageServerLoad, Actions } from './$types';
import type { RowDataPacket } from 'mysql2';
import { pool } from '$lib/server/database';
import { getSessionFromCookies, isAuthenticated, hasRole } from '$lib/server/auth';
import bcrypt from 'bcryptjs';

export const load: PageServerLoad = async ({ request }) => {
	const session = getSessionFromCookies(request.headers.get('cookie'));

	// Require authentication and Admin role
	if (!isAuthenticated(session) || !hasRole(session, 'Admin')) {
		throw redirect(302, '/dashboard');
	}

	try {
		// Get all users with their details
		const [users] = await pool.query<RowDataPacket[]>(`
			SELECT 
				u.UserID,
				u.Email,
				u.Role,
				u.StatusID,
				s.StatusName,
				u.CreatedAt,
				u.UpdatedAt,
				CASE 
					WHEN u.Role = 'Student' THEN CONCAT(st.FirstName, ' ', st.LastName)
					WHEN u.Role = 'Teacher' THEN CONCAT(t.FirstName, ' ', t.LastName)
					ELSE 'System Admin'
				END as FullName
			FROM users u
			LEFT JOIN status s ON u.StatusID = s.StatusID
			LEFT JOIN students st ON u.UserID = st.UserID
			LEFT JOIN teachers t ON u.UserID = t.UserID
			ORDER BY u.CreatedAt DESC
		`);

		// Get status options
		const [statuses] = await pool.query<RowDataPacket[]>(
			'SELECT * FROM status ORDER BY StatusName'
		);

		// Get unassigned teachers (teachers without a UserID linked)
		const [unassignedTeachers] = await pool.query<RowDataPacket[]>(`
			SELECT TeacherID, FirstName, LastName, MiddleName
			FROM teachers 
			WHERE UserID IS NULL AND StatusID = 1
			ORDER BY LastName, FirstName
		`);

		return {
			session,
			users,
			statuses,
			unassignedTeachers,
			currentSection: 'User Management'
		};
	} catch (error) {
		console.error('Users load error:', error);
		return {
			session,
			users: [],
			statuses: [],
			unassignedTeachers: [],
			error: 'Failed to load users data',
			currentSection: 'User Management'
		};
	}
};

export const actions: Actions = {
	create: async ({ request }) => {
		const cookieHeader = request.headers.get('cookie');
		const session = getSessionFromCookies(cookieHeader);

		if (!isAuthenticated(session) || !hasRole(session, 'Admin')) {
			return { success: false, error: 'Unauthorized' };
		}

		const data = await request.formData();
		const email = data.get('email') as string;
		const password = data.get('password') as string;
		const role = data.get('role') as string;
		const statusId = data.get('statusId') as string;
		const teacherId = data.get('teacherId') as string | null;

		if (!email || !password || !role || !statusId) {
			return { success: false, error: 'Missing required fields' };
		}

		try {
			// Check if email already exists
			const [existing] = await pool.query<RowDataPacket[]>(
				'SELECT UserID FROM users WHERE Email = ?',
				[email]
			);

			if (existing.length > 0) {
				return { success: false, error: 'Email already exists' };
			}

			// Hash password
			const hashedPassword = await bcrypt.hash(password, 10);

			// Create user
			const [result] = await pool.query<RowDataPacket[]>(
				'INSERT INTO users (Email, Password, Role, StatusID) VALUES (?, ?, ?, ?)',
				[email, hashedPassword, role, statusId]
			);

			const insertResult = result as unknown as { insertId: number };

			// If role is Teacher and a teacher was selected, link them
			if (role === 'Teacher' && teacherId && insertResult.insertId) {
				await pool.query(
					'UPDATE teachers SET UserID = ? WHERE TeacherID = ?',
					[insertResult.insertId, teacherId]
				);
			}

			return { success: true };
		} catch (error) {
			console.error('Create user error:', error);
			return { success: false, error: 'Failed to create user' };
		}
	},

	update: async ({ request }) => {
		const cookieHeader = request.headers.get('cookie');
		const session = getSessionFromCookies(cookieHeader);

		if (!isAuthenticated(session) || !hasRole(session, 'Admin')) {
			return { success: false, error: 'Unauthorized' };
		}

		const data = await request.formData();
		const userId = data.get('userId') as string;
		const email = data.get('email') as string;
		const role = data.get('role') as string;
		const statusId = data.get('statusId') as string;
		const password = data.get('password') as string | null;
		const teacherId = data.get('teacherId') as string | null;

		if (!userId || !email || !role || !statusId) {
			return { success: false, error: 'Missing required fields' };
		}

		try {
			// If password is provided, hash it and update
			if (password && password.trim() !== '') {
				const hashedPassword = await bcrypt.hash(password, 10);
				await pool.query(
					'UPDATE users SET Email = ?, Password = ?, Role = ?, StatusID = ? WHERE UserID = ?',
					[email, hashedPassword, role, statusId, userId]
				);
			} else {
				// Update without changing password
				await pool.query(
					'UPDATE users SET Email = ?, Role = ?, StatusID = ? WHERE UserID = ?',
					[email, role, statusId, userId]
				);
			}

			// If role is Teacher and a teacher was selected, link them
			if (role === 'Teacher' && teacherId) {
				await pool.query(
					'UPDATE teachers SET UserID = ? WHERE TeacherID = ?',
					[userId, teacherId]
				);
			}

			return { success: true };
		} catch (error) {
			console.error('Update user error:', error);
			return { success: false, error: 'Failed to update user' };
		}
	},

	delete: async ({ request }) => {
		const cookieHeader = request.headers.get('cookie');
		const session = getSessionFromCookies(cookieHeader);

		if (!isAuthenticated(session) || !hasRole(session, 'Admin')) {
			return { success: false, error: 'Unauthorized' };
		}

		const data = await request.formData();
		const userId = data.get('userId') as string;

		if (!userId) {
			return { success: false, error: 'User ID is required' };
		}

		try {
			// Unlink any associated teacher records first
			await pool.query(
				'UPDATE teachers SET UserID = NULL WHERE UserID = ?',
				[userId]
			);

			// Unlink any associated student records
			await pool.query(
				'UPDATE students SET UserID = NULL WHERE UserID = ?',
				[userId]
			);

			// Delete the user
			await pool.query('DELETE FROM users WHERE UserID = ?', [userId]);

			return { success: true };
		} catch (error) {
			console.error('Delete user error:', error);
			return { success: false, error: 'Failed to delete user' };
		}
	}
};
