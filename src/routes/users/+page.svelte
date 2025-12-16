<!--
	Users Management Page
	
	Admin-only page for managing system users (Admin, Teacher, Student accounts).
	Uses Svelte 5 runes and Tailwind CSS with form actions.
-->
<script lang="ts">
	import { enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import { onMount } from 'svelte';
	
	import type { PageData } from './$types';

	interface Props {
		data: PageData;
	}

	const { data }: Props = $props();

	const session = $derived(data.session);
	const users = $derived(data.users ?? []);
	const statuses = $derived(data.statuses ?? []);
	const unassignedTeachers = $derived(data.unassignedTeachers ?? []);

	// Types
	interface User {
		UserID: number;
		Email: string;
		Role: string;
		StatusID: number;
		StatusName?: string;
		FullName?: string;
		CreatedAt?: string;
		UpdatedAt?: string;
	}

	// State
	let isPageLoading = $state(true);
	let loadingProgress = $state(0);
	let loadingFadeOut = $state(false);
	let pageVisible = $state(false);

	let showModal = $state(false);
	let editingUser = $state<User | null>(null);
	let isSubmitting = $state(false);
	let deleteConfirmId = $state<number | null>(null);
	let searchTerm = $state('');
	let roleFilter = $state('');

	// Form state for modal
	let formEmail = $state('');
	let formPassword = $state('');
	let formRole = $state('Admin');
	let formStatusId = $state('1');
	let formTeacherId = $state('');

	// Derived
	const filteredUsers = $derived(() => {
		return users.filter((user: User) => {
			const matchesSearch =
				!searchTerm ||
				(user.FullName?.toLowerCase().includes(searchTerm.toLowerCase()) ?? false) ||
				user.Email.toLowerCase().includes(searchTerm.toLowerCase()) ||
				user.Role.toLowerCase().includes(searchTerm.toLowerCase());

			const matchesRole = !roleFilter || user.Role === roleFilter;

			return matchesSearch && matchesRole;
		});
	});

	const stats = $derived(() => ({
		total: users.length,
		admins: users.filter((u: User) => u.Role === 'Admin').length,
		teachers: users.filter((u: User) => u.Role === 'Teacher').length,
		students: users.filter((u: User) => u.Role === 'Student').length,
		active: users.filter((u: User) => u.StatusID === 1).length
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
	function openModal(user: User | null = null): void {
		editingUser = user;
		if (user) {
			formEmail = user.Email;
			formPassword = '';
			formRole = user.Role;
			formStatusId = user.StatusID.toString();
			formTeacherId = '';
		} else {
			formEmail = '';
			formPassword = '';
			formRole = 'Admin';
			formStatusId = '1';
			formTeacherId = '';
		}
		showModal = true;
	}

	function closeModal(): void {
		showModal = false;
		editingUser = null;
	}

	function confirmDelete(id: number): void {
		deleteConfirmId = id;
	}

	function cancelDelete(): void {
		deleteConfirmId = null;
	}

	function formatDate(dateString: string | undefined): string {
		if (!dateString) return '—';
		return new Date(dateString).toLocaleDateString();
	}

	function getStatusColor(statusName: string | undefined): string {
		switch (statusName?.toLowerCase()) {
			case 'active':
				return 'bg-success-100 text-success-800';
			case 'inactive':
				return 'bg-neutral-100 text-neutral-600';
			case 'suspended':
				return 'bg-error-100 text-error-800';
			case 'graduated':
				return 'bg-primary-100 text-primary-800';
			default:
				return 'bg-neutral-100 text-neutral-600';
		}
	}

	function getRoleColor(role: string): string {
		switch (role) {
			case 'Admin':
				return 'bg-error-100 text-error-800';
			case 'Teacher':
				return 'bg-primary-100 text-primary-800';
			case 'Student':
				return 'bg-secondary-100 text-secondary-800';
			default:
				return 'bg-neutral-100 text-neutral-600';
		}
	}

	function handleSubmit() {
		isSubmitting = true;
	}

	function handleFormResult() {
		isSubmitting = false;
		closeModal();
		deleteConfirmId = null;
		return async ({ result }: { result: { type: string; data?: { success?: boolean; error?: string } } }) => {
			if (result.type === 'success' && result.data?.success) {
				await invalidateAll();
			} else if (result.data?.error) {
				alert(result.data.error);
			}
		};
	}
</script>

<svelte:head>
	<title>User Management - School Management System</title>
</svelte:head>

<!-- Loading Screen -->
{#if isPageLoading}
	<div 
		class="fixed inset-0 z-50 flex items-center justify-center bg-gradient-to-br from-error-500 via-primary-500 to-secondary-500 transition-opacity duration-500"
		class:opacity-0={loadingFadeOut}
		class:pointer-events-none={loadingFadeOut}
	>
		<div class="text-center">
			<div class="relative mb-8">
				<div class="w-20 h-20 mx-auto rounded-full bg-white/10 flex items-center justify-center">
					<svg class="w-10 h-10 text-white animate-pulse" fill="none" viewBox="0 0 24 24" stroke="currentColor">
						<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
					</svg>
				</div>
				<div class="absolute inset-0 w-20 h-20 mx-auto rounded-full border-4 border-white/20 border-t-white animate-spin"></div>
			</div>
			<h2 class="text-2xl font-bold text-white mb-2">User Management</h2>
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
				<h1 class="text-2xl md:text-3xl font-bold text-neutral-900">User Management</h1>
				<p class="text-neutral-500 mt-1">Manage system accounts and permissions</p>
			</div>
			<button onclick={() => openModal()} class="btn-primary">
				<svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
					<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
				</svg>
				Add User
			</button>
		</div>

		<!-- Stats -->
		<div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 mb-6">
			<div class="card p-5">
				<div class="flex items-center gap-4">
					<div class="stat-icon bg-primary-500">
						<svg class="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
							<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
						</svg>
					</div>
					<div>
						<p class="stat-label">Total</p>
						<p class="stat-value">{stats().total}</p>
					</div>
				</div>
			</div>

			<div class="card p-5">
				<div class="flex items-center gap-4">
					<div class="stat-icon bg-error-500">
						<svg class="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
							<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
						</svg>
					</div>
					<div>
						<p class="stat-label">Admins</p>
						<p class="stat-value">{stats().admins}</p>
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
						<p class="stat-label">Teachers</p>
						<p class="stat-value">{stats().teachers}</p>
					</div>
				</div>
			</div>

			<div class="card p-5">
				<div class="flex items-center gap-4">
					<div class="stat-icon bg-warning-500">
						<svg class="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
							<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
						</svg>
					</div>
					<div>
						<p class="stat-label">Students</p>
						<p class="stat-value">{stats().students}</p>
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
		</div>

		<!-- Filters & Table -->
		<div class="card">
			<div class="p-4 border-b border-neutral-200">
				<div class="flex flex-col sm:flex-row gap-4">
					<div class="relative flex-1">
						<svg class="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-neutral-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
							<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
						</svg>
						<input
							type="text"
							bind:value={searchTerm}
							placeholder="Search users..."
							class="form-input pl-10"
						/>
					</div>
					<select bind:value={roleFilter} class="form-select w-full sm:w-40">
						<option value="">All Roles</option>
						<option value="Admin">Admin</option>
						<option value="Teacher">Teacher</option>
						<option value="Student">Student</option>
					</select>
				</div>
			</div>

			<div class="overflow-x-auto">
				<table class="table">
					<thead>
						<tr>
							<th>Name</th>
							<th>Email</th>
							<th>Role</th>
							<th>Status</th>
							<th>Created</th>
							<th class="text-right">Actions</th>
						</tr>
					</thead>
					<tbody>
						{#each filteredUsers() as user (user.UserID)}
							<tr>
								<td class="font-medium">{user.FullName || '—'}</td>
								<td class="text-neutral-600">{user.Email}</td>
								<td>
									<span class="badge {getRoleColor(user.Role)}">{user.Role}</span>
								</td>
								<td>
									<span class="badge {getStatusColor(user.StatusName)}">{user.StatusName || 'Unknown'}</span>
								</td>
								<td class="text-neutral-500 text-sm">{formatDate(user.CreatedAt)}</td>
								<td class="text-right">
									<div class="flex justify-end gap-2">
										<button onclick={() => openModal(user)} class="btn-icon btn-ghost text-primary-600">
											<svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
												<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
											</svg>
										</button>
										{#if deleteConfirmId === user.UserID}
											<form method="POST" action="?/delete" use:enhance={handleFormResult}>
												<input type="hidden" name="userId" value={user.UserID} />
												<button type="submit" class="btn-sm btn-error">Confirm</button>
											</form>
											<button onclick={cancelDelete} class="btn-sm btn-secondary">Cancel</button>
										{:else}
											<button onclick={() => confirmDelete(user.UserID)} class="btn-icon btn-ghost text-error-600">
												<svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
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
										<path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
									</svg>
									<p class="font-medium">No users found</p>
									<p class="text-sm">Try adjusting your search or filter criteria</p>
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</div>
	</div>
</div>

<!-- Create/Edit Modal -->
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
					{editingUser ? 'Edit User' : 'Add New User'}
				</h2>
				<button onclick={closeModal} class="btn-icon btn-ghost">
					<svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
						<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
					</svg>
				</button>
			</div>

			<form 
				method="POST" 
				action={editingUser ? '?/update' : '?/create'}
				use:enhance={handleFormResult}
				class="modal-body space-y-4"
			>
				{#if editingUser}
					<input type="hidden" name="userId" value={editingUser.UserID} />
				{/if}

				<div class="form-group">
					<label for="email" class="form-label">Email *</label>
					<input 
						type="email" 
						id="email" 
						name="email" 
						bind:value={formEmail} 
						class="form-input" 
						placeholder="user@example.com" 
						required 
					/>
				</div>

				<div class="form-group">
					<label for="password" class="form-label">
						{editingUser ? 'New Password (leave blank to keep current)' : 'Password *'}
					</label>
					<input 
						type="password" 
						id="password" 
						name="password" 
						bind:value={formPassword} 
						class="form-input" 
						placeholder="••••••••"
						required={!editingUser}
						minlength="6"
					/>
				</div>

				<div class="form-group">
					<label for="role" class="form-label">Role *</label>
					<select id="role" name="role" bind:value={formRole} class="form-select" required>
						<option value="Admin">Admin</option>
						<option value="Teacher">Teacher</option>
						<option value="Student">Student</option>
					</select>
				</div>

				{#if formRole === 'Teacher' && unassignedTeachers.length > 0}
					<div class="form-group">
						<label for="teacherId" class="form-label">Link to Teacher Record</label>
						<select id="teacherId" name="teacherId" bind:value={formTeacherId} class="form-select">
							<option value="">— Select Teacher —</option>
							{#each unassignedTeachers as teacher}
								<option value={teacher.TeacherID}>
									{teacher.LastName}, {teacher.FirstName} {teacher.MiddleName || ''}
								</option>
							{/each}
						</select>
						<p class="text-xs text-neutral-500 mt-1">Optional: Link this user account to an existing teacher record</p>
					</div>
				{/if}

				<div class="form-group">
					<label for="statusId" class="form-label">Status *</label>
					<select id="statusId" name="statusId" bind:value={formStatusId} class="form-select" required>
						{#each statuses as status}
							<option value={status.StatusID.toString()}>{status.StatusName}</option>
						{/each}
						{#if statuses.length === 0}
							<option value="1">Active</option>
							<option value="2">Inactive</option>
						{/if}
					</select>
				</div>

				<div class="modal-footer">
					<button type="button" onclick={closeModal} class="btn-secondary">Cancel</button>
					<button type="submit" class="btn-primary" disabled={isSubmitting} onclick={handleSubmit}>
						{#if isSubmitting}
							<span class="spinner spinner-sm"></span> Saving...
						{:else}
							{editingUser ? 'Update' : 'Create'} User
						{/if}
					</button>
				</div>
			</form>
		</div>
	</div>
{/if}
