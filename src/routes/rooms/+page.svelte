<!--
	Rooms Management Page
	
	CRUD operations for rooms/classrooms.
	Uses Svelte 5 runes and Tailwind CSS.
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import { browser } from '$app/environment';
	import { invalidateAll } from '$app/navigation';
	
	import type { PageData } from './$types';

	interface Props {
		data: PageData;
	}

	const { data }: Props = $props();

	const session = $derived(data.session);
	const rooms = $derived(data.rooms ?? []);

	// Types
	interface RoomFormData {
		roomName: string;
		building: string;
		floor: string;
		capacity: string;
		statusId: string;
	}

	interface Room {
		RoomID: number;
		RoomName: string;
		Building?: string;
		Floor?: string;
		Capacity?: number;
		StatusID: number;
		StatusName?: string;
	}

	// State
	let isPageLoading = $state(true);
	let loadingProgress = $state(0);
	let loadingFadeOut = $state(false);
	let pageVisible = $state(false);

	let showModal = $state(false);
	let editingRoom = $state<Room | null>(null);
	let isSubmitting = $state(false);
	let deleteConfirmId = $state<number | null>(null);
	let searchTerm = $state('');

	let formData = $state<RoomFormData>({
		roomName: '',
		building: '',
		floor: '',
		capacity: '40',
		statusId: '1'
	});

	// Derived
	const filteredRooms = $derived(() => {
		const search = searchTerm.toLowerCase();
		return rooms.filter((room) =>
			!searchTerm ||
			room.RoomName.toLowerCase().includes(search) ||
			(room.Building?.toLowerCase().includes(search) ?? false)
		);
	});

	const stats = $derived(() => ({
		total: rooms.length,
		active: rooms.filter((r) => r.StatusID === 1).length,
		totalCapacity: rooms.reduce((sum, r) => sum + (r.Capacity ?? 0), 0)
	}));

	// Lifecycle
	onMount(() => {
		const steps = [
			{ progress: 40, delay: 150 },
			{ progress: 80, delay: 300 },
			{ progress: 100, delay: 400 }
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
	function openModal(room: Room | null = null): void {
		editingRoom = room;
		formData = room
			? {
					roomName: room.RoomName,
					building: room.Building ?? '',
					floor: room.Floor ?? '',
					capacity: room.Capacity?.toString() ?? '40',
					statusId: room.StatusID.toString()
			  }
			: {
					roomName: '',
					building: '',
					floor: '',
					capacity: '40',
					statusId: '1'
			  };
		showModal = true;
	}

	function closeModal(): void {
		showModal = false;
		editingRoom = null;
	}

	async function handleSubmit(): Promise<void> {
		if (!browser) return;
		isSubmitting = true;

		try {
			const method = editingRoom ? 'PUT' : 'POST';
			const body = editingRoom
				? { ...formData, roomId: editingRoom.RoomID, statusId: parseInt(formData.statusId), capacity: parseInt(formData.capacity) || null }
				: { ...formData, statusId: parseInt(formData.statusId), capacity: parseInt(formData.capacity) || null };

			const response = await fetch('/api/rooms', {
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
			const response = await fetch('/api/rooms', {
				method: 'DELETE',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ roomId: id })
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
	<title>Rooms - School Management System</title>
</svelte:head>

<!-- Loading Screen -->
{#if isPageLoading}
	<div 
		class="fixed inset-0 z-50 flex items-center justify-center bg-gradient-to-br from-success-500 via-success-600 to-primary-600 transition-opacity duration-500"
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
			<h2 class="text-2xl font-bold text-white mb-2">Rooms Management</h2>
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
				<h1 class="text-2xl md:text-3xl font-bold text-neutral-900">Rooms</h1>
				<p class="text-neutral-500 mt-1">Manage classrooms and facilities</p>
			</div>
			<button onclick={() => openModal()} class="btn-primary">
				<svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
					<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
				</svg>
				Add Room
			</button>
		</div>

		<!-- Stats -->
		<div class="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
			<div class="card p-5">
				<div class="flex items-center gap-4">
					<div class="stat-icon bg-success-500">
						<svg class="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
							<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5" />
						</svg>
					</div>
					<div>
						<p class="stat-label">Total Rooms</p>
						<p class="stat-value">{stats().total}</p>
					</div>
				</div>
			</div>
			<div class="card p-5">
				<div class="flex items-center gap-4">
					<div class="stat-icon bg-primary-500">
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
					<div class="stat-icon bg-secondary-500">
						<svg class="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
							<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
						</svg>
					</div>
					<div>
						<p class="stat-label">Total Capacity</p>
						<p class="stat-value">{stats().totalCapacity}</p>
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
						placeholder="Search rooms..."
						class="form-input pl-10"
					/>
				</div>
			</div>

			<div class="overflow-x-auto">
				<table class="table">
					<thead>
						<tr>
							<th>Room Name</th>
							<th>Building</th>
							<th>Floor</th>
							<th>Capacity</th>
							<th>Status</th>
							<th class="text-right">Actions</th>
						</tr>
					</thead>
					<tbody>
						{#each filteredRooms() as room (room.RoomID)}
							<tr>
								<td class="font-medium text-neutral-900">{room.RoomName}</td>
								<td>{room.Building || '—'}</td>
								<td>{room.Floor || '—'}</td>
								<td>
									<span class="badge badge-primary">{room.Capacity ?? 0}</span>
								</td>
								<td>
									<span class="badge {room.StatusID === 1 ? 'bg-success-100 text-success-800' : 'bg-neutral-100 text-neutral-600'}">
										{room.StatusName ?? (room.StatusID === 1 ? 'Active' : 'Inactive')}
									</span>
								</td>
								<td>
									<div class="flex items-center justify-end gap-2">
										{#if deleteConfirmId === room.RoomID}
											<span class="text-sm text-error-600 mr-2">Delete?</span>
											<button onclick={() => handleDelete(room.RoomID)} class="btn-sm btn-error">Yes</button>
											<button onclick={cancelDelete} class="btn-sm btn-secondary">No</button>
										{:else}
											<button onclick={() => openModal(room)} class="btn-icon btn-ghost text-primary-600 hover:bg-primary-50" title="Edit">
												<svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
													<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
												</svg>
											</button>
											<button onclick={() => confirmDelete(room.RoomID)} class="btn-icon btn-ghost text-error-600 hover:bg-error-50" title="Delete">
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
										<path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5" />
									</svg>
									<p class="text-lg font-medium">No rooms found</p>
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
					{editingRoom ? 'Edit Room' : 'Add New Room'}
				</h2>
				<button onclick={closeModal} class="btn-icon btn-ghost">
					<svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
						<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
					</svg>
				</button>
			</div>

			<form onsubmit={(e) => { e.preventDefault(); handleSubmit(); }} class="modal-body space-y-4">
				<div class="form-group">
					<label for="roomName" class="form-label">Room Name *</label>
					<input type="text" id="roomName" bind:value={formData.roomName} class="form-input" placeholder="e.g., Room 101" required />
				</div>

				<div class="grid grid-cols-2 gap-4">
					<div class="form-group">
						<label for="building" class="form-label">Building</label>
						<input type="text" id="building" bind:value={formData.building} class="form-input" placeholder="e.g., Main Building" />
					</div>
					<div class="form-group">
						<label for="floor" class="form-label">Floor</label>
						<input type="text" id="floor" bind:value={formData.floor} class="form-input" placeholder="e.g., 1st Floor" />
					</div>
				</div>

				<div class="grid grid-cols-2 gap-4">
					<div class="form-group">
						<label for="capacity" class="form-label">Capacity</label>
						<input type="number" id="capacity" bind:value={formData.capacity} class="form-input" min="1" placeholder="40" />
					</div>
					<div class="form-group">
						<label for="statusId" class="form-label">Status *</label>
						<select id="statusId" bind:value={formData.statusId} class="form-select" required>
							<option value="1">Active</option>
							<option value="2">Inactive</option>
						</select>
					</div>
				</div>
			</form>

			<div class="modal-footer">
				<button type="button" onclick={closeModal} class="btn-secondary">Cancel</button>
				<button type="button" onclick={handleSubmit} class="btn-primary" disabled={isSubmitting}>
					{#if isSubmitting}
						<span class="spinner spinner-sm"></span> Saving...
					{:else}
						{editingRoom ? 'Update' : 'Add'} Room
					{/if}
				</button>
			</div>
		</div>
	</div>
{/if}
