<!--
	Root Layout Component
	
	Main application layout with responsive sidebar navigation.
	Uses Svelte 5 runes for state management.
-->
<script lang="ts">
	import { page } from '$app/stores';
	import { invalidateAll } from '$app/navigation';
	import { onMount } from 'svelte';
	import Sidebar from '$lib/components/Sidebar.svelte';
	import '../app.css';
	
	import type { LayoutData } from './$types';
	import type { Snippet } from 'svelte';

	// Props with Svelte 5 runes
	interface Props {
		data: LayoutData;
		children: Snippet;
	}

	const { data, children }: Props = $props();

	// Reactive session from data
	const session = $derived(data.session);
	
	// Current section for breadcrumb display
	const currentSection = $derived(
		$page.url.pathname.split('/')[1] || 'Dashboard'
	);

	// Sidebar state
	let sidebarOpen = $state(false);
	let isMobile = $state(false);

	// Close sidebar on navigation (mobile)
	$effect(() => {
		// Track pathname changes
		const _pathname = $page.url.pathname;
		
		// Close sidebar on mobile navigation
		if (isMobile) {
			sidebarOpen = false;
		}
	});

	// Handle logout page - invalidate data
	$effect(() => {
		if ($page.url.pathname === '/logout') {
			invalidateAll();
		}
	});

	/**
	 * Toggle sidebar visibility
	 */
	function toggleSidebar(): void {
		sidebarOpen = !sidebarOpen;
	}

	/**
	 * Handle window resize for responsive behavior
	 */
	function handleResize(): void {
		isMobile = window.innerWidth < 768;
		if (!isMobile) {
			sidebarOpen = false;
		}
	}

	/**
	 * Handle keyboard events on sidebar overlay
	 */
	function handleOverlayKeydown(event: KeyboardEvent): void {
		if (event.key === 'Escape') {
			toggleSidebar();
		}
	}

	onMount(() => {
		handleResize();
		window.addEventListener('resize', handleResize);

		return () => {
			window.removeEventListener('resize', handleResize);
		};
	});
</script>

<svelte:head>
	<title>School Management System</title>
</svelte:head>

<div class="app">
	{#if session}
		<!-- Mobile Header with Hamburger Menu -->
		<header class="mobile-header">
			<button
				class="hamburger-btn"
				onclick={toggleSidebar} 
				aria-label="Toggle menu"
				aria-expanded={sidebarOpen}
			>
				<span class="hamburger-line"></span>
				<span class="hamburger-line"></span>
				<span class="hamburger-line"></span>
			</button>
			<div class="mobile-title">
				<h1>School Management System</h1>
				{#if currentSection !== 'Dashboard' && currentSection !== ''}
					<span class="section-name">| {currentSection}</span>
				{/if}
			</div>
		</header>

		<!-- Sidebar Overlay (Mobile) -->
		{#if isMobile && sidebarOpen}
			<div 
				class="sidebar-overlay"
				role="button"
				tabindex="0"
				aria-label="Close sidebar"
				onclick={toggleSidebar}
				onkeydown={handleOverlayKeydown}
			></div>
		{/if}

		<!-- Sidebar Navigation -->
		<Sidebar {session} {currentSection} {sidebarOpen} {isMobile} />

		<!-- Main Content Area -->
		<main class="main-content">
			{@render children()}
		</main>
	{:else}
		<!-- Auth Pages (Login/Register) - No Sidebar -->
		<main class="auth-content">
			{@render children()}
		</main>
	{/if}
</div>

<style>
	.app {
		min-height: 100vh;
		display: flex;
		background: transparent;
	}

	/* Mobile Header */
	.mobile-header {
		display: none;
		position: fixed;
		top: 0;
		left: 0;
		right: 0;
		height: 60px;
		background: #2c3e50;
		color: white;
		padding: 0 1rem;
		align-items: center;
		gap: 1rem;
		z-index: 1001;
		box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
	}

	.hamburger-btn {
		background: none;
		border: none;
		display: flex;
		flex-direction: column;
		gap: 3px;
		cursor: pointer;
		padding: 8px;
		border-radius: 4px;
		transition: background-color 0.2s;
	}

	.hamburger-btn:hover {
		background: rgba(255, 255, 255, 0.1);
	}

	.hamburger-line {
		width: 20px;
		height: 2px;
		background: white;
		transition: all 0.3s ease;
		border-radius: 1px;
	}

	/* Hamburger animation when active */
	.hamburger-btn:active .hamburger-line:nth-child(1) {
		transform: rotate(45deg) translate(5px, 5px);
	}

	.hamburger-btn:active .hamburger-line:nth-child(2) {
		opacity: 0;
	}

	.hamburger-btn:active .hamburger-line:nth-child(3) {
		transform: rotate(-45deg) translate(7px, -6px);
	}

	.mobile-title {
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}

	.mobile-title h1 {
		margin: 0;
		font-size: 1.2rem;
	}

	.section-name {
		font-size: 1rem;
		opacity: 0.8;
		text-transform: capitalize;
	}

	/* Sidebar Overlay */
	.sidebar-overlay {
		position: fixed;
		top: 0;
		left: 0;
		right: 0;
		bottom: 0;
		background: rgba(0, 0, 0, 0.5);
		z-index: 999;
	}

	/* Main Content */
	.main-content {
		flex: 1;
		margin-left: 280px;
		padding: 2rem;
		min-height: 100vh;
		transition: margin-left 0.3s ease;
	}

	.auth-content {
		flex: 1;
		display: flex;
		justify-content: center;
		align-items: center;
		background: transparent;
	}

	/* Mobile Responsive */
	@media (max-width: 768px) {
		.mobile-header {
			display: flex;
		}

		.main-content {
			margin-left: 0;
			padding-top: 80px;
		}
	}

	/* Tablet Responsive */
	@media (max-width: 1024px) and (min-width: 769px) {
		.main-content {
			margin-left: 240px;
		}
	}

	/* Reduced motion preference */
	@media (prefers-reduced-motion: reduce) {
		.main-content,
		.hamburger-line {
			transition: none;
		}
	}
</style>
