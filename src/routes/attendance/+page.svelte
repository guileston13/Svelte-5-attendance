<!--
	Attendance Management Page
	
	Multi-step attendance management interface:
	1. Select Section
	2. Select Subject
	3. Select Month/Year
	4. View/Edit Attendance Table
	
	Uses Svelte 5 runes and Tailwind CSS.
-->
<script lang="ts">
	import { page } from '$app/stores';
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';
	import { browser } from '$app/environment';
	import { generateSchoolDays, calculateAttendanceStats } from '$lib/attendance';
	
	import type { PageData } from './$types';

	interface Props {
		data: PageData;
	}

	const { data }: Props = $props();

	// Types
	interface Section {
		SectionID: number;
		SectionName: string;
		YearLevel?: string;
		StudentCount?: number;
		subjectCount?: number;
	}

	interface Subject {
		SubjectID: number;
		SubjectName?: string;
		SubjectCode?: string;
		TeacherName?: string;
		subject_name?: string;
		subject_code?: string;
	}

	interface Student {
		StudentID: number;
		FirstName: string;
		LastName: string;
	}

	interface CalendarDay {
		date: string;
		day: number;
		dayName: string;
	}

	// Reactive data from server
	const availableSections = $derived((data.availableSections ?? []) as Section[]);
	const isAdmin = $derived(data.session?.role === 'Admin');
	const isTeacher = $derived(data.session?.role === 'Teacher');

	// State management
	let selectedSectionId = $state<string | null>(data.selectedSectionId as string | null);
	let selectedSubjectId = $state<string | null>(data.selectedSubjectId as string | null);
	let selectedMonth = $state<string | null>(data.selectedMonth as string | null);
	let selectedYear = $state(data.selectedYear || new Date().getFullYear().toString());

	// Data state
	let availableSubjects = $state<Subject[]>(data.availableSubjects ?? []);
	let attendanceData = $state<Record<string, Record<string, string>>>({});
	let enrolledStudents = $state<Student[]>([]);
	let attendanceStatistics = $state<{ attendance_percentage?: number }>({});
	let loading = $state(false);
	let error = $state<string | null>(null);
	let updating = $state(false);

	// UI state
	let showAttendanceTable = $state(false);
	let isPageLoading = $state(true);
	let loadingProgress = $state(0);
	let loadingFadeOut = $state(false);
	let pageVisible = $state(false);

	// Month options
	const months = [
		{ value: '01', label: 'January' },
		{ value: '02', label: 'February' },
		{ value: '03', label: 'March' },
		{ value: '04', label: 'April' },
		{ value: '05', label: 'May' },
		{ value: '06', label: 'June' },
		{ value: '07', label: 'July' },
		{ value: '08', label: 'August' },
		{ value: '09', label: 'September' },
		{ value: '10', label: 'October' },
		{ value: '11', label: 'November' },
		{ value: '12', label: 'December' }
	];

	// Year options (current year ± 2)
	const currentYear = new Date().getFullYear();
	const years = Array.from({ length: 5 }, (_, i) => (currentYear - 2 + i).toString());

	// Computed values
	const selectedSection = $derived(
		availableSections.find(s => s.SectionID.toString() === selectedSectionId) ?? null
	);
	const selectedSubject = $derived(
		availableSubjects.find(s => s.SubjectID.toString() === selectedSubjectId) ?? null
	);
	const calendarDays = $derived<CalendarDay[]>(
		selectedMonth && selectedYear ? generateSchoolDays(selectedYear, selectedMonth) : []
	);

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
						
						// Auto-load if parameters present
						if (selectedSectionId && selectedSubjectId && selectedMonth) {
							loadAttendanceData();
						} else if (selectedSectionId && !selectedSubjectId) {
							loadSubjects();
						}
					}, 400);
				}, 100);
				return;
			}
			loadingProgress = steps[i].progress;
			setTimeout(() => runStep(i + 1), steps[i].delay);
		}
		runStep(0);
	});

	// Navigation functions
	async function selectSection(sectionId: string): Promise<void> {
		selectedSectionId = sectionId;
		selectedSubjectId = null;
		selectedMonth = null;
		showAttendanceTable = false;
		await loadSubjects();
		updateURL();
	}

	function selectSubject(subjectId: string): void {
		selectedSubjectId = subjectId;
		selectedMonth = null;
		showAttendanceTable = false;
		updateURL();
	}

	async function selectMonth(month: string): Promise<void> {
		selectedMonth = month;
		await loadAttendanceData();
		updateURL();
	}

	function selectYear(year: string): void {
		selectedYear = year;
		if (selectedMonth) {
			loadAttendanceData();
		}
		updateURL();
	}

	function updateURL(): void {
		if (!browser) return;
		const params = new URLSearchParams();
		if (selectedSectionId) params.set('section', selectedSectionId);
		if (selectedSubjectId) params.set('subject', selectedSubjectId);
		if (selectedMonth) params.set('month', selectedMonth);
		if (selectedYear) params.set('year', selectedYear);
		goto(`/attendance?${params.toString()}`, { replaceState: true });
	}

	// Load subjects for selected section
	async function loadSubjects(): Promise<void> {
		if (!browser || !selectedSectionId) return;

		try {
			const response = await fetch(`/api/attendance/sections/${selectedSectionId}`, {
				credentials: 'include'
			});

			if (response.ok) {
				const result = await response.json();
				availableSubjects = result.subjects || [];
			} else {
				availableSubjects = [];
			}
		} catch (err) {
			console.error('Error loading subjects:', err);
			availableSubjects = [];
		}
	}

	// Load attendance data from database
	async function loadAttendanceData(): Promise<void> {
		if (!browser || !selectedSectionId || !selectedSubjectId || !selectedMonth || !selectedYear) return;

		loading = true;
		error = null;

		try {
			// Check if records exist, if not generate them
			const existsResponse = await fetch(
				`/api/attendance?sectionId=${selectedSectionId}&subjectId=${selectedSubjectId}&year=${selectedYear}&month=${selectedMonth}&action=exists`,
				{ credentials: 'include' }
			);

			if (existsResponse.ok) {
				const existsResult = await existsResponse.json();
				if (!existsResult.data?.exists) {
					await generateAttendanceRecords();
				}
			}

			// Load attendance records, students, and stats in parallel
			const [recordsResponse, studentsResponse, statsResponse] = await Promise.all([
				fetch(
					`/api/attendance?sectionId=${selectedSectionId}&subjectId=${selectedSubjectId}&year=${selectedYear}&month=${selectedMonth}&action=records`,
					{ credentials: 'include' }
				),
				fetch(
					`/api/attendance?sectionId=${selectedSectionId}&subjectId=${selectedSubjectId}&year=${selectedYear}&month=${selectedMonth}&action=students`,
					{ credentials: 'include' }
				),
				fetch(
					`/api/attendance?sectionId=${selectedSectionId}&subjectId=${selectedSubjectId}&year=${selectedYear}&month=${selectedMonth}&action=statistics`,
					{ credentials: 'include' }
				)
			]);

			if (recordsResponse.ok && studentsResponse.ok && statsResponse.ok) {
				const recordsResult = await recordsResponse.json();
				const studentsResult = await studentsResponse.json();
				const statsResult = await statsResponse.json();

				const attendanceRecords = recordsResult.data;
				enrolledStudents = studentsResult.data;
				attendanceStatistics = statsResult.data;

				// Convert database format to UI format
				const tempAttendanceData: Record<string, Record<string, string>> = {};
				
				Object.keys(attendanceRecords).forEach((studentId) => {
					tempAttendanceData[studentId] = {};
					if (attendanceRecords[studentId].attendance) {
						Object.keys(attendanceRecords[studentId].attendance).forEach((date) => {
							tempAttendanceData[studentId][date] = attendanceRecords[studentId].attendance[date].status;
						});
					}
				});

				// Ensure all enrolled students have entries
				enrolledStudents.forEach((student) => {
					const studentIdStr = student.StudentID.toString();
					if (!tempAttendanceData[studentIdStr]) {
						tempAttendanceData[studentIdStr] = {};
					}
					calendarDays.forEach((day) => {
						if (!tempAttendanceData[studentIdStr][day.date]) {
							tempAttendanceData[studentIdStr][day.date] = 'absent';
						}
					});
				});

				attendanceData = tempAttendanceData;
				showAttendanceTable = true;
			} else {
				throw new Error('Failed to load attendance data');
			}
		} catch (err) {
			error = err instanceof Error ? err.message : 'An error occurred';
			showAttendanceTable = false;
		} finally {
			loading = false;
		}
	}

	// Generate attendance records for a new month
	async function generateAttendanceRecords(): Promise<void> {
		if (!browser) return;

		try {
			await fetch('/api/attendance', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				credentials: 'include',
				body: JSON.stringify({
					action: 'generate',
					sectionId: parseInt(selectedSectionId!),
					subjectId: parseInt(selectedSubjectId!),
					year: selectedYear,
					month: selectedMonth
				})
			});
		} catch (err) {
			// Silent error for generate
		}
	}

	// Toggle attendance status
	async function toggleAttendance(studentId: number, date: string): Promise<void> {
		if (!browser || updating) return;

		const studentIdStr = studentId.toString();
		const current = attendanceData[studentIdStr]?.[date] || 'absent';
		const newStatus = current === 'present' ? 'Absent' : 'Present';

		updating = true;

		try {
			const response = await fetch('/api/attendance', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				credentials: 'include',
				body: JSON.stringify({
					action: 'update',
					studentId,
					subjectId: parseInt(selectedSubjectId!),
					sectionId: parseInt(selectedSectionId!),
					date,
					status: newStatus
				})
			});

			if (response.ok) {
				// Optimistic update
				if (!attendanceData[studentIdStr]) {
					attendanceData[studentIdStr] = {};
				}
				attendanceData[studentIdStr][date] = newStatus.toLowerCase();
				attendanceData = { ...attendanceData };
			} else {
				const errorResult = await response.json();
				throw new Error(errorResult.error || 'Failed to update attendance');
			}
		} catch (err) {
			error = `Failed to update: ${err instanceof Error ? err.message : 'Unknown error'}`;
			setTimeout(() => { error = null; }, 3000);
		} finally {
			updating = false;
		}
	}

	function resetSelection(): void {
		selectedSectionId = null;
		selectedSubjectId = null;
		selectedMonth = null;
		showAttendanceTable = false;
		goto('/attendance');
	}

	function getMonthName(monthValue: string): string {
		return months.find(m => m.value === monthValue)?.label || '';
	}

	function getAttendanceStats(studentId: number): { present: number; absent: number; total: number } {
		const records = attendanceData[studentId.toString()];
		if (!records) return { present: 0, absent: 0, total: 0 };
		
		const values = Object.values(records);
		const present = values.filter(s => s === 'present' || s === 'late').length;
		const absent = values.filter(s => s === 'absent').length;
		return { present, absent, total: values.length };
	}
