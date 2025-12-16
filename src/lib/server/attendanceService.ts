/**
 * Attendance Service
 *
 * Handles CRUD operations for attendance records, bulk updates,
 * and attendance statistics. Central service for all attendance-related
 * database operations.
 */

import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { executeQuery } from "./database";
import type {
  AttendanceRecord,
  AttendanceStatus,
  AttendanceData,
  AttendanceStatistics,
  BulkAttendanceUpdate,
  Student,
  Section,
  Subject,
} from "$lib/types";

// ============================================================================
// TYPE DEFINITIONS
// ============================================================================

interface AttendanceRow extends RowDataPacket {
  student_id: string;
  attendance_date: Date | string;
  status: string;
  recorded_by: number;

  login_time: string | null;
  FirstName: string;
  LastName: string;
  MiddleName: string | null;
  YearLevel: number;
}

interface StudentRow extends RowDataPacket, Student {}
interface SectionRow extends RowDataPacket, Section {}
interface SubjectRow extends RowDataPacket, Subject {}

interface StatisticsRow extends RowDataPacket {
  total_students: number;
  total_days: number;
  total_records: number;
  total_present: number;
  total_absent: number;
  total_late: number;
  attendance_percentage: number;
}

interface CountRow extends RowDataPacket {
  record_count: number;
}

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

/**
 * Format a date to YYYY-MM-DD string without timezone issues
 *
 * This is critical for attendance dates - we work with local dates,
 * not UTC timestamps. A student marked present on "2024-01-15" should
 * always be "2024-01-15" regardless of server timezone.
 *
 * @param date - Date object or string to format
 * @returns Date string in YYYY-MM-DD format
 */
