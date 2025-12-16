/**
 * Face API Handler
 *
 * Server-side face recognition using face-api.js with Node canvas.
 * Handles face detection, registration, and login recognition.
 *
 * Features:
 * - In-memory descriptor cache for fast matching
 * - Device processing locks to prevent duplicate requests
 * - Student cooldown to prevent duplicate attendance
 * - Automatic attendance recording based on schedule
 *
 * @type {import('./$types').RequestHandler}
 */

import * as fs from "node:fs";
import * as path from "node:path";
import { json } from "@sveltejs/kit";
import { pool } from "$lib/server/database";

// ============================================================================
// DYNAMIC IMPORTS & INITIALIZATION
// ============================================================================

/** @type {any} */
let faceapi = null;
/** @type {any} */
let canvasModule = null;

async function initFaceApi() {
  if (faceapi && canvasModule) return;

  canvasModule = await import("canvas");
  faceapi = await import("face-api.js");

  // Monkey patch for Node.js environment
  faceapi.env.monkeyPatch({
    Canvas: canvasModule.Canvas,
    Image: canvasModule.Image,
    ImageData: canvasModule.ImageData,
  });
}

// ============================================================================
// PATHS & CONFIGURATION
// ============================================================================

const PROJECT_ROOT = process.cwd();
const FACE_DIR = path.join(PROJECT_ROOT, "static", "face");
const DESC_DIR = path.join(PROJECT_ROOT, "static", "descriptors");
const MODEL_PATH = path.join(PROJECT_ROOT, "static", "models");

// Ensure directories exist
if (!fs.existsSync(FACE_DIR)) fs.mkdirSync(FACE_DIR, { recursive: true });
if (!fs.existsSync(DESC_DIR)) fs.mkdirSync(DESC_DIR, { recursive: true });

// ============================================================================
// CACHING SYSTEM
// ============================================================================

/**
 * @typedef {Object} StudentDescriptor
 * @property {Float32Array[]} descriptors
 * @property {string} firstName
 * @property {string} lastName
 */

/** @type {Map<string, StudentDescriptor>} */
const descriptorCache = new Map();
let descriptorCacheLoadedAt = 0;
const DESCRIPTOR_CACHE_TTL = 5 * 60 * 1000; // 5 minutes

/** @type {Map<string, { startTime: number; roomId: string }>} */
const deviceProcessingLock = new Map();

/** @type {Map<string, { recognizedAt: number; studentName: string; status: string }>} */
const studentRecognitionCooldown = new Map();

// Configuration
const STUDENT_COOLDOWN_MS = 3000;
const DEVICE_LOCK_TIMEOUT_MS = 15000;
const REQUEST_THROTTLE_MS = 500;
/** @type {Map<string, number>} */
const deviceLastRequestTime = new Map();

// ============================================================================
// LOCK & THROTTLE FUNCTIONS
// ============================================================================

/**
 * @param {string} deviceSessionId
 * @returns {{ throttle: boolean; waitMs?: number }}
 */
function checkRequestThrottle(deviceSessionId) {
  const lastTime = deviceLastRequestTime.get(deviceSessionId);
  const now = Date.now();

  if (lastTime) {
    const elapsed = now - lastTime;
    if (elapsed < REQUEST_THROTTLE_MS) {
      return { throttle: true, waitMs: REQUEST_THROTTLE_MS - elapsed };
    }
  }

  deviceLastRequestTime.set(deviceSessionId, now);
  return { throttle: false };
}

/**
 * @param {string} deviceSessionId
 * @returns {{ skip: boolean; reason?: string }}
 */
function checkDeviceLock(deviceSessionId) {
  const lock = deviceProcessingLock.get(deviceSessionId);
  if (!lock) return { skip: false };

  const elapsed = Date.now() - lock.startTime;

  if (elapsed > DEVICE_LOCK_TIMEOUT_MS) {
    deviceProcessingLock.delete(deviceSessionId);
    return { skip: false };
  }

  return { skip: true, reason: `Device processing (${elapsed}ms elapsed)` };
}

/**
 * @param {string} deviceSessionId
 * @param {string} roomId
 */
function acquireDeviceLock(deviceSessionId, roomId) {
  deviceProcessingLock.set(deviceSessionId, { startTime: Date.now(), roomId });
}

/**
 * @param {string} deviceSessionId
 */
