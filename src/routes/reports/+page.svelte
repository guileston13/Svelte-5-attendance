<!--
	Reports Page
	
	Generate and view attendance reports by teacher and subject.
	Admin sees all teachers; Teachers see only their subjects.
	Uses Svelte 5 runes and Tailwind CSS.
-->
<script lang="ts">
	import { browser } from '$app/environment';
	import { onMount } from 'svelte';
	
	import type { PageData } from './$types';

	interface Props {
		data: PageData;
	}

	const { data }: Props = $props();

	const session = $derived(data.session);
	const isAdmin = $derived(session?.role === 'Admin');
	const isTeacher = $derived(session?.role === 'Teacher');

	// Types
	interface Teacher {
		TeacherID: number;
		FirstName: string;
		MiddleName?: string;
		LastName: string;
	}

	interface Subject {
		SectionSubjectID: number;
		SubjectID: number;
		SectionID: number;
		SubjectName: string;
		SubjectCode?: string;
		SectionName: string;
	}

	// State
	let isPageLoading = $state(true);
	let loadingProgress = $state(0);
	let loadingFadeOut = $state(false);
	let pageVisible = $state(false);

	let teachers = $state<Teacher[]>([]);
	let selectedTeacher = $state<Teacher | null>(null);
	let subjects = $state<Subject[]>([]);
	let selectedSubject = $state<Subject | null>(null);
	let loading = $state(false);
	let error = $state<string | null>(null);

	// Modal states
	let showSubjectsModal = $state(false);
	let showDateRangeModal = $state(false);

	// Date range
	let startDate = $state('');
	let endDate = $state('');

	// Lifecycle
	onMount(async () => {
		const steps = [
			{ progress: 30, delay: 150 },
			{ progress: 60, delay: 300 },
			{ progress: 100, delay: 450 }
		];

		function runStep(i: number): void {
			if (i >= steps.length) {
				setTimeout(() => {
					loadingFadeOut = true;
					setTimeout(async () => {
						isPageLoading = false;
						pageVisible = true;
						await initPage();
					}, 400);
				}, 100);
				return;
			}
			loadingProgress = steps[i].progress;
			setTimeout(() => runStep(i + 1), steps[i].delay);
		}
		runStep(0);
	});

	async function initPage(): Promise<void> {
		// Set default date range (current month)
		const today = new Date();
		const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
		const lastDay = new Date(today.getFullYear(), today.getMonth() + 1, 0);
		startDate = formatDate(firstDay);
		endDate = formatDate(lastDay);

		if (isAdmin) {
			await loadTeachers();
		} else if (isTeacher && session.teacherId) {
			await loadTeacherSubjects(session.teacherId);
			selectedTeacher = {
				TeacherID: session.teacherId,
				FirstName: session.firstName || 'Teacher',
				LastName: session.lastName || ''
			};
			showSubjectsModal = true;
		} else if (isTeacher && !session.teacherId) {
			error = 'Your teacher profile is not linked to your account. Please contact admin.';
		}
	}

	function formatDate(date: Date): string {
		const year = date.getFullYear();
		const month = String(date.getMonth() + 1).padStart(2, '0');
		const day = String(date.getDate()).padStart(2, '0');
		return `${year}-${month}-${day}`;
	}

	async function loadTeachers(): Promise<void> {
		if (!browser) return;
		loading = true;
		error = null;

		try {
			const response = await fetch('/api/reports/teachers');
			const result = await response.json();

			if (response.ok) {
				teachers = result.teachers || [];
			} else {
				error = result.error || 'Failed to load teachers';
			}
		} catch (err) {
			console.error('Load teachers error:', err);
			error = 'An error occurred while loading teachers';
		} finally {
			loading = false;
		}
	}

	async function selectTeacher(teacher: Teacher): Promise<void> {
		selectedTeacher = teacher;
		await loadTeacherSubjects(teacher.TeacherID);
		showSubjectsModal = true;
	}

	async function loadTeacherSubjects(teacherId: number): Promise<void> {
		if (!browser) return;
		loading = true;
		error = null;
		subjects = [];

		try {
			const response = await fetch(`/api/teachers/${teacherId}/subjects`);
			const result = await response.json();

			if (response.ok) {
				subjects = result.subjects || [];
			} else {
				error = result.error || 'Failed to load subjects';
			}
		} catch (err) {
			console.error('Load subjects error:', err);
			error = 'An error occurred while loading subjects';
		} finally {
			loading = false;
		}
	}

	function selectSubject(subject: Subject): void {
		selectedSubject = subject;
		showSubjectsModal = false;
		showDateRangeModal = true;
	}

	function closeModals(): void {
		showSubjectsModal = false;
		showDateRangeModal = false;
	}

	function backToSubjects(): void {
		showDateRangeModal = false;
		showSubjectsModal = true;
	}

	function generateReport(): void {
		if (!browser || !selectedSubject || !startDate || !endDate || !selectedTeacher) {
			alert('Please select date range');
			return;
		}

		if (new Date(startDate) > new Date(endDate)) {
			alert('Start date must be before end date');
			return;
		}

		const reportParams = new URLSearchParams({
			sectionId: selectedSubject.SectionID.toString(),
			subjectId: selectedSubject.SubjectID.toString(),
			startDate,
			endDate,
			teacherId: selectedTeacher.TeacherID.toString()
		});

		window.open(`/reports/view?${reportParams.toString()}`, '_blank');
		closeModals();
	}
