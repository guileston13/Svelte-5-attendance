/**
 * Attendance API Endpoint
 * 
 * Handles attendance record operations:
 * - GET: Retrieve attendance records, students, statistics
 * - POST: Update attendance, bulk update, generate records
 */

import { json, type RequestHandler } from '@sveltejs/kit';
import { pool } from '$lib/server/database';
import { getSessionFromCookies, isAuthenticated, hasRole } from '$lib/server/auth';
import type { RowDataPacket, ResultSetHeader } from 'mysql2';

/**
 * GET - Retrieve attendance data based on action parameter
 */
export const GET: RequestHandler = async ({ request, url, cookies }) => {
	const sessionCookie = cookies.get('session');
	if (!sessionCookie) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}

	let session;
	try {
		session = JSON.parse(Buffer.from(sessionCookie, 'base64').toString());
	} catch {
		return json({ error: 'Invalid session' }, { status: 401 });
	}

	if (!['Admin', 'Teacher'].includes(session.role)) {
		return json({ error: 'Unauthorized' }, { status: 403 });
	}

	try {
		const sectionId = url.searchParams.get('sectionId');
		const subjectId = url.searchParams.get('subjectId');
		const year = url.searchParams.get('year');
		const month = url.searchParams.get('month');
		const action = url.searchParams.get('action') || 'records';

		if (!sectionId || !subjectId || !year || !month) {
			return json({ error: 'Missing required parameters' }, { status: 400 });
		}

		let data: unknown;

		switch (action) {
			case 'records': {
				// Get attendance records grouped by student
				const startDate = `${year}-${month}-01`;
				const endDate = `${year}-${month}-31`;
				
				const [records] = await pool.query<RowDataPacket[]>(`
					SELECT 
						a.StudentID,
						a.Date,
						a.Status,
						a.RecordedAt
					FROM attendance a
					WHERE a.SectionID = ? 
					  AND a.SubjectID = ? 
					  AND a.Date BETWEEN ? AND ?
					ORDER BY a.StudentID, a.Date
				`, [sectionId, subjectId, startDate, endDate]);

				// Group by student
				const groupedData: Record<string, { attendance: Record<string, { status: string; recordedAt: string }> }> = {};
				records.forEach((record) => {
					const studentId = record.StudentID.toString();
					if (!groupedData[studentId]) {
						groupedData[studentId] = { attendance: {} };
					}
					const dateStr = new Date(record.Date).toISOString().split('T')[0];
					groupedData[studentId].attendance[dateStr] = {
						status: record.Status.toLowerCase(),
						recordedAt: record.RecordedAt
					};
				});
				data = groupedData;
				break;
			}

			case 'students': {
				// Get enrolled students for this section/subject
				const [students] = await pool.query<RowDataPacket[]>(`
					SELECT s.StudentID, s.FirstName, s.LastName
					FROM students s
					WHERE s.SectionID = ? AND s.StatusID = 1
					ORDER BY s.LastName, s.FirstName
				`, [sectionId]);
				data = students;
				break;
			}

			case 'statistics': {
				// Get attendance statistics
				const startDate = `${year}-${month}-01`;
				const endDate = `${year}-${month}-31`;

				const [stats] = await pool.query<RowDataPacket[]>(`
					SELECT 
						COUNT(CASE WHEN Status = 'Present' OR Status = 'Late' THEN 1 END) as present_count,
						COUNT(CASE WHEN Status = 'Absent' THEN 1 END) as absent_count,
						COUNT(*) as total_records
					FROM attendance
					WHERE SectionID = ? AND SubjectID = ? AND Date BETWEEN ? AND ?
				`, [sectionId, subjectId, startDate, endDate]);

				const totalRecords = stats[0]?.total_records || 0;
				const presentCount = stats[0]?.present_count || 0;
				data = {
					present_count: presentCount,
					absent_count: stats[0]?.absent_count || 0,
					total_records: totalRecords,
					attendance_percentage: totalRecords > 0 ? Math.round((presentCount / totalRecords) * 100) : 0
				};
				break;
			}

			case 'exists': {
				// Check if records exist for this month
				const startDate = `${year}-${month}-01`;
				const endDate = `${year}-${month}-31`;

				const [result] = await pool.query<RowDataPacket[]>(`
					SELECT COUNT(*) as count 
					FROM tblattendance 
					WHERE SectionID = ? AND SubjectID = ? AND Date BETWEEN ? AND ?
				`, [sectionId, subjectId, startDate, endDate]);

				data = { exists: (result[0]?.count || 0) > 0 };
				break;
			}

			default:
				return json({ error: 'Invalid action' }, { status: 400 });
		}

		return json({
			success: true,
			data,
			metadata: { sectionId, subjectId, year, month, action }
		});
	} catch (error) {
		console.error('Attendance GET error:', error);
		return json({ error: 'Failed to fetch attendance data' }, { status: 500 });
	}
};

/**
 * POST - Update or generate attendance records
 */
