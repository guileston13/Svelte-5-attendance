/**
 * Attendance Utilities
 * 
 * Client-side utility functions for attendance management.
 * These utilities handle date formatting, attendance calculations,
 * and UI-related logic.
 */

import type { 
	AttendanceStatusDisplay, 
	StudentAttendanceData,
	CalendarDay 
} from '$lib/types';

// ============================================================================
// CONSTANTS
// ============================================================================

/**
 * Attendance status values
 */
export const ATTENDANCE_STATUS = {
	PRESENT: 'present',
	ABSENT: 'absent',
	LATE: 'late',
	EXCUSED: 'excused'
} as const;

/**
 * Colors for attendance status display
 */
export const ATTENDANCE_COLORS: Record<string, string> = {
	present: '#27ae60',
	absent: '#e74c3c',
	late: '#f39c12',
	excused: '#3498db'
};

/**
 * Month options for dropdowns
 */
export const MONTH_OPTIONS = [
	{ value: '01', label: 'January' },
	{ value: '02', label: 'February' },
	{ value: '03', label: 'March' },
	{ value: '04', label: 'April' },
	{ value: '05', label: 'May' },
	{ value: '06', label: 'June' },
	{ value: '07', label: 'July' },
	{ value: '08', label: 'August' },
	{ value: '09', label: 'September' },
	{ value: '10', label: 'October' },
	{ value: '11', label: 'November' },
	{ value: '12', label: 'December' }
] as const;

/**
 * Day mapping for weekday patterns
 */
const DAY_MAP: Record<string, number> = {
	'Su': 0, 'M': 1, 'T': 2, 'W': 3, 'Th': 4, 'F': 5, 'S': 6
};

// ============================================================================
// WEEKDAY PATTERN UTILITIES
// ============================================================================

/**
 * Parse weekday pattern string to day numbers
 * 
 * @param weekdaysPattern - Pattern like 'MW', 'TTh', 'MWF', etc.
 * @returns Array of day numbers (0=Sunday, 6=Saturday)
 * 
 * @example
 * parseWeekdayPattern('MW') // [1, 3] (Monday, Wednesday)
 * parseWeekdayPattern('TTh') // [2, 4] (Tuesday, Thursday)
 */
export function parseWeekdayPattern(weekdaysPattern: string | null): number[] {
	if (!weekdaysPattern) return [];

	const days = new Set<number>();
	let i = 0;

	while (i < weekdaysPattern.length) {
		// Check for two-character patterns first (Su, Th)
		if (i < weekdaysPattern.length - 1) {
			const twoChar = weekdaysPattern.substring(i, i + 2);
			if (DAY_MAP[twoChar] !== undefined) {
				days.add(DAY_MAP[twoChar]);
				i += 2;
				continue;
			}
		}

		// Check single character
		const oneChar = weekdaysPattern.charAt(i);
		if (DAY_MAP[oneChar] !== undefined) {
			days.add(DAY_MAP[oneChar]);
		}
		i++;
	}

	return Array.from(days).sort((a, b) => a - b);
}

/**
 * Check if a date matches the weekday pattern
 * 
 * @param date - Date to check
 * @param weekdaysPattern - Pattern like 'MW', 'TTh', 'MWF'
 * @returns True if date matches pattern
 */
export function matchesWeekdayPattern(
	date: Date | string,
	weekdaysPattern: string | null
): boolean {
	if (!weekdaysPattern) return false;

	const dateObj = typeof date === 'string' ? new Date(date) : date;
	const dayOfWeek = dateObj.getDay();
	const allowedDays = parseWeekdayPattern(weekdaysPattern);

	return allowedDays.includes(dayOfWeek);
}

/**
 * Get human-readable description of weekday pattern
 * 
 * @param weekdaysPattern - Pattern like 'MW', 'TTh', 'MWF'
 * @returns Description like "Monday & Wednesday"
 */
