<!--
	Reports View Page
	
	Generates and displays PDF attendance reports.
	Uses jsPDF for PDF generation.
-->
<script lang="ts">
	import { browser } from '$app/environment';
	import { onMount } from 'svelte';
	import { page } from '$app/stores';

	// Types
	interface ReportData {
		section: { SectionName: string; YearLevel: string };
		subject: { SubjectName: string; SubjectCode: string };
		teacher: { FirstName: string; LastName: string };
		dateRange: { start: string; end: string };
		attendanceDates: string[];
		students: Array<{
			StudentID: number;
			FirstName: string;
			LastName: string;
			attendance: Record<string, string>;
		}>;
		schedule?: string;
		scheduleTime?: string;
		roomName?: string;
	}

	// State
	let loading = $state(true);
	let error = $state<string | null>(null);
	let reportData = $state<ReportData | null>(null);
	let pdfUrl = $state<string | null>(null);

	// Get URL parameters
	const sectionId = $derived($page.url.searchParams.get('sectionId'));
	const subjectId = $derived($page.url.searchParams.get('subjectId'));
	const startDate = $derived($page.url.searchParams.get('startDate'));
	const endDate = $derived($page.url.searchParams.get('endDate'));
	const teacherId = $derived($page.url.searchParams.get('teacherId'));

	onMount(async () => {
		if (!sectionId || !subjectId || !startDate || !endDate) {
			error = 'Missing required parameters';
			loading = false;
			return;
		}

		await loadReportData();
	});

	async function loadReportData(): Promise<void> {
		if (!browser) return;
		
		loading = true;
		error = null;

		try {
			const response = await fetch('/api/reports/attendance', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					sectionId: parseInt(sectionId!),
					subjectId: parseInt(subjectId!),
					startDate,
					endDate,
					teacherId: teacherId ? parseInt(teacherId) : null
				})
			});

			const result = await response.json();

			if (response.ok && result.success) {
				reportData = result.reportData;
				await generatePDF();
			} else {
				error = result.error || 'Failed to load report data';
			}
		} catch (err) {
			console.error('Load report error:', err);
			error = 'An error occurred while loading the report';
		} finally {
			loading = false;
		}
	}

	async function generatePDF(): Promise<void> {
		if (!browser || !reportData) return;

		try {
			// Dynamically import jsPDF
			const { default: jsPDF } = await import('jspdf');
			const { default: autoTable } = await import('jspdf-autotable');

			const doc = new jsPDF({
				orientation: 'landscape',
				unit: 'mm',
				format: 'a4'
			});

			const { section, subject, teacher, dateRange, attendanceDates, students } = reportData;

			// Title
			doc.setFontSize(18);
			doc.text('Attendance Report', 148, 15, { align: 'center' });

			// Subtitle info
			doc.setFontSize(11);
			doc.text(`Section: ${section?.SectionName || 'N/A'} | Subject: ${subject?.SubjectName || 'N/A'}`, 148, 25, { align: 'center' });
			doc.text(`Teacher: ${teacher?.FirstName || ''} ${teacher?.LastName || 'N/A'}`, 148, 32, { align: 'center' });
			doc.text(`Period: ${formatFullDate(dateRange?.start || '')} to ${formatFullDate(dateRange?.end || '')}`, 148, 39, { align: 'center' });

			// Prepare table data
			const headers = ['#', 'Student Name', ...attendanceDates.map(d => formatDate(d)), 'Present', 'Absent', '%'];
			
			const tableData = students.map((student, index) => {
				const attendance = student.attendance || {};
				const presentCount = Object.values(attendance).filter(s => s?.toLowerCase() === 'present').length;
				const absentCount = Object.values(attendance).filter(s => s?.toLowerCase() === 'absent').length;
				const total = presentCount + absentCount;
				const percentage = total > 0 ? Math.round((presentCount / total) * 100) : 0;

				return [
					index + 1,
					`${student.LastName}, ${student.FirstName}`,
					...attendanceDates.map(date => {
						const status = attendance[date];
						return status?.toLowerCase() === 'present' ? '✓' : status?.toLowerCase() === 'absent' ? '✕' : '—';
					}),
					presentCount,
					absentCount,
					`${percentage}%`
				];
			});

			// Add table using autoTable
			(doc as unknown as { autoTable: typeof autoTable }).autoTable({
				head: [headers],
				body: tableData,
				startY: 45,
				styles: { fontSize: 8, cellPadding: 2 },
				headStyles: { fillColor: [59, 130, 246], textColor: 255 },
				alternateRowStyles: { fillColor: [245, 247, 250] },
				columnStyles: {
					0: { cellWidth: 8 },
					1: { cellWidth: 40 }
				}
			});

			// Generate PDF blob URL
			const blob = doc.output('blob');
			pdfUrl = URL.createObjectURL(blob);
		} catch (err) {
			console.error('PDF generation error:', err);
			error = 'Failed to generate PDF';
		}
	}

	function formatDate(dateStr: string): string {
		const date = new Date(dateStr);
		const month = String(date.getMonth() + 1).padStart(2, '0');
		const day = String(date.getDate()).padStart(2, '0');
		return `${month}/${day}`;
	}

	function formatFullDate(dateStr: string): string {
		if (!dateStr) return '';
		const date = new Date(dateStr);
		const month = String(date.getMonth() + 1).padStart(2, '0');
		const day = String(date.getDate()).padStart(2, '0');
		const year = date.getFullYear();
		return `${month}-${day}-${year}`;
	}

	function downloadPDF(): void {
		if (!browser || !pdfUrl || !reportData) return;
		
		const link = document.createElement('a');
		link.href = pdfUrl;
		link.download = `Attendance_Report_${reportData.section?.SectionName}_${reportData.subject?.SubjectName}.pdf`;
		link.click();
	}

	function printReport(): void {
		if (!browser || !pdfUrl) return;
		
		const printWindow = window.open(pdfUrl, '_blank');
		if (printWindow) {
			printWindow.onload = () => printWindow.print();
		}
	}
