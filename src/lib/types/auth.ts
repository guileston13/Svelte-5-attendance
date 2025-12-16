/**
 * Authentication Types
 * 
 * Types related to user authentication, sessions, and authorization.
 */

import type { UserRole } from './models';

// ============================================================================
// SESSION
// ============================================================================

/**
 * User session stored in cookie
 * This is the decoded session data available throughout the app
 */
export interface UserSession {
	userId: number;
	email: string;
	role: UserRole;
	teacherId?: number | null;
	firstName?: string | null;
	lastName?: string | null;
	timestamp: number;
}

/**
 * Session cookie options
 */
export interface SessionCookieOptions {
	httpOnly: boolean;
	secure: boolean;
	sameSite: 'lax' | 'strict' | 'none';
	maxAge: number;
	path: string;
}

// ============================================================================
// LOGIN
// ============================================================================

/**
 * Login form data
 */
export interface LoginFormData {
	email: string;
	password: string;
}

/**
 * Login result returned after successful authentication
 */
export interface LoginResult {
	userId: number;
	email: string;
	role: UserRole;
	teacherId?: number | null;
	firstName?: string | null;
	lastName?: string | null;
}

/**
 * Login form action result
 */
export interface LoginActionResult {
	error?: string;
	email?: string;
}

// ============================================================================
// REGISTRATION
// ============================================================================

/**
 * User registration form data
 */
export interface RegisterFormData {
	email: string;
	password: string;
	firstName: string;
	lastName: string;
	middleName?: string;
	studentId: string;
	yearLevel: string;
}

/**
 * Registration result
 */
export interface RegisterResult {
	id: number;
	email: string;
	role: UserRole;
}

// ============================================================================
// AUTHORIZATION
// ============================================================================

/**
 * Role check function type
 */
export type RoleCheck = (session: UserSession | null, requiredRoles: UserRole | UserRole[]) => boolean;

/**
 * Auth check function type
 */
export type AuthCheck = (session: UserSession | null) => boolean;

// ============================================================================
// AUTHENTICATED USER (from authenticateUser service)
// ============================================================================

/**
 * User data returned from authentication service
 * Includes optional teacher-specific fields
 */
export interface AuthenticatedUser {
	UserID: number;
	Email: string;
	Role: UserRole;
	StatusID: number;
	teacherId?: number;
	firstName?: string;
	lastName?: string;
}
