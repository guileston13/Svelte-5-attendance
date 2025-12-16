<!--
	Sidebar Component
	
	Navigation sidebar with role-based menu items.
	Uses Svelte 5 runes for reactivity.
-->
<script lang="ts">
	import { page } from '$app/stores';
	import { handleLogout } from '$lib/utils/logout';
	import type { UserSession } from '$lib/types';

	// ============================================================================
	// TYPES
	// ============================================================================

	interface MenuItem {
		href: string;
		icon: string;
		text: string;
	}

	interface ActiveMenuItem extends MenuItem {
		isActive: boolean;
	}

	// ============================================================================
	// PROPS
	// ============================================================================

	interface Props {
		session: UserSession;
		currentSection?: string;
		sidebarOpen?: boolean;
		isMobile?: boolean;
	}

	const { 
		session, 
		currentSection = 'Dashboard', 
		sidebarOpen = false, 
		isMobile = false 
	}: Props = $props();

	// ============================================================================
	// REACTIVE STATE
	// ============================================================================

	/**
	 * Current pathname for active state tracking
	 */
	const currentPath = $derived($page.url.pathname);

	/**
	 * Menu items with active state computed
	 */
	const activeMenuItems = $derived(
		getMenuItems(session.role).map(item => ({
			...item,
			isActive: isMenuItemActive(item.href)
		}))
	);

	/**
	 * User avatar initial
	 */
	const avatarInitial = $derived(
		session.email?.charAt(0).toUpperCase() || '?'
	);

	// ============================================================================
	// HELPER FUNCTIONS
	// ============================================================================

	/**
	 * Check if a menu item is active based on current path
	 */
	function isMenuItemActive(href: string): boolean {
		if (href === '/dashboard') {
			return currentPath === '/dashboard';
		}

		// Route-specific matching
		const routes = [
			'/subjects', '/sections', '/students', '/teachers',
			'/attendance', '/users', '/reports', '/rooms'
		];

		for (const route of routes) {
			if (href === route) {
				return currentPath === route || currentPath.startsWith(`${route}/`);
			}
		}

		// Default: prefix match
		return currentPath.startsWith(href);
	}

	/**
	 * Get menu items based on user role
	 */
	function getMenuItems(role: string): MenuItem[] {
		const commonItems: MenuItem[] = [
			{ href: '/dashboard', icon: '📊', text: 'Dashboard' }
		];

		if (role === 'Admin') {
			return [
				...commonItems,
				{ href: '/students', icon: '👥', text: 'Students' },
				{ href: '/teachers', icon: '👨‍🏫', text: 'Teachers' },
				{ href: '/subjects', icon: '📚', text: 'Subjects' },
				{ href: '/sections', icon: '🏫', text: 'Sections' },
				{ href: '/rooms', icon: '🏢', text: 'Rooms' },
				{ href: '/attendance', icon: '📋', text: 'Attendance' },
				{ href: '/users', icon: '👤', text: 'Users' },
				{ href: '/reports', icon: '📈', text: 'Reports' }
			];
		}

		if (role === 'Teacher') {
			return [
				...commonItems,
				{ href: '/sections', icon: '🏫', text: 'My Sections' },
				{ href: '/attendance', icon: '📋', text: 'Attendance' },
				{ href: '/students', icon: '👥', text: 'Students' },
				{ href: '/reports', icon: '📈', text: 'Reports' }
			];
		}

		if (role === 'Student') {
			return [
				...commonItems,
				{ href: '/my-sections', icon: '🏫', text: 'My Sections' },
				{ href: '/profile', icon: '👤', text: 'Profile' }
			];
		}

		return commonItems;
	}
</script>

