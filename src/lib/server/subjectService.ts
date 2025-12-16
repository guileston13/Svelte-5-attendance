/**
 * Subject Service
 * 
 * Handles CRUD operations for subjects.
 */

import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { executeQuery } from './database';
import type { Subject, CreateSubjectData, UpdateSubjectData } from '$lib/types';

// ============================================================================
// TYPE DEFINITIONS
// ============================================================================

/**
 * Subject row from database query
 */
interface SubjectRow extends RowDataPacket, Subject {}

// ============================================================================
// READ OPERATIONS
// ============================================================================

/**
 * Get all subjects with their status
 * 
 * @returns Array of subjects sorted by name
 */
export async function getAllSubjects(): Promise<Subject[]> {
	return executeQuery<SubjectRow[]>(
		`SELECT s.*, st.StatusName 
		 FROM subjects s 
		 LEFT JOIN status st ON s.StatusID = st.StatusID
		 ORDER BY s.subject_name`
	);
}

/**
 * Get a single subject by ID
 * 
 * @param subjectId - Subject ID
 * @returns Subject object or null if not found
 */
export async function getSubjectById(subjectId: number): Promise<Subject | null> {
	const subjects = await executeQuery<SubjectRow[]>(
		`SELECT s.* 
		 FROM subjects s 
		 WHERE s.SubjectID = ?`,
		[subjectId]
	);
	
	return subjects.length > 0 ? subjects[0] : null;
}

/**
 * Get subjects assigned to a section
 * 
 * Includes teacher information and enrolled student count.
 * 
 * @param sectionId - Section ID
 * @returns Array of subjects with teacher info
 */
export async function getSubjectsBySection(sectionId: number): Promise<Subject[]> {
	return executeQuery<SubjectRow[]>(
		`SELECT s.*, 
		        CONCAT(t.FirstName, ' ', t.LastName) as TeacherName,
		        COUNT(ss.StudentID) as EnrolledStudents
		 FROM subjects s 
		 LEFT JOIN section_subjects sec_sub ON s.SubjectID = sec_sub.SubjectID
		 LEFT JOIN teachers t ON sec_sub.TeacherID = t.TeacherID
		 LEFT JOIN section_students ss ON sec_sub.SectionID = ss.SectionID
		 WHERE sec_sub.SectionID = ? 
		 GROUP BY s.SubjectID, t.TeacherID
		 ORDER BY s.subject_name`,
		[sectionId]
	);
}

// ============================================================================
// CREATE OPERATIONS
// ============================================================================

/**
 * Create a new subject
 * 
 * @param subjectData - Subject data to insert
 * @returns Insert result
 */
export async function createSubject(
	subjectData: CreateSubjectData
): Promise<ResultSetHeader> {
	const { subjectName, subjectCode, statusId } = subjectData;
	
	return executeQuery<ResultSetHeader>(
		`INSERT INTO subjects (subject_name, subject_code, StatusID) 
		 VALUES (?, ?, ?)`,
		[subjectName, subjectCode ?? null, statusId]
	);
}

// ============================================================================
// UPDATE OPERATIONS
// ============================================================================

/**
 * Update subject information
 * 
 * @param subjectId - Subject ID to update
 * @param subjectData - New subject data
 * @returns Update result
 */
export async function updateSubject(
	subjectId: number,
	subjectData: UpdateSubjectData
): Promise<ResultSetHeader> {
	const { subjectName, subjectCode, statusId } = subjectData;
	
	return executeQuery<ResultSetHeader>(
		`UPDATE subjects 
		 SET subject_name = ?, subject_code = ?, StatusID = ? 
		 WHERE SubjectID = ?`,
		[subjectName, subjectCode ?? null, statusId, subjectId]
	);
}

// ============================================================================
// DELETE OPERATIONS
// ============================================================================

/**
 * Delete a subject
 * 
 * Note: This may fail if subject is assigned to sections.
 * 
 * @param subjectId - Subject ID to delete
 * @returns Delete result
 */
export async function deleteSubject(subjectId: number): Promise<ResultSetHeader> {
	return executeQuery<ResultSetHeader>(
		'DELETE FROM subjects WHERE SubjectID = ?',
		[subjectId]
	);
}
