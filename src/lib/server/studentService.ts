/**
 * Student Service
 * 
 * Handles CRUD operations for students and their section enrollments.
 */

import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { executeQuery } from './database';
import type { Student, CreateStudentData, UpdateStudentData } from '$lib/types';

// ============================================================================
// TYPE DEFINITIONS
// ============================================================================

/**
 * Student row from database query
 */
interface StudentRow extends RowDataPacket, Student {}

// ============================================================================
// READ OPERATIONS
// ============================================================================

/**
 * Get all students with their status names
 * 
 * @returns Array of students sorted by name
 */
export async function getAllStudents(): Promise<Student[]> {
	return executeQuery<StudentRow[]>(
		`SELECT s.*, st.StatusName 
		 FROM students s 
		 LEFT JOIN status st ON s.StatusID = st.StatusID 
		 ORDER BY s.LastName, s.FirstName`
	);
}

/**
 * Get a single student by ID
 * 
 * @param studentId - Student ID (string)
 * @returns Student object or null if not found
 */
export async function getStudentById(studentId: string): Promise<Student | null> {
	const students = await executeQuery<StudentRow[]>(
		`SELECT s.*, st.StatusName 
		 FROM students s 
		 LEFT JOIN status st ON s.StatusID = st.StatusID 
		 WHERE s.StudentID = ?`,
		[studentId]
	);
	
	return students.length > 0 ? students[0] : null;
}

/**
 * Get students enrolled in a specific section
 * 
 * @param sectionId - Section ID
 * @returns Array of students in the section
 */
export async function getStudentsBySection(sectionId: number): Promise<Student[]> {
	return executeQuery<StudentRow[]>(
		`SELECT s.*, st.StatusName 
		 FROM students s 
		 LEFT JOIN status st ON s.StatusID = st.StatusID 
		 INNER JOIN section_students ss ON s.StudentID = ss.StudentID 
		 WHERE ss.SectionID = ? 
		 ORDER BY s.LastName, s.FirstName`,
		[sectionId]
	);
}

/**
 * Search students by name or ID
 * 
 * @param searchTerm - Search term to match against name or ID
 * @returns Array of matching students
 */
export async function searchStudents(searchTerm: string): Promise<Student[]> {
	const term = `%${searchTerm}%`;
	return executeQuery<StudentRow[]>(
		`SELECT s.*, st.StatusName 
		 FROM students s 
		 LEFT JOIN status st ON s.StatusID = st.StatusID 
		 WHERE s.StudentID LIKE ? 
		    OR s.FirstName LIKE ? 
		    OR s.LastName LIKE ?
		 ORDER BY s.LastName, s.FirstName`,
		[term, term, term]
	);
}

// ============================================================================
// CREATE OPERATIONS
// ============================================================================

/**
 * Create a new student
 * 
 * @param studentData - Student data to insert
 * @returns Insert result
 */
export async function createStudent(
	studentData: CreateStudentData
): Promise<ResultSetHeader> {
	const { studentId, firstName, lastName, middleName, statusId, yearLevel, userId } = studentData;
	
	return executeQuery<ResultSetHeader>(
		`INSERT INTO students (StudentID, FirstName, LastName, MiddleName, StatusID, YearLevel, UserID) 
		 VALUES (?, ?, ?, ?, ?, ?, ?)`,
		[studentId, firstName, lastName, middleName ?? null, statusId, yearLevel, userId ?? null]
	);
}

// ============================================================================
// UPDATE OPERATIONS
// ============================================================================

/**
 * Update student information
 * 
 * @param studentId - Student ID to update
 * @param studentData - New student data
 * @returns Update result
 */
export async function updateStudent(
	studentId: string,
	studentData: UpdateStudentData
): Promise<ResultSetHeader> {
	const { firstName, lastName, middleName, statusId, yearLevel } = studentData;
	
	return executeQuery<ResultSetHeader>(
		`UPDATE students 
		 SET FirstName = ?, LastName = ?, MiddleName = ?, StatusID = ?, YearLevel = ? 
		 WHERE StudentID = ?`,
		[firstName, lastName, middleName ?? null, statusId, yearLevel, studentId]
	);
}

// ============================================================================
// DELETE OPERATIONS
// ============================================================================

/**
 * Delete a student
 * 
 * Note: This may fail if student has enrollments. Consider deactivating instead.
 * 
 * @param studentId - Student ID to delete
 * @returns Delete result
 */
export async function deleteStudent(studentId: string): Promise<ResultSetHeader> {
	return executeQuery<ResultSetHeader>(
		'DELETE FROM students WHERE StudentID = ?',
		[studentId]
	);
}

// ============================================================================
// SECTION ENROLLMENT
// ============================================================================

/**
 * Add a student to a section
 * 
 * @param sectionId - Section ID
 * @param studentId - Student ID
 * @returns Insert result
 */
export async function addStudentToSection(
	sectionId: number,
	studentId: string
): Promise<ResultSetHeader> {
	return executeQuery<ResultSetHeader>(
		'INSERT INTO section_students (SectionID, StudentID) VALUES (?, ?)',
		[sectionId, studentId]
	);
}

/**
 * Remove a student from a section
 * 
 * @param sectionId - Section ID
 * @param studentId - Student ID
 * @returns Delete result
 */
export async function removeStudentFromSection(
	sectionId: number,
	studentId: string
): Promise<ResultSetHeader> {
	return executeQuery<ResultSetHeader>(
		'DELETE FROM section_students WHERE SectionID = ? AND StudentID = ?',
		[sectionId, studentId]
	);
}
