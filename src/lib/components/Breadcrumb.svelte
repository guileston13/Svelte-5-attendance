<!--
	Breadcrumb Component
	
	Navigation breadcrumbs with clickable links for hierarchical navigation.
	Uses Svelte 5 runes.
-->
<script lang="ts">
	// ============================================================================
	// TYPES
	// ============================================================================

	export interface BreadcrumbItem {
		label: string;
		icon?: string;
		action?: string;
		clickable?: boolean;
		active?: boolean;
	}

	type NavigateCallback = (item: BreadcrumbItem, index: number) => void;

	// ============================================================================
	// PROPS
	// ============================================================================

	interface Props {
		items?: BreadcrumbItem[];
		onNavigate?: NavigateCallback;
	}

	const { 
		items = [], 
		onNavigate = () => {} 
	}: Props = $props();

	// ============================================================================
	// HANDLERS
	// ============================================================================

	/**
	 * Handle breadcrumb item click
	 */
	function handleClick(item: BreadcrumbItem, index: number): void {
		if (item.clickable !== false && item.action) {
			onNavigate(item, index);
		}
	}

	/**
	 * Handle keyboard navigation
	 */
	function handleKeyDown(event: KeyboardEvent, item: BreadcrumbItem, index: number): void {
		if (event.key === 'Enter' || event.key === ' ') {
			event.preventDefault();
			handleClick(item, index);
		}
	}
</script>

<nav class="breadcrumb-nav" aria-label="breadcrumb">
	<ol class="breadcrumb-list">
		{#each items as item, index (index)}
			<li class="breadcrumb-item" class:active={item.active}>
				{#if item.clickable !== false && !item.active}
					<button
						class="breadcrumb-link"
						type="button"
						onclick={() => handleClick(item, index)}
						onkeydown={(e) => handleKeyDown(e, item, index)}
					>
						{#if item.icon}
							<span class="breadcrumb-icon">{item.icon}</span>
						{/if}
						{item.label}
					</button>
				{:else}
					<span class="breadcrumb-text">
						{#if item.icon}
							<span class="breadcrumb-icon">{item.icon}</span>
						{/if}
						{item.label}
					</span>
				{/if}

				{#if index < items.length - 1}
					<span class="breadcrumb-separator" aria-hidden="true">›</span>
				{/if}
			</li>
		{/each}
	</ol>
</nav>

<style>
	.breadcrumb-nav {
		background: white;
		border-radius: 8px;
		box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
		padding: 1rem 1.5rem;
		margin-bottom: 1.5rem;
	}

	.breadcrumb-list {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 0.5rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.breadcrumb-item {
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}

	.breadcrumb-link {
		background: none;
		border: none;
		color: #3498db;
		cursor: pointer;
		font-size: 1rem;
		text-decoration: underline;
		padding: 0.25rem 0.5rem;
		border-radius: 4px;
		transition: all 0.2s ease;
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}

	.breadcrumb-link:hover {
		background: #f8f9fa;
		color: #2980b9;
		text-decoration: none;
	}

	.breadcrumb-link:focus-visible {
		outline: 2px solid #3498db;
		outline-offset: 2px;
	}

	.breadcrumb-text {
		color: #6c757d;
		font-weight: 500;
		font-size: 1rem;
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}

	.breadcrumb-item.active .breadcrumb-text {
		color: #2c3e50;
		font-weight: 600;
	}

	.breadcrumb-icon {
		font-size: 0.9rem;
	}

	.breadcrumb-separator {
		color: #dee2e6;
		font-size: 1.2rem;
		font-weight: normal;
		margin: 0 0.25rem;
		user-select: none;
	}

	/* Mobile Responsive */
	@media (max-width: 768px) {
		.breadcrumb-nav {
			padding: 0.75rem 1rem;
		}

		.breadcrumb-link,
		.breadcrumb-text {
			font-size: 0.9rem;
		}

		.breadcrumb-list {
			gap: 0.25rem;
		}

		.breadcrumb-separator {
			margin: 0 0.125rem;
		}
	}
</style>
