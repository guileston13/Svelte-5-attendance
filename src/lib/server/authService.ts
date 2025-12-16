/**
 * Authentication Service
 * 
 * Handles user authentication, password hashing, and registration.
 * Works with the user service for database operations.
 */

import bcrypt from 'bcryptjs';
import { executeQuery } from './database';
import { createUser, getUserByEmail } from './userService';
import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import type { AuthenticatedUser, RegisterFormData, RegisterResult } from '$lib/types';

// ============================================================================
// CONSTANTS
// ============================================================================

/** Number of salt rounds for bcrypt hashing */
const SALT_ROUNDS = 10;

// ============================================================================
// PASSWORD HASHING
// ============================================================================

/**
 * Hash a plain text password using bcrypt
 * 
 * @param password - Plain text password to hash
 * @returns Hashed password string
 */
export async function hashPassword(password: string): Promise<string> {
	return bcrypt.hash(password, SALT_ROUNDS);
}

/**
 * Compare a plain text password with a hash
 * 
 * @param password - Plain text password to check
 * @param hash - Hashed password to compare against
 * @returns true if passwords match, false otherwise
 */
export async function comparePassword(
	password: string,
	hash: string
): Promise<boolean> {
	if (!password || !hash) {
		console.error('Missing password or hash in comparePassword');
		return false;
	}
	
	return bcrypt.compare(password, hash);
}

// ============================================================================
// AUTHENTICATION
// ============================================================================

/**
 * Teacher row from database query
 */
interface TeacherRow extends RowDataPacket {
	TeacherID: number;
	FirstName: string;
	LastName: string;
}

/**
 * Authenticate a user with email and password
 * 
 * Validates credentials and returns user data if successful.
 * For teachers, includes their TeacherID for access control.
 * 
 * @param email - User's email address
 * @param password - Plain text password
 * @returns Authenticated user data or null if invalid
 * 
 * @example
 * const user = await authenticateUser('admin@school.com', 'password123');
 * if (user) {
 *   console.log(`Welcome, ${user.Email}`);
 * }
 */
export async function authenticateUser(
	email: string,
	password: string
): Promise<AuthenticatedUser | null> {
	try {
		const user = await getUserByEmail(email);
		
		if (!user) {
			return null;
		}

		if (!user.Password) {
			console.error('User found but password field is missing');
			return null;
		}

		const isValid = await comparePassword(password, user.Password);
		if (!isValid) {
			return null;
		}

		// Build authenticated user (without password)
		const authenticatedUser: AuthenticatedUser = {
			UserID: user.UserID,
			Email: user.Email,
			Role: user.Role,
			StatusID: user.StatusID
		};
		
		// If user is a Teacher, get their TeacherID
		if (user.Role === 'Teacher') {
			console.log(`Looking for teacher with UserID = ${user.UserID}`);
			
			const teachers = await executeQuery<TeacherRow[]>(
				'SELECT TeacherID, FirstName, LastName FROM teachers WHERE UserID = ?',
				[user.UserID]
			);
			
			console.log('Teacher query result:', teachers);
			
			if (teachers.length > 0) {
				const teacher = teachers[0];
				authenticatedUser.teacherId = teacher.TeacherID;
				authenticatedUser.firstName = teacher.FirstName;
				authenticatedUser.lastName = teacher.LastName;
				console.log(`Teacher found: TeacherID = ${teacher.TeacherID}`);
			} else {
				console.warn(`No teacher record found for UserID = ${user.UserID}`);
			}
		}
		
		return authenticatedUser;
		
	} catch (error) {
		console.error('Authentication error:', error);
		return null;
	}
}

// ============================================================================
// REGISTRATION
// ============================================================================

/**
 * Register a new user with student account
 * 
 * Creates both a user account and a student record.
 * Password is automatically hashed before storage.
 * 
 * @param userData - Registration form data
 * @returns Created user info (id, email, role)
 * @throws Error if registration fails
 */
export async function registerUser(
	userData: RegisterFormData
): Promise<RegisterResult> {
	const {
		email,
		password,
		firstName,
		lastName,
		middleName,
		studentId,
		yearLevel
	} = userData;

	try {
		// Hash the password
		const hashedPassword = await hashPassword(password);
		
		// Create user account
		const userResult = await createUser({
			email,
			password: hashedPassword,
			role: 'Student',
			statusId: 1
		});

		// Create student record linked to user
		await executeQuery<ResultSetHeader>(
			`INSERT INTO students (StudentID, FirstName, LastName, MiddleName, StatusID, YearLevel, UserID)
			 VALUES (?, ?, ?, ?, ?, ?, ?)`,
			[studentId, firstName, lastName, middleName || null, 1, yearLevel, userResult.insertId]
		);

		return {
			id: userResult.insertId,
			email,
			role: 'Student'
		};
		
	} catch (error) {
		console.error('Registration error:', error);
		throw error;
	}
}
