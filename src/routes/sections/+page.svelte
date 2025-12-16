<!--
	Sections Management Page
	
	Complex section management with subjects, teachers, and students.
	Uses Svelte 5 runes and Tailwind CSS.
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import { browser } from '$app/environment';
	import { invalidateAll, goto } from '$app/navigation';
	import { page } from '$app/stores';
	
	import type { PageData } from './$types';

	interface Props {
		data: PageData;
	}

	const { data }: Props = $props();

	const session = $derived(data.session);
	const sections = $derived(data.sections ?? []);
	const selectedSection = $derived(data.selectedSection);
	const sectionSubjects = $derived(data.sectionSubjects ?? []);
	const subjects = $derived(data.subjects ?? []);
	const teachers = $derived(data.teachers ?? []);
	const statuses = $derived(data.statuses ?? []);
	const rooms = $derived(data.rooms ?? []);
	const students = $derived(data.students ?? []);
	const isAdmin = $derived(session?.role === 'Admin');

	// Types
	interface Section {
		SectionID: number;
		SectionName: string;
		YearLevel?: string;
		Adviser?: string;
		StatusID: number;
		StatusName?: string;
	}

	interface SectionFormData {
		sectionName: string;
		yearLevel: string;
		adviserId: string;
		statusId: string;
	}

	// State
	let isPageLoading = $state(true);
	let loadingProgress = $state(0);
	let loadingFadeOut = $state(false);
	let pageVisible = $state(false);

	let showModal = $state(false);
	let editingSection = $state<Section | null>(null);
	let isSubmitting = $state(false);
	let deleteConfirmId = $state<number | null>(null);
	let searchTerm = $state('');

	let formData = $state<SectionFormData>({
		sectionName: '',
		yearLevel: '',
		adviserId: '',
		statusId: '1'
	});

	const yearLevels = [
		'Grade 7',
		'Grade 8',
		'Grade 9',
		'Grade 10',
		'Grade 11',
		'Grade 12'
	];

	// Derived
	const filteredSections = $derived(() => {
		const search = searchTerm.toLowerCase();
		return sections.filter((section: Section) =>
			!searchTerm ||
			section.SectionName.toLowerCase().includes(search) ||
			(section.YearLevel?.toLowerCase().includes(search) ?? false)
		);
	});

	const stats = $derived(() => ({
		total: sections.length,
		active: sections.filter((s: Section) => s.StatusID === 1).length,
		byYearLevel: yearLevels.reduce((acc, level) => {
			acc[level] = sections.filter((s: Section) => s.YearLevel === level).length;
			return acc;
		}, {} as Record<string, number>)
	}));

	// Lifecycle
	onMount(() => {
		const steps = [
			{ progress: 30, delay: 150 },
			{ progress: 60, delay: 300 },
			{ progress: 100, delay: 450 }
		];

		function runStep(i: number): void {
			if (i >= steps.length) {
				setTimeout(() => {
					loadingFadeOut = true;
					setTimeout(() => {
						isPageLoading = false;
						pageVisible = true;
					}, 400);
				}, 100);
				return;
			}
			loadingProgress = steps[i].progress;
			setTimeout(() => runStep(i + 1), steps[i].delay);
		}
		runStep(0);
	});

	// Functions
	function openModal(section: Section | null = null): void {
		editingSection = section;
		formData = section
			? {
					sectionName: section.SectionName,
					yearLevel: section.YearLevel ?? '',
					adviserId: section.Adviser ?? '',
					statusId: section.StatusID.toString()
			  }
			: {
					sectionName: '',
					yearLevel: '',
					adviserId: '',
					statusId: '1'
			  };
		showModal = true;
	}

	function closeModal(): void {
		showModal = false;
		editingSection = null;
	}

	async function handleSubmit(): Promise<void> {
		if (!browser) return;
		isSubmitting = true;

		try {
			const method = editingSection ? 'PUT' : 'POST';
			const body = editingSection
				? { ...formData, sectionId: editingSection.SectionID, statusId: parseInt(formData.statusId) }
				: { ...formData, statusId: parseInt(formData.statusId) };

			const response = await fetch('/api/sections', {
				method,
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(body)
			});

			const result = await response.json();

			if (response.ok) {
				closeModal();
				await invalidateAll();
			} else {
				alert(result.error || 'An error occurred');
			}
		} catch (error) {
			console.error('Submit error:', error);
			alert('An error occurred while saving');
		} finally {
			isSubmitting = false;
		}
	}

	function confirmDelete(id: number): void {
		deleteConfirmId = id;
	}

	function cancelDelete(): void {
		deleteConfirmId = null;
	}

	async function handleDelete(id: number): Promise<void> {
		if (!browser) return;

		try {
			const response = await fetch('/api/sections', {
				method: 'DELETE',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ sectionId: id })
			});

			if (response.ok) {
				deleteConfirmId = null;
				await invalidateAll();
			} else {
				const result = await response.json();
				alert(result.error || 'Failed to delete');
			}
		} catch (error) {
			console.error('Delete error:', error);
			alert('An error occurred while deleting');
		}
	}

	function selectSection(sectionId: number): void {
		goto(`/sections?section=${sectionId}`);
	}

	function clearSelection(): void {
		goto('/sections');
	}
