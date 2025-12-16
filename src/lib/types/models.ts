/**
 * Data Model Types
 * 
 * These types represent the core entities in the school management system.
 * They mirror the database schema with TypeScript type safety.
 */

// ============================================================================
// USER & AUTHENTICATION
// ============================================================================

/**
 * User role in the system
 */
export type UserRole = 'Admin' | 'Teacher' | 'Student';

/**
 * User entity from the database
 */
export interface User {
	UserID: number;
	Email: string;
	Password?: string; // Excluded when returning to client
	Role: UserRole;
	StatusID: number;
	CreatedAt?: Date;
}

/**
 * User without sensitive information (safe for client)
 */
export type SafeUser = Omit<User, 'Password'>;

// ============================================================================
// STUDENT
// ============================================================================

/**
 * Student entity from the database
 */
export interface Student {
	StudentID: string;
	FirstName: string;
	LastName: string;
	MiddleName: string | null;
	StatusID: number;
	YearLevel: string;
	UserID: number | null;
	StatusName?: string; // From JOIN with status table
	CreatedAt?: Date;
}

/**
 * Data required to create a new student
 */
export interface CreateStudentData {
	studentId: string;
	firstName: string;
	lastName: string;
	middleName?: string;
	statusId: number;
	yearLevel: string;
	userId?: number | null;
}

/**
 * Data for updating an existing student
 */
export interface UpdateStudentData {
	firstName: string;
	lastName: string;
	middleName?: string;
	statusId: number;
	yearLevel: string;
}

// ============================================================================
// TEACHER
// ============================================================================

/**
 * Teacher role within the school
 */
export type TeacherRole = 'Regular' | 'Department Head' | 'Coordinator';

/**
 * Teacher entity from the database
 */
export interface Teacher {
	TeacherID: number;
	FirstName: string;
	LastName: string;
	MiddleName: string | null;
	Role: TeacherRole;
	StatusID: number;
	UserID: number | null;
	StatusName?: string; // From JOIN with status table
	Email?: string; // From JOIN with users table
	CreatedAt?: Date;
}

/**
 * Data required to create a new teacher
 */
export interface CreateTeacherData {
	firstName: string;
	lastName: string;
	middleName?: string;
	role: TeacherRole;
	statusId: number;
	email?: string;
}

/**
 * Data for updating an existing teacher
 */
export interface UpdateTeacherData {
	firstName: string;
	lastName: string;
	middleName?: string;
	role: TeacherRole;
	statusId: number;
}

// ============================================================================
// SUBJECT
// ============================================================================

/**
 * Subject entity from the database
 */
export interface Subject {
	SubjectID: number;
	subject_name: string;
	subject_code: string | null;
	StatusID: number;
	StatusName?: string; // From JOIN with status table
	CreatedAt?: Date;
}

/**
 * Data required to create a new subject
 */
export interface CreateSubjectData {
	subjectName: string;
	subjectCode?: string;
	statusId: number;
}

/**
 * Data for updating an existing subject
 */
export interface UpdateSubjectData {
	subjectName: string;
	subjectCode?: string;
	statusId: number;
}

// ============================================================================
// SECTION
// ============================================================================

/**
 * Section entity from the database
 */
export interface Section {
	SectionID: number;
	SectionName: string;
	YearLevel: string;
	StatusID: number;
	Adviser?: number | null;
	StatusName?: string; // From JOIN with status table
	SubjectCount?: number; // Computed field
	TotalStudents?: number; // Computed field
	CreatedAt?: Date;
}

/**
 * Data required to create a new section
 */
export interface CreateSectionData {
	sectionName: string;
	yearLevel: string;
	adviserId?: number | null;
	statusId?: number;
}

/**
 * Data for updating an existing section
 */
export interface UpdateSectionData {
	sectionName: string;
	yearLevel: string;
	adviserId?: number | null;
	statusId: number;
}

// ============================================================================
// SECTION-SUBJECT RELATIONSHIP
// ============================================================================

/**
 * Per-day schedule configuration
 */
export interface DaySchedule {
	start: string | null;
	end: string | null;
	teacher: number | null;
	room: number | null;
}

/**
 * Weekly schedule configuration
 */
export interface WeeklySchedule {
	monday?: DaySchedule;
	tuesday?: DaySchedule;
	wednesday?: DaySchedule;
	thursday?: DaySchedule;
	friday?: DaySchedule;
	saturday?: DaySchedule;
}

/**
 * Subject assigned to a section with schedule details
 */
export interface SectionSubject {
	SectionID: number;
	SubjectID: number;
	subject_name: string;
	subject_code: string | null;
	TeacherID: number | null;
	TeacherName: string | null;
	RoomID: number | null;
	RoomName: string | null;
	StartTime: string | null;
	EndTime: string | null;
	EnrolledStudents?: number;
	AssignedAt?: Date;
	
	// Day flags
	Monday: number;
	Tuesday: number;
	Wednesday: number;
	Thursday: number;
	Friday: number;
	Saturday: number;
	
	// Per-day schedule
	MondayStart: string | null;
	MondayEnd: string | null;
	MondayTeacher: number | null;
	MondayRoom: number | null;
	
	TuesdayStart: string | null;
	TuesdayEnd: string | null;
	TuesdayTeacher: number | null;
	TuesdayRoom: number | null;
	
	WednesdayStart: string | null;
	WednesdayEnd: string | null;
	WednesdayTeacher: number | null;
	WednesdayRoom: number | null;
	
	ThursdayStart: string | null;
	ThursdayEnd: string | null;
	ThursdayTeacher: number | null;
	ThursdayRoom: number | null;
	
	FridayStart: string | null;
	FridayEnd: string | null;
	FridayTeacher: number | null;
	FridayRoom: number | null;
	
	SaturdayStart: string | null;
	SaturdayEnd: string | null;
	SaturdayTeacher: number | null;
	SaturdayRoom: number | null;
}

// ============================================================================
// ENROLLMENT
// ============================================================================

/**
 * Enrollment status
 */
export type EnrollmentStatus = 'Active' | 'Inactive' | 'Dropped';

/**
 * Student enrollment in a subject within a section
 */
export interface SubjectEnrollment {
	SectionID: number;
	SubjectID: number;
	StudentID: string;
	FirstName: string;
	LastName: string;
	MiddleName: string | null;
	YearLevel: string;
	EnrollmentStatus: EnrollmentStatus;
	StudentStatus: string;
	EnrolledAt?: Date;
}

// ============================================================================
// ROOM
// ============================================================================

/**
 * Room entity from the database
 */
export interface Room {
	RoomID: number;
	RoomName: string;
	Capacity?: number;
	Building?: string;
}

// ============================================================================
// STATUS
// ============================================================================

/**
 * Status entity from the database
 */
export interface Status {
	StatusID: number;
	StatusName: string;
}

// ============================================================================
// DATABASE RESULT TYPES
// ============================================================================

/**
 * Result from MySQL INSERT operation
 */
export interface InsertResult {
	insertId: number;
	affectedRows: number;
}

/**
 * Result from MySQL UPDATE/DELETE operation
 */
export interface ModifyResult {
	affectedRows: number;
	changedRows?: number;
}
