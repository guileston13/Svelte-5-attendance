/**
 * Section Service
 * 
 * Handles CRUD operations for sections, subject assignments, and student enrollments.
 * This is one of the more complex services due to the relationships between
 * sections, subjects, teachers, and students.
 */

import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { executeQuery } from './database';
import type { 
	Section, 
	SectionSubject, 
	SubjectEnrollment,
	CreateSectionData, 
	UpdateSectionData,
	WeeklySchedule,
	Student
} from '$lib/types';

// ============================================================================
// TYPE DEFINITIONS
// ============================================================================

interface SectionRow extends RowDataPacket, Section {}
interface SectionSubjectRow extends RowDataPacket, SectionSubject {}
interface EnrollmentRow extends RowDataPacket, SubjectEnrollment {}
interface StudentRow extends RowDataPacket, Student {}

// ============================================================================
// SECTION CRUD
// ============================================================================

/**
 * Get all sections with aggregated counts
 * 
 * @returns Array of sections with subject and student counts
 */
export async function getAllSections(): Promise<Section[]> {
	return executeQuery<SectionRow[]>(`
		SELECT 
			s.SectionID,
			s.SectionName,
			s.StatusID,
			st.StatusName,
			COUNT(DISTINCT ss.SubjectID) as SubjectCount,
			COUNT(DISTINCT se.StudentID) as TotalStudents,
			s.CreatedAt
		FROM sections s
		LEFT JOIN status st ON s.StatusID = st.StatusID
		LEFT JOIN section_subjects ss ON s.SectionID = ss.SectionID
		LEFT JOIN subject_enrollments se ON s.SectionID = se.SectionID AND se.Status = 'Active'
		GROUP BY s.SectionID, s.SectionName, s.StatusID, st.StatusName, s.CreatedAt
		ORDER BY s.SectionName
	`);
}

/**
 * Get sections assigned to a specific teacher
 * 
 * Returns sections where the teacher has any subject assignment.
 * 
 * @param teacherId - Teacher ID
 * @returns Array of sections for this teacher
 */
export async function getSectionsByTeacher(teacherId: number): Promise<Section[]> {
	return executeQuery<SectionRow[]>(`
		SELECT DISTINCT
			s.SectionID,
			s.SectionName,
			s.StatusID,
			st.StatusName,
			COUNT(DISTINCT ss.SubjectID) as SubjectCount,
			COUNT(DISTINCT se.StudentID) as TotalStudents,
			s.CreatedAt
		FROM sections s
		INNER JOIN section_subjects ss ON s.SectionID = ss.SectionID
		LEFT JOIN status st ON s.StatusID = st.StatusID
		LEFT JOIN subject_enrollments se ON s.SectionID = se.SectionID AND se.Status = 'Active'
		WHERE ss.TeacherID = ?
		   OR ss.MondayTeacher = ?
		   OR ss.TuesdayTeacher = ?
		   OR ss.WednesdayTeacher = ?
		   OR ss.ThursdayTeacher = ?
		   OR ss.FridayTeacher = ?
		   OR ss.SaturdayTeacher = ?
		GROUP BY s.SectionID, s.SectionName, s.StatusID, st.StatusName, s.CreatedAt
		ORDER BY s.SectionName
	`, [teacherId, teacherId, teacherId, teacherId, teacherId, teacherId, teacherId]);
}

/**
 * Get a single section by ID
 * 
 * @param sectionId - Section ID
 * @returns Section object or null if not found
 */
export async function getSectionById(sectionId: number): Promise<Section | null> {
	const sections = await executeQuery<SectionRow[]>(
		'SELECT * FROM sections WHERE SectionID = ?',
		[sectionId]
	);
	return sections.length > 0 ? sections[0] : null;
}

/**
 * Create a new section
 * 
 * @param sectionData - Section data
 * @returns Insert result
 */
