/**
 * API Types
 * 
 * Types for API requests and responses.
 */

// ============================================================================
// GENERIC API RESPONSE
// ============================================================================

/**
 * Standard API response wrapper
 */
export interface ApiResponse<T = unknown> {
	success: boolean;
	data?: T;
	error?: string;
	message?: string;
}

/**
 * Paginated API response
 */
export interface PaginatedResponse<T> extends ApiResponse<T[]> {
	pagination: {
		page: number;
		limit: number;
		total: number;
		totalPages: number;
	};
}

// ============================================================================
// ATTENDANCE API
// ============================================================================

/**
 * Attendance API GET action types
 */
export type AttendanceGetAction = 'records' | 'students' | 'statistics' | 'exists';

/**
 * Attendance API POST action types
 */
export type AttendancePostAction = 'update' | 'bulkUpdate' | 'generate';

/**
 * Attendance API GET request parameters
 */
export interface AttendanceGetParams {
	sectionId: number;
	subjectId: number;
	year: string;
	month: string;
	action: AttendanceGetAction;
}

/**
 * Attendance records API response
 */
export interface AttendanceRecordsResponse extends ApiResponse {
	data: Record<string, {
		student: {
			StudentID: string;
			FirstName: string;
			LastName: string;
			MiddleName: string | null;
			YearLevel: string;
		};
		attendance: Record<string, {
			status: string;
			recordedBy?: number;
			recordedAt?: Date;
		}>;
	}>;
	metadata: AttendanceGetParams;
}

/**
 * Attendance update POST body
 */
export interface AttendanceUpdateBody {
	action: 'update';
	studentId: number;
	subjectId: number;
	sectionId: number;
	date: string;
	status: string;
}

/**
 * Attendance bulk update POST body
 */
export interface AttendanceBulkUpdateBody {
	action: 'bulkUpdate';
	updates: Array<{
		studentId: number;
		subjectId: number;
		sectionId: number;
		date: string;
		status: string;
	}>;
}

/**
 * Attendance generate POST body
 */
export interface AttendanceGenerateBody {
	action: 'generate';
	sectionId: number;
	subjectId: number;
	year: string;
	month: string;
}

// ============================================================================
// STUDENT API
// ============================================================================

/**
 * Create student API request body
 */
export interface CreateStudentRequest {
	studentId: string;
	firstName: string;
	lastName: string;
	middleName?: string;
	statusId: number;
	yearLevel: string;
}

/**
 * Update student API request body
 */
export interface UpdateStudentRequest extends CreateStudentRequest {
	studentId: string;
}

// ============================================================================
// TEACHER API
// ============================================================================

/**
 * Create teacher API request body
 */
export interface CreateTeacherRequest {
	firstName: string;
	lastName: string;
	middleName?: string;
	role: string;
	statusId: number;
	email?: string;
}

/**
 * Update teacher API request body
 */
export interface UpdateTeacherRequest extends CreateTeacherRequest {
	teacherId: number;
}

// ============================================================================
// SECTION API
// ============================================================================

/**
 * Create section API request body
 */
export interface CreateSectionRequest {
	sectionName: string;
	statusId?: number;
}

/**
 * Add subject to section API request body
 */
export interface AddSubjectToSectionRequest {
	sectionId: number;
	subjectId: number;
	teacherId?: number;
	roomId?: number;
	startTime?: string;
	endTime?: string;
	monday?: number;
	tuesday?: number;
	wednesday?: number;
	thursday?: number;
	friday?: number;
	saturday?: number;
	schedule?: {
		monday?: { start?: string; end?: string; teacher?: number; room?: number };
		tuesday?: { start?: string; end?: string; teacher?: number; room?: number };
		wednesday?: { start?: string; end?: string; teacher?: number; room?: number };
		thursday?: { start?: string; end?: string; teacher?: number; room?: number };
		friday?: { start?: string; end?: string; teacher?: number; room?: number };
		saturday?: { start?: string; end?: string; teacher?: number; room?: number };
	};
}

/**
 * Enroll student in subject API request body
 */
export interface EnrollStudentRequest {
	sectionId: number;
	subjectId: number;
	studentId: string;
}

// ============================================================================
// REPORT API
// ============================================================================

/**
 * Report request parameters
 */
export interface ReportRequestParams {
	sectionId: number;
	subjectId: number;
	startDate: string;
	endDate: string;
	teacherId?: number;
}

// ============================================================================
// FACE RECOGNITION API
// ============================================================================

/**
 * Face registration API request body
 */
export interface FaceRegistrationRequest {
	studentId: string;
	firstName: string;
	lastName: string;
	middleInitial?: string;
	faceDescriptor: number[];
}

/**
 * Face login API request body
 */
export interface FaceLoginRequest {
	faceDescriptor: number[];
	roomId: number;
	deviceSessionId: string;
}

/**
 * Face login API response
 */
export interface FaceLoginResponse extends ApiResponse {
	studentId?: string;
	firstName?: string;
	lastName?: string;
	message: string;
	confidence?: number;
}

// ============================================================================
// SSE (Server-Sent Events)
// ============================================================================

/**
 * SSE message types
 */
export type SSEMessageType = 'attendance' | 'notification' | 'sync';

/**
 * SSE message payload
 */
export interface SSEMessage {
	type: SSEMessageType;
	device?: string;
	data: unknown;
	timestamp: number;
}
