<!--
	Teachers Management Page
	
	Full CRUD operations for teacher records.
	Uses Svelte 5 runes and Tailwind CSS.
	Admin only access.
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
	const teachers = $derived(data.teachers ?? []);
	const statusList = $derived(data.statusList ?? []);

	// -------------------------------------------------------------------------
	// Types
	// -------------------------------------------------------------------------
	interface TeacherFormData {
		teacherId: string;
		firstName: string;
		lastName: string;
		middleName: string;
		email: string;
		phone: string;
		department: string;
		statusId: string;
	}

	interface Teacher {
		TeacherID: string;
		FirstName: string;
		LastName: string;
		MiddleName?: string;
		Email?: string;
		Phone?: string;
		Department?: string;
		StatusID: number;
		StatusName?: string;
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
	let editingTeacher = $state<Teacher | null>(null);
	let isSubmitting = $state(false);
	let deleteConfirmId = $state<string | null>(null);

	// Search and filtering
	let searchTerm = $state('');
	let selectedDepartment = $state('');
	let selectedStatus = $state('');

	// Form data
	let formData = $state<TeacherFormData>({
		teacherId: '',
		firstName: '',
		lastName: '',
		middleName: '',
		email: '',
		phone: '',
		department: '',
		statusId: '1'
	});

	// -------------------------------------------------------------------------
	// Derived States
	// -------------------------------------------------------------------------
	
	/**
	 * Get unique departments from teachers
	 */
	const departments = $derived(() => {
		const depts = new Set(teachers.map(t => t.Department).filter(Boolean));
		return Array.from(depts).sort();
	});

	/**
	 * Filter teachers based on search term and filters
	 */
	const filteredTeachers = $derived(() => {
		return teachers.filter((teacher) => {
			// Search filter
			const searchLower = searchTerm.toLowerCase();
			const matchesSearch = 
				!searchTerm ||
				teacher.TeacherID.toLowerCase().includes(searchLower) ||
				teacher.FirstName.toLowerCase().includes(searchLower) ||
				teacher.LastName.toLowerCase().includes(searchLower) ||
				(teacher.Email?.toLowerCase().includes(searchLower) ?? false) ||
				(teacher.Department?.toLowerCase().includes(searchLower) ?? false);

			// Department filter
			const matchesDepartment = 
				!selectedDepartment || 
				teacher.Department === selectedDepartment;

			// Status filter
			const matchesStatus = 
				!selectedStatus || 
				teacher.StatusID.toString() === selectedStatus;

			return matchesSearch && matchesDepartment && matchesStatus;
		});
	});

	/**
	 * Statistics for the stats cards
	 */
	const stats = $derived(() => {
		const total = teachers.length;
		const active = teachers.filter(t => t.StatusID === 1).length;
		const inactive = teachers.filter(t => t.StatusID !== 1).length;
		const departmentCount = departments().length;

		return { total, active, inactive, departmentCount };
	});

	// -------------------------------------------------------------------------
	// Lifecycle
	// -------------------------------------------------------------------------
	onMount(() => {
		const loadingSteps = [
			{ progress: 25, text: 'Loading teachers data', delay: 200 },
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
	
	function openModal(teacher: Teacher | null = null): void {
		editingTeacher = teacher;
		
		if (teacher) {
			formData = {
				teacherId: teacher.TeacherID,
				firstName: teacher.FirstName,
				lastName: teacher.LastName,
				middleName: teacher.MiddleName ?? '',
				email: teacher.Email ?? '',
				phone: teacher.Phone ?? '',
				department: teacher.Department ?? '',
				statusId: teacher.StatusID.toString()
			};
		} else {
			formData = {
				teacherId: '',
				firstName: '',
				lastName: '',
				middleName: '',
				email: '',
				phone: '',
				department: '',
				statusId: '1'
			};
		}
		
		showModal = true;
	}

	function closeModal(): void {
		showModal = false;
		editingTeacher = null;
	}

	async function handleSubmit(): Promise<void> {
		if (!browser) return;

		isSubmitting = true;

		try {
			const method = editingTeacher ? 'PUT' : 'POST';
			const response = await fetch('/api/teachers', {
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

	function confirmDelete(teacherId: string): void {
		deleteConfirmId = teacherId;
	}

	function cancelDelete(): void {
		deleteConfirmId = null;
	}

	async function handleDelete(teacherId: string): Promise<void> {
		if (!browser) return;

		try {
			const response = await fetch('/api/teachers', {
				method: 'DELETE',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ teacherId })
			});

			const result = await response.json();

			if (response.ok) {
				deleteConfirmId = null;
				await invalidateAll();
			} else {
				alert(result.error || 'Failed to delete teacher');
			}
		} catch (error) {
			console.error('Delete error:', error);
			alert('An error occurred while deleting');
		}
	}

	function getStatusBadgeClass(statusId: number): string {
		return statusId === 1 
			? 'bg-success-100 text-success-800' 
			: 'bg-neutral-100 text-neutral-600';
	}

	function clearFilters(): void {
		searchTerm = '';
		selectedDepartment = '';
		selectedStatus = '';
	}
</script>

<svelte:head>
	<title>Teachers - School Management System</title>
</svelte:head>

<!-- Loading Screen -->
{#if isPageLoading}
	<div 
		class="fixed inset-0 z-50 flex items-center justify-center bg-gradient-to-br from-secondary-600 via-secondary-700 to-primary-700 transition-opacity duration-500"
		class:opacity-0={loadingFadeOut}
		class:pointer-events-none={loadingFadeOut}
	>
		<div class="text-center">
			<div class="relative mb-8">
				<div class="w-20 h-20 mx-auto rounded-full bg-white/10 flex items-center justify-center">
					<svg class="w-10 h-10 text-white animate-pulse" fill="none" viewBox="0 0 24 24" stroke="currentColor">
						<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
					</svg>
				</div>
				<div class="absolute inset-0 w-20 h-20 mx-auto rounded-full border-4 border-white/20 border-t-white animate-spin"></div>
			</div>

			<h2 class="text-2xl font-bold text-white mb-2">Teachers Management</h2>
			<p class="text-white/80 mb-6">{loadingText}...</p>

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
				<h1 class="text-2xl md:text-3xl font-bold text-neutral-900">Teachers</h1>
				<p class="text-neutral-500 mt-1">Manage teacher records and information</p>
			</div>
			<button 
				onclick={() => openModal()}
				class="btn-primary"
			>
				<svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
					<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
				</svg>
				Add Teacher
			</button>
		</div>

		<!-- Stats Cards -->
		<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
			<div class="card p-5">
				<div class="flex items-center gap-4">
					<div class="stat-icon bg-secondary-500">
						<svg class="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
							<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
						</svg>
					</div>
					<div>
						<p class="stat-label">Total Teachers</p>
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

			<div class="card p-5">
				<div class="flex items-center gap-4">
					<div class="stat-icon bg-primary-500">
						<svg class="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
							<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5" />
						</svg>
					</div>
					<div>
						<p class="stat-label">Departments</p>
						<p class="stat-value">{stats().departmentCount}</p>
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
								placeholder="Search by ID, name, email..."
								class="form-input pl-10"
							/>
						</div>
					</div>

					<!-- Department Filter -->
					<div class="w-full lg:w-48">
						<select bind:value={selectedDepartment} class="form-select">
							<option value="">All Departments</option>
							{#each departments() as dept}
								<option value={dept}>{dept}</option>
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

					{#if searchTerm || selectedDepartment || selectedStatus}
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
							<th>Teacher ID</th>
							<th>Name</th>
							<th>Contact</th>
							<th>Department</th>
							<th>Status</th>
							<th class="text-right">Actions</th>
						</tr>
					</thead>
					<tbody>
						{#each filteredTeachers() as teacher (teacher.TeacherID)}
							<tr>
								<td class="font-medium text-neutral-900">{teacher.TeacherID}</td>
								<td>
									<div class="flex items-center gap-3">
										<div class="avatar avatar-sm bg-secondary-100 text-secondary-700">
											{teacher.FirstName.charAt(0)}{teacher.LastName.charAt(0)}
										</div>
										<div>
											<p class="font-medium text-neutral-900">
												{teacher.LastName}, {teacher.FirstName}
												{#if teacher.MiddleName}
													<span class="text-neutral-500">{teacher.MiddleName.charAt(0)}.</span>
												{/if}
											</p>
										</div>
									</div>
								</td>
								<td>
									<div class="text-sm">
										{#if teacher.Email}
											<p class="text-neutral-600">{teacher.Email}</p>
										{/if}
										{#if teacher.Phone}
											<p class="text-neutral-400">{teacher.Phone}</p>
										{/if}
										{#if !teacher.Email && !teacher.Phone}
											<span class="text-neutral-400">—</span>
										{/if}
									</div>
								</td>
								<td>
									{#if teacher.Department}
										<span class="badge badge-primary">{teacher.Department}</span>
									{:else}
										<span class="text-neutral-400">—</span>
									{/if}
								</td>
								<td>
									<span class="badge {getStatusBadgeClass(teacher.StatusID)}">
										{teacher.StatusName ?? (teacher.StatusID === 1 ? 'Active' : 'Inactive')}
									</span>
								</td>
								<td>
									<div class="flex items-center justify-end gap-2">
										{#if deleteConfirmId === teacher.TeacherID}
											<span class="text-sm text-error-600 mr-2">Delete?</span>
											<button 
												onclick={() => handleDelete(teacher.TeacherID)}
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
												onclick={() => openModal(teacher)}
												class="btn-icon btn-ghost text-primary-600 hover:bg-primary-50"
												title="Edit"
											>
												<svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
													<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
												</svg>
											</button>
											<button 
												onclick={() => confirmDelete(teacher.TeacherID)}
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
								<td colspan="6" class="text-center py-12">
									<div class="text-neutral-400">
										<svg class="w-12 h-12 mx-auto mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
											<path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" />
										</svg>
										<p class="text-lg font-medium">No teachers found</p>
										<p class="text-sm">
											{#if searchTerm || selectedDepartment || selectedStatus}
												Try adjusting your filters
											{:else}
												Add your first teacher to get started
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
			<div class="modal-header">
				<h2 id="modal-title" class="text-lg font-semibold text-neutral-900">
					{editingTeacher ? 'Edit Teacher' : 'Add New Teacher'}
				</h2>
				<button onclick={closeModal} class="btn-icon btn-ghost">
					<svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
						<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
					</svg>
				</button>
			</div>

			<form onsubmit={(e) => { e.preventDefault(); handleSubmit(); }} class="modal-body space-y-4">
				<!-- Teacher ID -->
				<div class="form-group">
					<label for="teacherId" class="form-label">Teacher ID *</label>
					<input
						type="text"
						id="teacherId"
						bind:value={formData.teacherId}
						class="form-input"
						placeholder="Enter teacher ID"
						required
						disabled={!!editingTeacher}
					/>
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

				<!-- Contact -->
				<div class="grid grid-cols-1 md:grid-cols-2 gap-4">
					<div class="form-group">
						<label for="email" class="form-label">Email</label>
						<input
							type="email"
							id="email"
							bind:value={formData.email}
							class="form-input"
							placeholder="Enter email"
						/>
					</div>
					<div class="form-group">
						<label for="phone" class="form-label">Phone</label>
						<input
							type="tel"
							id="phone"
							bind:value={formData.phone}
							class="form-input"
							placeholder="Enter phone"
						/>
					</div>
				</div>

				<!-- Department & Status -->
				<div class="grid grid-cols-1 md:grid-cols-2 gap-4">
					<div class="form-group">
						<label for="department" class="form-label">Department</label>
						<input
							type="text"
							id="department"
							bind:value={formData.department}
							class="form-input"
							placeholder="Enter department"
						/>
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
						{editingTeacher ? 'Update Teacher' : 'Add Teacher'}
					{/if}
				</button>
			</div>
		</div>
	</div>
{/if}
