/**
 * Client Utilities - Main Entry Point
 * 
 * Re-exports all client-side utility functions.
 * Usage: import { formatDate, handleLogout } from '$lib/utils';
 */

// Attendance utilities
export {
	ATTENDANCE_STATUS,
	ATTENDANCE_COLORS,
	MONTH_OPTIONS,
	parseWeekdayPattern,
	matchesWeekdayPattern,
	getWeekdayDescription,
	generateSchoolDays,
	calculateAttendanceStats,
	exportToCSV,
	getAttendanceColor,
	formatDate,
	getMonthName,
	hasAttendancePermission,
	filterSectionsByRole
} from './attendance';

// Logout utilities
export {
	handleLogout,
	handleSessionExpired
} from './logout';

// Face detection utilities (browser-only)
export {
	loadModels as loadFaceModels,
	areModelsLoaded as areFaceModelsLoaded,
	centerCropToCanvas,
	detectFace,
	detectFaceSimple,
	hasFacePresent,
	captureFrame,
	compareDescriptors,
	facesMatch,
	TARGET_WIDTH as FACE_TARGET_WIDTH,
	TARGET_HEIGHT as FACE_TARGET_HEIGHT
} from './face';