</script>

<svelte:head>
	<title>View Report - School Management System</title>
</svelte:head>

<div class="min-h-screen bg-neutral-100 p-4">
	<div class="max-w-7xl mx-auto">
		{#if loading}
			<div class="flex items-center justify-center h-96">
				<div class="text-center">
					<div class="spinner mx-auto mb-4"></div>
					<p class="text-neutral-500">Generating report...</p>
				</div>
			</div>
		{:else if error}
			<div class="flex items-center justify-center h-96">
				<div class="card p-8 text-center max-w-md">
					<div class="text-error-500 mb-4">
						<svg class="w-16 h-16 mx-auto" fill="none" viewBox="0 0 24 24" stroke="currentColor">
							<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
						</svg>
					</div>
					<h3 class="text-lg font-semibold text-neutral-900 mb-2">Error</h3>
					<p class="text-neutral-500">{error}</p>
					<button onclick={() => history.back()} class="btn-primary mt-4">Go Back</button>
				</div>
			</div>
		{:else if pdfUrl}
			<!-- PDF Preview -->
			<div class="card overflow-hidden">
				<div class="p-4 border-b border-neutral-200 flex items-center justify-between">
					<h1 class="text-lg font-semibold text-neutral-900">Attendance Report</h1>
					<div class="flex gap-2">
						<button onclick={printReport} class="btn-secondary">
							<svg class="w-4 h-4 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
								<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
							</svg>
							Print
						</button>
						<button onclick={downloadPDF} class="btn-primary">
							<svg class="w-4 h-4 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
								<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
							</svg>
							Download
						</button>
					</div>
				</div>
				<div class="bg-neutral-200 p-4">
					<iframe 
						src={pdfUrl} 
						class="w-full h-[calc(100vh-200px)] bg-white rounded shadow-lg"
						title="PDF Report Preview"
					></iframe>
				</div>
			</div>
		{:else}
			<div class="text-center py-12 text-neutral-400">
				<p>No report to display</p>
			</div>
		{/if}
	</div>
</div>
