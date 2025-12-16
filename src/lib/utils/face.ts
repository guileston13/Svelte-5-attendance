/**
 * Face Detection Service
 * 
 * Client-side face detection using @vladmandic/face-api with TensorFlow.js WASM backend.
 * Provides face detection, recognition, and comparison functionality for
 * the attendance login system.
 * 
 * Features:
 * - WASM backend for 2-3x faster inference than WebGL
 * - TinyFaceDetector for fast detection
 * - Center-crop preprocessing for consistent face dimensions
 * - Optional grayscale conversion for improved accuracy
 */

// ============================================================================
// TYPE DEFINITIONS
// ============================================================================

import type { FaceDetectionResult } from '$lib/types';

/**
 * Face-api module type (loaded dynamically)
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type FaceApiModule = any;

/**
 * Face detection with landmarks and descriptor
 */
interface FaceDetection {
	detection: {
		box: {
			x: number;
			y: number;
			width: number;
			height: number;
		};
		score: number;
	};
	landmarks: {
		positions: Array<{ x: number; y: number }>;
	};
	descriptor: Float32Array;
}

/**
 * Progress callback for model loading
 */
type ProgressCallback = (progress: number) => void;

// ============================================================================
// MODULE STATE
// ============================================================================

let faceapi: FaceApiModule | null = null;
let wasmLoaded = false;
let modelsLoaded = false;
let modelsLoading = false;

// Standard dimensions for all face processing
export const TARGET_WIDTH = 640;
export const TARGET_HEIGHT = 480;

// ============================================================================
// FACE-API INITIALIZATION
// ============================================================================

/**
 * Load face-api with WASM backend for faster inference
 * 
 * The WASM backend provides 2-3x faster face detection compared to WebGL.
 * Falls back to default backend if WASM loading fails.
 * 
 * @returns Face-api module
 */
async function loadFaceAPI(): Promise<FaceApiModule> {
	if (faceapi) return faceapi;

	if (typeof window === 'undefined') {
		throw new Error('Face API can only be used in browser environment');
	}

	// Import modern face-api (vladmandic fork - maintained and optimized)
	const faceapiModule = await import('@vladmandic/face-api');
	faceapi = faceapiModule;

	// Use WASM backend for faster face detection
	if (faceapi.tf && !wasmLoaded) {
		try {
			const { setWasmPaths } = await import('@tensorflow/tfjs-backend-wasm');
			// WASM files are served from /static/ folder (root path)
			setWasmPaths('/');

			await faceapi.tf.setBackend('wasm');
			await faceapi.tf.ready();
			wasmLoaded = true;

			console.log('✅ Face API loaded with WASM backend:', faceapi.tf.getBackend());
		} catch (err) {
			console.warn('⚠️ WASM backend failed, using default:', err);
			// Fallback to default backend (WebGL or CPU)
		}
	}

	return faceapi;
}

/**
 * Load TinyFaceDetector and recognition models
 * 
 * Loads three models:
 * 1. tinyFaceDetector - Fast face detection
 * 2. faceLandmark68Net - 68-point facial landmarks
 * 3. faceRecognitionNet - Face descriptor generation
 * 
 * @param onProgress - Optional callback for progress updates (0-100)
 */
export async function loadModels(onProgress?: ProgressCallback): Promise<void> {
	if (modelsLoaded) return;

	// Wait if already loading
	if (modelsLoading) {
		while (modelsLoading) {
			await new Promise(resolve => setTimeout(resolve, 100));
		}
		return;
	}

	modelsLoading = true;
	const faceapiModule = await loadFaceAPI();
	const MODEL_URL = '/models';

	const models = ['tinyFaceDetector', 'faceLandmark68Net', 'faceRecognitionNet'] as const;

	for (let i = 0; i < models.length; i++) {
		const modelName = models[i];
		await faceapiModule.nets[modelName].loadFromUri(MODEL_URL);

		const progress = ((i + 1) / models.length) * 100;
		if (onProgress) onProgress(progress);
		console.log(`📦 Loaded model: ${modelName} (${progress.toFixed(0)}%)`);
	}

	modelsLoaded = true;
	modelsLoading = false;
	console.log('✅ All face detection models loaded');
}