</script>

<svelte:head>
	<title>Reports - School Management System</title>
</svelte:head>

<!-- Loading Screen -->
{#if isPageLoading}
	<div 
		class="fixed inset-0 z-50 flex items-center justify-center bg-gradient-to-br from-secondary-500 via-primary-500 to-warning-500 transition-opacity duration-500"
		class:opacity-0={loadingFadeOut}
		class:pointer-events-none={loadingFadeOut}
	>
		<div class="text-center">
			<div class="relative mb-8">
				<div class="w-20 h-20 mx-auto rounded-full bg-white/10 flex items-center justify-center">
					<svg class="w-10 h-10 text-white animate-pulse" fill="none" viewBox="0 0 24 24" stroke="currentColor">
						<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
					</svg>
				</div>
				<div class="absolute inset-0 w-20 h-20 mx-auto rounded-full border-4 border-white/20 border-t-white animate-spin"></div>
			</div>
			<h2 class="text-2xl font-bold text-white mb-2">Reports</h2>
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
	<div class="max-w-6xl mx-auto">
		<!-- Header -->
		<div class="mb-6">
			<h1 class="text-2xl md:text-3xl font-bold text-neutral-900">📊 Attendance Reports</h1>
			<p class="text-neutral-500 mt-1">Generate and view attendance reports by teacher and subject</p>
		</div>

		{#if error}
			<div class="alert alert-error mb-6">{error}</div>
		{/if}

		{#if isAdmin}
			<div class="card">
				<div class="card-header">
					<h3 class="card-title">Select Teacher</h3>
					<p class="text-sm text-neutral-500">Click on a teacher to view their subjects</p>
				</div>

				{#if loading && teachers.length === 0}
					<div class="card-body text-center py-12">
						<div class="spinner mx-auto mb-4"></div>
						<p class="text-neutral-500">Loading teachers...</p>
					</div>
				{:else}
					<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 p-6">
						{#each teachers as teacher (teacher.TeacherID)}
							<button
								onclick={() => selectTeacher(teacher)}
								class="card p-4 text-left hover:border-primary-500 hover:-translate-y-1 transition-all cursor-pointer group"
							>
								<div class="flex items-center gap-4">
									<div class="w-12 h-12 rounded-full bg-primary-100 flex items-center justify-center text-primary-600">
										<svg class="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
											<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
										</svg>
									</div>
									<div>
										<h4 class="font-semibold text-neutral-900 group-hover:text-primary-600">
											{teacher.FirstName} {teacher.MiddleName || ''} {teacher.LastName}
										</h4>
										<span class="text-sm text-neutral-500">ID: {teacher.TeacherID}</span>
									</div>
								</div>
							</button>
						{:else}
							<div class="col-span-full text-center py-12 text-neutral-400">
								<p class="font-medium">No teachers found</p>
							</div>
						{/each}
					</div>
				{/if}
			</div>
		{:else if isTeacher && !session.teacherId}
			<div class="card p-8 text-center">
				<div class="text-error-500 mb-4">
					<svg class="w-16 h-16 mx-auto" fill="none" viewBox="0 0 24 24" stroke="currentColor">
						<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
					</svg>
				</div>
				<h3 class="text-lg font-semibold text-neutral-900 mb-2">Account Not Linked</h3>
				<p class="text-neutral-500">Your teacher profile is not linked to your account. Please contact admin.</p>
			</div>
		{:else}
			<!-- Teacher viewing their own reports -->
			<div class="card p-6 text-center">
				<p class="text-neutral-500">Loading your subjects...</p>
			</div>
		{/if}
	</div>
</div>

<!-- Subjects Modal -->
{#if showSubjectsModal && selectedTeacher}
	<div 
		class="modal-overlay"
		onclick={(e) => e.target === e.currentTarget && closeModals()}
		onkeydown={(e) => e.key === 'Escape' && closeModals()}
		role="dialog"
		aria-modal="true"
	>
		<div class="modal w-full max-w-2xl">
			<div class="modal-header">
				<div>
					<h2 class="text-lg font-semibold text-neutral-900">
						{selectedTeacher.FirstName} {selectedTeacher.LastName}'s Subjects
					</h2>
					<p class="text-sm text-neutral-500">Select a subject to generate report</p>
				</div>
				<button onclick={closeModals} class="btn-icon btn-ghost">
					<svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
						<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
					</svg>
				</button>
			</div>

			<div class="modal-body">
				{#if loading}
					<div class="text-center py-8">
						<div class="spinner mx-auto mb-4"></div>
						<p class="text-neutral-500">Loading subjects...</p>
					</div>
				{:else if subjects.length === 0}
					<div class="text-center py-8 text-neutral-400">
						<p>No subjects assigned to this teacher.</p>
					</div>
				{:else}
					<div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
						{#each subjects as subject}
							<button
								onclick={() => selectSubject(subject)}
								class="card p-4 text-left hover:border-secondary-500 transition-all cursor-pointer"
							>
								<h4 class="font-semibold text-neutral-900">{subject.SubjectName}</h4>
								{#if subject.SubjectCode}
									<p class="text-sm text-neutral-500">{subject.SubjectCode}</p>
								{/if}
								<p class="text-sm text-primary-600 mt-2">{subject.SectionName}</p>
							</button>
						{/each}
					</div>
				{/if}
			</div>
		</div>
	</div>
{/if}

<!-- Date Range Modal -->
{#if showDateRangeModal && selectedSubject}
	<div 
		class="modal-overlay"
		onclick={(e) => e.target === e.currentTarget && closeModals()}
		onkeydown={(e) => e.key === 'Escape' && closeModals()}
		role="dialog"
		aria-modal="true"
	>
		<div class="modal w-full max-w-md">
			<div class="modal-header">
				<div>
					<h2 class="text-lg font-semibold text-neutral-900">Select Date Range</h2>
					<p class="text-sm text-neutral-500">{selectedSubject.SubjectName} - {selectedSubject.SectionName}</p>
				</div>
				<button onclick={closeModals} class="btn-icon btn-ghost">
					<svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
						<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
					</svg>
				</button>
			</div>

			<div class="modal-body space-y-4">
				<div class="form-group">
					<label for="startDate" class="form-label">Start Date</label>
					<input type="date" id="startDate" bind:value={startDate} class="form-input" />
				</div>

				<div class="form-group">
					<label for="endDate" class="form-label">End Date</label>
					<input type="date" id="endDate" bind:value={endDate} class="form-input" />
				</div>
			</div>

			<div class="modal-footer">
				<button onclick={backToSubjects} class="btn-secondary">Back</button>
				<button onclick={generateReport} class="btn-primary">Generate Report</button>
			</div>
		</div>
	</div>
{/if}
