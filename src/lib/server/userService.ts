/**
 * User Service
 * 
 * Handles user CRUD operations for the users table.
 * Users are the authentication accounts linked to students and teachers.
 */

import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { executeQuery } from './database';
import type { User, SafeUser, UserRole } from '$lib/types';

// ============================================================================
// TYPE DEFINITIONS
// ============================================================================

/**
 * User row from database query
 */
interface UserRow extends RowDataPacket, User {}

/**
 * Data for creating a new user
 */
interface CreateUserData {
	email: string;
	password: string;
	role: UserRole;
	statusId: number;
}

/**
 * Data for updating a user
 */
interface UpdateUserData {
	email: string;
	role: UserRole;
	statusId: number;
}

// ============================================================================
// CREATE
// ============================================================================

/**
 * Create a new user account
 * 
 * @param userData - User data including hashed password
 * @returns Insert result with the new user's ID
 */
export async function createUser(userData: CreateUserData): Promise<ResultSetHeader> {
	const { email, password, role, statusId } = userData;
	
	const result = await executeQuery<ResultSetHeader>(
		'INSERT INTO users (Email, Password, Role, StatusID) VALUES (?, ?, ?, ?)',
		[email, password, role, statusId]
	);
	
	return result;
}

// ============================================================================
// READ
// ============================================================================

/**
 * Get user by email address
 * 
 * Returns the full user record including password hash.
 * Used internally for authentication.
 * 
 * @param email - User's email address
 * @returns User object or null if not found
 */
export async function getUserByEmail(email: string): Promise<User | null> {
	const users = await executeQuery<UserRow[]>(
		'SELECT * FROM users WHERE Email = ?',
		[email]
	);
	
	return users.length > 0 ? users[0] : null;
}

/**
 * Get user by ID (without password)
 * 
 * Returns safe user data suitable for client exposure.
 * 
 * @param userId - User ID
 * @returns Safe user object or null if not found
 */
export async function getUserById(userId: number): Promise<SafeUser | null> {
	const users = await executeQuery<UserRow[]>(
		'SELECT UserID, Email, Role, StatusID FROM users WHERE UserID = ?',
		[userId]
	);
	
	return users.length > 0 ? users[0] : null;
}

/**
 * Get all users (without passwords)
 * 
 * @returns Array of safe user objects
 */
export async function getAllUsers(): Promise<SafeUser[]> {
	return await executeQuery<UserRow[]>(
		'SELECT UserID, Email, Role, StatusID FROM users ORDER BY Email'
	);
}

/**
 * Check if email is already registered
 * 
 * @param email - Email to check
 * @returns true if email exists, false otherwise
 */
export async function emailExists(email: string): Promise<boolean> {
	const result = await executeQuery<UserRow[]>(
		'SELECT UserID FROM users WHERE Email = ?',
		[email]
	);
	
	return result.length > 0;
}

// ============================================================================
// UPDATE
// ============================================================================

/**
 * Update user information
 * 
 * Does not update password - use updateUserPassword for that.
 * 
 * @param userId - User ID to update
 * @param userData - New user data
 * @returns Update result
 */
export async function updateUser(
	userId: number,
	userData: UpdateUserData
): Promise<ResultSetHeader> {
	const { email, role, statusId } = userData;
	
	const result = await executeQuery<ResultSetHeader>(
		'UPDATE users SET Email = ?, Role = ?, StatusID = ? WHERE UserID = ?',
		[email, role, statusId, userId]
	);
	
	return result;
}

/**
 * Update user password
 * 
 * @param userId - User ID
 * @param hashedPassword - Already hashed password
 * @returns Update result
 */
export async function updateUserPassword(
	userId: number,
	hashedPassword: string
): Promise<ResultSetHeader> {
	const result = await executeQuery<ResultSetHeader>(
		'UPDATE users SET Password = ? WHERE UserID = ?',
		[hashedPassword, userId]
	);
	
	return result;
}

// ============================================================================
// DELETE
// ============================================================================

/**
 * Delete a user account
 * 
 * Note: This may fail if user has related records (students, teachers).
 * Consider soft-delete by changing StatusID instead.
 * 
 * @param userId - User ID to delete
 * @returns Delete result
 */
export async function deleteUser(userId: number): Promise<ResultSetHeader> {
	const result = await executeQuery<ResultSetHeader>(
		'DELETE FROM users WHERE UserID = ?',
		[userId]
	);
	
	return result;
}
