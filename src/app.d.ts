/**
 * SvelteKit App Type Declarations
 * 
 * This file defines the global types used throughout the application.
 * These types are automatically available in all server-side code.
 */

declare global {
	namespace App {
		/**
		 * Custom error shape for the application
		 */
		interface Error {
			code?: string;
			message: string;
		}

		/**
		 * Session data stored in locals - available in all server handlers
		 */
		interface Locals {
			session: import('$lib/types').UserSession | null;
		}

		/**
		 * Page data available to all pages via the layout
		 */
		interface PageData {
			session: import('$lib/types').UserSession | null;
		}

		// interface PageState {}
		// interface Platform {}
	}
}

export {};
