/**
 * Session Management Utilities
 * 
 * Handles session token creation, parsing, and cookie management.
 * Uses base64-encoded JSON for simplicity - use JWT in production for
 * better security.
 */

import { parse, serialize } from 'cookie';
import type { UserSession, SessionCookieOptions, AuthenticatedUser } from '$lib/types';

// ============================================================================
// CONSTANTS
// ============================================================================

/** Cookie name for storing the session token */
const SESSION_COOKIE_NAME = 'session';

/** Session expiration time in milliseconds (24 hours) */
const SESSION_MAX_AGE_MS = 24 * 60 * 60 * 1000;

/** Session expiration time in seconds (24 hours) */
const SESSION_MAX_AGE_S = 24 * 60 * 60;

// ============================================================================
// TOKEN MANAGEMENT
// ============================================================================

/**
 * Create a session token from user data
 * 
 * Encodes user information as base64 JSON.
 * In production, use JWT with proper signing.
 * 
 * @param userData - Authenticated user data
 * @returns Base64-encoded session token
 */
export function createSessionToken(userData: AuthenticatedUser): string {
	const sessionData: UserSession = {
		userId: userData.UserID,
		email: userData.Email,
		role: userData.Role,
		teacherId: userData.teacherId ?? null,
		firstName: userData.firstName ?? null,
		lastName: userData.lastName ?? null,
		timestamp: Date.now()
	};
	
	return Buffer.from(JSON.stringify(sessionData)).toString('base64');
}

/**
 * Parse and validate a session token
 * 
 * Decodes the base64 token and checks expiration.
 * 
 * @param token - Base64-encoded session token
 * @returns Decoded session data or null if invalid/expired
 */
export function parseSessionToken(token: string): UserSession | null {
	try {
		const sessionData = JSON.parse(
			Buffer.from(token, 'base64').toString()
		) as UserSession;
		
		// Check if session has expired
		if (Date.now() - sessionData.timestamp > SESSION_MAX_AGE_MS) {
			return null;
		}
		
		return sessionData;
		
	} catch {
		return null;
	}
}

// ============================================================================
// COOKIE MANAGEMENT
// ============================================================================

/**
 * Default cookie options for sessions
 */
const defaultCookieOptions: SessionCookieOptions = {
	httpOnly: true,
	secure: false, // Set to true in production with HTTPS
	sameSite: 'lax',
	maxAge: SESSION_MAX_AGE_S,
	path: '/'
};

/**
 * Create a session cookie string
 * 
 * @param userData - Authenticated user data
 * @returns Serialized cookie string for Set-Cookie header
 */
export function createSessionCookie(userData: AuthenticatedUser): string {
	const token = createSessionToken(userData);
	return serialize(SESSION_COOKIE_NAME, token, defaultCookieOptions);
}

/**
 * Set session cookie using SvelteKit's Cookies API
 * 
 * @param cookies - SvelteKit Cookies object
 * @param sessionData - Session data to store
 */
export function setSessionCookie(
	cookies: { set: (name: string, value: string, options: SessionCookieOptions) => void },
	sessionData: UserSession
): void {
	const token = Buffer.from(JSON.stringify(sessionData)).toString('base64');
	cookies.set(SESSION_COOKIE_NAME, token, defaultCookieOptions);
}

/**
 * Create a cookie string that clears the session
 * 
 * @returns Serialized cookie string that expires immediately
 */
export function clearSessionCookie(): string {
	return serialize(SESSION_COOKIE_NAME, '', {
		...defaultCookieOptions,
		maxAge: 0
	});
}

/**
 * Extract session from request cookie header
 * 
 * Parses the cookie header and extracts the session token.
 * 
 * @param cookieHeader - Cookie header from HTTP request
 * @returns Decoded session data or null if not found/invalid
 */
export function getSessionFromCookies(
	cookieHeader: string | null
): UserSession | null {
	if (!cookieHeader) {
		return null;
	}
	
	const cookies = parse(cookieHeader);
	const sessionToken = cookies[SESSION_COOKIE_NAME];
	
	if (!sessionToken) {
		return null;
	}
	
	return parseSessionToken(sessionToken);
}

// ============================================================================
// AUTHORIZATION HELPERS
// ============================================================================

/**
 * Check if user has required role(s)
 * 
 * @param session - User session (may be null)
 * @param requiredRoles - Single role or array of acceptable roles
 * @returns true if user has one of the required roles
 * 
 * @example
 * if (hasRole(session, ['Admin', 'Teacher'])) {
 *   // User can access this resource
 * }
 */
export function hasRole(
	session: UserSession | null,
	requiredRoles: string | string[]
): boolean {
	if (!session) {
		return false;
	}
	
	const roles = Array.isArray(requiredRoles) ? requiredRoles : [requiredRoles];
	return roles.includes(session.role);
}

/**
 * Check if user is authenticated
 * 
 * Validates that the session exists and has required fields.
 * 
 * @param session - User session (may be null)
 * @returns true if session is valid
 */
export function isAuthenticated(session: UserSession | null): boolean {
	return session !== null && 
		typeof session.userId === 'number' && 
		typeof session.email === 'string' &&
		session.userId > 0 &&
		session.email.length > 0;
}