/**
 * Check if models are loaded
 * 
 * @returns Whether face detection models are ready
 */
export function areModelsLoaded(): boolean {
	return modelsLoaded;
}

// ============================================================================
// IMAGE PREPROCESSING
// ============================================================================

/**
 * Center-crop an image to target dimensions without stretching/compressing
 * 
 * This ensures consistent face proportions regardless of input resolution.
 * If the source is larger than target, it crops from center.
 * 
 * @param source - Video, image, or canvas element
 * @param applyGrayscale - Apply grayscale for better TinyFace accuracy
 * @returns Canvas with exactly 640x480 dimensions
 */
export function centerCropToCanvas(
	source: HTMLVideoElement | HTMLImageElement | HTMLCanvasElement,
	applyGrayscale = false
): HTMLCanvasElement {
	const canvas = document.createElement('canvas');
	canvas.width = TARGET_WIDTH;
	canvas.height = TARGET_HEIGHT;

	const ctx = canvas.getContext('2d');
	if (!ctx) throw new Error('Could not get canvas context');

	// Get source dimensions
	let srcWidth: number;
	let srcHeight: number;

	if (source instanceof HTMLVideoElement) {
		srcWidth = source.videoWidth;
		srcHeight = source.videoHeight;
	} else if (source instanceof HTMLImageElement) {
		srcWidth = source.naturalWidth || source.width;
		srcHeight = source.naturalHeight || source.height;
	} else {
		srcWidth = source.width;
		srcHeight = source.height;
	}

	// Calculate scaling factor to fill target (cover strategy)
	const scale = Math.max(TARGET_WIDTH / srcWidth, TARGET_HEIGHT / srcHeight);
	const scaledWidth = srcWidth * scale;
	const scaledHeight = srcHeight * scale;

	// Calculate crop offsets to center the image
	const offsetX = (scaledWidth - TARGET_WIDTH) / 2;
	const offsetY = (scaledHeight - TARGET_HEIGHT) / 2;

	// Draw the centered, cropped image
	ctx.drawImage(
		source,
		offsetX / scale, offsetY / scale, // Source position (in original coords)
		TARGET_WIDTH / scale, TARGET_HEIGHT / scale, // Source dimensions to extract
		0, 0, // Destination position
		TARGET_WIDTH, TARGET_HEIGHT // Destination dimensions
	);

	// Apply grayscale if requested (can improve TinyFace accuracy)
	if (applyGrayscale) {
		const imageData = ctx.getImageData(0, 0, TARGET_WIDTH, TARGET_HEIGHT);
		const data = imageData.data;

		for (let i = 0; i < data.length; i += 4) {
			// Luminance formula: 0.299R + 0.587G + 0.114B
			const gray = data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114;
			data[i] = gray;     // R
			data[i + 1] = gray; // G
			data[i + 2] = gray; // B
			// Alpha stays the same
		}

		ctx.putImageData(imageData, 0, 0);
	}

	return canvas;
}

// ============================================================================
// FACE DETECTION
// ============================================================================

/**
 * Detect a face with landmarks and generate face descriptor
 * 
 * Uses TinyFaceDetector with WASM backend for fast detection.
 * Returns full detection with landmarks and 128-dimensional face descriptor.
 * 
 * @param imageElement - Image, video, or canvas to detect face in
 * @param useGrayscale - Apply grayscale preprocessing
 * @returns Detection result with landmarks and descriptor, or null if no face found
 */
export async function detectFace(
	imageElement: HTMLImageElement | HTMLVideoElement | HTMLCanvasElement,
	useGrayscale = false
): Promise<FaceDetection | null> {
	if (!modelsLoaded) {
		throw new Error('Models not loaded. Call loadModels() first.');
	}

	const faceapiModule = await loadFaceAPI();

	// Pre-process: center-crop to 640x480 without distortion
	const processedCanvas = centerCropToCanvas(imageElement, useGrayscale);

	// TinyFaceDetector with inputSize 320 (faster than 416)
	// scoreThreshold 0.5 balances speed and accuracy
	const detection = await faceapiModule
		.detectSingleFace(
			processedCanvas,
			new faceapiModule.TinyFaceDetectorOptions({
				inputSize: 320, // Smaller = faster (320 vs 416 default)
				scoreThreshold: 0.5
			})
		)
		.withFaceLandmarks()
		.withFaceDescriptor();

	return detection || null;
}

