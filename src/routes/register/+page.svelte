<!--
  Register Page Component
  
  Student registration form with validation.
  Uses SvelteKit form actions for server-side processing.
-->
<script lang="ts">
	import { enhance } from '$app/forms';
	import { goto } from '$app/navigation';
	
	// ============================================================================
	// TYPES
	// ============================================================================
	
	interface ActionData {
		error?: string;
		success?: boolean;
		studentId?: string;
		firstName?: string;
		lastName?: string;
		middleName?: string;
		yearLevel?: string;
		email?: string;
	}

	// ============================================================================
	// PROPS & STATE
	// ============================================================================

	const { form }: { form: ActionData | null } = $props();

	/** Loading state during form submission */
	let isLoading = $state(false);

	/** Available year levels for selection */
	const yearLevels = [
		'Grade 7',
		'Grade 8', 
		'Grade 9',
		'Grade 10',
		'Grade 11',
		'Grade 12'
	] as const;

	// ============================================================================
	// FORM HANDLING
	// ============================================================================

	/**
	 * Enhanced form submission handler
	 * Shows loading state and handles redirect
	 */
	function handleFormSubmit() {
		isLoading = true;
		
		return async ({ result }: { result: { type: string; location?: string } }) => {
			isLoading = false;
			
			if (result.type === 'redirect' && result.location) {
				goto(result.location);
			}
		};
	}
</script>

<!-- ============================================================================
     TEMPLATE
     ============================================================================ -->

<div class="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 via-white to-indigo-50 px-4 py-8">
	<div class="w-full max-w-lg">
		<!-- Registration Card -->
		<div class="card">
			<!-- Header -->
			<div class="text-center mb-6">
				<div class="inline-flex items-center justify-center w-16 h-16 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 text-white mb-4">
					<svg class="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
						<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" 
							d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
					</svg>
				</div>
				<h1 class="text-2xl font-bold text-gray-900">School Management System</h1>
				<h2 class="text-lg text-gray-600 mt-1">Student Registration</h2>
			</div>

			<!-- Error Message -->
			{#if form?.error}
				<div class="alert alert-error mb-4">
					<svg class="w-5 h-5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
						<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" 
							d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
					</svg>
					<span>{form.error}</span>
				</div>
			{/if}

			<!-- Success Message -->
			{#if form?.success}
				<div class="alert alert-success mb-4">
					<svg class="w-5 h-5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
						<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" 
							d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
					</svg>
					<span>Registration successful! Please login.</span>
				</div>
			{/if}

			<!-- Registration Form -->
			<form method="POST" use:enhance={handleFormSubmit} class="space-y-4">
				<!-- Student ID -->
				<div>
					<label for="studentId" class="block text-sm font-medium text-gray-700 mb-1">
						Student ID <span class="text-red-500">*</span>
					</label>
					<input
						type="text"
						id="studentId"
						name="studentId"
						class="form-input"
						placeholder="e.g., 2024001"
						required
						disabled={isLoading}
						value={form?.studentId ?? ''}
					/>
				</div>

				<!-- Name Row -->
				<div class="grid grid-cols-1 md:grid-cols-2 gap-4">
					<!-- First Name -->
					<div>
						<label for="firstName" class="block text-sm font-medium text-gray-700 mb-1">
							First Name <span class="text-red-500">*</span>
						</label>
						<input
							type="text"
							id="firstName"
							name="firstName"
							class="form-input"
							required
							disabled={isLoading}
							value={form?.firstName ?? ''}
						/>
					</div>

					<!-- Last Name -->
					<div>
						<label for="lastName" class="block text-sm font-medium text-gray-700 mb-1">
							Last Name <span class="text-red-500">*</span>
						</label>
						<input
							type="text"
							id="lastName"
							name="lastName"
							class="form-input"
							required
							disabled={isLoading}
							value={form?.lastName ?? ''}
						/>
					</div>
				</div>

				<!-- Middle Name -->
				<div>
					<label for="middleName" class="block text-sm font-medium text-gray-700 mb-1">
						Middle Name <span class="text-gray-400">(optional)</span>
					</label>
					<input
						type="text"
						id="middleName"
						name="middleName"
						class="form-input"
						disabled={isLoading}
						value={form?.middleName ?? ''}
					/>
				</div>

				<!-- Year Level -->
				<div>
					<label for="yearLevel" class="block text-sm font-medium text-gray-700 mb-1">
						Year Level <span class="text-red-500">*</span>
					</label>
					<select
						id="yearLevel"
						name="yearLevel"
						class="form-select"
						required
						disabled={isLoading}
					>
						<option value="">Select Year Level</option>
						{#each yearLevels as level}
							<option value={level} selected={form?.yearLevel === level}>
								{level}
							</option>
						{/each}
					</select>
				</div>

				<!-- Email -->
				<div>
					<label for="email" class="block text-sm font-medium text-gray-700 mb-1">
						Email <span class="text-red-500">*</span>
					</label>
					<input
						type="email"
						id="email"
						name="email"
						class="form-input"
						placeholder="student@example.com"
						required
						disabled={isLoading}
						value={form?.email ?? ''}
					/>
				</div>

				<!-- Password Row -->
				<div class="grid grid-cols-1 md:grid-cols-2 gap-4">
					<!-- Password -->
					<div>
						<label for="password" class="block text-sm font-medium text-gray-700 mb-1">
							Password <span class="text-red-500">*</span>
						</label>
						<input
							type="password"
							id="password"
							name="password"
							class="form-input"
							placeholder="At least 6 characters"
							required
							disabled={isLoading}
							minlength={6}
						/>
					</div>

					<!-- Confirm Password -->
					<div>
						<label for="confirmPassword" class="block text-sm font-medium text-gray-700 mb-1">
							Confirm Password <span class="text-red-500">*</span>
						</label>
						<input
							type="password"
							id="confirmPassword"
							name="confirmPassword"
							class="form-input"
							placeholder="Re-enter password"
							required
							disabled={isLoading}
							minlength={6}
						/>
					</div>
				</div>

				<!-- Submit Button -->
				<div class="pt-2">
					<button
						type="submit"
						class="btn-primary w-full flex items-center justify-center gap-2"
						disabled={isLoading}
					>
						{#if isLoading}
							<!-- Loading Spinner -->
							<svg class="animate-spin h-5 w-5" fill="none" viewBox="0 0 24 24">
								<circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
								<path class="opacity-75" fill="currentColor" 
									d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z">
								</path>
							</svg>
							<span>Creating Account...</span>
						{:else}
							<svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
								<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" 
									d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
							</svg>
							<span>Create Account</span>
						{/if}
					</button>
				</div>
			</form>

			<!-- Login Link -->
			<div class="mt-6 text-center">
				<p class="text-gray-600">
					Already have an account?
					<a href="/login" class="text-blue-600 hover:text-blue-800 font-medium hover:underline">
						Sign in here
					</a>
				</p>
			</div>
		</div>

		<!-- Footer -->
		<p class="text-center text-gray-500 text-sm mt-4">
			&copy; {new Date().getFullYear()} School Management System
		</p>
	</div>
</div>
