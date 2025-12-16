<!--
	Students Management Page
	
	Full CRUD operations for student records.
	Uses Svelte 5 runes and Tailwind CSS.
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import { browser } from '$app/environment';
	import { invalidateAll } from '$app/navigation';
	
	import type { PageData } from './$types';

	// -------------------------------------------------------------------------
	// Props & Data
	// -------------------------------------------------------------------------
	interface Props {
		data: PageData;
	}

	const { data }: Props = $props();

	// Reactive data from server
	const session = $derived(data.session);
	const students = $derived(data.students ?? []);
	const statusList = $derived(data.statusList ?? []);

	// -------------------------------------------------------------------------
	// Types
	// -------------------------------------------------------------------------
	interface StudentFormData {
		studentId: string;
		firstName: string;
		lastName: string;
		middleName: string;
		statusId: string;
		yearLevel: string;
	}

	interface Student {
		StudentID: string;
		FirstName: string;
		LastName: string;
		MiddleName?: string;
		StatusID: number;
		StatusName?: string;
		YearLevel: string;
	}

	// -------------------------------------------------------------------------
	// State
	// -------------------------------------------------------------------------
	
	// Loading states
	let isPageLoading = $state(true);
	let loadingProgress = $state(0);
	let loadingText = $state('Initializing');
	let loadingFadeOut = $state(false);
	let pageVisible = $state(false);

	// Modal states
	let showModal = $state(false);
	let editingStudent = $state<Student | null>(null);
	let isSubmitting = $state(false);
	let deleteConfirmId = $state<string | null>(null);

	// Search and filtering
	let searchTerm = $state('');
	let selectedYearLevel = $state('');
	let selectedStatus = $state('');

	// Form data
	let formData = $state<StudentFormData>({
		studentId: '',
		firstName: '',
		lastName: '',
		middleName: '',
		statusId: '1',
		yearLevel: ''
	});

	// -------------------------------------------------------------------------
	// Constants
	// -------------------------------------------------------------------------
	const yearLevels = [
		'Grade 7',
		'Grade 8',
		'Grade 9',
		'Grade 10',
		'Grade 11',
		'Grade 12'
	];

	// -------------------------------------------------------------------------
	// Derived States
	// -------------------------------------------------------------------------
	
	/**
	 * Filter students based on search term and filters
	 */
	const filteredStudents = $derived(() => {
		return students.filter((student) => {
			// Search filter
			const searchLower = searchTerm.toLowerCase();
			const matchesSearch = 
				!searchTerm ||
				student.StudentID.toLowerCase().includes(searchLower) ||
				student.FirstName.toLowerCase().includes(searchLower) ||
				student.LastName.toLowerCase().includes(searchLower) ||
				(student.MiddleName?.toLowerCase().includes(searchLower) ?? false);

			// Year level filter
			const matchesYearLevel = 
				!selectedYearLevel || 
				student.YearLevel === selectedYearLevel;

			// Status filter
			const matchesStatus = 
				!selectedStatus || 
				student.StatusID.toString() === selectedStatus;

			return matchesSearch && matchesYearLevel && matchesStatus;
		});
	});

	/**
	 * Statistics for the stats cards
	 */
	const stats = $derived(() => {
		const total = students.length;
		const active = students.filter(s => s.StatusID === 1).length;
		const inactive = students.filter(s => s.StatusID !== 1).length;
		
		// Group by year level
		const byYearLevel = yearLevels.reduce((acc, level) => {
			acc[level] = students.filter(s => s.YearLevel === level).length;
			return acc;
		}, {} as Record<string, number>);

		return { total, active, inactive, byYearLevel };
	});

	// -------------------------------------------------------------------------
	// Lifecycle
	// -------------------------------------------------------------------------
	onMount(() => {
		// Simulated loading sequence for smooth UX
		const loadingSteps = [
			{ progress: 25, text: 'Loading students data', delay: 200 },
			{ progress: 50, text: 'Processing records', delay: 400 },
			{ progress: 75, text: 'Preparing interface', delay: 600 },
			{ progress: 100, text: 'Almost ready', delay: 800 }
		];

		function runLoadingStep(index: number): void {
			if (index >= loadingSteps.length) {
				setTimeout(() => {
					loadingFadeOut = true;
					setTimeout(() => {
						isPageLoading = false;
						pageVisible = true;
					}, 500);
				}, 200);
				return;
			}

			const step = loadingSteps[index];
			loadingProgress = step.progress;
			loadingText = step.text;

			setTimeout(() => runLoadingStep(index + 1), step.delay);
		}

		runLoadingStep(0);
	});

	// -------------------------------------------------------------------------
	// Modal Functions
	// -------------------------------------------------------------------------
	
	/**
	 * Open modal for adding or editing a student
	 */
	function openModal(student: Student | null = null): void {
		editingStudent = student;
		
		if (student) {
			// Edit mode - populate form with existing data
			formData = {
				studentId: student.StudentID,
				firstName: student.FirstName,
				lastName: student.LastName,
				middleName: student.MiddleName ?? '',
				statusId: student.StatusID.toString(),
				yearLevel: student.YearLevel
			};
		} else {
			// Add mode - reset form
			formData = {
				studentId: '',
				firstName: '',
				lastName: '',
				middleName: '',
				statusId: '1',
				yearLevel: ''
			};
		}
		
		showModal = true;
	}

	/**
	 * Close the modal and reset state
	 */
	function closeModal(): void {
		showModal = false;
		editingStudent = null;
	}

	/**
	 * Handle form submission for add/edit
	 */
	async function handleSubmit(): Promise<void> {
		if (!browser) return;

		isSubmitting = true;

		try {
			const method = editingStudent ? 'PUT' : 'POST';
			const response = await fetch('/api/students', {
				method,
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					...formData,
					statusId: parseInt(formData.statusId, 10)
				})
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

	/**
	 * Show delete confirmation
	 */
	function confirmDelete(studentId: string): void {
		deleteConfirmId = studentId;
	}

	/**
	 * Cancel delete confirmation
	 */
	function cancelDelete(): void {
		deleteConfirmId = null;
	}

	/**
	 * Handle student deletion
	 */
	async function handleDelete(studentId: string): Promise<void> {
		if (!browser) return;

		try {
			const response = await fetch('/api/students', {
				method: 'DELETE',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ studentId })
			});

			const result = await response.json();

			if (response.ok) {
				deleteConfirmId = null;
				await invalidateAll();
			} else {
				alert(result.error || 'Failed to delete student');
			}
		} catch (error) {
			console.error('Delete error:', error);
			alert('An error occurred while deleting');
		}
	}

	/**
	 * Get status badge class based on status
	 */
	function getStatusBadgeClass(statusId: number): string {
		return statusId === 1 
			? 'bg-success-100 text-success-800' 
			: 'bg-neutral-100 text-neutral-600';
	}

	/**
	 * Clear all filters
	 */
	function clearFilters(): void {
		searchTerm = '';
		selectedYearLevel = '';
		selectedStatus = '';
	}