/**
 * Quick face presence check without generating descriptor
 * 
 * Much faster than full detection - used for pre-filtering before
 * sending to server for recognition.
 * 
 * @param videoElement - Video element to check
 * @returns True if face detected
 */
export async function hasFacePresent(videoElement: HTMLVideoElement): Promise<boolean> {
	if (!modelsLoaded) {
		return true; // Fallback: assume face present if models not loaded
	}

	try {
		const faceapiModule = await loadFaceAPI();

		// Ultra-fast detection: just check for face presence
		const detection = await faceapiModule.detectSingleFace(
			videoElement,
			new faceapiModule.TinyFaceDetectorOptions({
				inputSize: 224, // Even smaller for quick check
				scoreThreshold: 0.4
			})
		);

		return !!detection;
	} catch (err) {
		console.warn('Face presence check error:', err);
		return true; // Fallback: assume face present on error
	}
}

/**
 * Detect face and return simplified result
 * 
 * @param imageElement - Element to detect face in
 * @returns Detection result with confidence and descriptor
 */
export async function detectFaceSimple(
	imageElement: HTMLImageElement | HTMLVideoElement | HTMLCanvasElement
): Promise<FaceDetectionResult> {
	const detection = await detectFace(imageElement);

	if (!detection) {
		return { detected: false };
	}

	return {
		detected: true,
		confidence: detection.detection.score,
		descriptor: detection.descriptor
	};
}

// ============================================================================
// FRAME CAPTURE
// ============================================================================

/**
 * Capture video frame as base64 data URL
 * 
 * Center-crops the frame to standard dimensions before encoding.
 * 
 * @param videoElement - Video element to capture from
 * @param quality - JPEG quality (0.0 to 1.0)
 * @returns Base64 data URL of captured frame
 */
export function captureFrame(videoElement: HTMLVideoElement, quality = 0.85): string {
	const canvas = centerCropToCanvas(videoElement, false);
	return canvas.toDataURL('image/jpeg', quality);
}

// ============================================================================
// FACE COMPARISON
// ============================================================================

/**
 * Compare two face descriptors using Euclidean distance
 * 
 * Lower distance = more similar faces.
 * Threshold of 0.6 is commonly used:
 * - < 0.6: Same person
 * - >= 0.6: Different people
 * 
 * @param descriptor1 - First face descriptor
 * @param descriptor2 - Second face descriptor
 * @returns Euclidean distance (lower = more similar)
 */
export function compareDescriptors(
	descriptor1: Float32Array | null | undefined,
	descriptor2: Float32Array | null | undefined
): number {
	if (!descriptor1 || !descriptor2) return Infinity;

	let sum = 0;
	for (let i = 0; i < descriptor1.length; i++) {
		const diff = descriptor1[i] - descriptor2[i];
		sum += diff * diff;
	}

	return Math.sqrt(sum);
}

/**
 * Check if two faces match based on descriptor comparison
 * 
 * @param descriptor1 - First face descriptor
 * @param descriptor2 - Second face descriptor
 * @param threshold - Maximum distance to consider a match (default: 0.6)
 * @returns Whether faces match
 */
export function facesMatch(
	descriptor1: Float32Array | null | undefined,
	descriptor2: Float32Array | null | undefined,
	threshold = 0.6
): boolean {
	const distance = compareDescriptors(descriptor1, descriptor2);
	return distance < threshold;
}

// ============================================================================
// EXPORTS
// ============================================================================

export {
	loadFaceAPI
};

export default {
	loadModels,
	areModelsLoaded,
	centerCropToCanvas,
	detectFace,
	detectFaceSimple,
	hasFacePresent,
	captureFrame,
	compareDescriptors,
	facesMatch,
	TARGET_WIDTH,
	TARGET_HEIGHT
};
