/**
 * Attendance Types
 *
 * Types related to attendance tracking and reporting.
 */

// ============================================================================
// ATTENDANCE STATUS
// ============================================================================

/**
 * Attendance status values stored in database
 */
export type AttendanceStatus = "Present" | "Absent" | "Late" | "-";

/**
 * Attendance status for UI display (lowercase)
 */
export type AttendanceStatusDisplay = "present" | "absent" | "late";

// ============================================================================
// ATTENDANCE RECORD
// ============================================================================

/**
 * Single attendance record from database
 */
export interface AttendanceRecord {
  student_id: string;
  subject_id: number;
  section_id: number;
  attendance_date: Date | string;
  status: AttendanceStatus;
  login_time: string | null;
  recorded_by: number;
}

/**
 * Attendance record with student details (from JOIN)
 */
export interface AttendanceRecordWithStudent extends AttendanceRecord {
  FirstName: string;
  LastName: string;
  MiddleName: string | null;
  YearLevel: string;
}

// ============================================================================
// ATTENDANCE DATA STRUCTURES
// ============================================================================

/**
 * Attendance info for a specific date
 */
export interface AttendanceInfo {
  status: AttendanceStatusDisplay;
  recordedBy?: number;
  recordedAt?: Date;
  loginTime?: string | null;
}

/**
 * Student attendance data grouped by date
 */
export interface StudentAttendanceData {
  student: {
    StudentID: string;
    FirstName: string;
    LastName: string;
    MiddleName: string | null;
    YearLevel: number | string;
  };
  attendance: Record<string, AttendanceInfo>;
}

/**
 * Attendance data grouped by student ID
 * This is the format returned by getAttendanceRecords
 */
export type AttendanceData = Record<string, StudentAttendanceData>;

/**
 * Legacy alias for AttendanceData
 */
export type AttendanceDataMap = AttendanceData;

/**
 * Simple attendance map for UI (studentId -> date -> status)
 */
export type SimpleAttendanceMap = Record<
  string,
  Record<string, AttendanceStatusDisplay>
>;

// ============================================================================
// ATTENDANCE STATISTICS
// ============================================================================

/**
 * Attendance statistics for a period (camelCase for app use)
 */
export interface AttendanceStatistics {
  totalStudents: number;
  totalDays: number;
  totalRecords: number;
  totalPresent: number;
  totalAbsent: number;
  totalLate: number;
  attendancePercentage: number;
}

/**
 * Individual student attendance statistics
 */
export interface StudentAttendanceStats {
  present: number;
  absent: number;
  total: number;
  percentage: number;
}

// ============================================================================
// ATTENDANCE UPDATES
// ============================================================================

/**
 * Single attendance update record
 * Used for bulk updates where all fields are required
 */
export interface BulkAttendanceUpdate {
  studentId: string;
  subjectId: number;
  sectionId: number;
  date: string;
  status: AttendanceStatus;
  recordedBy: number;
}

/**
 * Single attendance update request (API)
 */
export interface AttendanceUpdateRequest {
  studentId: string;
  subjectId: number;
  sectionId: number;
  date: string;
  status: AttendanceStatus;
  recordedBy?: number;
  loginTime?: string;
}

/**
 * Legacy alias for AttendanceUpdateRequest
 */
export type AttendanceUpdate = AttendanceUpdateRequest;

// ============================================================================
// CALENDAR & SCHEDULING
// ============================================================================

/**
 * Calendar day object for attendance table
 */
export interface CalendarDay {
  day: string;
  date: string;
  dayName: string;
  dayOfWeek: number;
}

/**
 * Day of week mapping
 */
export type DayOfWeek = 0 | 1 | 2 | 3 | 4 | 5 | 6;

/**
 * Weekday pattern string (e.g., 'MW', 'TTh', 'MWF')
 */
export type WeekdayPattern = string;

// ============================================================================
// REPORTS
// ============================================================================

/**
 * Attendance report data for a student
 */
export interface StudentReportData {
  student: {
    StudentID: string;
    FirstName: string;
    LastName: string;
    MiddleName: string | null;
    YearLevel: string;
  };
  attendance: Record<
    string,
    {
      status: AttendanceStatusDisplay;
      displayStatus: string;
      recordedAt?: Date;
      dayOfWeek?: string;
      teacher?: string;
    }
  >;
  summary: {
    present: number;
    absent: number;
    total: number;
    percentage: number;
  };
}

/**
 * Schedule info for reports
 */
export interface ScheduleInfo {
  startTime: string | null;
  endTime: string | null;
  scheduleTime: string;
  teacher: string;
  teacherId: number | null;
}

/**
 * Complete attendance report data
 */
export interface AttendanceReportData {
  section: {
    id: number;
    name: string;
  };
  subject: {
    id: number;
    name: string;
    code: string;
  };
  dateRange: {
    start: string;
    end: string;
  };
  schedule: ScheduleInfo[];
  attendanceDates: string[];
  students: StudentReportData[];
  totalStudents: number;
  overallAttendancePercentage: number;
}

/**
 * Complete report data object (used by reportService)
 */
export interface ReportData {
  section: {
    id: number;
    name: string;
  };
  subject: {
    id: number;
    name: string;
    code: string;
  };
  dateRange: {
    start: string;
    end: string;
  };
  schedule: ScheduleInfo[];
  attendanceDates: string[];
  students: AttendanceReportStudent[];
  totalStudents: number;
  teacher: string;
  scheduleTime: string;
  roomName: string;
}

/**
 * Student data within attendance reports
 */
export interface AttendanceReportStudent {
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
}