export const POST: RequestHandler = async ({ request, cookies }) => {
	const sessionCookie = cookies.get('session');
	if (!sessionCookie) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}

	let session;
	try {
		session = JSON.parse(Buffer.from(sessionCookie, 'base64').toString());
	} catch {
		return json({ error: 'Invalid session' }, { status: 401 });
	}

	if (!['Admin', 'Teacher'].includes(session.role)) {
		return json({ error: 'Unauthorized' }, { status: 403 });
	}

	try {
		const body = await request.json();
		const { action, ...data } = body;

		if (!action) {
			return json({ error: 'Action is required' }, { status: 400 });
		}

		let result: unknown;

		switch (action) {
			case 'update': {
				const { studentId, subjectId, sectionId, date, status } = data;

				if (!studentId || !subjectId || !sectionId || !date || !status) {
					return json({ error: 'Missing required fields for update' }, { status: 400 });
				}

				// Check if record exists
				const [existing] = await pool.query<RowDataPacket[]>(
					'SELECT AttendanceID FROM attendance WHERE StudentID = ? AND SubjectID = ? AND SectionID = ? AND Date = ?',
					[studentId, subjectId, sectionId, date]
				);

				if (existing.length > 0) {
					// Update existing record
					await pool.query(
						'UPDATE attendance SET Status = ?, RecordedBy = ?, RecordedAt = NOW() WHERE AttendanceID = ?',
						[status, session.userId, existing[0].AttendanceID]
					);
				} else {
					// Insert new record
					await pool.query(
						'INSERT INTO attendance (StudentID, SubjectID, SectionID, Date, Status, RecordedBy, RecordedAt) VALUES (?, ?, ?, ?, ?, ?, NOW())',
						[studentId, subjectId, sectionId, date, status, session.userId]
					);
				}

				result = { updated: true };
				break;
			}

			case 'bulkUpdate': {
				const { updates } = data;

				if (!Array.isArray(updates) || updates.length === 0) {
					return json({ error: 'Updates array is required' }, { status: 400 });
				}

				for (const update of updates) {
					const { studentId, subjectId, sectionId, date, status } = update;

					const [existing] = await pool.query<RowDataPacket[]>(
						'SELECT AttendanceID FROM attendance WHERE StudentID = ? AND SubjectID = ? AND SectionID = ? AND Date = ?',
						[studentId, subjectId, sectionId, date]
					);

					if (existing.length > 0) {
						await pool.query(
							'UPDATE attendance SET Status = ?, RecordedBy = ?, RecordedAt = NOW() WHERE AttendanceID = ?',
							[status, session.userId, existing[0].AttendanceID]
						);
					} else {
						await pool.query(
							'INSERT INTO attendance (StudentID, SubjectID, SectionID, Date, Status, RecordedBy, RecordedAt) VALUES (?, ?, ?, ?, ?, ?, NOW())',
							[studentId, subjectId, sectionId, date, status, session.userId]
						);
					}
				}

				result = { updated: updates.length };
				break;
			}

			case 'generate': {
				const { sectionId, subjectId, year, month } = data;

				if (!sectionId || !subjectId || !year || !month) {
					return json({ error: 'Missing required fields for generation' }, { status: 400 });
				}

				// Get students in section
				const [students] = await pool.query<RowDataPacket[]>(
					'SELECT StudentID FROM students WHERE SectionID = ? AND StatusID = 1',
					[sectionId]
				);

				// Generate dates for the month (weekdays only)
				const dates: string[] = [];
				const daysInMonth = new Date(parseInt(year), parseInt(month), 0).getDate();
				
				for (let day = 1; day <= daysInMonth; day++) {
					const date = new Date(parseInt(year), parseInt(month) - 1, day);
					const dayOfWeek = date.getDay();
					// Skip weekends (0 = Sunday, 6 = Saturday)
					if (dayOfWeek !== 0 && dayOfWeek !== 6) {
						dates.push(date.toISOString().split('T')[0]);
					}
				}

				// Generate records for each student/date combination
				let generated = 0;
				for (const student of students) {
					for (const date of dates) {
						// Check if record already exists
						const [existing] = await pool.query<RowDataPacket[]>(
							'SELECT AttendanceID FROM attendance WHERE StudentID = ? AND SubjectID = ? AND SectionID = ? AND Date = ?',
							[student.StudentID, subjectId, sectionId, date]
						);

						if (existing.length === 0) {
							await pool.query(
								'INSERT INTO attendance (StudentID, SubjectID, SectionID, Date, Status, RecordedBy, RecordedAt) VALUES (?, ?, ?, ?, ?, ?, NOW())',
								[student.StudentID, subjectId, sectionId, date, 'Absent', session.userId]
							);
							generated++;
						}
					}
				}

				result = { generated };
				break;
			}

			default:
				return json({ error: 'Invalid action' }, { status: 400 });
		}

		return json({ success: true, result, message: 'Attendance updated successfully' });
	} catch (error) {
		console.error('Attendance POST error:', error);
		return json({ error: 'Failed to update attendance' }, { status: 500 });
	}
};
