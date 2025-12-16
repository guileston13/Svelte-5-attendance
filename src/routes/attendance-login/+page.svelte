<!--
  Attendance Login Page
  
  Face recognition-based attendance system for kiosk terminals.
  Features multiple screens: main menu, face registration, face login, settings.
  
  Uses @vladmandic/face-api with WASM backend for client-side face detection.
-->
<script lang="ts">
	import { onMount, onDestroy } from 'svelte';
	import { loadModels, hasFacePresent, captureFrame } from '$lib/utils/face';
	
	// ============================================================================
	// TYPES
	// ============================================================================
	
	type Screen = 'main' | 'register' | 'face' | 'login' | 'settings-auth' | 'settings';
	
	interface CapturedImages {
		pic1: string;
		pic2: string;
		pic3: string;
	}
	
	interface RegistrationData {
		firstName: string;
		middleInitial: string;
		surname: string;
		studentId: string;
	}
	
	interface Room {
		RoomID: number;
		RoomName: string;
	}

	// ============================================================================
	// CONSTANTS
	// ============================================================================
	
	const SERVER_URL = '/attendance-login/api';
	const BASE_DETECTION_INTERVAL = 500;
	const SLOW_DETECTION_INTERVAL = 1500;
	const NO_FACE_THRESHOLD = 3;
	const MIN_DETECTION_GAP = 350;

	// ============================================================================
	// STATE - Loading
	// ============================================================================
	
	let isLoading = $state(true);
	let loadingProgress = $state(0);
	let loadingText = $state('Initializing...');
	let loadingFadeOut = $state(false);

	// ============================================================================
	// STATE - Navigation
	// ============================================================================
	
	let currentScreen = $state<Screen>('main');
	let formVisible = $state(false);

	// ============================================================================
	// STATE - Registration Form
	// ============================================================================
	
	let firstName = $state('');
	let middleInitial = $state('');
	let surname = $state('');
	let studentId = $state('');
	let registrationData = $state<RegistrationData | null>(null);

	// ============================================================================
	// STATE - Camera & Face Capture
	// ============================================================================
	
	let video: HTMLVideoElement | null = $state(null);
	let canvas: HTMLCanvasElement | null = $state(null);
	let stream: MediaStream | null = $state(null);
	let cameras = $state<MediaDeviceInfo[]>([]);
	let selectedCamera = $state('');
	let faceStep = $state(1);
	let capturedImages = $state<CapturedImages>({ pic1: '', pic2: '', pic3: '' });
	let faceModelsLoaded = $state(false);

	// ============================================================================
	// STATE - Login Camera
	// ============================================================================
	
	let loginVideo: HTMLVideoElement | null = $state(null);
	let loginCanvas: HTMLCanvasElement | null = $state(null);
	let loginStream: MediaStream | null = $state(null);
	let loginMessage = $state('');
	let loginMessageColor = $state('black');
	let loginImageUrl = $state('');
	let detectionInterval: number | null = $state(null);
	let isCameraActive = $state(false);
	let isCameraStarting = $state(false);
	let isDetectionPending = $state(false);
	let consecutiveNoFace = $state(0);
	let currentDetectionInterval = $state(BASE_DETECTION_INTERVAL);
	let lastDetectionTime = $state(0);
	let lastSuccessTime = $state(0);

	// ============================================================================
	// STATE - Settings
	// ============================================================================
	
	let roomId = $state('');
	let roomList = $state<Room[]>([]);
	let settingsUser = $state('');
	let settingsPass = $state('');
	let settingsError = $state('');
	let deviceSessionId = $state('');

	// ============================================================================
	// STATE - QR Scanner
	// ============================================================================
	
	let scannerActive = $state(false);
	let html5QrCode: any = null;

	// ============================================================================
	// SSE Connection
	// ============================================================================
	
	let eventSource: EventSource | null = null;

	// ============================================================================
	// LIFECYCLE
	// ============================================================================

	onMount(async () => {
		// Initialize device session ID
		deviceSessionId = getOrCreateDeviceId();
		console.log(`🔧 Device Session ID: ${deviceSessionId}`);
		
		// Load settings from localStorage
		roomId = localStorage.getItem('roomId') || '';
		
		// Initialize cameras
		await initializeCameras();
		
		// Fetch rooms
		await fetchRooms();
		
		// Setup SSE connection
		setupSSE();
		
		// Loading sequence
		await runLoadingSequence();
	});

	onDestroy(() => {
		if (eventSource) eventSource.close();
		stopLoginCamera();
		stopCamera();
	});

	// ============================================================================
	// INITIALIZATION FUNCTIONS
	// ============================================================================

	function getOrCreateDeviceId(): string {
		if (typeof window === 'undefined') return '';
		let storedId = localStorage.getItem('deviceSessionId');
		if (!storedId) {
			storedId = `device_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
			localStorage.setItem('deviceSessionId', storedId);
		}
		return storedId;
	}

	async function initializeCameras(): Promise<void> {
		if (!navigator.mediaDevices?.enumerateDevices) {
			console.error('❌ navigator.mediaDevices not available');
			return;
		}

		const devices = await navigator.mediaDevices.enumerateDevices();
		cameras = devices.filter(d => d.kind === 'videoinput');
		
		// Prefer EMEET camera if available
		const emeetCam = cameras.find(cam => 
			(cam.label || '').toLowerCase().includes('emeet')
		);
		
		selectedCamera = emeetCam?.deviceId || cameras[0]?.deviceId || '';
	}

	async function fetchRooms(): Promise<void> {
		try {
			const res = await fetch(`${SERVER_URL}/rooms`);
			const data = await res.json();
			if (data.rooms) {
				roomList = data.rooms;
				if (!roomId && roomList.length > 0) {
					roomId = String(roomList[0].RoomID);
					localStorage.setItem('roomId', roomId);
				}
			}
		} catch (e) {
			console.error('Failed to fetch rooms', e);
		}
	}

	function setupSSE(): void {
		eventSource = new EventSource('/api/stream');
		
		eventSource.onmessage = (event) => {
			try {
				const data = JSON.parse(event.data);
				
				const myRoomDevice = `room${roomId}`;
				const mySessionDevice = deviceSessionId;
				
				if (data.device) {
					const isForMe = data.device === 'all' || 
					                data.device === myRoomDevice || 
					                data.device === mySessionDevice;
					
					if (!isForMe) return;
				}

				if (data.status === 'camera_started') {
					startLoginCamera();
				}

				if (data.status === 'camera_stopped') {
					stopLoginCamera();
				}
			} catch (err) {
				console.warn('⚠️ Invalid SSE message:', event.data);
			}
		};
		
		eventSource.onerror = (err) => {
			console.error('⚠️ SSE connection error:', err);
		};
	}

	async function runLoadingSequence(): Promise<void> {
		const steps = [
			{ progress: 20, text: 'Loading settings...' },
			{ progress: 40, text: 'Initializing camera...' },
			{ progress: 60, text: 'Loading AI models...' },
			{ progress: 80, text: 'Preparing interface...' },
			{ progress: 100, text: 'Ready!' }
		];

		for (const step of steps) {
			loadingProgress = step.progress;
			loadingText = step.text;
			await new Promise(resolve => setTimeout(resolve, 300));
		}

		loadingFadeOut = true;
		await new Promise(resolve => setTimeout(resolve, 800));
		isLoading = false;
		formVisible = true;
	}

	// ============================================================================
	// NAVIGATION
	// ============================================================================

	function navigateTo(screen: Screen): void {
		currentScreen = screen;
		formVisible = false;
		
		if (screen === 'login') {
			setTimeout(() => startLoginCamera(), 300);
		}
		
		setTimeout(() => formVisible = true, 100);
	}

	function goBack(): void {
		if (currentScreen === 'login') {
			stopLoginCamera();
		}
		if (currentScreen === 'face') {
			stopCamera();
			resetForm();
		}
		if (currentScreen === 'settings-auth' || currentScreen === 'settings') {
			settingsUser = '';
			settingsPass = '';
			settingsError = '';
		}
		
		currentScreen = 'main';
		formVisible = false;
		setTimeout(() => formVisible = true, 100);
	}

	// ============================================================================
	// REGISTRATION FORM
	// ============================================================================

	async function submitForm(): Promise<void> {
		registrationData = {
			firstName,
			middleInitial,
			surname,
			studentId
		};

		currentScreen = 'face';
		faceStep = 1;
		capturedImages = { pic1: '', pic2: '', pic3: '' };

		setTimeout(() => startScan(), 300);
	}

	function resetForm(): void {
		firstName = '';
		middleInitial = '';
		surname = '';
		studentId = '';
		registrationData = null;
		capturedImages = { pic1: '', pic2: '', pic3: '' };
		faceStep = 1;
	}

	// ============================================================================
	// QR SCANNER
	// ============================================================================

	async function startScanner(): Promise<void> {
		if (scannerActive) return;
		scannerActive = true;

		try {
			const { Html5Qrcode } = await import('html5-qrcode');
			html5QrCode = new Html5Qrcode('qr-reader');

			const cameraConfig = selectedCamera 
				? { deviceId: { exact: selectedCamera } }
				: { facingMode: 'environment' };

			await html5QrCode.start(
				cameraConfig,
				{ fps: 5, qrbox: 350 },
				(decodedText: string) => {
					fillFormFromQR(decodedText);
					stopScanner();
				},
				() => {} // Ignore scanning errors
			);
		} catch (err) {
			console.error('Could not start QR scanner:', err);
			scannerActive = false;
		}
	}

	async function stopScanner(): Promise<void> {
		if (html5QrCode) {
			try {
				await html5QrCode.stop();
				html5QrCode.clear();
			} catch (err) {
				console.warn('Error stopping QR scanner:', err);
			}
		}
		scannerActive = false;
	}

	function fillFormFromQR(data: string): void {
		const parts = data.trim().split(/\s+/);
		if (parts.length < 4) return;

		const numericIndex = parts.findIndex(p => /^\d{4,}$/.test(p));
		if (numericIndex === -1) return;

		const nameParts = parts.slice(0, numericIndex);
		const studentIdToken = parts[numericIndex];

		if (nameParts.length >= 3) {
			firstName = nameParts.slice(0, -2).join(' ');
			middleInitial = nameParts[nameParts.length - 2].replace('.', '');
			surname = nameParts[nameParts.length - 1];
		} else if (nameParts.length === 2) {
			firstName = nameParts[0];
			middleInitial = '';
			surname = nameParts[1];
		} else {
			firstName = nameParts[0] || '';
			middleInitial = '';
			surname = '';
		}

		studentId = studentIdToken;
	}

	// ============================================================================
	// FACE CAPTURE CAMERA
	// ============================================================================

	async function startScan(): Promise<void> {
		if (!video) {
			setTimeout(() => startScan(), 100);
			return;
		}

		if (!navigator.mediaDevices?.getUserMedia) {
			alert('Camera API not available. Please use HTTPS or localhost.');
			return;
		}

		try {
			const configs = [
				{ video: { deviceId: selectedCamera ? { exact: selectedCamera } : undefined, width: { ideal: 1280 }, height: { ideal: 720 } } },
				{ video: { deviceId: selectedCamera ? { ideal: selectedCamera } : undefined } },
				{ video: true }
			];

			for (const config of configs) {
				try {
					stream = await navigator.mediaDevices.getUserMedia(config);
					break;
				} catch (e) {
					continue;
				}
			}

			if (!stream) throw new Error('Failed to get camera stream');

			video.srcObject = stream;
			await video.play();

			// Load face models
			if (!faceModelsLoaded) {
				await loadModels((progress) => {
					console.log(`📦 Face models loading: ${progress.toFixed(0)}%`);
				});
				faceModelsLoaded = true;
			}

			// Start auto-capture sequence
			autoCaptureSequence();
		} catch (err) {
			console.error('Camera start error:', err);
			alert('Unable to access camera: ' + (err as Error).message);
		}
	}

	function takeSnapshot(): string {
		if (!video || !canvas) return '';
		
		const ctx = canvas.getContext('2d');
		if (!ctx) return '';

		const TARGET_WIDTH = 640;
		const TARGET_HEIGHT = 480;
		
		canvas.width = TARGET_WIDTH;
		canvas.height = TARGET_HEIGHT;

		const videoWidth = video.videoWidth;
		const videoHeight = video.videoHeight;
		
		const targetAspect = TARGET_WIDTH / TARGET_HEIGHT;
		const videoAspect = videoWidth / videoHeight;
		
		let srcX: number, srcY: number, srcWidth: number, srcHeight: number;
		
		if (videoAspect > targetAspect) {
			srcHeight = videoHeight;
			srcWidth = videoHeight * targetAspect;
			srcX = (videoWidth - srcWidth) / 2;
			srcY = 0;
		} else {
			srcWidth = videoWidth;
			srcHeight = videoWidth / targetAspect;
			srcX = 0;
			srcY = (videoHeight - srcHeight) / 2;
		}

		ctx.drawImage(video, srcX, srcY, srcWidth, srcHeight, 0, 0, TARGET_WIDTH, TARGET_HEIGHT);
		return canvas.toDataURL('image/jpeg', 0.9);
	}

	async function autoCaptureSequence(): Promise<void> {
		const MAX_ATTEMPTS = 30;
		const CHECK_INTERVAL = 200;

		for (let step = 1; step <= 3; step++) {
			faceStep = step;
			let captured = false;
			let attempts = 0;

			while (!captured && attempts < MAX_ATTEMPTS) {
				attempts++;
				
				const frame = takeSnapshot();
				
				try {
					const res = await fetch(`${SERVER_URL}/check-face`, {
						method: 'POST',
						headers: { 'Content-Type': 'application/json' },
						body: JSON.stringify({ image: frame })
					});
					const { orientation } = await res.json();
					
					if (orientation !== 'none') {
						const key = `pic${step}` as keyof CapturedImages;
						capturedImages = { ...capturedImages, [key]: frame };
						captured = true;
						await new Promise(res => setTimeout(res, 500));
					} else {
						await new Promise(res => setTimeout(res, CHECK_INTERVAL));
					}
				} catch (err) {
					await new Promise(res => setTimeout(res, CHECK_INTERVAL));
				}
			}

			if (!captured) {
				const frame = takeSnapshot();
				const key = `pic${step}` as keyof CapturedImages;
				capturedImages = { ...capturedImages, [key]: frame };
			}

			if (step < 3) {
				await new Promise(res => setTimeout(res, 800));
			}
		}

		faceStep = 4;
		await saveData();
	}

	async function saveData(): Promise<void> {
		if (!capturedImages.pic1 || !capturedImages.pic2 || !capturedImages.pic3 || !registrationData) {
			alert('Please capture all 3 pictures.');
			return;
		}

		const payload = {
			...registrationData,
			images: capturedImages
		};

		try {
			const res = await fetch(`${SERVER_URL}/register`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(payload)
			});

			const result = await res.json();
			alert(result.message || 'Saved successfully!');

			stopCamera();
			resetForm();
			goBack();
		} catch (err) {
			console.error('SaveData error:', err);
			alert('Failed to save: ' + (err as Error).message);
		}
	}

	function stopCamera(): void {
		if (stream) {
			stream.getTracks().forEach(t => t.stop());
			stream = null;
		}
		if (video) {
			video.srcObject = null;
		}
	}

	// ============================================================================
	// LOGIN CAMERA
	// ============================================================================

	async function startLoginCamera(): Promise<void> {
		if (isCameraActive || isCameraStarting) return;
		
		isCameraStarting = true;

		try {
			if (!navigator.mediaDevices?.getUserMedia) {
				throw new Error('Camera API not available');
			}

			const devices = await navigator.mediaDevices.enumerateDevices();
			const emeetCam = devices.find(d => 
				d.kind === 'videoinput' && (d.label || '').toLowerCase().includes('emeet')
			);

			const configs = emeetCam
				? [
					{ video: { deviceId: { exact: emeetCam.deviceId }, width: { ideal: 1280 }, height: { ideal: 720 } } },
					{ video: { deviceId: { exact: emeetCam.deviceId } } },
					{ video: { width: { ideal: 1280 }, height: { ideal: 720 } } },
					{ video: true }
				]
				: [
					{ video: { width: { ideal: 1280 }, height: { ideal: 720 } } },
					{ video: true }
				];

			let newStream: MediaStream | null = null;
			
			for (const config of configs) {
				try {
					newStream = await navigator.mediaDevices.getUserMedia(config);
					break;
				} catch (e) {
					continue;
				}
			}

			if (!newStream) throw new Error('Failed to get camera stream');

			loginStream = newStream;
			if (loginVideo) {
				loginVideo.srcObject = loginStream;
				loginVideo.play().catch(console.warn);
			}

			// Load face models
			if (!faceModelsLoaded) {
				await loadModels((progress) => {
					console.log(`📦 Face models: ${progress.toFixed(0)}%`);
				});
				faceModelsLoaded = true;
			}

			// Reset detection state
			isDetectionPending = false;
			consecutiveNoFace = 0;
			lastDetectionTime = 0;
			lastSuccessTime = Date.now();
			currentDetectionInterval = BASE_DETECTION_INTERVAL;

			if (detectionInterval) clearInterval(detectionInterval);
			detectionInterval = window.setInterval(sendFrameForDetection, currentDetectionInterval);
			
			isCameraActive = true;
			isCameraStarting = false;
		} catch (err) {
			console.error('Login camera error:', err);
			alert('❌ Could not start login camera');
			isCameraStarting = false;
			isCameraActive = false;
		}
	}

	function takeLoginSnapshot(): string {
		if (!loginVideo || !loginCanvas) return '';
		
		const ctx = loginCanvas.getContext('2d');
		if (!ctx) return '';

		const TARGET_WIDTH = 320;
		const TARGET_HEIGHT = 240;
		
		loginCanvas.width = TARGET_WIDTH;
		loginCanvas.height = TARGET_HEIGHT;

		const videoWidth = loginVideo.videoWidth;
		const videoHeight = loginVideo.videoHeight;
		
		const targetAspect = TARGET_WIDTH / TARGET_HEIGHT;
		const videoAspect = videoWidth / videoHeight;
		
		let srcX: number, srcY: number, srcWidth: number, srcHeight: number;
		
		if (videoAspect > targetAspect) {
			srcHeight = videoHeight;
			srcWidth = videoHeight * targetAspect;
			srcX = (videoWidth - srcWidth) / 2;
			srcY = 0;
		} else {
			srcWidth = videoWidth;
			srcHeight = videoWidth / targetAspect;
			srcX = 0;
			srcY = (videoHeight - srcHeight) / 2;
		}

		ctx.drawImage(loginVideo, srcX, srcY, srcWidth, srcHeight, 0, 0, TARGET_WIDTH, TARGET_HEIGHT);
		return loginCanvas.toDataURL('image/jpeg', 0.85);
	}

	async function sendFrameForDetection(): Promise<void> {
		if (isDetectionPending) return;
		
		const now = Date.now();
		if (now - lastDetectionTime < MIN_DETECTION_GAP) return;
		
		// Idle timeout (2 minutes)
		if (now - lastSuccessTime > 120000) {
			stopLoginCamera();
			loginMessage = '⏱️ Timeout: No face recognized in 2 minutes';
			loginMessageColor = 'orange';
			return;
		}

		// Client-side face detection
		if (loginVideo && faceModelsLoaded) {
			const faceDetected = await hasFacePresent(loginVideo);
			if (!faceDetected) {
				consecutiveNoFace++;
				if (consecutiveNoFace >= NO_FACE_THRESHOLD) {
					currentDetectionInterval = SLOW_DETECTION_INTERVAL;
					if (detectionInterval) {
						clearInterval(detectionInterval);
						detectionInterval = window.setInterval(sendFrameForDetection, currentDetectionInterval);
					}
				}
				return;
			}
			
			if (consecutiveNoFace > 0) {
				consecutiveNoFace = 0;
				currentDetectionInterval = BASE_DETECTION_INTERVAL;
				if (detectionInterval) {
					clearInterval(detectionInterval);
					detectionInterval = window.setInterval(sendFrameForDetection, currentDetectionInterval);
				}
			}
		}

		if (!loginCanvas || !loginVideo?.videoWidth) return;

		isDetectionPending = true;
		lastDetectionTime = now;

		const imageData = takeLoginSnapshot();

		try {
			const res = await fetch(`${SERVER_URL}/login-recognize`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ image: imageData, roomId, deviceSessionId })
			});

			const data = await res.json();
			lastSuccessTime = Date.now();
			
			if (data.throttled || data.processing || data.onCooldown) {
				loginMessage = data.message;
				loginMessageColor = 'orange';
				return;
			}

			loginMessage = data.message;
			
			if (data.message?.includes('Welcome')) {
				loginMessageColor = 'green';
			} else if (data.message?.includes('⚠️') || data.message?.includes('No class')) {
				loginMessageColor = 'orange';
			} else {
				loginMessageColor = 'red';
			}
			
			loginImageUrl = data.imageUrl || '';
		} catch (err) {
			console.error('Recognition error:', err);
			loginMessage = '❌ Server error';
			loginMessageColor = 'red';
		} finally {
			isDetectionPending = false;
		}
	}

	function stopLoginCamera(): void {
		if (detectionInterval) {
			clearInterval(detectionInterval);
			detectionInterval = null;
		}
		if (loginStream) {
			loginStream.getTracks().forEach(t => t.stop());
			loginStream = null;
		}
		if (loginVideo) loginVideo.srcObject = null;
		
		isCameraActive = false;
		isCameraStarting = false;
	}

	// ============================================================================
	// SETTINGS
	// ============================================================================

	function checkSettingsLogin(): void {
		if (settingsUser === 'admin' && settingsPass === '1234') {
			navigateTo('settings');
			settingsError = '';
		} else {
			settingsError = 'Invalid username or password';
		}
	}

	function saveDeviceName(): void {
		localStorage.setItem('roomId', roomId);
		alert('✅ Room saved!');
	}

	// ============================================================================
	// DERIVED STATE
	// ============================================================================

	const faceInstruction = $derived(
		faceStep === 1 ? 'Look straight ahead' :
		faceStep === 2 ? 'Turn your face to the LEFT' :
		faceStep === 3 ? 'Turn your face to the RIGHT' :
		'Processing complete!'
	);
</script>

<!-- ============================================================================
     TEMPLATE
     ============================================================================ -->

<div class="min-h-screen bg-gradient-to-br from-blue-50 via-white to-indigo-50">
	<!-- Loading Screen -->
	{#if isLoading}
		<div class="fixed inset-0 flex items-center justify-center bg-gradient-to-br from-blue-600 to-indigo-700 z-50 transition-opacity duration-800"
			class:opacity-0={loadingFadeOut}
			class:pointer-events-none={loadingFadeOut}>
			
			<div class="text-center text-white">
				<div class="w-20 h-20 mx-auto mb-6 rounded-full bg-white/20 flex items-center justify-center">
					<svg class="w-10 h-10 animate-pulse" fill="none" stroke="currentColor" viewBox="0 0 24 24">
						<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" 
							d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
					</svg>
				</div>
				
				<h1 class="text-2xl font-bold mb-2">Face Attendance</h1>
				<p class="text-blue-200 mb-6">AI-Powered Recognition</p>
				
				<div class="w-64 mx-auto">
					<div class="h-2 bg-white/20 rounded-full overflow-hidden">
						<div class="h-full bg-white rounded-full transition-all duration-300"
							style="width: {loadingProgress}%"></div>
					</div>
					<p class="mt-2 text-sm text-blue-200">{loadingText}</p>
				</div>
			</div>
		</div>
	{/if}

	<!-- Main Application -->
	{#if !isLoading}
		<!-- Main Menu -->
		{#if currentScreen === 'main'}
			<div class="min-h-screen flex flex-col items-center justify-center p-8 transition-opacity duration-300"
				class:opacity-0={!formVisible}>
				
				<div class="text-center mb-12">
					<div class="w-24 h-24 mx-auto mb-6 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center">
						<svg class="w-12 h-12 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
							<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" 
								d="M12 14l9-5-9-5-9 5 9 5z M12 14l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14z" />
						</svg>
					</div>
					<h1 class="text-3xl font-bold text-gray-900">School Attendance</h1>
					<p class="text-gray-600 mt-2">Smart face recognition system</p>
				</div>

				<div class="space-y-4 w-full max-w-md">
					<button onclick={() => navigateTo('login')}
						class="w-full flex items-center gap-4 p-6 bg-white rounded-2xl shadow-lg hover:shadow-xl transition-shadow border border-gray-100">
						<div class="w-14 h-14 rounded-xl bg-green-100 flex items-center justify-center">
							<svg class="w-7 h-7 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
								<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" 
									d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
							</svg>
						</div>
						<div class="flex-1 text-left">
							<span class="text-lg font-semibold text-gray-900">Face Login</span>
							<span class="block text-sm text-gray-500">AI-powered recognition</span>
						</div>
						<span class="text-gray-400">→</span>
					</button>

					<button onclick={() => navigateTo('register')}
						class="w-full flex items-center gap-4 p-6 bg-white rounded-2xl shadow-lg hover:shadow-xl transition-shadow border border-gray-100">
						<div class="w-14 h-14 rounded-xl bg-blue-100 flex items-center justify-center">
							<svg class="w-7 h-7 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
								<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" 
									d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
							</svg>
						</div>
						<div class="flex-1 text-left">
							<span class="text-lg font-semibold text-gray-900">Register Student</span>
							<span class="block text-sm text-gray-500">Create new profile</span>
						</div>
						<span class="text-gray-400">→</span>
					</button>
				</div>

				<button onclick={() => navigateTo('settings-auth')}
					class="fixed bottom-6 right-6 w-14 h-14 bg-white rounded-full shadow-lg flex items-center justify-center hover:shadow-xl transition-shadow"
					aria-label="Settings">
					<svg class="w-6 h-6 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
						<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" 
							d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
						<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
					</svg>
				</button>
			</div>
		{/if}

		<!-- Registration Form -->
		{#if currentScreen === 'register'}
			<div class="min-h-screen p-8 transition-opacity duration-300" class:opacity-0={!formVisible}>
				<div class="max-w-xl mx-auto">
					<div class="flex items-center gap-4 mb-8">
						<button onclick={goBack}
							class="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center hover:bg-gray-200 transition-colors"
							aria-label="Go back">
							<svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
								<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7" />
							</svg>
						</button>
						<div>
							<h2 class="text-2xl font-bold text-gray-900">Student Registration</h2>
							<p class="text-gray-600">Create your attendance profile</p>
						</div>
					</div>

					<form onsubmit={(e) => { e.preventDefault(); submitForm(); }} class="card space-y-6">
						<div class="grid grid-cols-2 gap-4">
							<div>
								<label for="firstName" class="block text-sm font-medium text-gray-700 mb-1">First Name</label>
								<input id="firstName" type="text" bind:value={firstName} required
									class="form-input" placeholder="Enter first name" />
							</div>
							<div>
								<label for="middleInitial" class="block text-sm font-medium text-gray-700 mb-1">M.I.</label>
								<input id="middleInitial" type="text" bind:value={middleInitial} maxlength="2"
									class="form-input" placeholder="M.I." />
							</div>
						</div>

						<div>
							<label for="surname" class="block text-sm font-medium text-gray-700 mb-1">Surname</label>
							<input id="surname" type="text" bind:value={surname} required
								class="form-input" placeholder="Enter surname" />
						</div>

						<div>
							<label for="studentId" class="block text-sm font-medium text-gray-700 mb-1">Student ID</label>
							<input id="studentId" type="text" bind:value={studentId} required
								class="form-input" placeholder="Enter student ID" />
						</div>

						<div class="flex gap-4 pt-4">
							<button type="submit" class="btn-primary flex-1">
								Continue to Face Capture
							</button>
							<button type="button" onclick={resetForm} class="btn-secondary">
								Reset
							</button>
						</div>

						<div class="border-t border-gray-200 pt-4">
							{#if !scannerActive}
								<button type="button" onclick={startScanner}
									class="btn-ghost w-full flex items-center justify-center gap-2">
									<svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
										<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" 
											d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20l-4-4" />
									</svg>
									Scan QR Code
								</button>
							{:else}
								<button type="button" onclick={stopScanner}
									class="btn-ghost w-full">
									Stop Scanner
								</button>
							{/if}
						</div>

						<div id="qr-reader" class="rounded-lg overflow-hidden"></div>
					</form>
				</div>
			</div>
		{/if}

		<!-- Face Capture -->
		{#if currentScreen === 'face'}
			<div class="min-h-screen p-8 transition-opacity duration-300" class:opacity-0={!formVisible}>
				<div class="max-w-4xl mx-auto">
					<div class="flex items-center gap-4 mb-8">
						<button onclick={goBack}
							class="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center hover:bg-gray-200 transition-colors"
							aria-label="Go back">
							<svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
								<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7" />
							</svg>
						</button>
						<div>
							<h2 class="text-2xl font-bold text-gray-900">Face Capture</h2>
							<p class="text-gray-600">Step {faceStep} of 3</p>
						</div>
					</div>

					<div class="card">
						<div class="relative rounded-xl overflow-hidden bg-black">
							<video bind:this={video} autoplay muted playsinline class="w-full aspect-video object-cover"></video>
							<canvas bind:this={canvas} class="hidden"></canvas>
							
							<div class="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/80 to-transparent p-6">
								<div class="flex items-center gap-3 text-white">
									<div class="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center">
										{#if faceStep <= 3}
											<span class="text-lg font-bold">{faceStep}</span>
										{:else}
											<svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
												<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" />
											</svg>
										{/if}
									</div>
									<span class="text-lg font-medium">{faceInstruction}</span>
								</div>
							</div>
						</div>

						<div class="grid grid-cols-3 gap-4 mt-6">
							<!-- Step 1: Front -->
							<div class="aspect-square rounded-lg overflow-hidden bg-gray-100 flex items-center justify-center">
								{#if capturedImages.pic1}
									<img src={capturedImages.pic1} alt="Step 1" class="w-full h-full object-cover" />
								{:else}
									<div class="text-center text-gray-400">
										<span class="text-2xl font-bold">1</span>
										<span class="block text-sm">Front</span>
									</div>
								{/if}
							</div>
							<!-- Step 2: Left -->
							<div class="aspect-square rounded-lg overflow-hidden bg-gray-100 flex items-center justify-center">
								{#if capturedImages.pic2}
									<img src={capturedImages.pic2} alt="Step 2" class="w-full h-full object-cover" />
								{:else}
									<div class="text-center text-gray-400">
										<span class="text-2xl font-bold">2</span>
										<span class="block text-sm">Left</span>
									</div>
								{/if}
							</div>
							<!-- Step 3: Right -->
							<div class="aspect-square rounded-lg overflow-hidden bg-gray-100 flex items-center justify-center">
								{#if capturedImages.pic3}
									<img src={capturedImages.pic3} alt="Step 3" class="w-full h-full object-cover" />
								{:else}
									<div class="text-center text-gray-400">
										<span class="text-2xl font-bold">3</span>
										<span class="block text-sm">Right</span>
									</div>
								{/if}
							</div>
						</div>

						{#if faceStep === 4}
							<div class="mt-6 p-6 bg-green-50 rounded-xl text-center">
								<div class="w-16 h-16 mx-auto mb-4 rounded-full bg-green-100 flex items-center justify-center">
									<svg class="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
										<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" />
									</svg>
								</div>
								<h3 class="text-lg font-semibold text-green-800">Face capture complete!</h3>
								<p class="text-green-600 mt-1">Your profile is being saved...</p>
							</div>
						{/if}
					</div>
				</div>
			</div>
		{/if}

		<!-- Login (Face Recognition) -->
		{#if currentScreen === 'login'}
			<div class="fixed inset-0 bg-black">
				<video bind:this={loginVideo} autoplay playsinline muted class="w-full h-full object-cover"></video>
				<canvas bind:this={loginCanvas} class="hidden"></canvas>

				<button onclick={goBack}
					class="absolute top-6 left-6 w-12 h-12 rounded-full bg-black/50 flex items-center justify-center text-white hover:bg-black/70 transition-colors"
					aria-label="Go back">
					<svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
						<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7" />
					</svg>
				</button>

				{#if loginMessage}
					<div class="absolute bottom-10 inset-x-0 flex justify-center px-4">
						<div class="flex items-center gap-4 px-8 py-4 rounded-2xl backdrop-blur-lg {
							loginMessageColor === 'green' ? 'bg-green-500/90' :
							loginMessageColor === 'orange' ? 'bg-orange-500/90' :
							loginMessageColor === 'red' ? 'bg-red-500/90' : 'bg-black/70'
						}">
							{#if loginImageUrl}
								<img src={loginImageUrl} alt="Recognized face" class="w-16 h-16 rounded-full object-cover" />
							{/if}
							<span class="text-white text-xl font-medium">{loginMessage}</span>
						</div>
					</div>
				{/if}
			</div>
		{/if}

		<!-- Settings Auth -->
		{#if currentScreen === 'settings-auth'}
			<div class="min-h-screen flex items-center justify-center p-8 transition-opacity duration-300"
				class:opacity-0={!formVisible}>
				<div class="w-full max-w-sm">
					<div class="flex items-center gap-4 mb-8">
						<button onclick={goBack}
							class="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center hover:bg-gray-200 transition-colors"
							aria-label="Go back">
							<svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
								<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7" />
							</svg>
						</button>
						<div>
							<h2 class="text-2xl font-bold text-gray-900">Settings Access</h2>
							<p class="text-gray-600">Enter admin credentials</p>
						</div>
					</div>

					<form onsubmit={(e) => { e.preventDefault(); checkSettingsLogin(); }} class="card space-y-6">
						<div>
							<label for="settingsUser" class="block text-sm font-medium text-gray-700 mb-1">Username</label>
							<input id="settingsUser" type="text" bind:value={settingsUser}
								class="form-input" placeholder="Enter username" />
						</div>

						<div>
							<label for="settingsPass" class="block text-sm font-medium text-gray-700 mb-1">Password</label>
							<input id="settingsPass" type="password" bind:value={settingsPass}
								class="form-input" placeholder="Enter password" />
						</div>

						{#if settingsError}
							<div class="alert alert-error">
								<svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
									<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" 
										d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
								</svg>
								<span>{settingsError}</span>
							</div>
						{/if}

						<button type="submit" class="btn-primary w-full">
							Access Settings
						</button>
					</form>
				</div>
			</div>
		{/if}

		<!-- Settings -->
		{#if currentScreen === 'settings'}
			<div class="min-h-screen p-8 transition-opacity duration-300" class:opacity-0={!formVisible}>
				<div class="max-w-xl mx-auto">
					<div class="flex items-center gap-4 mb-8">
						<button onclick={goBack}
							class="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center hover:bg-gray-200 transition-colors"
							aria-label="Go back">
							<svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
								<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7" />
							</svg>
						</button>
						<div>
							<h2 class="text-2xl font-bold text-gray-900">System Settings</h2>
							<p class="text-gray-600">Configure attendance system</p>
						</div>
					</div>

					<form onsubmit={(e) => { e.preventDefault(); saveDeviceName(); }} class="card space-y-6">
						<div>
							<label for="roomId" class="block text-sm font-medium text-gray-700 mb-1">Room</label>
							<select id="roomId" bind:value={roomId} class="form-select">
								{#each roomList as room}
									<option value={room.RoomID}>{room.RoomName}</option>
								{/each}
							</select>
						</div>

						<div class="p-4 bg-gray-50 rounded-lg">
							<div class="flex justify-between text-sm">
								<span class="text-gray-600">Device ID:</span>
								<span class="font-mono text-gray-900">{deviceSessionId.slice(0, 20)}...</span>
							</div>
						</div>

						<button type="submit" class="btn-primary w-full">
							Save Settings
						</button>
					</form>
				</div>
			</div>
		{/if}
	{/if}
</div>