function formatDateString(date: Date | string): string {
  // Already in correct format
  if (typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return date;
  }

  // Convert Date object using local date components (not UTC)
  if (date instanceof Date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  // Try to parse string as date
  const parsed = new Date(date);
  if (!isNaN(parsed.getTime())) {
    const year = parsed.getFullYear();
    const month = String(parsed.getMonth() + 1).padStart(2, "0");
    const day = String(parsed.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  // Return as-is if unparseable (caller should handle this case)
  return String(date);
}

/**
 * Pad month string to two digits
 *
 * @param month - Month number (1-12) as string or number
 * @returns Two-digit month string (01-12)
 */
function padMonth(month: string | number): string {
  return String(month).padStart(2, "0");
}

// ============================================================================
// ATTENDANCE RECORDS - CORE CRUD
// ============================================================================

/**
 * Get attendance records for a section/subject/month
 *
 * Returns data grouped by student for easy display in attendance tables.
 * Each student object contains their info and a map of date -> status.
 *
 * @param sectionId - Section ID
 * @param subjectId - Subject ID
 * @param year - Year (YYYY)
 * @param month - Month (1-12 or 01-12)
 * @returns Attendance data grouped by student ID
 */
export async function getAttendanceRecords(
  sectionId: number,
  subjectId: number,
  year: string,
  month: string
): Promise<AttendanceData> {
  const paddedMonth = padMonth(month);
  const startDate = `${year}-${paddedMonth}-01`;
  const endDate = `${year}-${paddedMonth}-31`;

  const records = await executeQuery<AttendanceRow[]>(
    `
		SELECT 
			ar.student_id,
			ar.attendance_date,
			ar.status,
			ar.login_time,
			ar.recorded_by,
		
			s.FirstName,
			s.LastName,
			s.MiddleName,
			s.YearLevel
		FROM attendance_records ar
		JOIN students s ON ar.student_id = s.StudentID
		WHERE ar.section_id = ? 
			AND ar.subject_id = ?
			AND ar.attendance_date BETWEEN ? AND ?
		ORDER BY s.LastName, s.FirstName, ar.attendance_date
	`,
    [sectionId, subjectId, startDate, endDate]
  );

  // Group records by student for easy consumption
  const attendanceData: AttendanceData = {};

  for (const record of records) {
    const studentId = record.student_id;

    if (!attendanceData[studentId]) {
      attendanceData[studentId] = {
        student: {
          StudentID: studentId,
          FirstName: record.FirstName,
          LastName: record.LastName,
          MiddleName: record.MiddleName,
          YearLevel: record.YearLevel,
        },
        attendance: {},
      };
    }

    const dateStr = formatDateString(record.attendance_date);
    attendanceData[studentId].attendance[dateStr] = {
      status: record.status.toLowerCase() as AttendanceStatus,
      loginTime: record.login_time,
      recordedBy: record.recorded_by,
    };
  }

  return attendanceData;
}

/**
 * Get students enrolled in a section/subject for attendance
 *
 * Returns only active students with active enrollments.
 *
 * @param sectionId - Section ID
 * @param subjectId - Subject ID
 * @returns Array of enrolled students
 */
export async function getEnrolledStudentsForAttendance(
  sectionId: number,
  subjectId: number
): Promise<Student[]> {
  return executeQuery<StudentRow[]>(
    `
		SELECT DISTINCT
			s.StudentID,
			s.FirstName,
			s.LastName,
			s.MiddleName,
			s.YearLevel,
			s.StatusID
		FROM students s
		JOIN subject_enrollments se ON s.StudentID = se.StudentID
		WHERE se.SectionID = ? 
			AND se.SubjectID = ? 
			AND se.Status = 'Active'
			AND s.StatusID = 1
		ORDER BY s.LastName, s.FirstName
	`,
    [sectionId, subjectId]
  );
}

/**
 * Update or insert a single attendance record
 *
 * Uses MySQL UPSERT pattern to handle both new records and updates.
 * Automatically sets login time for Present/Late status if not provided.
 *
 * @param studentId - Student ID
 * @param subjectId - Subject ID
 * @param sectionId - Section ID
 * @param date - Attendance date (YYYY-MM-DD)
 * @param status - Attendance status
 * @param recordedBy - User ID who recorded this
 * @param loginTime - Optional login time (HH:MM:SS)
 * @returns Database result
 */
export async function updateAttendanceRecord(
  studentId: string,
  subjectId: number,
  sectionId: number,
  date: string,
  status: AttendanceStatus,
  recordedBy: number,
  loginTime: string | null = null
): Promise<ResultSetHeader> {
  // Auto-set login time for Present/Late if not provided
  let effectiveLoginTime = loginTime;
  if (!effectiveLoginTime && (status === "Present" || status === "Late")) {
    const now = new Date();
    effectiveLoginTime = now.toTimeString().split(" ")[0]; // HH:MM:SS
  }

  return executeQuery<ResultSetHeader>(
    `
		INSERT INTO attendance_records 
			(student_id, subject_id, section_id, attendance_date, status, login_time, recorded_by)
		VALUES (?, ?, ?, ?, ?, ?, ?)
		ON DUPLICATE KEY UPDATE 
			status = VALUES(status),
			login_time = VALUES(login_time),
			recorded_by = VALUES(recorded_by)
		
	`,
    [
      studentId,
      subjectId,
      sectionId,
      date,
      status,
      effectiveLoginTime,
      recordedBy,
    ]
  );
}

/**
 * Bulk update attendance records
 *
 * Efficiently handles multiple attendance updates in a single query.
 * Uses UPSERT pattern to handle both inserts and updates.
 *
 * @param updates - Array of attendance updates
 * @returns Database result
 */
export async function bulkUpdateAttendance(
  updates: BulkAttendanceUpdate[]
): Promise<ResultSetHeader> {
  if (!updates || updates.length === 0) {
    return { affectedRows: 0 } as ResultSetHeader;
  }

  const values = updates.map((update) => [
    update.studentId,
    update.subjectId,
    update.sectionId,
    update.date,
    update.status,
    update.recordedBy,
  ]);

  const placeholders = values.map(() => "(?, ?, ?, ?, ?, ?)").join(", ");
  const flatValues = values.flat();

  return executeQuery<ResultSetHeader>(
    `
		INSERT INTO attendance_records 
			(student_id, subject_id, section_id, attendance_date, status, recorded_by)
		VALUES ${placeholders}
		ON DUPLICATE KEY UPDATE 
			status = VALUES(status),
			recorded_by = VALUES(recorded_by)
		
	`,
    flatValues
  );
}

// ============================================================================
// ATTENDANCE GENERATION
// ============================================================================

/**
 * Generate monthly attendance records for all enrolled students
 *
 * Creates blank records (status = '-') for all weekdays in the month.
 * Uses INSERT IGNORE to avoid duplicating existing records.
 *
 * @param sectionId - Section ID
 * @param subjectId - Subject ID
 * @param year - Year (YYYY)
 * @param month - Month (1-12 or 01-12)
 * @param recordedBy - User ID creating the records
 * @returns Result with message
 */
export async function generateMonthlyAttendanceRecords(
  sectionId: number,
  subjectId: number,
  year: string,
  month: string,
  recordedBy: number
): Promise<ResultSetHeader & { message: string }> {
  // Get enrolled students
  const students = await getEnrolledStudentsForAttendance(sectionId, subjectId);

  if (students.length === 0) {
    return {
      affectedRows: 0,
      message: "No enrolled students found",
    } as ResultSetHeader & { message: string };
  }

  // Generate weekdays for the month
  const startDate = new Date(parseInt(year), parseInt(month) - 1, 1);
  const endDate = new Date(parseInt(year), parseInt(month), 0);
  const weekdays: string[] = [];

  for (
    let date = new Date(startDate);
    date <= endDate;
    date.setDate(date.getDate() + 1)
  ) {
    const dayOfWeek = date.getDay();
    // Skip weekends (Sunday = 0, Saturday = 6)
    if (dayOfWeek !== 0 && dayOfWeek !== 6) {
      weekdays.push(formatDateString(date));
    }
  }

  if (weekdays.length === 0) {
    return {
      affectedRows: 0,
      message: "No weekdays in the selected month",
    } as ResultSetHeader & { message: string };
  }

  // Build records for each student x weekday combination
  const records: Array<[string, number, number, string, string, number]> = [];
  for (const student of students) {
    for (const date of weekdays) {
      records.push([
        student.StudentID,
        subjectId,
        sectionId,
        date,
        "-", // Default status - not counted in reports
        recordedBy,
      ]);
    }
  }

  // Bulk insert with IGNORE to skip duplicates
  const placeholders = records.map(() => "(?, ?, ?, ?, ?, ?)").join(", ");
  const flatValues = records.flat();

  const result = await executeQuery<ResultSetHeader>(
    `
		INSERT IGNORE INTO attendance_records 
			(student_id, subject_id, section_id, attendance_date, status, recorded_by)
		VALUES ${placeholders}
	`,
    flatValues
  );

  return {
    ...result,
    message: `Generated ${result.affectedRows} attendance records for ${students.length} students across ${weekdays.length} days`,
  };
}

// ============================================================================
// ATTENDANCE STATISTICS
// ============================================================================

/**
 * Get attendance statistics for a section/subject/month
 *
 * Calculates totals and percentages for reporting.
 *
 * @param sectionId - Section ID
 * @param subjectId - Subject ID
 * @param year - Year (YYYY)
 * @param month - Month (1-12 or 01-12)
 * @returns Attendance statistics
 */
export async function getAttendanceStatistics(
  sectionId: number,
  subjectId: number,
  year: string,
  month: string
): Promise<AttendanceStatistics> {
  const paddedMonth = padMonth(month);
  const startDate = `${year}-${paddedMonth}-01`;
  const endDate = `${year}-${paddedMonth}-31`;

  const results = await executeQuery<StatisticsRow[]>(
    `
		SELECT 
			COUNT(DISTINCT ar.student_id) as total_students,
			COUNT(DISTINCT ar.attendance_date) as total_days,
			COUNT(*) as total_records,
			SUM(CASE WHEN ar.status = 'Present' THEN 1 ELSE 0 END) as total_present,
			SUM(CASE WHEN ar.status = 'Absent' THEN 1 ELSE 0 END) as total_absent,
			SUM(CASE WHEN ar.status = 'Late' THEN 1 ELSE 0 END) as total_late,
			ROUND(
				(SUM(CASE WHEN ar.status = 'Present' OR ar.status = 'Late' THEN 1 ELSE 0 END) * 100.0) 
				/ NULLIF(SUM(CASE WHEN ar.status != '-' THEN 1 ELSE 0 END), 0),
				2
			) as attendance_percentage
		FROM attendance_records ar
		WHERE ar.section_id = ? 
			AND ar.subject_id = ?
			AND ar.attendance_date BETWEEN ? AND ?
	`,
    [sectionId, subjectId, startDate, endDate]
  );

  const row = results[0];
  return {
    totalStudents: row?.total_students ?? 0,
    totalDays: row?.total_days ?? 0,
    totalRecords: row?.total_records ?? 0,
    totalPresent: row?.total_present ?? 0,
    totalAbsent: row?.total_absent ?? 0,
    totalLate: row?.total_late ?? 0,
    attendancePercentage: row?.attendance_percentage ?? 0,
  };
}

/**
 * Check if attendance records exist for a given month
 *
 * @param sectionId - Section ID
 * @param subjectId - Subject ID
 * @param year - Year (YYYY)
 * @param month - Month (1-12 or 01-12)
 * @returns Whether records exist
 */
export async function attendanceRecordsExist(
  sectionId: number,
  subjectId: number,
  year: string,
  month: string
): Promise<boolean> {
  const paddedMonth = padMonth(month);
  const startDate = `${year}-${paddedMonth}-01`;
  const endDate = `${year}-${paddedMonth}-31`;

  const result = await executeQuery<CountRow[]>(
    `
		SELECT COUNT(*) as record_count
		FROM attendance_records 
		WHERE section_id = ? 
			AND subject_id = ?
			AND attendance_date BETWEEN ? AND ?
	`,
    [sectionId, subjectId, startDate, endDate]
  );

  return result[0].record_count > 0;
}

// ============================================================================
// TEACHER-SPECIFIC QUERIES
// ============================================================================

/**
 * Get sections accessible by a teacher
 *
 * Returns sections where the teacher has any subject assignment
 * (either as primary teacher or day-specific teacher).
 *
 * @param teacherId - Teacher ID
 * @returns Array of sections
 */
export async function getTeacherSections(
  teacherId: number
): Promise<Section[]> {
  return executeQuery<SectionRow[]>(
    `
		SELECT DISTINCT
			s.SectionID,
			s.SectionName,
			s.StatusID,
			s.CreatedAt
		FROM sections s
		JOIN section_subjects ss ON s.SectionID = ss.SectionID
		WHERE (ss.TeacherID = ? 
			OR ss.MondayTeacher = ?
			OR ss.TuesdayTeacher = ?
			OR ss.WednesdayTeacher = ?
			OR ss.ThursdayTeacher = ?
			OR ss.FridayTeacher = ?)
			AND s.StatusID = 1
		ORDER BY s.SectionName
	`,
    [teacherId, teacherId, teacherId, teacherId, teacherId, teacherId]
  );
}

/**
 * Get subjects assigned to a teacher in a specific section
 *
 * @param teacherId - Teacher ID
 * @param sectionId - Section ID
 * @returns Array of subjects
 */
export async function getTeacherSubjectsInSection(
  teacherId: number,
  sectionId: number
): Promise<Subject[]> {
  return executeQuery<SubjectRow[]>(
    `
		SELECT DISTINCT
			sub.SubjectID,
			sub.subject_name,
			sub.subject_code,
			ss.StartTime,
			ss.EndTime,
			ss.SectionID
		FROM subjects sub
		JOIN section_subjects ss ON sub.SubjectID = ss.SubjectID
		WHERE (ss.TeacherID = ?
			OR ss.MondayTeacher = ?
			OR ss.TuesdayTeacher = ?
			OR ss.WednesdayTeacher = ?
			OR ss.ThursdayTeacher = ?
			OR ss.FridayTeacher = ?)
			AND ss.SectionID = ?
			AND sub.StatusID = 1
		ORDER BY sub.subject_name
	`,
    [
      teacherId,
      teacherId,
      teacherId,
      teacherId,
      teacherId,
      teacherId,
      sectionId,
    ]
  );
}

// ============================================================================
// DELETE OPERATIONS
// ============================================================================

/**
 * Delete attendance records for a date range
 *
 * @param sectionId - Section ID
 * @param subjectId - Subject ID
 * @param startDate - Start date (YYYY-MM-DD)
 * @param endDate - End date (YYYY-MM-DD)
 * @returns Database result
 */
export async function deleteAttendanceRecords(
  sectionId: number,
  subjectId: number,
  startDate: string,
  endDate: string
): Promise<ResultSetHeader> {
  return executeQuery<ResultSetHeader>(
    `
		DELETE FROM attendance_records 
		WHERE section_id = ? 
			AND subject_id = ?
			AND attendance_date BETWEEN ? AND ?
	`,
    [sectionId, subjectId, startDate, endDate]
  );
}

/**
 * Get subject schedule information
 *
 * @param sectionId - Section ID
 * @param subjectId - Subject ID
 * @returns Schedule information or null
 */
export async function getSubjectSchedule(
  sectionId: number,
  subjectId: number
): Promise<Record<string, unknown> | null> {
  const results = await executeQuery<RowDataPacket[]>(
    `
		SELECT 
			ss.SectionID,
			ss.SubjectID,
			ss.TeacherID,
			ss.RoomID,
			ss.StartTime,
			ss.EndTime,
			ss.Monday, ss.Tuesday, ss.Wednesday, ss.Thursday, ss.Friday, ss.Saturday,
			r.RoomName,
			sec.SectionName,
			sub.subject_name,
			sub.subject_code
		FROM section_subjects ss
		JOIN sections sec ON ss.SectionID = sec.SectionID
		JOIN subjects sub ON ss.SubjectID = sub.SubjectID
		LEFT JOIN room r ON ss.RoomID = r.RoomID
		WHERE ss.SectionID = ? AND ss.SubjectID = ?
		LIMIT 1
	`,
    [sectionId, subjectId]
  );

  return results.length > 0 ? results[0] : null;
}
