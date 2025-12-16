/**
 * Report Service
 *
 * Handles attendance report data retrieval and formatting.
 * Provides data for PDF/CSV export and report display.
 */

import type { RowDataPacket } from "mysql2/promise";
import { executeQuery } from "./database";
import type {
  Teacher,
  ReportData,
  AttendanceReportStudent,
  ScheduleInfo,
} from "$lib/types";

// ============================================================================
// TYPE DEFINITIONS
// ============================================================================

interface TeacherRow extends RowDataPacket {
  TeacherID: number;
  FirstName: string;
  LastName: string;
  MiddleName: string | null;
}

interface TeacherSubjectRow extends RowDataPacket {
  SectionID: number;
  SubjectID: number;
  SectionName: string;
  subject_name: string;
  subject_code: string | null;
  TeacherID: number | null;
  MondayTeacher: number | null;
  TuesdayTeacher: number | null;
  WednesdayTeacher: number | null;
  ThursdayTeacher: number | null;
  FridayTeacher: number | null;
}

interface ScheduleRow extends RowDataPacket {
  SectionID: number;
  SubjectID: number;
  SectionName: string;
  subject_name: string;
  subject_code: string | null;
  RoomName: string | null;
  TeacherID: number | null;
  StartTime: string | null;
  EndTime: string | null;
  Monday: number;
  Tuesday: number;
  Wednesday: number;
  Thursday: number;
  Friday: number;
  MondayStart: string | null;
  MondayEnd: string | null;
  TuesdayStart: string | null;
  TuesdayEnd: string | null;
  WednesdayStart: string | null;
  WednesdayEnd: string | null;
  ThursdayStart: string | null;
  ThursdayEnd: string | null;
  FridayStart: string | null;
  FridayEnd: string | null;
}

interface AttendanceRecordRow extends RowDataPacket {
  student_id: string;
  StudentID: string;
  FirstName: string;
  LastName: string;
  MiddleName: string | null;
  YearLevel: number;
  attendance_date: Date | string;
  login_time: string | null;
  status: string;
  day_of_week_name: string;
}

interface StudentRow extends RowDataPacket {
  StudentID: string;
  FirstName: string;
  LastName: string;
  MiddleName: string | null;
  YearLevel: number;
}

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

/**
 * Format date to YYYY-MM-DD string without timezone issues
 *
 * @param date - Date to format
 * @returns Formatted date string
 */
