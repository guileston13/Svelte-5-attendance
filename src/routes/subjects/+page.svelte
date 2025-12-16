<!--
	Subjects Management Page
	
	CRUD operations for subjects.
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

	const session = $derived(data.session);
	const subjects = $derived(data.subjects ?? []);
	const statusList = $derived(data.statusList ?? []);

	// -------------------------------------------------------------------------
	// Types
	// -------------------------------------------------------------------------
	interface SubjectFormData {
		subjectCode: string;
		subjectName: string;
		description: string;
		units: string;
		statusId: string;
	}

	interface Subject {
		SubjectID: number;
		SubjectCode: string;
		SubjectName: string;
		Description?: string;
		Units?: number;
		StatusID: number;
		StatusName?: string;
	}

	// -------------------------------------------------------------------------
	// State
	// -------------------------------------------------------------------------
	let isPageLoading = $state(true);
	let loadingProgress = $state(0);
	let loadingFadeOut = $state(false);
	let pageVisible = $state(false);

	let showModal = $state(false);
	let editingSubject = $state<Subject | null>(null);
	let isSubmitting = $state(false);
	let deleteConfirmId = $state<number | null>(null);
	let searchTerm = $state('');

	let formData = $state<SubjectFormData>({
		subjectCode: '',
		subjectName: '',
		description: '',
		units: '3',
		statusId: '1'
	});

	// -------------------------------------------------------------------------
	// Derived States
	// -------------------------------------------------------------------------
	const filteredSubjects = $derived(() => {
		const search = searchTerm.toLowerCase();
		return subjects.filter((subject) =>
			!searchTerm ||
			subject.SubjectCode.toLowerCase().includes(search) ||
			subject.SubjectName.toLowerCase().includes(search) ||
			(subject.Description?.toLowerCase().includes(search) ?? false)
		);
	});

	const stats = $derived(() => ({
		total: subjects.length,
		active: subjects.filter((s) => s.StatusID === 1).length,
		inactive: subjects.filter((s) => s.StatusID !== 1).length
	}));

	// -------------------------------------------------------------------------
	// Lifecycle
	// -------------------------------------------------------------------------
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
				}, 150);
				return;
			}
			loadingProgress = steps[i].progress;
			setTimeout(() => runStep(i + 1), steps[i].delay);
		}

		runStep(0);
	});

	// -------------------------------------------------------------------------
	// Functions
	// -------------------------------------------------------------------------
	function openModal(subject: Subject | null = null): void {
		editingSubject = subject;
		formData = subject
			? {
					subjectCode: subject.SubjectCode,
					subjectName: subject.SubjectName,
					description: subject.Description ?? '',
					units: subject.Units?.toString() ?? '3',
					statusId: subject.StatusID.toString()
			  }
			: {
					subjectCode: '',
					subjectName: '',
					description: '',
					units: '3',
					statusId: '1'
			  };
		showModal = true;
	}

	function closeModal(): void {
		showModal = false;
		editingSubject = null;
	}

	async function handleSubmit(): Promise<void> {
		if (!browser) return;
		isSubmitting = true;

		try {
			const method = editingSubject ? 'PUT' : 'POST';
			const body = editingSubject
				? { ...formData, subjectId: editingSubject.SubjectID, statusId: parseInt(formData.statusId), units: parseInt(formData.units) }
				: { ...formData, statusId: parseInt(formData.statusId), units: parseInt(formData.units) };

			const response = await fetch('/api/subjects', {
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
			const response = await fetch('/api/subjects', {
				method: 'DELETE',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ subjectId: id })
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
</script>

<svelte:head>
	<title>Subjects - School Management System</title>
</svelte:head>

<!-- Loading Screen -->
{#if isPageLoading}
	<div 
		class="fixed inset-0 z-50 flex items-center justify-center bg-gradient-to-br from-warning-500 via-warning-600 to-error-500 transition-opacity duration-500"
		class:opacity-0={loadingFadeOut}
		class:pointer-events-none={loadingFadeOut}
	>
		<div class="text-center">
			<div class="relative mb-8">
				<div class="w-20 h-20 mx-auto rounded-full bg-white/10 flex items-center justify-center">
					<svg class="w-10 h-10 text-white animate-pulse" fill="none" viewBox="0 0 24 24" stroke="currentColor">
						<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
					</svg>
				</div>
				<div class="absolute inset-0 w-20 h-20 mx-auto rounded-full border-4 border-white/20 border-t-white animate-spin"></div>
			</div>
			<h2 class="text-2xl font-bold text-white mb-2">Subjects Management</h2>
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
				<h1 class="text-2xl md:text-3xl font-bold text-neutral-900">Subjects</h1>
				<p class="text-neutral-500 mt-1">Manage subject catalog</p>
			</div>
			<button onclick={() => openModal()} class="btn-primary">
				<svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
					<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
				</svg>
				Add Subject
			</button>
		</div>

		<!-- Stats -->
		<div class="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
			<div class="card p-5">
				<div class="flex items-center gap-4">
					<div class="stat-icon bg-warning-500">
						<svg class="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
							<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
						</svg>
					</div>
					<div>
						<p class="stat-label">Total Subjects</p>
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
		</div>

		<!-- Search & Table -->
		<div class="card">
			<div class="p-4 border-b border-neutral-200">
				<div class="relative max-w-sm">
					<svg class="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-neutral-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
						<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
					</svg>
					<input
						type="text"
						bind:value={searchTerm}
						placeholder="Search subjects..."
						class="form-input pl-10"
					/>
				</div>
			</div>

			<div class="overflow-x-auto">
				<table class="table">
					<thead>
						<tr>
							<th>Code</th>
							<th>Subject Name</th>
							<th>Description</th>
							<th>Units</th>
							<th>Status</th>
							<th class="text-right">Actions</th>
						</tr>
					</thead>
					<tbody>
						{#each filteredSubjects() as subject (subject.SubjectID)}
							<tr>
								<td class="font-medium text-neutral-900">{subject.SubjectCode}</td>
								<td class="font-medium">{subject.SubjectName}</td>
								<td class="text-neutral-500 max-w-xs truncate">{subject.Description || '—'}</td>
								<td>
									<span class="badge badge-primary">{subject.Units ?? 0}</span>
								</td>
								<td>
									<span class="badge {subject.StatusID === 1 ? 'bg-success-100 text-success-800' : 'bg-neutral-100 text-neutral-600'}">
										{subject.StatusName ?? (subject.StatusID === 1 ? 'Active' : 'Inactive')}
									</span>
								</td>
								<td>
									<div class="flex items-center justify-end gap-2">
										{#if deleteConfirmId === subject.SubjectID}
											<span class="text-sm text-error-600 mr-2">Delete?</span>
											<button onclick={() => handleDelete(subject.SubjectID)} class="btn-sm btn-error">Yes</button>
											<button onclick={cancelDelete} class="btn-sm btn-secondary">No</button>
										{:else}
											<button onclick={() => openModal(subject)} class="btn-icon btn-ghost text-primary-600 hover:bg-primary-50" title="Edit">
												<svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
													<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
												</svg>
											</button>
											<button onclick={() => confirmDelete(subject.SubjectID)} class="btn-icon btn-ghost text-error-600 hover:bg-error-50" title="Delete">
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
								<td colspan="6" class="text-center py-12 text-neutral-400">
									<svg class="w-12 h-12 mx-auto mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
										<path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
									</svg>
									<p class="text-lg font-medium">No subjects found</p>
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</div>
	</div>
</div>

<!-- Modal -->
{#if showModal}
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
					{editingSubject ? 'Edit Subject' : 'Add New Subject'}
				</h2>
				<button onclick={closeModal} class="btn-icon btn-ghost">
					<svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
						<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
					</svg>
				</button>
			</div>

			<form onsubmit={(e) => { e.preventDefault(); handleSubmit(); }} class="modal-body space-y-4">
				<div class="grid grid-cols-2 gap-4">
					<div class="form-group">
						<label for="subjectCode" class="form-label">Subject Code *</label>
						<input type="text" id="subjectCode" bind:value={formData.subjectCode} class="form-input" placeholder="e.g., MATH101" required />
					</div>
					<div class="form-group">
						<label for="units" class="form-label">Units *</label>
						<input type="number" id="units" bind:value={formData.units} class="form-input" min="1" max="6" required />
					</div>
				</div>

				<div class="form-group">
					<label for="subjectName" class="form-label">Subject Name *</label>
					<input type="text" id="subjectName" bind:value={formData.subjectName} class="form-input" placeholder="Enter subject name" required />
				</div>

				<div class="form-group">
					<label for="description" class="form-label">Description</label>
					<textarea id="description" bind:value={formData.description} class="form-textarea" rows="3" placeholder="Optional description"></textarea>
				</div>

				<div class="form-group">
					<label for="statusId" class="form-label">Status *</label>
					<select id="statusId" bind:value={formData.statusId} class="form-select" required>
						{#each statusList as status}
							<option value={status.StatusID.toString()}>{status.StatusName}</option>
						{/each}
					</select>
				</div>
			</form>

			<div class="modal-footer">
				<button type="button" onclick={closeModal} class="btn-secondary">Cancel</button>
				<button type="button" onclick={handleSubmit} class="btn-primary" disabled={isSubmitting}>
					{#if isSubmitting}
						<span class="spinner spinner-sm"></span> Saving...
					{:else}
						{editingSubject ? 'Update' : 'Add'} Subject
					{/if}
				</button>
			</div>
		</div>
	</div>
{/if}
