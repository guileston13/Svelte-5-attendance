/**
 * Server Services - Main Entry Point
 * 
 * Re-exports all server-side services for easy importing.
 * Usage: import { getAllStudents, authenticateUser } from '$lib/server';
 * 
 * Note: These services are server-only and cannot be imported in client code.
 */

// Database
export { executeQuery, executeTransaction, pool } from './database';

// Authentication
export {
	getSessionFromCookies,
	createSessionToken,
	parseSessionToken,
	setSessionCookie,
	clearSessionCookie,
	isAuthenticated,
	hasRole
} from './auth';

export {
	hashPassword,
	comparePassword,
	authenticateUser,
	registerUser
} from './authService';

// Users
export {
	getAllUsers,
	getUserById,
	getUserByUsername,
	createUser,
	updateUser,
	deleteUser,
	updateUserPassword,
	updateUserStatus
} from './userService';

// Students
export {
	getAllStudents,
	getStudentById,
	createStudent,
	updateStudent,
	deleteStudent,
	getStudentsBySection,
	enrollStudentInSection
} from './studentService';

// Teachers
export {
	getAllTeachers,
	getTeacherById,
	createTeacher,
	createTeacherWithUser,
	updateTeacher,
	deleteTeacher,
	getTeacherSubjectAssignments,
	assignTeacherToSubject
} from './teacherService';

// Subjects
export {
	getAllSubjects,
	getSubjectById,
	createSubject,
	updateSubject,
	deleteSubject,
	getSubjectsBySection
} from './subjectService';

// Sections
export {
	getAllSections,
	getSectionsByTeacher,
	getSectionById,
	createSection,
	updateSection,
	deleteSection,
	getSectionSubjects,
	addSubjectToSection,
	addSubjectToSectionSimple,
	updateSectionSubject,
	removeSubjectFromSection,
	getSubjectEnrollments,
	getAvailableStudentsForSubject,
	enrollStudentInSubject,
	unenrollStudentFromSubject,
	updateSubjectTeacher
} from './sectionService';

// Rooms
export {
	getAllRooms,
	getRoomById,
	createRoom,
	updateRoom,
	deleteRoom,
	getAvailableRooms
} from './roomService';

// Attendance
export {
	getAttendanceRecords,
	getEnrolledStudentsForAttendance,
	updateAttendanceRecord,
	bulkUpdateAttendance,
	generateMonthlyAttendanceRecords,
	getAttendanceStatistics,
	attendanceRecordsExist,
	getTeacherSections,
	getTeacherSubjectsInSection,
	deleteAttendanceRecords,
	getSubjectSchedule
} from './attendanceService';

// Reports
export {
	getAllTeachersForReports,
	getTeacherSubjects,
	getAttendanceReportData,
	getSubjectSchedule as getReportSubjectSchedule
} from './reportService';