export async function createSection(
	sectionData: CreateSectionData
): Promise<ResultSetHeader> {
	const { sectionName, statusId = 1 } = sectionData;
	return executeQuery<ResultSetHeader>(
		'INSERT INTO sections (SectionName, StatusID) VALUES (?, ?)',
		[sectionName, statusId]
	);
}

/**
 * Update a section
 * 
 * @param sectionId - Section ID
 * @param sectionData - Updated data
 * @returns Update result
 */
export async function updateSection(
	sectionId: number,
	sectionData: UpdateSectionData
): Promise<ResultSetHeader> {
	const { sectionName, statusId } = sectionData;
	return executeQuery<ResultSetHeader>(
		'UPDATE sections SET SectionName = ?, StatusID = ? WHERE SectionID = ?',
		[sectionName, statusId, sectionId]
	);
}

/**
 * Delete a section
 * 
 * @param sectionId - Section ID
 * @returns Delete result
 */
export async function deleteSection(sectionId: number): Promise<ResultSetHeader> {
	return executeQuery<ResultSetHeader>(
		'DELETE FROM sections WHERE SectionID = ?',
		[sectionId]
	);
}

// ============================================================================
// SECTION-SUBJECT MANAGEMENT
// ============================================================================

/**
 * Get all subjects assigned to a section with full schedule details
 * 
 * @param sectionId - Section ID
 * @returns Array of section-subject assignments
 */
export async function getSectionSubjects(sectionId: number): Promise<SectionSubject[]> {
	return executeQuery<SectionSubjectRow[]>(`
		SELECT 
			ss.SectionID,
			ss.SubjectID,
			sub.subject_name,
			sub.subject_code,
			ss.TeacherID,
			CONCAT(t.FirstName, ' ', t.LastName) as TeacherName,
			COUNT(DISTINCT se.StudentID) as EnrolledStudents,
			ss.CreatedAt as AssignedAt,
			ss.StartTime,
			ss.EndTime,
			ss.RoomID,
			r.RoomName,
			ss.Monday, ss.Tuesday, ss.Wednesday, ss.Thursday, ss.Friday, ss.Saturday,
			ss.MondayStart, ss.MondayEnd, ss.MondayTeacher, ss.MondayRoom,
			ss.TuesdayStart, ss.TuesdayEnd, ss.TuesdayTeacher, ss.TuesdayRoom,
			ss.WednesdayStart, ss.WednesdayEnd, ss.WednesdayTeacher, ss.WednesdayRoom,
			ss.ThursdayStart, ss.ThursdayEnd, ss.ThursdayTeacher, ss.ThursdayRoom,
			ss.FridayStart, ss.FridayEnd, ss.FridayTeacher, ss.FridayRoom,
			ss.SaturdayStart, ss.SaturdayEnd, ss.SaturdayTeacher, ss.SaturdayRoom
		FROM section_subjects ss
		JOIN subjects sub ON ss.SubjectID = sub.SubjectID
		LEFT JOIN teachers t ON ss.TeacherID = t.TeacherID
		LEFT JOIN subject_enrollments se ON ss.SectionID = se.SectionID 
			AND ss.SubjectID = se.SubjectID 
			AND se.Status = 'Active'
		LEFT JOIN room r ON ss.RoomID = r.RoomID
		WHERE ss.SectionID = ?
		GROUP BY ss.SectionID, ss.SubjectID, sub.subject_name, sub.subject_code,
			ss.TeacherID, t.FirstName, t.LastName, 
			ss.CreatedAt, ss.StartTime, ss.EndTime, ss.RoomID, r.RoomName,
			ss.Monday, ss.Tuesday, ss.Wednesday, ss.Thursday, ss.Friday, ss.Saturday,
			ss.MondayStart, ss.MondayEnd, ss.MondayTeacher, ss.MondayRoom,
			ss.TuesdayStart, ss.TuesdayEnd, ss.TuesdayTeacher, ss.TuesdayRoom,
			ss.WednesdayStart, ss.WednesdayEnd, ss.WednesdayTeacher, ss.WednesdayRoom,
			ss.ThursdayStart, ss.ThursdayEnd, ss.ThursdayTeacher, ss.ThursdayRoom,
			ss.FridayStart, ss.FridayEnd, ss.FridayTeacher, ss.FridayRoom,
			ss.SaturdayStart, ss.SaturdayEnd, ss.SaturdayTeacher, ss.SaturdayRoom
		ORDER BY sub.subject_name
	`, [sectionId]);
}