</script>

<svelte:head>
	<title>Sections - School Management System</title>
</svelte:head>

<!-- Loading Screen -->
{#if isPageLoading}
	<div 
		class="fixed inset-0 z-50 flex items-center justify-center bg-gradient-to-br from-primary-500 via-secondary-500 to-error-500 transition-opacity duration-500"
		class:opacity-0={loadingFadeOut}
		class:pointer-events-none={loadingFadeOut}
	>
		<div class="text-center">
			<div class="relative mb-8">
				<div class="w-20 h-20 mx-auto rounded-full bg-white/10 flex items-center justify-center">
					<svg class="w-10 h-10 text-white animate-pulse" fill="none" viewBox="0 0 24 24" stroke="currentColor">
						<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
					</svg>
				</div>
				<div class="absolute inset-0 w-20 h-20 mx-auto rounded-full border-4 border-white/20 border-t-white animate-spin"></div>
			</div>
			<h2 class="text-2xl font-bold text-white mb-2">Sections Management</h2>
			<div class="w-48 mx-auto">
				<div class="h-2 bg-white/20 rounded-full overflow-hidden">
					<div class="h-full bg-white rounded-full transition-all duration-300" style="width: {loadingProgress}%"></div>
				</div>
			</div>
		</div>
	</div>
{/if}

<!-- Main Content -->
<div 
	class="min-h-screen bg-neutral-50 p-4 md:p-6 lg:p-8 transition-opacity duration-500"
	class:opacity-0={!pageVisible}
>
	<div class="max-w-7xl mx-auto">
		<!-- Header -->
		<div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
			<div>
				<h1 class="text-2xl md:text-3xl font-bold text-neutral-900">Sections</h1>
				<p class="text-neutral-500 mt-1">Manage class sections and enrollments</p>
			</div>
			{#if isAdmin}
				<button onclick={() => openModal()} class="btn-primary">
					<svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
						<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
					</svg>
					Add Section
				</button>
			{/if}
		</div>

		<!-- Stats -->
		<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
			<div class="card p-5">
				<div class="flex items-center gap-4">
					<div class="stat-icon bg-primary-500">
						<svg class="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
							<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
						</svg>
					</div>
					<div>
						<p class="stat-label">Total Sections</p>
						<p class="stat-value">{stats().total}</p>
					</div>
				</div>
			</div>

			<div class="card p-5">
				<div class="flex items-center gap-4">
					<div class="stat-icon bg-success-500">
						<svg class="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
							<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
						</svg>
					</div>
					<div>
						<p class="stat-label">Active</p>
						<p class="stat-value">{stats().active}</p>
					</div>
				</div>
			</div>

			{#if selectedSection}
				<div class="card p-5 lg:col-span-2">
					<div class="flex items-center justify-between">
						<div class="flex items-center gap-4">
							<div class="stat-icon bg-secondary-500">
								<svg class="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
									<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
								</svg>
							</div>
							<div>
								<p class="stat-label">Selected Section</p>
								<p class="stat-value">{selectedSection.SectionName}</p>
							</div>
						</div>
						<button onclick={clearSelection} class="btn-ghost btn-sm">
							<svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
								<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
							</svg>
							Clear
						</button>
					</div>
				</div>
			{:else}
				<div class="card p-5 lg:col-span-2">
					<div class="text-center text-neutral-400">
						<p class="text-sm">Select a section to view details</p>
					</div>
				</div>
			{/if}
		</div>

		<div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
			<!-- Sections List -->
			<div class="lg:col-span-1">
				<div class="card">
					<div class="p-4 border-b border-neutral-200">
						<div class="relative">
							<svg class="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-neutral-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
								<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
							</svg>
							<input
								type="text"
								bind:value={searchTerm}
								placeholder="Search sections..."
								class="form-input pl-10"
							/>
						</div>
					</div>

					<div class="max-h-[500px] overflow-y-auto">
						{#each filteredSections() as section (section.SectionID)}
							<button
								onclick={() => selectSection(section.SectionID)}
								class="w-full text-left p-4 border-b border-neutral-100 hover:bg-neutral-50 transition-colors {selectedSection?.SectionID === section.SectionID ? 'bg-primary-50 border-l-4 border-l-primary-500' : ''}"
							>
								<div class="flex items-center justify-between">
									<div>
										<p class="font-medium text-neutral-900">{section.SectionName}</p>
										<p class="text-sm text-neutral-500">{section.YearLevel || 'No year level'}</p>
									</div>
									<span class="badge {section.StatusID === 1 ? 'bg-success-100 text-success-800' : 'bg-neutral-100 text-neutral-600'}">
										{section.StatusID === 1 ? 'Active' : 'Inactive'}
									</span>
								</div>
							</button>
						{:else}
							<div class="p-8 text-center text-neutral-400">
								<svg class="w-10 h-10 mx-auto mb-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
									<path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
								</svg>
								<p>No sections found</p>
							</div>
						{/each}
					</div>
				</div>
			</div>

			<!-- Section Details -->
			<div class="lg:col-span-2">
				{#if selectedSection}
					<div class="card">
						<div class="card-header flex items-center justify-between">
							<div>
								<h3 class="card-title">{selectedSection.SectionName}</h3>
								<p class="text-sm text-neutral-500 mt-1">{selectedSection.YearLevel || 'No year level assigned'}</p>
							</div>
							{#if isAdmin}
								<div class="flex gap-2">
									<button onclick={() => openModal(selectedSection)} class="btn-sm btn-secondary">
										<svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
											<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
										</svg>
										Edit
									</button>
									{#if deleteConfirmId === selectedSection.SectionID}
										<button onclick={() => handleDelete(selectedSection.SectionID)} class="btn-sm btn-error">Delete</button>
										<button onclick={cancelDelete} class="btn-sm btn-secondary">Cancel</button>
									{:else}
										<button onclick={() => confirmDelete(selectedSection.SectionID)} class="btn-sm btn-ghost text-error-600">
											<svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
												<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
											</svg>
										</button>
									{/if}
								</div>
							{/if}
						</div>

						<div class="card-body">
							<!-- Section Subjects -->
							<h4 class="font-semibold text-neutral-900 mb-4">Assigned Subjects ({sectionSubjects.length})</h4>
							
							{#if sectionSubjects.length > 0}
								<div class="overflow-x-auto">
									<table class="table">
										<thead>
											<tr>
												<th>Subject</th>
												<th>Teacher</th>
												<th>Schedule</th>
											</tr>
										</thead>
										<tbody>
											{#each sectionSubjects as subject}
												<tr>
													<td class="font-medium">{subject.SubjectName || subject.SubjectCode}</td>
													<td>{subject.TeacherName || '—'}</td>
													<td class="text-sm text-neutral-500">{subject.Schedule || '—'}</td>
												</tr>
											{/each}
										</tbody>
									</table>
								</div>
							{:else}
								<div class="text-center py-8 text-neutral-400">
									<svg class="w-10 h-10 mx-auto mb-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
										<path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
									</svg>
									<p>No subjects assigned to this section</p>
								</div>
							{/if}
						</div>
					</div>
				{:else}
					<div class="card">
						<div class="card-body text-center py-16">
							<svg class="w-16 h-16 mx-auto mb-4 text-neutral-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
								<path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
							</svg>
							<h3 class="text-lg font-medium text-neutral-600 mb-2">Select a Section</h3>
							<p class="text-neutral-400">Choose a section from the list to view its details, subjects, and students.</p>
						</div>
					</div>
				{/if}
			</div>
		</div>
	</div>
</div>

<!-- Modal -->
{#if showModal && isAdmin}
	<div 
		class="modal-overlay"
		onclick={(e) => e.target === e.currentTarget && closeModal()}
		onkeydown={(e) => e.key === 'Escape' && closeModal()}
		role="dialog"
		aria-modal="true"
	>
		<div class="modal w-full max-w-lg">
			<div class="modal-header">
				<h2 class="text-lg font-semibold text-neutral-900">
					{editingSection ? 'Edit Section' : 'Add New Section'}
				</h2>
				<button onclick={closeModal} class="btn-icon btn-ghost">
					<svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
						<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
					</svg>
				</button>
			</div>

			<form onsubmit={(e) => { e.preventDefault(); handleSubmit(); }} class="modal-body space-y-4">
				<div class="form-group">
					<label for="sectionName" class="form-label">Section Name *</label>
					<input type="text" id="sectionName" bind:value={formData.sectionName} class="form-input" placeholder="e.g., Section A" required />
				</div>

				<div class="form-group">
					<label for="yearLevel" class="form-label">Year Level *</label>
					<select id="yearLevel" bind:value={formData.yearLevel} class="form-select" required>
						<option value="">Select year level</option>
						{#each yearLevels as level}
							<option value={level}>{level}</option>
						{/each}
					</select>
				</div>

				<div class="form-group">
					<label for="adviserId" class="form-label">Adviser</label>
					<select id="adviserId" bind:value={formData.adviserId} class="form-select">
						<option value="">Select adviser</option>
						{#each teachers as teacher}
							<option value={teacher.TeacherID}>{teacher.LastName}, {teacher.FirstName}</option>
						{/each}
					</select>
				</div>

				<div class="form-group">
					<label for="statusId" class="form-label">Status *</label>
					<select id="statusId" bind:value={formData.statusId} class="form-select" required>
						{#each statuses as status}
							<option value={status.StatusID.toString()}>{status.StatusName}</option>
						{/each}
						{#if statuses.length === 0}
							<option value="1">Active</option>
							<option value="2">Inactive</option>
						{/if}
					</select>
				</div>
			</form>

			<div class="modal-footer">
				<button type="button" onclick={closeModal} class="btn-secondary">Cancel</button>
				<button type="button" onclick={handleSubmit} class="btn-primary" disabled={isSubmitting}>
					{#if isSubmitting}
						<span class="spinner spinner-sm"></span> Saving...
					{:else}
						{editingSection ? 'Update' : 'Add'} Section
					{/if}
				</button>
			</div>
		</div>
	</div>
{/if}
