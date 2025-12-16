/**
 * Teacher Service
 * 
 * Handles CRUD operations for teachers and their subject assignments.
 */

import bcrypt from 'bcryptjs';
import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { executeQuery } from './database';
import type { Teacher, CreateTeacherData, UpdateTeacherData } from '$lib/types';

// ============================================================================
// TYPE DEFINITIONS
// ============================================================================

/**
 * Teacher row from database query
 */
interface TeacherRow extends RowDataPacket, Teacher {}

/**
 * Result of creating a teacher with user account
 */
interface CreateTeacherResult {
	teacherId: number;
	userId: number | null;
}

// ============================================================================
// READ OPERATIONS
// ============================================================================

/**
 * Get all teachers with their status and email
 * 
 * @returns Array of teachers sorted by name
 */
export async function getAllTeachers(): Promise<Teacher[]> {
	return executeQuery<TeacherRow[]>(
		`SELECT t.*, st.StatusName, u.Email 
		 FROM teachers t 
		 LEFT JOIN status st ON t.StatusID = st.StatusID 
		 LEFT JOIN users u ON t.UserID = u.UserID
		 ORDER BY t.LastName, t.FirstName`
	);
}

/**
 * Get a single teacher by ID
 * 
 * @param teacherId - Teacher ID
 * @returns Teacher object or null if not found
 */
export async function getTeacherById(teacherId: number): Promise<Teacher | null> {
	const teachers = await executeQuery<TeacherRow[]>(
		`SELECT t.*, st.StatusName, u.Email 
		 FROM teachers t 
		 LEFT JOIN status st ON t.StatusID = st.StatusID 
		 LEFT JOIN users u ON t.UserID = u.UserID
		 WHERE t.TeacherID = ?`,
		[teacherId]
	);
	
	return teachers.length > 0 ? teachers[0] : null;
}

/**
 * Get teachers assigned to a specific subject
 * 
 * @param subjectId - Subject ID
 * @returns Array of teachers for the subject
 */
export async function getTeachersBySubject(subjectId: number): Promise<Teacher[]> {
	return executeQuery<TeacherRow[]>(
		`SELECT t.*, st.StatusName 
		 FROM teachers t 
		 LEFT JOIN status st ON t.StatusID = st.StatusID 
		 INNER JOIN teacher_subjects ts ON t.TeacherID = ts.TeacherID 
		 WHERE ts.SubjectID = ? 
		 ORDER BY t.LastName, t.FirstName`,
		[subjectId]
	);
}

// ============================================================================
// CREATE OPERATIONS
// ============================================================================

/**
 * Create a new teacher with optional user account
 * 
 * If email is provided, creates a user account with default password.
 * 
 * @param teacherData - Teacher data including optional email
 * @returns Created teacher ID and user ID
 */
export async function createTeacherWithUser(
	teacherData: CreateTeacherData
): Promise<CreateTeacherResult> {
	const { firstName, lastName, middleName, role, statusId, email } = teacherData;
	
	let userId: number | null = null;
	
	// If email is provided, create a user account first
	if (email?.trim()) {
		// Check if email already exists
		const existingUsers = await executeQuery<RowDataPacket[]>(
			'SELECT UserID FROM users WHERE Email = ?',
			[email]
		);
		
		if (existingUsers.length > 0) {
			throw new Error('Email already exists');
		}
		
		// Create default password (teacher can change it later)
		const defaultPassword = 'teacher123';
		const hashedPassword = await bcrypt.hash(defaultPassword, 10);
		
		// Create user account
		const userResult = await executeQuery<ResultSetHeader>(
			'INSERT INTO users (Email, Password, Role, StatusID) VALUES (?, ?, ?, ?)',
			[email, hashedPassword, 'Teacher', statusId]
		);
		
		userId = userResult.insertId;
	}
	
	// Create teacher record
	const teacherResult = await executeQuery<ResultSetHeader>(
		`INSERT INTO teachers (FirstName, LastName, MiddleName, Role, StatusID, UserID) 
		 VALUES (?, ?, ?, ?, ?, ?)`,
		[firstName, lastName, middleName ?? null, role, statusId, userId]
	);
	
	return {
		teacherId: teacherResult.insertId,
		userId
	};
}

/**
 * Create a new teacher (without user account)
 * 
 * @param teacherData - Teacher data
 * @returns Insert result
 */
export async function createTeacher(
	teacherData: Omit<CreateTeacherData, 'email'>
): Promise<ResultSetHeader> {
	const { firstName, lastName, middleName, role, statusId } = teacherData;
	
	return executeQuery<ResultSetHeader>(
		`INSERT INTO teachers (FirstName, LastName, MiddleName, Role, StatusID) 
		 VALUES (?, ?, ?, ?, ?)`,
		[firstName, lastName, middleName ?? null, role, statusId]
	);
}

// ============================================================================
// UPDATE OPERATIONS
// ============================================================================

/**
 * Update teacher information
 * 
 * @param teacherId - Teacher ID to update
 * @param teacherData - New teacher data
 * @returns Update result
 */
export async function updateTeacher(
	teacherId: number,
	teacherData: UpdateTeacherData
): Promise<ResultSetHeader> {
	const { firstName, lastName, middleName, role, statusId } = teacherData;
	
	return executeQuery<ResultSetHeader>(
		`UPDATE teachers 
		 SET FirstName = ?, LastName = ?, MiddleName = ?, Role = ?, StatusID = ? 
		 WHERE TeacherID = ?`,
		[firstName, lastName, middleName ?? null, role, statusId, teacherId]
	);
}

// ============================================================================
// DELETE OPERATIONS
// ============================================================================

/**
 * Delete a teacher
 * 
 * Note: This may fail if teacher has subject assignments.
 * 
 * @param teacherId - Teacher ID to delete
 * @returns Delete result
 */
export async function deleteTeacher(teacherId: number): Promise<ResultSetHeader> {
	return executeQuery<ResultSetHeader>(
		'DELETE FROM teachers WHERE TeacherID = ?',
		[teacherId]
	);
}

// ============================================================================
// SUBJECT ASSIGNMENTS
// ============================================================================

/**
 * Assign a teacher to a subject
 * 
 * @param teacherId - Teacher ID
 * @param subjectId - Subject ID
 * @returns Insert result
 */
export async function assignTeacherToSubject(
	teacherId: number,
	subjectId: number
): Promise<ResultSetHeader> {
	return executeQuery<ResultSetHeader>(
		'INSERT INTO teacher_subjects (TeacherID, SubjectID) VALUES (?, ?)',
		[teacherId, subjectId]
	);
}

/**
 * Remove a teacher from a subject
 * 
 * @param teacherId - Teacher ID
 * @param subjectId - Subject ID
 * @returns Delete result
 */
export async function removeTeacherFromSubject(
	teacherId: number,
	subjectId: number
): Promise<ResultSetHeader> {
	return executeQuery<ResultSetHeader>(
		'DELETE FROM teacher_subjects WHERE TeacherID = ? AND SubjectID = ?',
		[teacherId, subjectId]
	);
}