/**
 * Add a subject to a section with full schedule
 * 
 * @param sectionId - Section ID
 * @param subjectId - Subject ID
 * @param teacherId - Default teacher (optional)
 * @param roomId - Default room (optional)
 * @param startTime - Default start time (optional)
 * @param endTime - Default end time (optional)
 * @param monday - Monday flag (0 or 1)
 * @param tuesday - Tuesday flag
 * @param wednesday - Wednesday flag
 * @param thursday - Thursday flag
 * @param friday - Friday flag
 * @param saturday - Saturday flag
 * @param schedule - Per-day schedule details
 * @returns Insert result
 */
export async function addSubjectToSection(
	sectionId: number,
	subjectId: number,
	teacherId: number | null = null,
	roomId: number | null = null,
	startTime: string | null = null,
	endTime: string | null = null,
	monday = 0,
	tuesday = 0,
	wednesday = 0,
	thursday = 0,
	friday = 0,
	saturday = 0,
	schedule: WeeklySchedule = {}
): Promise<ResultSetHeader> {
	return executeQuery<ResultSetHeader>(`
		INSERT INTO section_subjects (
			SectionID, SubjectID, TeacherID, RoomID, StartTime, EndTime, 
			Monday, Tuesday, Wednesday, Thursday, Friday, Saturday,
			MondayStart, MondayEnd, MondayTeacher, MondayRoom,
			TuesdayStart, TuesdayEnd, TuesdayTeacher, TuesdayRoom,
			WednesdayStart, WednesdayEnd, WednesdayTeacher, WednesdayRoom,
			ThursdayStart, ThursdayEnd, ThursdayTeacher, ThursdayRoom,
			FridayStart, FridayEnd, FridayTeacher, FridayRoom,
			SaturdayStart, SaturdayEnd, SaturdayTeacher, SaturdayRoom
		) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
	`, [
		sectionId, subjectId, teacherId, roomId, startTime, endTime,
		monday, tuesday, wednesday, thursday, friday, saturday,
		schedule.monday?.start ?? null, schedule.monday?.end ?? null, schedule.monday?.teacher ?? null, schedule.monday?.room ?? null,
		schedule.tuesday?.start ?? null, schedule.tuesday?.end ?? null, schedule.tuesday?.teacher ?? null, schedule.tuesday?.room ?? null,
		schedule.wednesday?.start ?? null, schedule.wednesday?.end ?? null, schedule.wednesday?.teacher ?? null, schedule.wednesday?.room ?? null,
		schedule.thursday?.start ?? null, schedule.thursday?.end ?? null, schedule.thursday?.teacher ?? null, schedule.thursday?.room ?? null,
		schedule.friday?.start ?? null, schedule.friday?.end ?? null, schedule.friday?.teacher ?? null, schedule.friday?.room ?? null,
		schedule.saturday?.start ?? null, schedule.saturday?.end ?? null, schedule.saturday?.teacher ?? null, schedule.saturday?.room ?? null
	]);
}

/**
 * Add a subject to a section (simple version, no schedule)
 * 
 * @param sectionId - Section ID
 * @param subjectId - Subject ID
 * @returns Insert result
 */
export async function addSubjectToSectionSimple(
	sectionId: number,
	subjectId: number
): Promise<ResultSetHeader> {
	return executeQuery<ResultSetHeader>(
		'INSERT INTO section_subjects (SectionID, SubjectID) VALUES (?, ?)',
		[sectionId, subjectId]
	);
}