</script>

<svelte:head>
	<title>Attendance - School Management System</title>
</svelte:head>

<!-- Loading Screen -->
{#if isPageLoading}
	<div 
		class="fixed inset-0 z-50 flex items-center justify-center bg-gradient-to-br from-primary-500 via-secondary-500 to-success-500 transition-opacity duration-500"
		class:opacity-0={loadingFadeOut}
		class:pointer-events-none={loadingFadeOut}
	>
		<div class="text-center">
			<div class="relative mb-8">
				<div class="w-20 h-20 mx-auto rounded-full bg-white/10 flex items-center justify-center">
					<svg class="w-10 h-10 text-white animate-pulse" fill="none" viewBox="0 0 24 24" stroke="currentColor">
						<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
					</svg>
				</div>
				<div class="absolute inset-0 w-20 h-20 mx-auto rounded-full border-4 border-white/20 border-t-white animate-spin"></div>
			</div>
			<h2 class="text-2xl font-bold text-white mb-2">Attendance</h2>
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
		<!-- Breadcrumb -->
		<nav class="flex items-center gap-2 mb-6 p-4 bg-white rounded-xl shadow-sm">
			<button onclick={resetSelection} class="text-primary-600 hover:text-primary-800 transition-colors {!selectedSectionId ? 'font-semibold text-neutral-900' : ''}">
				Attendance
			</button>
			{#if selectedSection}
				<span class="text-neutral-400">›</span>
				<button onclick={() => selectSection(selectedSectionId!)} class="text-primary-600 hover:text-primary-800 transition-colors {selectedSectionId && !selectedSubjectId ? 'font-semibold text-neutral-900' : ''}">
					{selectedSection.SectionName}
				</button>
			{/if}
			{#if selectedSubject}
				<span class="text-neutral-400">›</span>
				<button onclick={() => selectSubject(selectedSubjectId!)} class="text-primary-600 hover:text-primary-800 transition-colors {selectedSubjectId && !selectedMonth ? 'font-semibold text-neutral-900' : ''}">
					{selectedSubject.SubjectName || selectedSubject.subject_name}
				</button>
			{/if}
			{#if selectedMonth}
				<span class="text-neutral-400">›</span>
				<span class="font-semibold text-neutral-900">{getMonthName(selectedMonth)} {selectedYear}</span>
			{/if}
		</nav>

		{#if error}
			<div class="alert alert-error mb-6">{error}</div>
		{/if}

		<!-- Step 1: Section Selection -->
		{#if !selectedSectionId}
			<div class="card overflow-hidden">
				<div class="bg-gradient-to-r from-primary-500 to-secondary-500 p-8 text-white text-center">
					<h1 class="text-3xl font-bold mb-2">📋 Attendance Management</h1>
					<p class="opacity-90">Select a section to manage attendance</p>
				</div>
				
				<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 p-6">
					{#each availableSections as section (section.SectionID)}
						<button
							onclick={() => selectSection(section.SectionID.toString())}
							class="card p-6 text-left hover:border-primary-500 hover:-translate-y-1 transition-all cursor-pointer group"
						>
							<div class="text-4xl mb-4">🏫</div>
							<h3 class="text-xl font-semibold text-neutral-900 group-hover:text-primary-600">{section.SectionName}</h3>
							<p class="text-neutral-500 text-sm mt-1">{section.YearLevel || 'No year level'}</p>
							<div class="flex gap-4 mt-4">
								<span class="text-sm bg-neutral-100 px-3 py-1 rounded-full">📚 {section.subjectCount || 0}</span>
								<span class="text-sm bg-neutral-100 px-3 py-1 rounded-full">👥 {section.StudentCount || 0}</span>
							</div>
						</button>
					{:else}
						<div class="col-span-full text-center py-12 text-neutral-400">
							<p class="text-lg font-medium">No sections available</p>
							<p class="text-sm">You don't have access to any sections.</p>
						</div>
					{/each}
				</div>
			</div>

		<!-- Step 2: Subject Selection -->
		{:else if !selectedSubjectId}
			<div class="card overflow-hidden">
				<div class="bg-gradient-to-r from-secondary-500 to-success-500 p-8 text-white text-center">
					<h2 class="text-2xl font-bold mb-2">📚 Select Subject</h2>
					<p class="opacity-90">Choose a subject in {selectedSection?.SectionName}</p>
				</div>
				
				<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 p-6">
					{#each availableSubjects as subject (subject.SubjectID)}
						<button
							onclick={() => selectSubject(subject.SubjectID.toString())}
							class="card p-6 text-left hover:border-secondary-500 hover:-translate-y-1 transition-all cursor-pointer group"
						>
							<div class="text-4xl mb-4">📖</div>
							<h3 class="text-xl font-semibold text-neutral-900 group-hover:text-secondary-600">
								{subject.SubjectName || subject.subject_name}
							</h3>
							{#if subject.SubjectCode || subject.subject_code}
								<p class="text-neutral-500 text-sm mt-1">{subject.SubjectCode || subject.subject_code}</p>
							{/if}
							<div class="mt-4 text-secondary-600 font-medium">View Attendance →</div>
						</button>
					{:else}
						<div class="col-span-full text-center py-12 text-neutral-400">
							<p class="text-lg font-medium">No subjects found</p>
							<p class="text-sm">No subjects are assigned to this section.</p>
						</div>
					{/each}
				</div>
			</div>

		<!-- Step 3: Month Selection -->
		{:else if !selectedMonth}
			<div class="card overflow-hidden">
				<div class="bg-gradient-to-r from-success-500 to-warning-500 p-8 text-white text-center">
					<h2 class="text-2xl font-bold mb-2">📅 Select Month</h2>
					<p class="opacity-90">Choose month and year for {selectedSubject?.SubjectName || selectedSubject?.subject_name}</p>
				</div>
				
				<div class="p-6 border-b border-neutral-200 text-center">
					<label for="year-select" class="font-medium text-neutral-700 mr-4">Year:</label>
					<select 
						id="year-select" 
						value={selectedYear} 
						onchange={(e) => selectYear((e.target as HTMLSelectElement).value)}
						class="form-select w-auto"
					>
						{#each years as year}
							<option value={year}>{year}</option>
						{/each}
					</select>
				</div>
				
				<div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 p-6">
					{#each months as month}
						<button
							onclick={() => selectMonth(month.value)}
							class="card p-4 text-center hover:border-success-500 hover:bg-success-50 transition-all cursor-pointer"
						>
							<h3 class="font-semibold text-neutral-900">{month.label}</h3>
							<p class="text-neutral-500 text-sm">{selectedYear}</p>
						</button>
					{/each}
				</div>
			</div>

		<!-- Step 4: Attendance Table -->
		{:else}
			<div class="card overflow-hidden">
				<div class="p-4 md:p-6 border-b border-neutral-200">
					<div class="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
						<div>
							<h2 class="text-xl font-bold text-neutral-900">📋 Attendance Record</h2>
							<div class="flex flex-wrap gap-4 mt-2 text-sm text-neutral-600">
								<span>🏫 {selectedSection?.SectionName}</span>
								<span>📚 {selectedSubject?.SubjectName || selectedSubject?.subject_name}</span>
								<span>📅 {getMonthName(selectedMonth)} {selectedYear}</span>
							</div>
						</div>
						<div class="flex gap-2">
							<button onclick={() => loadAttendanceData()} class="btn-secondary" disabled={loading}>
								{loading ? '🔄 Loading...' : '🔄 Refresh'}
							</button>
							<button onclick={() => { selectedMonth = null; showAttendanceTable = false; }} class="btn-secondary">
								Change Month
							</button>
						</div>
					</div>
				</div>

				{#if loading}
					<div class="p-12 text-center">
						<div class="spinner mx-auto mb-4"></div>
						<p class="text-neutral-500">Loading attendance data...</p>
					</div>
				{:else if showAttendanceTable}
					<!-- Stats Summary -->
					<div class="grid grid-cols-3 gap-4 p-4 bg-neutral-50">
						<div class="text-center">
							<div class="text-2xl font-bold text-primary-600">{enrolledStudents.length}</div>
							<div class="text-sm text-neutral-500">Students</div>
						</div>
						<div class="text-center">
							<div class="text-2xl font-bold text-secondary-600">{calendarDays.length}</div>
							<div class="text-sm text-neutral-500">School Days</div>
						</div>
						<div class="text-center">
							<div class="text-2xl font-bold text-success-600">{attendanceStatistics.attendance_percentage || 0}%</div>
							<div class="text-sm text-neutral-500">Avg Attendance</div>
						</div>
					</div>

					<!-- Attendance Table -->
					<div class="overflow-x-auto">
						<table class="w-full">
							<thead class="bg-neutral-50 border-y border-neutral-200">
								<tr>
									<th class="px-4 py-3 text-left font-semibold text-neutral-700 sticky left-0 bg-neutral-50 min-w-[200px]">Student</th>
									{#each calendarDays as day}
										<th class="px-2 py-3 text-center min-w-[60px]">
											<div class="text-xs text-neutral-500">{day.dayName}</div>
											<div class="font-semibold">{day.day}</div>
										</th>
									{/each}
									<th class="px-4 py-3 text-center font-semibold text-neutral-700 min-w-[120px]">Stats</th>
								</tr>
							</thead>
							<tbody class="divide-y divide-neutral-100">
								{#each enrolledStudents as student (student.StudentID)}
									{@const stats = getAttendanceStats(student.StudentID)}
									<tr class="hover:bg-neutral-50">
										<td class="px-4 py-3 sticky left-0 bg-white">
											<div class="font-medium text-neutral-900">{student.FirstName} {student.LastName}</div>
											<div class="text-xs text-neutral-400">ID: {student.StudentID}</div>
										</td>
										{#each calendarDays as day}
											{@const status = attendanceData[student.StudentID.toString()]?.[day.date] || 'absent'}
											<td class="px-2 py-2 text-center">
												<button
													onclick={() => toggleAttendance(student.StudentID, day.date)}
													class="w-10 h-10 rounded-lg transition-all hover:scale-110 disabled:opacity-50 disabled:hover:scale-100 {
														status === 'present' ? 'bg-success-100 text-success-600' :
														status === 'late' ? 'bg-warning-100 text-warning-600' :
														'bg-error-100 text-error-600'
													}"
													title="Click to toggle - Current: {status}"
													disabled={updating}
												>
													{status === 'present' ? '✓' : status === 'late' ? '⏰' : '✕'}
												</button>
											</td>
										{/each}
										<td class="px-4 py-3 text-center">
											<div class="flex items-center justify-center gap-2 text-sm">
												<span class="text-success-600">✓{stats.present}</span>
												<span class="text-error-600">✕{stats.absent}</span>
												<span class="font-medium text-neutral-700">
													{stats.total > 0 ? Math.round((stats.present / stats.total) * 100) : 0}%
												</span>
											</div>
										</td>
									</tr>
								{:else}
									<tr>
										<td colspan={calendarDays.length + 2} class="text-center py-12 text-neutral-400">
											No students enrolled in this subject.
										</td>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
				{/if}
			</div>
		{/if}
	</div>
</div>