function releaseDeviceLock(deviceSessionId) {
  deviceProcessingLock.delete(deviceSessionId);
}

/**
 * @param {string} roomId
 * @param {string} studentId
 * @returns {{ onCooldown: boolean; remainingMs?: number; lastRecognition?: { studentName: string } }}
 */
function checkStudentCooldown(roomId, studentId) {
  const key = `${roomId}_${studentId}`;
  const record = studentRecognitionCooldown.get(key);

  if (!record) return { onCooldown: false };

  const elapsed = Date.now() - record.recognizedAt;

  if (elapsed >= STUDENT_COOLDOWN_MS) {
    studentRecognitionCooldown.delete(key);
    return { onCooldown: false };
  }

  return {
    onCooldown: true,
    remainingMs: STUDENT_COOLDOWN_MS - elapsed,
    lastRecognition: { studentName: record.studentName },
  };
}

/**
 * @param {string} roomId
 * @param {string} studentId
 * @param {string} studentName
 * @param {string} status
 */
function recordStudentRecognition(roomId, studentId, studentName, status) {
  const key = `${roomId}_${studentId}`;
  studentRecognitionCooldown.set(key, {
    recognizedAt: Date.now(),
    studentName,
    status,
  });
}

// ============================================================================
// DESCRIPTOR CACHE
// ============================================================================

async function preloadDescriptorCache() {
  const startTime = Date.now();

  try {
    if (!fs.existsSync(DESC_DIR)) return;

    const descFiles = fs
      .readdirSync(DESC_DIR)
      .filter((f) => f.endsWith(".json"));

    for (const descFile of descFiles) {
      const studentId = descFile.replace(".json", "");
      const filePath = path.join(DESC_DIR, descFile);
      const data = JSON.parse(fs.readFileSync(filePath, "utf8"));
      const descriptors = Array.isArray(data) ? data : data.descriptors;

      if (Array.isArray(descriptors)) {
        const optimizedDescriptors = descriptors.map(
          (/** @type {number[]} */ desc) =>
            new Float32Array(Array.isArray(desc) ? desc : Object.values(desc))
        );

        descriptorCache.set(studentId, {
          descriptors: optimizedDescriptors,
          firstName: data.firstName || "",
          lastName: data.surname || data.lastName || "",
        });
      }
    }

    descriptorCacheLoadedAt = Date.now();
    console.log(
      `🚀 Descriptor cache loaded: ${descriptorCache.size} students in ${
        Date.now() - startTime
      }ms`
    );
  } catch (error) {
    console.error("⚠️ Failed to preload descriptor cache:", error);
  }
}

/**
 * @returns {Promise<Map<string, StudentDescriptor>>}
 */
async function getCachedDescriptors() {
  const now = Date.now();
  if (
    descriptorCache.size === 0 ||
    now - descriptorCacheLoadedAt > DESCRIPTOR_CACHE_TTL
  ) {
    await preloadDescriptorCache();
  }
  return descriptorCache;
}

/**
 * @param {string} studentId
 * @param {number[][]} descriptors
 * @param {string} firstName
 * @param {string} lastName
 */
function updateStudentInCache(studentId, descriptors, firstName, lastName) {
  const optimizedDescriptors = descriptors.map(
    (desc) => new Float32Array(desc)
  );
  descriptorCache.set(studentId, {
    descriptors: optimizedDescriptors,
    firstName,
    lastName,
  });
}

// ============================================================================
// MODEL LOADING
// ============================================================================

let modelsLoaded = false;
let modelsLoading = false;