/**
 * Update section-subject assignment
 * 
 * @param sectionId - Section ID
 * @param subjectId - Subject ID
 * @param teacherId - Teacher ID
 * @param roomId - Room ID
 * @param startTime - Start time
 * @param endTime - End time
 * @param monday - Monday flag
 * @param tuesday - Tuesday flag
 * @param wednesday - Wednesday flag
 * @param thursday - Thursday flag
 * @param friday - Friday flag
 * @param saturday - Saturday flag
 * @param schedule - Per-day schedule
 * @returns Update result
 */
export async function updateSectionSubject(
	sectionId: number,
	subjectId: number,
	teacherId: number | null,
	roomId: number | null,
	startTime: string | null,
	endTime: string | null,
	monday: number,
	tuesday: number,
	wednesday: number,
	thursday: number,
	friday: number,
	saturday: number,
	schedule: WeeklySchedule = {}
): Promise<ResultSetHeader> {
	return executeQuery<ResultSetHeader>(`
		UPDATE section_subjects SET 
			TeacherID = ?, RoomID = ?, StartTime = ?, EndTime = ?, 
			Monday = ?, Tuesday = ?, Wednesday = ?, Thursday = ?, Friday = ?, Saturday = ?,
			MondayStart = ?, MondayEnd = ?, MondayTeacher = ?, MondayRoom = ?,
			TuesdayStart = ?, TuesdayEnd = ?, TuesdayTeacher = ?, TuesdayRoom = ?,
			WednesdayStart = ?, WednesdayEnd = ?, WednesdayTeacher = ?, WednesdayRoom = ?,
			ThursdayStart = ?, ThursdayEnd = ?, ThursdayTeacher = ?, ThursdayRoom = ?,
			FridayStart = ?, FridayEnd = ?, FridayTeacher = ?, FridayRoom = ?,
			SaturdayStart = ?, SaturdayEnd = ?, SaturdayTeacher = ?, SaturdayRoom = ?
		WHERE SectionID = ? AND SubjectID = ?
	`, [
		teacherId, roomId, startTime, endTime,
		monday, tuesday, wednesday, thursday, friday, saturday,
		schedule.monday?.start ?? null, schedule.monday?.end ?? null, schedule.monday?.teacher ?? null, schedule.monday?.room ?? null,
		schedule.tuesday?.start ?? null, schedule.tuesday?.end ?? null, schedule.tuesday?.teacher ?? null, schedule.tuesday?.room ?? null,
		schedule.wednesday?.start ?? null, schedule.wednesday?.end ?? null, schedule.wednesday?.teacher ?? null, schedule.wednesday?.room ?? null,
		schedule.thursday?.start ?? null, schedule.thursday?.end ?? null, schedule.thursday?.teacher ?? null, schedule.thursday?.room ?? null,
		schedule.friday?.start ?? null, schedule.friday?.end ?? null, schedule.friday?.teacher ?? null, schedule.friday?.room ?? null,
		schedule.saturday?.start ?? null, schedule.saturday?.end ?? null, schedule.saturday?.teacher ?? null, schedule.saturday?.room ?? null,
		sectionId, subjectId
	]);
}

/**
 * Remove a subject from a section
 * 
 * @param sectionId - Section ID
 * @param subjectId - Subject ID
 * @returns Delete result
 */
export async function removeSubjectFromSection(
	sectionId: number,
	subjectId: number
): Promise<ResultSetHeader> {
	return executeQuery<ResultSetHeader>(
		'DELETE FROM section_subjects WHERE SectionID = ? AND SubjectID = ?',
		[sectionId, subjectId]
	);
}

// ============================================================================
// STUDENT ENROLLMENT
// ============================================================================

/**
 * Get students enrolled in a subject within a section
 * 
 * @param sectionId - Section ID
 * @param subjectId - Subject ID
 * @returns Array of enrolled students
 */