export function getWeekdayDescription(weekdaysPattern: string | null): string {
	if (!weekdaysPattern) return '';

	const descriptions: Record<string, string> = {
		'M': 'Monday',
		'T': 'Tuesday',
		'W': 'Wednesday',
		'Th': 'Thursday',
		'F': 'Friday',
		'S': 'Saturday',
		'Su': 'Sunday',
		'MW': 'Monday & Wednesday',
		'TTh': 'Tuesday & Thursday',
		'MWF': 'Monday, Wednesday & Friday',
		'TThS': 'Tuesday, Thursday & Saturday',
		'MTWThF': 'Monday to Friday',
		'Daily': 'Every day'
	};

	return descriptions[weekdaysPattern] || weekdaysPattern;
}

// ============================================================================
// CALENDAR GENERATION
// ============================================================================

/**
 * Generate calendar days for a month, optionally filtered by weekday pattern
 * 
 * @param year - Year (YYYY)
 * @param month - Month (MM or M)
 * @param weekdaysPattern - Optional pattern like 'MW', 'TTh', 'MWF' (if null, excludes weekends only)
 * @returns Array of day objects
 */
export function generateSchoolDays(
	year: string,
	month: string,
	weekdaysPattern: string | null = null
): CalendarDay[] {
	const daysInMonth = new Date(parseInt(year), parseInt(month), 0).getDate();
	const days: CalendarDay[] = [];

	for (let day = 1; day <= daysInMonth; day++) {
		const date = new Date(parseInt(year), parseInt(month) - 1, day);
		const dayOfWeek = date.getDay();

		let includeDay = false;

		if (weekdaysPattern) {
			// Filter by specific weekday pattern
			includeDay = matchesWeekdayPattern(date, weekdaysPattern);
		} else {
			// Default: exclude weekends only
			includeDay = dayOfWeek !== 0 && dayOfWeek !== 6;
		}

		if (includeDay) {
			days.push({
				day: day.toString().padStart(2, '0'),
				date: `${year}-${month.padStart(2, '0')}-${day.toString().padStart(2, '0')}`,
				dayName: date.toLocaleDateString('en-US', { weekday: 'short' }),
				dayOfWeek: dayOfWeek
			});
		}
	}

	return days;
}

// ============================================================================
// ATTENDANCE CALCULATIONS
// ============================================================================

/**
 * Calculate attendance statistics for a student
 * 
 * @param attendanceRecord - Student's attendance record (date -> status)
 * @returns Statistics object with counts and percentage
 */
export function calculateAttendanceStats(
	attendanceRecord: Record<string, AttendanceStatusDisplay | string> | undefined
): { present: number; absent: number; total: number; percentage: number } {
	if (!attendanceRecord || typeof attendanceRecord !== 'object') {
		return { present: 0, absent: 0, total: 0, percentage: 0 };
	}

	const records = Object.values(attendanceRecord);
	const present = records.filter(status => status === 'present' || status === 'late').length;
	const absent = records.filter(status => status === 'absent').length;
	const total = records.length;
	const percentage = total > 0 ? Math.round((present / total) * 100) : 0;

	return { present, absent, total, percentage };
}

// ============================================================================
// DATA EXPORT
// ============================================================================

/**
 * Export attendance data to CSV format
 * 
 * @param students - Array of student objects
 * @param days - Array of day objects
 * @param attendanceData - Attendance records by student ID
 * @param _metadata - Additional information (unused, for future extensibility)
 * @returns CSV string
 */
