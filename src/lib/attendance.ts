/**
 * Attendance Utility Module
 * 
 * Provides helper functions for attendance tracking, calculations,
 * and data formatting throughout the application.
 */

// ============================================================================
// TYPES
// ============================================================================

export interface DayInfo {
	day: string;
	date: string;
	dayName: string;
	dayOfWeek: number;
}

export interface AttendanceStats {
	present: number;
	absent: number;
	total: number;
	percentage: number;
}

export interface AttendanceRecord {
	[date: string]: string;
}

export interface StudentAttendanceData {
	[studentId: string]: AttendanceRecord;
}

// ============================================================================
// CONSTANTS
// ============================================================================

export const ATTENDANCE_STATUS = {
	PRESENT: 'present',
	ABSENT: 'absent',
	LATE: 'late',
	EXCUSED: 'excused'
} as const;

export const ATTENDANCE_COLORS: Record<string, string> = {
	[ATTENDANCE_STATUS.PRESENT]: '#27ae60',
	[ATTENDANCE_STATUS.ABSENT]: '#e74c3c',
	[ATTENDANCE_STATUS.LATE]: '#f39c12',
	[ATTENDANCE_STATUS.EXCUSED]: '#3498db'
};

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
];

// ============================================================================
// WEEKDAY PATTERN UTILITIES
// ============================================================================

const DAY_MAP: Record<string, number> = {
	'Su': 0, 'M': 1, 'T': 2, 'W': 3, 'Th': 4, 'F': 5, 'S': 6
};

/**
 * Parse weekday pattern string to day numbers
 * @param weekdaysPattern - Pattern like 'MW', 'TTh', 'MWF', etc.
 * @returns Array of day numbers (0=Sunday, 6=Saturday)
 */
export function parseWeekdayPattern(weekdaysPattern: string | null | undefined): number[] {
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
 */
export function matchesWeekdayPattern(date: Date | string, weekdaysPattern: string): boolean {
	if (!weekdaysPattern) return false;
	
	const dateObj = typeof date === 'string' ? new Date(date) : date;
	const dayOfWeek = dateObj.getDay();
	const allowedDays = parseWeekdayPattern(weekdaysPattern);
	
	return allowedDays.includes(dayOfWeek);
}

/**
 * Get human-readable description of weekday pattern
 */
export function getWeekdayDescription(weekdaysPattern: string): string {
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
// SCHOOL DAYS GENERATION
// ============================================================================

/**
 * Generate calendar days filtered by weekday pattern
 * @param year - Year (YYYY)
 * @param month - Month (MM)
 * @param weekdaysPattern - Optional pattern like 'MW', 'TTh', 'MWF' (if null, excludes weekends only)
 * @returns Array of day objects
 */
export function generateSchoolDays(
	year: string,
	month: string,
	weekdaysPattern: string | null = null
): DayInfo[] {
	const daysInMonth = new Date(parseInt(year), parseInt(month), 0).getDate();
	const days: DayInfo[] = [];
	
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
// ATTENDANCE STATISTICS
// ============================================================================

/**
 * Calculate attendance statistics for a student
 */
export function calculateAttendanceStats(attendanceRecord: AttendanceRecord | null | undefined): AttendanceStats {
	if (!attendanceRecord || typeof attendanceRecord !== 'object') {
		return { present: 0, absent: 0, total: 0, percentage: 0 };
	}
	
	const records = Object.values(attendanceRecord);
	const present = records.filter(status => status === 'present').length;
	const absent = records.filter(status => status === 'absent').length;
	const total = records.length;
	const percentage = total > 0 ? Math.round((present / total) * 100) : 0;
	
	return { present, absent, total, percentage };
}

/**
 * Generate mock attendance data for demo purposes
 */
export function generateMockAttendance(
	students: Array<{ StudentID: string }>,
	days: DayInfo[],
	presentRate = 0.85
): StudentAttendanceData {
	const attendanceData: StudentAttendanceData = {};
	
	students.forEach(student => {
		attendanceData[student.StudentID] = {};
		days.forEach(day => {
			// Generate random attendance based on present rate
			const isPresent = Math.random() < presentRate;
			attendanceData[student.StudentID][day.date] = isPresent ? 'present' : 'absent';
		});
	});
	
	return attendanceData;
}

// ============================================================================
// EXPORT / FORMATTING
// ============================================================================

/**
 * Export attendance data to CSV format
 */
export function exportToCSV(
	students: Array<{ StudentID: string; FirstName: string; LastName: string }>,
	days: DayInfo[],
	attendanceData: StudentAttendanceData
): string {
	const headers = ['Student ID', 'Student Name', ...days.map(day => day.date), 'Present', 'Absent', 'Total', 'Percentage'];
	
	const rows = students.map(student => {
		const stats = calculateAttendanceStats(attendanceData[student.StudentID]);
		const attendanceRow = days.map(day => {
			const status = attendanceData[student.StudentID]?.[day.date] || 'absent';
			return status === 'present' ? 'P' : 'A';
		});
		
		return [
			student.StudentID,
			`${student.FirstName} ${student.LastName}`,
			...attendanceRow,
			stats.present.toString(),
			stats.absent.toString(),
			stats.total.toString(),
			`${stats.percentage}%`
		];
	});
	
	const csvContent = [headers, ...rows]
		.map(row => row.map(field => `"${field}"`).join(','))
		.join('\n');
	
	return csvContent;
}

/**
 * Get attendance status color
 */
export function getAttendanceColor(status: string): string {
	switch (status) {
		case 'present':
			return '#27ae60';
		case 'absent':
			return '#e74c3c';
		case 'late':
			return '#f39c12';
		case 'excused':
			return '#3498db';
		default:
			return '#95a5a6';
	}
}

/**
 * Format date for display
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
// PERMISSIONS
// ============================================================================

interface Session {
	role?: string;
}

/**
 * Validate attendance permissions
 */
export function hasAttendancePermission(session: Session | null | undefined, action = 'view'): boolean {
	if (!session || !session.role) return false;
	
	const role = session.role;
	
	switch (action) {
		case 'view':
			return ['Admin', 'Teacher'].includes(role);
		case 'edit':
			return ['Admin', 'Teacher'].includes(role);
		case 'delete':
			return role === 'Admin';
		case 'export':
			return ['Admin', 'Teacher'].includes(role);
		default:
			return false;
	}
}

/**
 * Filter sections based on user role
 */
export function filterSectionsByRole<T>(sections: T[], session: Session | null | undefined): T[] {
	if (!session || !session.role) return [];
	
	if (session.role === 'Admin') {
		return sections;
	}
	
	if (session.role === 'Teacher') {
		// In a real implementation, this would filter by teacher assignments
		// For now, return all sections
		return sections;
	}
	
	// Students have no access to attendance
	return [];
}