export async function getSubjectEnrollments(
	sectionId: number,
	subjectId: number
): Promise<SubjectEnrollment[]> {
	return executeQuery<EnrollmentRow[]>(`
		SELECT 
			se.SectionID,
			se.SubjectID,
			se.StudentID,
			s.FirstName,
			s.LastName,
			s.MiddleName,
			s.YearLevel,
			se.Status as EnrollmentStatus,
			se.EnrolledAt,
			stat.StatusName as StudentStatus
		FROM subject_enrollments se
		JOIN students s ON se.StudentID = s.StudentID
		LEFT JOIN status stat ON s.StatusID = stat.StatusID
		WHERE se.SectionID = ? AND se.SubjectID = ?
		ORDER BY s.LastName, s.FirstName
	`, [sectionId, subjectId]);
}

/**
 * Get students available for enrollment (not yet enrolled in the subject)
 * 
 * @param sectionId - Section ID
 * @param subjectId - Subject ID
 * @returns Array of available students
 */
export async function getAvailableStudentsForSubject(
	sectionId: number,
	subjectId: number
): Promise<Student[]> {
	return executeQuery<StudentRow[]>(`
		SELECT DISTINCT
			s.StudentID,
			s.FirstName,
			s.LastName,
			s.MiddleName,
			s.YearLevel,
			stat.StatusName
		FROM students s
		LEFT JOIN status stat ON s.StatusID = stat.StatusID
		WHERE s.StatusID = 1
		AND s.StudentID NOT IN (
			SELECT se.StudentID 
			FROM subject_enrollments se 
			WHERE se.SectionID = ? AND se.SubjectID = ? AND se.Status = 'Active'
		)
		ORDER BY s.LastName, s.FirstName
	`, [sectionId, subjectId]);
}

/**
 * Enroll a student in a subject within a section
 * 
 * Checks for existing enrollments to prevent duplicates.
 * 
 * @param sectionId - Section ID
 * @param subjectId - Subject ID
 * @param studentId - Student ID
 * @returns Insert result
 * @throws Error if student is already enrolled
 */
export async function enrollStudentInSubject(
	sectionId: number,
	subjectId: number,
	studentId: string
): Promise<ResultSetHeader> {
	// Check if student is already enrolled in this subject
	const existing = await executeQuery<RowDataPacket[]>(`
		SELECT se.SectionID, s.SectionName 
		FROM subject_enrollments se
		JOIN sections s ON se.SectionID = s.SectionID
		WHERE se.SubjectID = ? AND se.StudentID = ? AND se.Status = 'Active'
	`, [subjectId, studentId]);

	if (existing.length > 0) {
		const existingSection = existing[0];
		if (existingSection.SectionID === sectionId) {
			throw new Error('Student is already enrolled in this subject in this section');
		} else {
			throw new Error(`Student is already enrolled in this subject in section "${existingSection.SectionName}"`);
		}
	}

	return executeQuery<ResultSetHeader>(`
		INSERT INTO subject_enrollments (SectionID, SubjectID, StudentID, Status) 
		VALUES (?, ?, ?, 'Active')
	`, [sectionId, subjectId, studentId]);
}

/**
 * Remove a student from subject enrollment
 * 
 * @param sectionId - Section ID
 * @param subjectId - Subject ID
 * @param studentId - Student ID
 * @returns Delete result
 */
export async function unenrollStudentFromSubject(
	sectionId: number,
	subjectId: number,
	studentId: string
): Promise<ResultSetHeader> {
	return executeQuery<ResultSetHeader>(
		'DELETE FROM subject_enrollments WHERE SectionID = ? AND SubjectID = ? AND StudentID = ?',
		[sectionId, subjectId, studentId]
	);
}

/**
 * Update teacher assignment for a subject in section
 * 
 * @param sectionId - Section ID
 * @param subjectId - Subject ID
 * @param teacherId - New teacher ID
 * @returns Update result
 */
export async function updateSubjectTeacher(
	sectionId: number,
	subjectId: number,
	teacherId: number
): Promise<ResultSetHeader> {
	return executeQuery<ResultSetHeader>(
		'UPDATE section_subjects SET TeacherID = ? WHERE SectionID = ? AND SubjectID = ?',
		[teacherId, sectionId, subjectId]
	);
}