async function ensureModelsLoaded() {
  await initFaceApi();

  if (modelsLoaded) return;
  if (modelsLoading) {
    while (modelsLoading) {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    return;
  }

  modelsLoading = true;
  const startTime = Date.now();

  try {
    await Promise.all([
      faceapi.nets.tinyFaceDetector.loadFromDisk(MODEL_PATH),
      faceapi.nets.mtcnn.loadFromDisk(MODEL_PATH),
      faceapi.nets.faceLandmark68Net.loadFromDisk(MODEL_PATH),
      faceapi.nets.faceRecognitionNet.loadFromDisk(MODEL_PATH),
    ]);

    console.log(`✅ Face models loaded in ${Date.now() - startTime}ms`);
    modelsLoaded = true;
  } finally {
    modelsLoading = false;
  }
}

// ============================================================================
// DETECTOR OPTIONS
// ============================================================================

function getTinyFaceOptions() {
  return new faceapi.TinyFaceDetectorOptions({
    inputSize: 416,
    scoreThreshold: 0.5,
  });
}

function getMtcnnOptions() {
  return new faceapi.MtcnnOptions({
    minFaceSize: 20,
    scaleFactor: 0.709,
  });
}

// ============================================================================
// IMAGE UTILITIES
// ============================================================================

const FACE_CROP_SIZE = 160;
const FACE_PADDING = 0.3;

/**
 * @param {string} base64
 * @returns {Promise<any>}
 */
function imageFromBase64(base64) {
  return new Promise((resolve, reject) => {
    const img = new canvasModule.Image();
    img.onload = () => resolve(img);
    img.onerror = (/** @type {Error} */ err) => reject(err);

    const dataUri = base64.startsWith("data:image")
      ? base64
      : `data:image/png;base64,${base64}`;
    img.src = dataUri;
  });
}

/**
 * @param {any} img
 * @param {any} detection
 * @returns {any}
 */
function cropAlignedFace(img, detection) {
  const box = detection.detection.box;

  const size = Math.max(box.width, box.height);
  const paddedSize = size * (1 + FACE_PADDING);

  const centerX = box.x + box.width / 2;
  const centerY = box.y + box.height / 2;

  let srcX = Math.max(0, centerX - paddedSize / 2);
  let srcY = Math.max(0, centerY - paddedSize / 2);
  let srcW = paddedSize;
  let srcH = paddedSize;

  if (srcX + srcW > img.width) srcW = img.width - srcX;
  if (srcY + srcH > img.height) srcH = img.height - srcY;

  const canvas = new canvasModule.Canvas(FACE_CROP_SIZE, FACE_CROP_SIZE);
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#808080";
  ctx.fillRect(0, 0, FACE_CROP_SIZE, FACE_CROP_SIZE);

  const scale = FACE_CROP_SIZE / paddedSize;
  const destW = srcW * scale;
  const destH = srcH * scale;
  const destX = (FACE_CROP_SIZE - destW) / 2;
  const destY = (FACE_CROP_SIZE - destH) / 2;

  ctx.drawImage(img, srcX, srcY, srcW, srcH, destX, destY, destW, destH);

  return canvas;
}

/**
 * @param {any} croppedFace
 * @returns {Promise<Float32Array|null>}
 */
async function extractDescriptorFromCrop(croppedFace) {
  const detection = await faceapi
    .detectSingleFace(croppedFace, getMtcnnOptions())
    .withFaceLandmarks()
    .withFaceDescriptor();

  return detection?.descriptor ?? null;
}

// ============================================================================
// SCHEDULE LOOKUP
// ============================================================================

/**
 * @param {string} roomId
 * @param {string} studentId
 * @returns {Promise<any[]>}
 */
async function getScheduleForStudent(roomId, studentId) {
  const now = new Date();
  const dayOfWeek = now.getDay();
  const dayNames = [
    "Sunday",
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
  ];
  const dayColumn = dayNames[dayOfWeek];
  const startColumn = `${dayColumn}Start`;
  const endColumn = `${dayColumn}End`;

  const currentTime = `${String(now.getHours()).padStart(2, "0")}:${String(
    now.getMinutes()
  ).padStart(2, "0")}:${String(now.getSeconds()).padStart(2, "0")}`;

  const [rows] = await pool.query(
    `SELECT ss.SubjectID, ss.SectionID, ss.TeacherID, s.subject_name,
		        se.StudentID,
		        ss.${startColumn} AS StartTime,
		        ss.${endColumn} AS EndTime
		 FROM section_subjects ss
		 JOIN subject_enrollments se ON ss.SectionID = se.SectionID AND ss.SubjectID = se.SubjectID
		 JOIN subjects s ON ss.SubjectID = s.SubjectID
		 WHERE ss.RoomID = ?
		   AND se.StudentID = ?
		   AND se.Status = 'Active'
		   AND ss.${dayColumn} = 1
		   AND ? BETWEEN ss.${startColumn} AND ss.${endColumn}`,
    [roomId, studentId, currentTime]
  );

  return /** @type {any[]} */ (rows);
}

// ============================================================================
// ATTENDANCE RECORDING
// ============================================================================

/**
 * @param {string} studentId
 * @param {number} subjectId
 * @param {number} sectionId
 * @param {number} teacherId
 * @param {string} startTime
 */
async function recordAttendance(
  studentId,
  subjectId,
  sectionId,
  teacherId,
  startTime
) {
  const today = new Date().toISOString().split("T")[0];
  const now = new Date();
  const loginTime = `${String(now.getHours()).padStart(2, "0")}:${String(
    now.getMinutes()
  ).padStart(2, "0")}:${String(now.getSeconds()).padStart(2, "0")}`;

  const [existing] = await pool.query(
    `SELECT AttendanceID FROM attendance 
		 WHERE student_id = ? AND subject_id = ? AND section_id = ? AND attendance_date = ?`,
    [studentId, subjectId, sectionId, today]
  );

  const existingRows = /** @type {any[]} */ (existing);

  if (existingRows.length > 0) {
    await pool.query(
      `UPDATE attendance SET login_time = ?, status = 'Present'
			 WHERE AttendanceID = ?`,
      [loginTime, existingRows[0].AttendanceID]
    );
  } else {
    const timeParts = startTime.split(":").map(Number);
    const startHour = timeParts[0] || 0;
    const startMin = timeParts[1] || 0;
    const startMinutes = startHour * 60 + startMin;
    const currentMinutes = now.getHours() * 60 + now.getMinutes();
    const status = currentMinutes - startMinutes > 15 ? "Late" : "Present";

    await pool.query(
      `INSERT INTO attendance (student_id, subject_id, section_id, attendance_date, login_time, status, recorded_by)
			 VALUES (?, ?, ?, ?, ?, ?, ?, NOW())`,
      [studentId, subjectId, sectionId, today, loginTime, status, teacherId]
    );
  }
}

// ============================================================================
// EXPORTED HANDLERS
// ============================================================================

/**
 * Handle face orientation check
 * @param {Request} request
 * @returns {Promise<Response>}
 */
export async function handleCheckFace(request) {
  await ensureModelsLoaded();

  try {
    const { image } = await request.json();
    if (!image) {
      return json({ orientation: "none", detected: false });
    }

    const img = await imageFromBase64(image);

    const detection = await faceapi
      .detectSingleFace(img, getMtcnnOptions())
      .withFaceLandmarks()
      .withFaceDescriptor();

    if (!detection) {
      return json({ orientation: "none", detected: false });
    }

    const { landmarks } = detection;
    const nose = landmarks.getNose()[3];
    const leftEye = landmarks.getLeftEye()[0];
    const rightEye = landmarks.getRightEye()[3];

    const eyeDiff = rightEye.x - leftEye.x;
    const noseOffset = nose.x - (leftEye.x + eyeDiff / 2);

    let orientation = "front";
    if (noseOffset > 15) orientation = "left";
    if (noseOffset < -15) orientation = "right";

    return json({
      orientation,
      detected: true,
      confidence: detection.detection.score,
    });
  } catch (err) {
    console.error("Check face error:", err);
    return json({ orientation: "none", detected: false });
  }
}

/**
 * Handle student registration with face capture
 * @param {Request} request
 * @returns {Promise<Response>}
 */
export async function handleRegister(request) {
  await ensureModelsLoaded();

  try {
    const { firstName, middleInitial, surname, studentId, images } =
      await request.json();

    if (!firstName || !surname || !studentId || !images) {
      return json({ message: "❌ Missing required fields" }, { status: 400 });
    }

    const [studentRecord] = await pool.query(
      "SELECT * FROM students WHERE StudentID = ?",
      [studentId]
    );

    const studentRows = /** @type {any[]} */ (studentRecord);

    if (!studentRows || studentRows.length === 0) {
      return json(
        { message: "❌ Invalid student ID - student not found" },
        { status: 400 }
      );
    }

    const descFile = path.join(DESC_DIR, `${studentId}.json`);
    if (fs.existsSync(descFile)) {
      return json(
        { message: "❌ Student already registered" },
        { status: 400 }
      );
    }

    /** @type {{ index: number; path: string }[]} */
    const savedImagePaths = [];

    for (let i = 1; i <= 3; i++) {
      const imageData = images[`pic${i}`];

      if (!imageData || imageData.length < 100) continue;

      const img = await imageFromBase64(imageData);

      const imgCanvas = new canvasModule.Canvas(img.width, img.height);
      const ctx = imgCanvas.getContext("2d");
      ctx.drawImage(img, 0, 0);

      const imgBuffer = imgCanvas.toBuffer("image/png");
      const imagePath = path.join(FACE_DIR, `${studentId}_pic${i}.png`);
      fs.writeFileSync(imagePath, imgBuffer);
      savedImagePaths.push({ index: i, path: imagePath });
    }

    if (savedImagePaths.length === 0) {
      return json({ message: "❌ No valid images received" }, { status: 400 });
    }

    /** @type {number[][]} */
    const descriptors = [];

    for (const { index, path: imagePath } of savedImagePaths) {
      const imageBuffer = fs.readFileSync(imagePath);
      const img = await new Promise((resolve, reject) => {
        const image = new canvasModule.Image();
        image.onload = () => resolve(image);
        image.onerror = reject;
        image.src = imageBuffer;
      });

      const detection = await faceapi
        .detectSingleFace(img, getMtcnnOptions())
        .withFaceLandmarks()
        .withFaceDescriptor();

      if (!detection) continue;

      const croppedFace = cropAlignedFace(img, detection);

      const croppedBuffer = croppedFace.toBuffer("image/png");
      const croppedPath = path.join(
        FACE_DIR,
        `${studentId}_pic${index}_cropped.png`
      );
      fs.writeFileSync(croppedPath, croppedBuffer);

      const croppedDescriptor = await extractDescriptorFromCrop(croppedFace);

      if (croppedDescriptor) {
        descriptors.push(Array.from(croppedDescriptor));
      } else {
        descriptors.push(Array.from(detection.descriptor));
      }
    }

    if (descriptors.length === 0) {
      return json(
        { message: "❌ No faces detected in images" },
        { status: 400 }
      );
    }

    const descriptorData = {
      studentId,
      firstName,
      middleInitial,
      surname,
      descriptors,
      registeredAt: new Date().toISOString(),
      imageCount: savedImagePaths.length,
      descriptorCount: descriptors.length,
    };

    fs.writeFileSync(descFile, JSON.stringify(descriptorData, null, 2));
    updateStudentInCache(studentId, descriptors, firstName, surname);

    return json({
      message: `✅ Registration successful! ${descriptors.length} face descriptors saved.`,
    });
  } catch (err) {
    console.error("Registration error:", err);
    return json(
      {
        message:
          "❌ Registration failed: " + /** @type {Error} */ (err).message,
      },
      { status: 500 }
    );
  }
}

/**
 * Handle login face recognition
 * @param {Request} request
 * @returns {Promise<Response>}
 */
export async function handleLoginRecognize(request) {
  const requestStartTime = Date.now();
  await ensureModelsLoaded();

  let deviceSessionId = "unknown";

  try {
    const body = await request.json();
    const { image, roomId } = body;
    deviceSessionId = body.deviceSessionId || "unknown_device";

    const throttleCheck = checkRequestThrottle(deviceSessionId);
    if (throttleCheck.throttle) {
      return json({
        message: "⏳ Please wait...",
        throttled: true,
        waitMs: throttleCheck.waitMs,
      });
    }

    const lockCheck = checkDeviceLock(deviceSessionId);
    if (lockCheck.skip) {
      return json({
        message: "⏳ Processing previous request...",
        processing: true,
      });
    }

    acquireDeviceLock(deviceSessionId, roomId);

    if (!image) {
      releaseDeviceLock(deviceSessionId);
      return json({ message: "❌ No image provided" }, { status: 400 });
    }

    if (!roomId) {
      releaseDeviceLock(deviceSessionId);
      return json({ message: "❌ Room not configured" }, { status: 400 });
    }

    const img = await imageFromBase64(image);

    const detection = await faceapi
      .detectSingleFace(img, getTinyFaceOptions())
      .withFaceLandmarks()
      .withFaceDescriptor();

    if (!detection) {
      releaseDeviceLock(deviceSessionId);
      return json({ message: "❌ No face detected" });
    }

    const croppedFace = cropAlignedFace(img, detection);
    const croppedDescriptor = await extractDescriptorFromCrop(croppedFace);
    const queryDescriptor = croppedDescriptor || detection.descriptor;

    /** @type {string|null} */
    let bestMatch = null;
    let bestDistance = Infinity;

    const cachedDescriptors = await getCachedDescriptors();

    for (const [studentId, studentData] of cachedDescriptors.entries()) {
      for (const desc of studentData.descriptors) {
        let sum = 0;
        for (let i = 0; i < queryDescriptor.length; i++) {
          const diff = queryDescriptor[i] - desc[i];
          sum += diff * diff;
          if (sum > bestDistance) break;
        }

        if (sum < bestDistance) {
          bestDistance = sum;
          bestMatch = studentId;
        }
      }
    }

    if (bestMatch && bestDistance < 0.2) {
      const cooldownCheck = checkStudentCooldown(roomId, bestMatch);
      if (cooldownCheck.onCooldown) {
        const remainingSec = Math.ceil((cooldownCheck.remainingMs || 0) / 1000);
        releaseDeviceLock(deviceSessionId);
        return json({
          message: `⏳ ${cooldownCheck.lastRecognition?.studentName} already recognized. Wait ${remainingSec}s`,
          studentId: bestMatch,
          onCooldown: true,
          remainingSeconds: remainingSec,
        });
      }

      let studentName = bestMatch;
      const cachedStudent = descriptorCache.get(bestMatch);
      if (cachedStudent?.firstName) {
        studentName =
          `${cachedStudent.firstName} ${cachedStudent.lastName}`.trim();
      } else {
        const [studentRecord] = await pool.query(
          "SELECT FirstName, LastName FROM students WHERE StudentID = ?",
          [bestMatch]
        );
        const rows = /** @type {any[]} */ (studentRecord);
        if (rows.length > 0) {
          studentName = `${rows[0].FirstName} ${rows[0].LastName}`;
        }
      }

      try {
        const scheduleResults = await getScheduleForStudent(roomId, bestMatch);

        if (scheduleResults.length === 0) {
          recordStudentRecognition(
            roomId,
            bestMatch,
            studentName,
            "no_schedule"
          );
          releaseDeviceLock(deviceSessionId);
          return json({
            message: `⚠️ No class scheduled for ${studentName} in this room`,
            studentId: bestMatch,
            studentName,
            timing: Date.now() - requestStartTime,
          });
        }

        const schedule = scheduleResults[0];
        const { SubjectID, SectionID, TeacherID, subject_name, StartTime } =
          schedule;

        await recordAttendance(
          bestMatch,
          SubjectID,
          SectionID,
          TeacherID,
          StartTime
        );
        recordStudentRecognition(roomId, bestMatch, studentName, "success");

        releaseDeviceLock(deviceSessionId);
        return json({
          message: `✅ Welcome, ${studentName}! Marked present for ${subject_name}`,
          studentId: bestMatch,
          studentName,
          subjectName: subject_name,
          imageUrl: `/face/${bestMatch}_pic1.png`,
          attendanceRecorded: true,
          cooldownSeconds: STUDENT_COOLDOWN_MS / 1000,
        });
      } catch (attendanceError) {
        console.error("Attendance error:", attendanceError);
        recordStudentRecognition(roomId, bestMatch, studentName, "error");
        releaseDeviceLock(deviceSessionId);
        return json({
          message: `⚠️ ${studentName} recognized but attendance failed`,
          studentId: bestMatch,
          error: "attendance_failed",
        });
      }
    }

    releaseDeviceLock(deviceSessionId);
    return json({ message: "🚫 Face not recognized" });
  } catch (err) {
    console.error("Recognition error:", err);
    releaseDeviceLock(deviceSessionId);
    return json({ message: "❌ Recognition failed" }, { status: 500 });
  }
}

/**
 * Get list of rooms
 * @returns {Promise<Response>}
 */
export async function handleGetRooms() {
  try {
    const [rows] = await pool.query(
      "SELECT RoomID, RoomName FROM room WHERE StatusID = 1 ORDER BY RoomName"
    );
    return json({ rooms: rows });
  } catch (err) {
    console.error("Error fetching rooms:", err);
    return json({ rooms: [] });
  }
}

// Lazy initialization
let initialized = false;
export async function lazyInit() {
  if (initialized) return;
  initialized = true;

  try {
    await preloadDescriptorCache();
  } catch (err) {
    console.error("Lazy init failed:", err);
  }
}