export function exportToCSV(
	students: Array<{ StudentID: string; FirstName: string; LastName: string }>,
	days: CalendarDay[],
	attendanceData: Record<string, { attendance: Record<string, { status: string }> }>,
	_metadata: Record<string, unknown> = {}
): string {
	const headers = [
		'Student ID',
		'Student Name',
		...days.map(day => day.date),
		'Present',
		'Absent',
		'Total',
		'Percentage'
	];

	const rows = students.map(student => {
		const studentAttendance = attendanceData[student.StudentID]?.attendance || {};
		const attendanceRow = days.map(day => {
			const record = studentAttendance[day.date];
			const status = record?.status || 'absent';
			return status === 'present' || status === 'late' ? 'P' : 'A';
		});

		// Calculate stats
		const statusMap: Record<string, AttendanceStatusDisplay> = {};
		for (const day of days) {
			const record = studentAttendance[day.date];
			statusMap[day.date] = (record?.status as AttendanceStatusDisplay) || 'absent';
		}
		const stats = calculateAttendanceStats(statusMap);

		return [
			student.StudentID,
			`${student.FirstName} ${student.LastName}`,
			...attendanceRow,
			stats.present,
			stats.absent,
			stats.total,
			`${stats.percentage}%`
		];
	});

	// Build CSV content with proper escaping
	const csvContent = [headers, ...rows]
		.map(row => row.map(field => `"${field}"`).join(','))
		.join('\n');

	return csvContent;
}

// ============================================================================
// UI HELPERS
// ============================================================================

/**
 * Get attendance status color for display
 * 
 * @param status - Attendance status
 * @returns Color hex code
 */
export function getAttendanceColor(status: string): string {
	switch (status.toLowerCase()) {
		case 'present':
			return ATTENDANCE_COLORS.present;
		case 'absent':
			return ATTENDANCE_COLORS.absent;
		case 'late':
			return ATTENDANCE_COLORS.late;
		case 'excused':
			return ATTENDANCE_COLORS.excused;
		default:
			return '#95a5a6'; // Gray for unknown status
	}
}

/**
 * Format date for display
 * 
 * @param dateString - Date string (YYYY-MM-DD)
 * @returns Formatted date like "Mon, Jan 15"
 */
export function formatDate(dateString: string): string {
	const date = new Date(dateString);
	return date.toLocaleDateString('en-US', {
		weekday: 'short',
		month: 'short',
		day: 'numeric'
	});
}

/**
 * Get month name from month number
 * 
 * @param monthNumber - Month number (1-12)
 * @returns Month name
 */
export function getMonthName(monthNumber: string | number): string {
	const months = [
		'January', 'February', 'March', 'April', 'May', 'June',
		'July', 'August', 'September', 'October', 'November', 'December'
	];
	const index = parseInt(String(monthNumber)) - 1;
	return months[index] || '';
}

// ============================================================================
// PERMISSION HELPERS
// ============================================================================

type UserRole = 'Admin' | 'Teacher' | 'Student' | string;

interface Session {
	role?: UserRole;
	[key: string]: unknown;
}

/**
 * Check if user has attendance permission
 * 
 * @param session - User session
 * @param action - Action being performed
 * @returns Whether user has permission
 */
export function hasAttendancePermission(
	session: Session | null,
	action: 'view' | 'edit' | 'delete' | 'export' = 'view'
): boolean {
	if (!session || !session.role) return false;

	const role = session.role;

	switch (action) {
		case 'view':
		case 'edit':
		case 'export':
			return ['Admin', 'Teacher'].includes(role);
		case 'delete':
			return role === 'Admin';
		default:
			return false;
	}
}

/**
 * Filter sections based on user role
 * 
 * @param sections - All sections
 * @param session - User session
 * @returns Filtered sections
 */
export function filterSectionsByRole<T>(
	sections: T[],
	session: Session | null
): T[] {
	if (!session || !session.role) return [];

	if (session.role === 'Admin' || session.role === 'Teacher') {
		return sections;
	}

	// Students have no access to attendance sections
	return [];
}

// ============================================================================
// DEFAULT EXPORT
// ============================================================================

export default {
	generateSchoolDays,
	parseWeekdayPattern,
	matchesWeekdayPattern,
	getWeekdayDescription,
	calculateAttendanceStats,
	exportToCSV,
	getAttendanceColor,
	formatDate,
	getMonthName,
	hasAttendancePermission,
	filterSectionsByRole,
	ATTENDANCE_STATUS,
	ATTENDANCE_COLORS,
	MONTH_OPTIONS
};
