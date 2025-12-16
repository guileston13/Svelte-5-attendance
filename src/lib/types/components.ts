/**
 * Component Types
 * 
 * Types for Svelte component props and events.
 */

import type { UserSession } from './auth';
import type { Student, Section, Subject, Teacher, SectionSubject } from './models';
import type { CalendarDay, SimpleAttendanceMap, StudentAttendanceStats } from './attendance';

// ============================================================================
// SIDEBAR COMPONENT
// ============================================================================

/**
 * Sidebar menu item
 */
export interface MenuItem {
	href: string;
	icon: string;
	text: string;
	isActive?: boolean;
}

/**
 * Sidebar component props
 */
export interface SidebarProps {
	session: UserSession;
	currentSection?: string;
	sidebarOpen?: boolean;
	isMobile?: boolean;
}

// ============================================================================
// BREADCRUMB COMPONENT
// ============================================================================

/**
 * Breadcrumb item
 */
export interface BreadcrumbItem {
	label: string;
	icon?: string;
	href?: string;
	action?: () => void;
	clickable?: boolean;
	active?: boolean;
}

/**
 * Breadcrumb component props
 */
export interface BreadcrumbProps {
	items: BreadcrumbItem[];
	onNavigate?: (item: BreadcrumbItem, index: number) => void;
}

// ============================================================================
// ATTENDANCE TABLE COMPONENT
// ============================================================================

/**
 * Attendance table component props
 */
export interface AttendanceTableProps {
	students: Student[];
	days: CalendarDay[];
	attendanceData: SimpleAttendanceMap;
	readOnly?: boolean;
}

/**
 * Attendance change event detail
 */
export interface AttendanceChangeEvent {
	studentId: string;
	date: string;
	status: string;
	previousStatus: string;
}

/**
 * Classroom statistics computed from attendance data
 */
export interface ClassroomStats {
	totalStudents: number;
	totalDays: number;
	totalRecords: number;
	overallAttendance: number;
}

// ============================================================================
// ATTENDANCE SUMMARY COMPONENT
// ============================================================================

/**
 * Attendance summary component props
 */
export interface AttendanceSummaryProps {
	students: Student[];
	attendanceData: SimpleAttendanceMap;
	sectionName?: string;
	subjectName?: string;
	monthName?: string;
	year?: string;
	totalDays?: number;
}

/**
 * Overall attendance statistics for summary
 */
export interface OverallStats {
	totalStudents: number;
	totalDays: number;
	averageAttendance: number;
	totalPresent: number;
	totalAbsent: number;
	perfectAttendance: number;
	lowAttendance: number;
}

/**
 * Attendance grade
 */
export interface AttendanceGrade {
	grade: 'A' | 'B' | 'C' | 'D' | 'F';
	color: string;
	description: string;
}

// ============================================================================
// MODAL COMPONENTS
// ============================================================================

/**
 * Base modal props
 */
export interface ModalProps {
	isOpen: boolean;
	title: string;
	onClose: () => void;
}

/**
 * Confirmation modal props
 */
export interface ConfirmModalProps extends ModalProps {
	message: string;
	confirmText?: string;
	cancelText?: string;
	onConfirm: () => void;
	danger?: boolean;
}

// ============================================================================
// FORM COMPONENTS
// ============================================================================

/**
 * Form field props
 */
export interface FormFieldProps {
	label: string;
	name: string;
	type?: 'text' | 'email' | 'password' | 'number' | 'select' | 'textarea';
	value?: string | number;
	placeholder?: string;
	required?: boolean;
	disabled?: boolean;
	error?: string;
	options?: Array<{ value: string | number; label: string }>;
}

/**
 * Student form data
 */
export interface StudentFormData {
	studentId: string;
	firstName: string;
	lastName: string;
	middleName: string;
	statusId: string;
	yearLevel: string;
}

/**
 * Teacher form data
 */
export interface TeacherFormData {
	firstName: string;
	lastName: string;
	middleName: string;
	role: string;
	statusId: string;
	email: string;
}

/**
 * Section form data
 */
export interface SectionFormData {
	sectionName: string;
	statusId: string;
}

/**
 * Subject form data
 */
export interface SubjectFormData {
	subjectName: string;
	subjectCode: string;
	statusId: string;
}

// ============================================================================
// DATA TABLE COMPONENTS
// ============================================================================

/**
 * Table column definition
 */
export interface TableColumn<T = unknown> {
	key: keyof T | string;
	label: string;
	sortable?: boolean;
	width?: string;
	align?: 'left' | 'center' | 'right';
	render?: (value: unknown, row: T) => string;
}

/**
 * Table sort state
 */
export interface TableSortState {
	column: string;
	direction: 'asc' | 'desc';
}

// ============================================================================
// DASHBOARD COMPONENTS
// ============================================================================

/**
 * Dashboard stat card props
 */
export interface StatCardProps {
	title: string;
	value: number | string;
	icon?: string;
	color?: string;
	trend?: {
		value: number;
		direction: 'up' | 'down';
	};
}

/**
 * Admin dashboard stats
 */
export interface AdminDashboardStats {
	totalSections: number;
	totalStudents: number;
	totalTeachers: number;
	totalSubjects: number;
}

/**
 * Teacher dashboard stats
 */
export interface TeacherDashboardStats {
	mySections: number;
	myStudents: number;
}

/**
 * Student dashboard stats
 */
export interface StudentDashboardStats {
	enrolledSections: number;
}