</script>

<svelte:head>
	<title>Students - School Management System</title>
</svelte:head>

<!-- Loading Screen -->
{#if isPageLoading}
	<div 
		class="fixed inset-0 z-50 flex items-center justify-center bg-gradient-to-br from-primary-600 via-primary-700 to-secondary-700 transition-opacity duration-500"
		class:opacity-0={loadingFadeOut}
		class:pointer-events-none={loadingFadeOut}
	>
		<div class="text-center">
			<!-- Loading Icon -->
			<div class="relative mb-8">
				<div class="w-20 h-20 mx-auto rounded-full bg-white/10 flex items-center justify-center">
					<svg class="w-10 h-10 text-white animate-pulse" fill="none" viewBox="0 0 24 24" stroke="currentColor">
						<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197m13.5-9a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0z" />
					</svg>
				</div>
				<div class="absolute inset-0 w-20 h-20 mx-auto rounded-full border-4 border-white/20 border-t-white animate-spin"></div>
			</div>

			<!-- Loading Text -->
			<h2 class="text-2xl font-bold text-white mb-2">Students Management</h2>
			<p class="text-white/80 mb-6">{loadingText}...</p>

			<!-- Progress Bar -->
			<div class="w-64 mx-auto">
				<div class="h-2 bg-white/20 rounded-full overflow-hidden">
					<div 
						class="h-full bg-white rounded-full transition-all duration-300 ease-out"
						style="width: {loadingProgress}%"
					></div>
				</div>
				<p class="text-white/60 text-sm mt-2">{loadingProgress}%</p>
			</div>
		</div>
	</div>
{/if}

<!-- Main Content -->
<div 
	class="min-h-screen bg-neutral-50 p-4 md:p-6 lg:p-8 transition-opacity duration-500"
	class:opacity-0={!pageVisible}
	class:opacity-100={pageVisible}
>
	<div class="max-w-7xl mx-auto">
		<!-- Page Header -->
		<div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
			<div>
				<h1 class="text-2xl md:text-3xl font-bold text-neutral-900">Students</h1>
				<p class="text-neutral-500 mt-1">Manage student records and information</p>
			</div>
			<button 
				onclick={() => openModal()}
				class="btn-primary"
			>
				<svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
					<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
				</svg>
				Add Student
			</button>
		</div>

		<!-- Stats Cards -->
		<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
			<!-- Total Students -->
			<div class="card p-5">
				<div class="flex items-center gap-4">
					<div class="stat-icon bg-primary-500">
						<svg class="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
							<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197m13.5-9a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0z" />
						</svg>
					</div>
					<div>
						<p class="stat-label">Total Students</p>
						<p class="stat-value">{stats().total}</p>
					</div>
				</div>
			</div>

			<!-- Active Students -->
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

			<!-- Inactive Students -->
			<div class="card p-5">
				<div class="flex items-center gap-4">
					<div class="stat-icon bg-neutral-400">
						<svg class="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
							<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
						</svg>
					</div>
					<div>
						<p class="stat-label">Inactive</p>
						<p class="stat-value">{stats().inactive}</p>
					</div>
				</div>
			</div>

			<!-- Filtered Count -->
			<div class="card p-5">
				<div class="flex items-center gap-4">
					<div class="stat-icon bg-secondary-500">
						<svg class="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
							<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
						</svg>
					</div>
					<div>
						<p class="stat-label">Showing</p>
						<p class="stat-value">{filteredStudents().length}</p>
					</div>
				</div>
			</div>
		</div>

		<!-- Filters & Search -->
		<div class="card mb-6">
			<div class="p-4 border-b border-neutral-200">
				<div class="flex flex-col lg:flex-row gap-4">
					<!-- Search -->
					<div class="flex-1">
						<div class="relative">
							<svg class="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-neutral-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
								<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
							</svg>
							<input
								type="text"
								bind:value={searchTerm}
								placeholder="Search by ID, name..."
								class="form-input pl-10"
							/>
						</div>
					</div>

					<!-- Year Level Filter -->
					<div class="w-full lg:w-48">
						<select bind:value={selectedYearLevel} class="form-select">
							<option value="">All Year Levels</option>
							{#each yearLevels as level}
								<option value={level}>{level}</option>
							{/each}
						</select>
					</div>

					<!-- Status Filter -->
					<div class="w-full lg:w-40">
						<select bind:value={selectedStatus} class="form-select">
							<option value="">All Status</option>
							{#each statusList as status}
								<option value={status.StatusID.toString()}>{status.StatusName}</option>
							{/each}
						</select>
					</div>

					<!-- Clear Filters -->
					{#if searchTerm || selectedYearLevel || selectedStatus}
						<button onclick={clearFilters} class="btn-ghost">
							<svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
								<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
							</svg>
							Clear
						</button>
					{/if}
				</div>
			</div>

			<!-- Table -->
			<div class="overflow-x-auto">
				<table class="table">
					<thead>
						<tr>
							<th>Student ID</th>
							<th>Name</th>
							<th>Year Level</th>
							<th>Status</th>
							<th class="text-right">Actions</th>
						</tr>
					</thead>
					<tbody>
						{#each filteredStudents() as student (student.StudentID)}
							<tr>
								<td class="font-medium text-neutral-900">{student.StudentID}</td>
								<td>
									<div class="flex items-center gap-3">
										<div class="avatar avatar-sm bg-primary-100 text-primary-700">
											{student.FirstName.charAt(0)}{student.LastName.charAt(0)}
										</div>
										<div>
											<p class="font-medium text-neutral-900">
												{student.LastName}, {student.FirstName}
												{#if student.MiddleName}
													<span class="text-neutral-500">{student.MiddleName.charAt(0)}.</span>
												{/if}
											</p>
										</div>
									</div>
								</td>
								<td>
									<span class="badge badge-primary">{student.YearLevel}</span>
								</td>
								<td>
									<span class="badge {getStatusBadgeClass(student.StatusID)}">
										{student.StatusName ?? (student.StatusID === 1 ? 'Active' : 'Inactive')}
									</span>
								</td>
								<td>
									<div class="flex items-center justify-end gap-2">
										{#if deleteConfirmId === student.StudentID}
											<!-- Delete Confirmation -->
											<span class="text-sm text-error-600 mr-2">Delete?</span>
											<button 
												onclick={() => handleDelete(student.StudentID)}
												class="btn-sm btn-error"
											>
												Yes
											</button>
											<button 
												onclick={cancelDelete}
												class="btn-sm btn-secondary"
											>
												No
											</button>
										{:else}
											<button 
												onclick={() => openModal(student)}
												class="btn-icon btn-ghost text-primary-600 hover:bg-primary-50"
												title="Edit"
											>
												<svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
													<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
												</svg>
											</button>
											<button 
												onclick={() => confirmDelete(student.StudentID)}
												class="btn-icon btn-ghost text-error-600 hover:bg-error-50"
												title="Delete"
											>
												<svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
													<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
												</svg>
											</button>
										{/if}
									</div>
								</td>
							</tr>
						{:else}
							<tr>
								<td colspan="5" class="text-center py-12">
									<div class="text-neutral-400">
										<svg class="w-12 h-12 mx-auto mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
											<path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" />
										</svg>
										<p class="text-lg font-medium">No students found</p>
										<p class="text-sm">
											{#if searchTerm || selectedYearLevel || selectedStatus}
												Try adjusting your filters
											{:else}
												Add your first student to get started
											{/if}
										</p>
									</div>
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</div>
	</div>
</div>

<!-- Add/Edit Modal -->
{#if showModal}
	<div 
		class="modal-overlay"
		onclick={(e) => e.target === e.currentTarget && closeModal()}
		onkeydown={(e) => e.key === 'Escape' && closeModal()}
		role="dialog"
		aria-modal="true"
		aria-labelledby="modal-title"
	>
		<div class="modal w-full max-w-lg">
			<!-- Modal Header -->
			<div class="modal-header">
				<h2 id="modal-title" class="text-lg font-semibold text-neutral-900">
					{editingStudent ? 'Edit Student' : 'Add New Student'}
				</h2>
				<button onclick={closeModal} class="btn-icon btn-ghost">
					<svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
						<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
					</svg>
				</button>
			</div>

			<!-- Modal Body -->
			<form onsubmit={(e) => { e.preventDefault(); handleSubmit(); }} class="modal-body space-y-4">
				<!-- Student ID -->
				<div class="form-group">
					<label for="studentId" class="form-label">Student ID *</label>
					<input
						type="text"
						id="studentId"
						bind:value={formData.studentId}
						class="form-input"
						placeholder="Enter student ID"
						required
						disabled={!!editingStudent}
					/>
					{#if editingStudent}
						<p class="form-hint">Student ID cannot be changed</p>
					{/if}
				</div>

				<!-- Name Fields -->
				<div class="grid grid-cols-1 md:grid-cols-2 gap-4">
					<div class="form-group">
						<label for="firstName" class="form-label">First Name *</label>
						<input
							type="text"
							id="firstName"
							bind:value={formData.firstName}
							class="form-input"
							placeholder="Enter first name"
							required
						/>
					</div>
					<div class="form-group">
						<label for="lastName" class="form-label">Last Name *</label>
						<input
							type="text"
							id="lastName"
							bind:value={formData.lastName}
							class="form-input"
							placeholder="Enter last name"
							required
						/>
					</div>
				</div>

				<!-- Middle Name -->
				<div class="form-group">
					<label for="middleName" class="form-label">Middle Name</label>
					<input
						type="text"
						id="middleName"
						bind:value={formData.middleName}
						class="form-input"
						placeholder="Enter middle name (optional)"
					/>
				</div>

				<!-- Year Level & Status -->
				<div class="grid grid-cols-1 md:grid-cols-2 gap-4">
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
						<label for="statusId" class="form-label">Status *</label>
						<select id="statusId" bind:value={formData.statusId} class="form-select" required>
							{#each statusList as status}
								<option value={status.StatusID.toString()}>{status.StatusName}</option>
							{/each}
						</select>
					</div>
				</div>
			</form>

			<!-- Modal Footer -->
			<div class="modal-footer">
				<button type="button" onclick={closeModal} class="btn-secondary">
					Cancel
				</button>
				<button 
					type="button"
					onclick={handleSubmit}
					class="btn-primary"
					disabled={isSubmitting}
				>
					{#if isSubmitting}
						<span class="spinner spinner-sm"></span>
						Saving...
					{:else}
						{editingStudent ? 'Update Student' : 'Add Student'}
					{/if}
				</button>
			</div>
		</div>
	</div>
{/if}