<!-- Sidebar Navigation -->
<aside class="sidebar" class:sidebar-open={sidebarOpen}>
	<div class="sidebar-header">
		<h1>School Management</h1>
		{#if currentSection !== 'Dashboard'}
			<span class="section-name">{currentSection}</span>
		{/if}
	</div>

	<nav class="sidebar-nav">
		{#each activeMenuItems as item (item.href)}
			<a 
				href={item.href}
				class="nav-link"
				class:active={item.isActive}
				aria-current={item.isActive ? 'page' : undefined}
			>
				<span class="nav-icon">{item.icon}</span>
				<span class="nav-text">{item.text}</span>
			</a>
		{/each}
	</nav>

	<div class="sidebar-footer">
		<div class="user-info">
			<div class="user-avatar">
				{avatarInitial}
			</div>
			<div class="user-details">
				<span class="user-email">{session.email}</span>
				<span class="user-role">{session.role}</span>
			</div>
		</div>
		<button type="button" class="logout-btn" onclick={handleLogout}>
			<span class="nav-icon">🚪</span>
			<span class="nav-text">Logout</span>
		</button>
	</div>
</aside>

<style>
	/* Sidebar Container */
	.sidebar {
		position: fixed;
		left: 0;
		top: 0;
		width: 280px;
		height: 100vh;
		background: #2c3e50;
		color: white;
		display: flex;
		flex-direction: column;
		box-shadow: 2px 0 4px rgba(0, 0, 0, 0.1);
		z-index: 1000;
		transition: transform 0.3s ease;
	}

	/* Sidebar Header */
	.sidebar-header {
		padding: 2rem 1.5rem 1rem;
		border-bottom: 1px solid rgba(255, 255, 255, 0.1);
	}

	.sidebar-header h1 {
		margin: 0 0 0.5rem 0;
		font-size: 1.5rem;
		font-weight: 700;
	}

	.section-name {
		font-size: 1rem;
		opacity: 0.8;
	}

	/* Navigation */
	.sidebar-nav {
		flex: 1;
		padding: 1rem 0;
		overflow-y: auto;
	}

	.nav-link {
		display: flex;
		align-items: center;
		gap: 1rem;
		padding: 0.875rem 1.5rem;
		color: white;
		text-decoration: none;
		transition: all 0.2s ease;
		border-left: 3px solid transparent;
		position: relative;
	}

	.nav-link:hover {
		background: rgba(255, 255, 255, 0.1);
		border-left-color: #3498db;
		transform: translateX(2px);
	}

	.nav-link.active {
		background: #3498db;
		border-left-color: #2980b9;
		box-shadow: 0 2px 4px rgba(52, 152, 219, 0.3);
	}

	.nav-link.active::after {
		content: '';
		position: absolute;
		right: 1rem;
		width: 6px;
		height: 6px;
		background: white;
		border-radius: 50%;
		opacity: 0.8;
	}

	.nav-icon {
		font-size: 1.2rem;
		width: 20px;
		text-align: center;
	}

	.nav-text {
		font-weight: 500;
	}

	/* Footer */
	.sidebar-footer {
		padding: 1rem;
		border-top: 1px solid rgba(255, 255, 255, 0.1);
	}

	.user-info {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		padding: 0.75rem;
		background: rgba(255, 255, 255, 0.05);
		border-radius: 8px;
		margin-bottom: 1rem;
	}

	.user-avatar {
		width: 40px;
		height: 40px;
		background: #3498db;
		border-radius: 50%;
		display: flex;
		align-items: center;
		justify-content: center;
		font-weight: bold;
		font-size: 1.1rem;
	}

	.user-details {
		flex: 1;
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
	}

	.user-email {
		font-size: 0.9rem;
		font-weight: 500;
	}

	.user-role {
		font-size: 0.8rem;
		opacity: 0.7;
	}

	.logout-btn {
		width: 100%;
		display: flex;
		align-items: center;
		gap: 1rem;
		padding: 0.75rem 1rem;
		background: #e74c3c;
		color: white;
		border: none;
		border-radius: 6px;
		cursor: pointer;
		font-size: 0.9rem;
		transition: background-color 0.2s;
	}

	.logout-btn:hover {
		background: #c0392b;
	}

	/* Mobile Responsive */
	@media (max-width: 768px) {
		.sidebar {
			transform: translateX(-100%);
		}

		.sidebar-open {
			transform: translateX(0);
		}

		.sidebar-header {
			padding-top: 1rem;
		}

		.nav-link {
			padding: 1rem 1.5rem;
		}

		.nav-icon {
			font-size: 1.3rem;
		}
	}

	/* Tablet Responsive */
	@media (max-width: 1024px) and (min-width: 769px) {
		.sidebar {
			width: 240px;
		}

		.sidebar-header {
			padding: 1.5rem 1rem 1rem;
		}

		.sidebar-header h1 {
			font-size: 1.3rem;
		}

		.nav-link {
			padding: 0.75rem 1rem;
		}
	}
</style>