function formatDateString(date: Date | string): string {
  if (typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return date;
  }

  const d = new Date(date);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

// ============================================================================
// TEACHER DATA
// ============================================================================

/**
 * Get all teachers for admin report view
 *
 * @returns List of active teachers
 */
export async function getAllTeachersForReports(): Promise<Teacher[]> {
  return executeQuery<TeacherRow[]>(`
		SELECT 
			TeacherID,
			FirstName,
			LastName,
			MiddleName
		FROM teachers
		WHERE StatusID = 1
		ORDER BY LastName, FirstName
	`);
}

/**
 * Get subjects taught by a teacher
 *
 * Includes all day-specific assignments, not just primary teacher.
 *
 * @param teacherId - Teacher ID
 * @returns List of subjects with section info
 */
export async function getTeacherSubjects(
  teacherId: number
): Promise<TeacherSubjectRow[]> {
  return executeQuery<TeacherSubjectRow[]>(
    `
		SELECT DISTINCT
			ss.SectionID,
			ss.SubjectID,
			s.SectionName,
			sub.subject_name,
			sub.subject_code,
			ss.TeacherID,
			ss.MondayTeacher,
			ss.TuesdayTeacher,
			ss.WednesdayTeacher,
			ss.ThursdayTeacher,
			ss.FridayTeacher
		FROM section_subjects ss
		JOIN sections s ON ss.SectionID = s.SectionID
		JOIN subjects sub ON ss.SubjectID = sub.SubjectID
		WHERE (ss.TeacherID = ?
			OR ss.MondayTeacher = ? 
			OR ss.TuesdayTeacher = ? 
			OR ss.WednesdayTeacher = ? 
			OR ss.ThursdayTeacher = ? 
			OR ss.FridayTeacher = ?)
			AND s.StatusID = 1
		ORDER BY sub.subject_name, s.SectionName
	`,
    [teacherId, teacherId, teacherId, teacherId, teacherId, teacherId]
  );
}

// ============================================================================
// ATTENDANCE REPORTS
// ============================================================================

/**
 * Get complete attendance report data
 *
 * Retrieves all data needed for attendance reports:
 * - Section and subject info
 * - Schedule information
 * - All enrolled students
 * - Attendance records within date range
 * - Summary statistics per student
 *
 * @param sectionId - Section ID
 * @param subjectId - Subject ID
 * @param startDate - Start date (YYYY-MM-DD)
 * @param endDate - End date (YYYY-MM-DD)
 * @param _teacherId - Optional teacher ID for filtering (currently unused)
 * @returns Complete report data
 */
export async function getAttendanceReportData(
  sectionId: number,
  subjectId: number,
  startDate: string,
  endDate: string,
  _teacherId: number | null = null
): Promise<{ success: boolean; reportData: ReportData }> {
  // Get schedule information
  const scheduleData = await executeQuery<ScheduleRow[]>(
    `
		SELECT 
			ss.*,
			s.SectionName,
			sub.subject_name,
			sub.subject_code,
			r.RoomName,
			ss.StartTime,
			ss.EndTime,
			ss.Monday,
			ss.Tuesday,
			ss.Wednesday,
			ss.Thursday,
			ss.Friday,
			ss.MondayStart,
			ss.MondayEnd,
			ss.TuesdayStart,
			ss.TuesdayEnd,
			ss.WednesdayStart,
			ss.WednesdayEnd,
			ss.ThursdayStart,
			ss.ThursdayEnd,
			ss.FridayStart,
			ss.FridayEnd
		FROM section_subjects ss
		JOIN sections s ON ss.SectionID = s.SectionID
		JOIN subjects sub ON ss.SubjectID = sub.SubjectID
		LEFT JOIN room r ON ss.RoomID = r.RoomID
		WHERE ss.SectionID = ? AND ss.SubjectID = ?
	`,
    [sectionId, subjectId]
  );

  if (scheduleData.length === 0) {
    throw new Error("Section subject not found");
  }

  const schedule = scheduleData[0];

  // Build human-readable schedule string
  const scheduleParts: string[] = [];
  if (schedule.Monday === 1) {
    scheduleParts.push(
      `M - ${schedule.MondayStart || ""} - ${schedule.MondayEnd || ""}`
    );
  }
  if (schedule.Tuesday === 1) {
    scheduleParts.push(
      `T - ${schedule.TuesdayStart || ""} - ${schedule.TuesdayEnd || ""}`
    );
  }
  if (schedule.Wednesday === 1) {
    scheduleParts.push(
      `W - ${schedule.WednesdayStart || ""} - ${schedule.WednesdayEnd || ""}`
    );
  }
  if (schedule.Thursday === 1) {
    scheduleParts.push(
      `Th - ${schedule.ThursdayStart || ""} - ${schedule.ThursdayEnd || ""}`
    );
  }
  if (schedule.Friday === 1) {
    scheduleParts.push(
      `F - ${schedule.FridayStart || ""} - ${schedule.FridayEnd || ""}`
    );
  }

  const scheduleTime = scheduleParts.join(", ");

  // Get teacher name
  let teacherName = "Not Assigned";
  if (schedule.TeacherID) {
    const teachers = await executeQuery<TeacherRow[]>(
      `
			SELECT 
				TeacherID,
				CONCAT(FirstName, ' ', COALESCE(MiddleName, ''), ' ', LastName) AS FullName,
				FirstName,
				LastName
			FROM teachers
			WHERE TeacherID = ?
		`,
      [schedule.TeacherID]
    );

    if (teachers.length > 0) {
      teacherName = (
        teachers[0] as TeacherRow & { FullName: string }
      ).FullName.trim();
    }
  }

  // Get attendance records
  const attendanceRecords = await executeQuery<AttendanceRecordRow[]>(
    `
		SELECT 
			ar.student_id,
			ar.attendance_date,
			ar.login_time,
			ar.status,
		
			s.StudentID,
			s.FirstName,
			s.LastName,
			s.MiddleName,
			s.YearLevel,
			DAYNAME(ar.attendance_date) AS day_of_week_name
		FROM attendance_records ar
		JOIN students s ON ar.student_id = s.StudentID
		WHERE ar.section_id = ? 
			AND ar.subject_id = ?
			AND ar.attendance_date BETWEEN ? AND ?
			AND ar.status IN ('Present', 'Absent', 'Late')
		ORDER BY s.LastName, s.FirstName, ar.attendance_date
	`,
    [sectionId, subjectId, startDate, endDate]
  );

  // Get all enrolled students
  const students = await executeQuery<StudentRow[]>(
    `
		SELECT DISTINCT
			s.StudentID,
			s.FirstName,
			s.LastName,
			s.MiddleName,
			s.YearLevel
		FROM students s
		JOIN subject_enrollments se ON s.StudentID = se.StudentID
		WHERE se.SectionID = ?
			AND se.SubjectID = ?
			AND se.Status = 'Active'
		ORDER BY s.LastName, s.FirstName
	`,
    [sectionId, subjectId]
  );

  // Get unique attendance dates
  const attendanceDateSet = new Set(
    attendanceRecords.map((r) => formatDateString(r.attendance_date))
  );
  const attendanceDates = Array.from(attendanceDateSet).sort();

  // Initialize attendance data for each student
  type StudentAttendanceData = {
    student: {
      StudentID: string;
      FirstName: string;
      LastName: string;
      MiddleName: string | null;
      YearLevel: number;
    };
    attendance: Record<
      string,
      {
        status: "present" | "absent";
        displayStatus: "P" | "A" | "L";
        recordedAt?: Date | null;
        dayOfWeek?: string;
        teacher?: string;
      }
    >;
    summary: {
      present: number;
      absent: number;
      total: number;
      percentage?: number;
    };
  };

  const attendanceData: Record<string, StudentAttendanceData> = {};

  for (const student of students) {
    attendanceData[student.StudentID] = {
      student: {
        StudentID: student.StudentID,
        FirstName: student.FirstName,
        LastName: student.LastName,
        MiddleName: student.MiddleName,
        YearLevel: student.YearLevel,
      },
      attendance: {},
      summary: {
        present: 0,
        absent: 0,
        total: attendanceDates.length,
      },
    };
  }

  // Fill in attendance records (Late counts as present)
  for (const record of attendanceRecords) {
    const dateStr = formatDateString(record.attendance_date);
    const studentId = record.StudentID;

    if (!attendanceData[studentId]) continue;

    let status: "present" | "absent" = "absent";
    let displayStatus: "P" | "A" | "L" = "A";

    if (record.status === "Present") {
      status = "present";
      displayStatus = "P";
      attendanceData[studentId].summary.present++;
    } else if (record.status === "Late") {
      status = "present";
      displayStatus = "L";
      attendanceData[studentId].summary.present++;
    } else {
      attendanceData[studentId].summary.absent++;
    }

    attendanceData[studentId].attendance[dateStr] = {
      status,
      displayStatus,
      dayOfWeek: record.day_of_week_name,
      teacher: teacherName,
    };
  }

  // Fill in absent for missing dates
  for (const student of students) {
    for (const date of attendanceDates) {
      if (!attendanceData[student.StudentID].attendance[date]) {
        attendanceData[student.StudentID].attendance[date] = {
          status: "absent",
          displayStatus: "A",
        };
        attendanceData[student.StudentID].summary.absent++;
      }
    }
  }

  // Calculate percentages
  for (const data of Object.values(attendanceData)) {
    if (data.summary.total > 0) {
      data.summary.percentage = Math.round(
        (data.summary.present / data.summary.total) * 100
      );
    } else {
      data.summary.percentage = 0;
    }
  }

  // Build schedule info
  const scheduleInfo: ScheduleInfo[] = [
    {
      startTime: schedule.StartTime,
      endTime: schedule.EndTime,
      scheduleTime,
      teacher: teacherName,
      teacherId: schedule.TeacherID,
    },
  ];

  // Transform to array format expected by reports
  const studentsArray: AttendanceReportStudent[] = Object.values(
    attendanceData
  ).map((data) => ({
    student: data.student,
    attendance: data.attendance,
    summary: data.summary,
  }));

  return {
    success: true,
    reportData: {
      section: {
        id: sectionId,
        name: schedule.SectionName,
      },
      subject: {
        id: subjectId,
        name: schedule.subject_name,
        code: schedule.subject_code || "",
      },
      dateRange: {
        start: startDate,
        end: endDate,
      },
      schedule: scheduleInfo,
      attendanceDates,
      students: studentsArray,
      totalStudents: students.length,
      teacher: teacherName,
      scheduleTime,
      roomName: schedule.RoomName || "",
    },
  };
}

/**
 * Get schedule information for a section and subject
 *
 * @param sectionId - Section ID
 * @param subjectId - Subject ID
 * @returns Schedule information or null
 */
export async function getSubjectSchedule(
  sectionId: number,
  subjectId: number
): Promise<ScheduleRow | null> {
  const result = await executeQuery<ScheduleRow[]>(
    `
		SELECT 
			Monday, Tuesday, Wednesday, Thursday, Friday,
			MondayStart, MondayEnd, MondayTeacher,
			TuesdayStart, TuesdayEnd, TuesdayTeacher,
			WednesdayStart, WednesdayEnd, WednesdayTeacher,
			ThursdayStart, ThursdayEnd, ThursdayTeacher,
			FridayStart, FridayEnd, FridayTeacher
		FROM section_subjects
		WHERE SectionID = ? AND SubjectID = ?
	`,
    [sectionId, subjectId]
  );

  return result[0] || null;
}
