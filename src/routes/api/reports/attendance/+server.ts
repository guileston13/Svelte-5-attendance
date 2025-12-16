/**
 * Reports Attendance API
 * 
 * Generates attendance report data for PDF generation.
 */

import { json, type RequestHandler } from '@sveltejs/kit';
import { pool } from '$lib/server/database';
import type { RowDataPacket } from 'mysql2';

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

	try {
		const data = await request.json();
		const { sectionId, subjectId, startDate, endDate, teacherId } = data;

		// Validate required fields
		if (!sectionId || !subjectId || !startDate || !endDate) {
			return json({ error: 'Missing required fields' }, { status: 400 });
		}

		// Validate date format
		const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
		if (!dateRegex.test(startDate) || !dateRegex.test(endDate)) {
			return json({ error: 'Invalid date format. Use YYYY-MM-DD' }, { status: 400 });
		}

		// Validate date range
		if (new Date(startDate) > new Date(endDate)) {
			return json({ error: 'Start date must be before or equal to end date' }, { status: 400 });
		}

		// Authorization check for teachers
		if (session.role === 'Teacher' && teacherId && session.teacherId !== parseInt(teacherId)) {
			return json({ error: 'You can only view reports for your own subjects' }, { status: 403 });
		}

		// Get section details
		const [sections] = await pool.query<RowDataPacket[]>(
			'SELECT SectionID, SectionName, YearLevel FROM sections WHERE SectionID = ?',
			[sectionId]
		);
		const section = sections[0] || null;

		// Get subject details
		const [subjects] = await pool.query<RowDataPacket[]>(
			'SELECT SubjectID, SubjectName, SubjectCode FROM subjects WHERE SubjectID = ?',
			[subjectId]
		);
		const subject = subjects[0] || null;

		// Get teacher details
		let teacher = null;
		if (teacherId) {
			const [teachers] = await pool.query<RowDataPacket[]>(
				'SELECT TeacherID, FirstName, LastName FROM teachers WHERE TeacherID = ?',
				[teacherId]
			);
			teacher = teachers[0] || null;
		}

		// Get students in section
		const [students] = await pool.query<RowDataPacket[]>(`
			SELECT StudentID, FirstName, LastName
			FROM students
			WHERE SectionID = ? AND StatusID = 1
			ORDER BY LastName, FirstName
		`, [sectionId]);

		// Get attendance records
		const [attendanceRecords] = await pool.query<RowDataPacket[]>(`
			SELECT StudentID, Date, Status
			FROM attendance
			WHERE SectionID = ? AND SubjectID = ? AND Date BETWEEN ? AND ?
			ORDER BY Date
		`, [sectionId, subjectId, startDate, endDate]);

		// Get unique dates
		const dateSet = new Set<string>();
		attendanceRecords.forEach((record) => {
			const dateStr = new Date(record.Date).toISOString().split('T')[0];
			dateSet.add(dateStr);
		});
		const attendanceDates = Array.from(dateSet).sort();

		// Group attendance by student
		const attendanceByStudent: Record<number, Record<string, string>> = {};
		attendanceRecords.forEach((record) => {
			const studentId = record.StudentID;
			const dateStr = new Date(record.Date).toISOString().split('T')[0];
			if (!attendanceByStudent[studentId]) {
				attendanceByStudent[studentId] = {};
			}
			attendanceByStudent[studentId][dateStr] = record.Status;
		});

		// Add attendance to students
		const studentsWithAttendance = students.map((student) => ({
			...student,
			attendance: attendanceByStudent[student.StudentID] || {}
		}));

		// Get schedule info if available
		const [schedules] = await pool.query<RowDataPacket[]>(`
			SELECT ss.Day, ss.TimeStart, ss.TimeEnd, r.RoomName
			FROM section_subjects ss
			LEFT JOIN room r ON ss.RoomID = r.RoomID
			WHERE ss.SectionID = ? AND ss.SubjectID = ?
		`, [sectionId, subjectId]);
		const schedule = schedules[0] || null;

		const reportData = {
			section,
			subject,
			teacher,
			dateRange: { start: startDate, end: endDate },
			attendanceDates,
			students: studentsWithAttendance,
			schedule: schedule?.Day || null,
			scheduleTime: schedule ? `${schedule.TimeStart} - ${schedule.TimeEnd}` : null,
			roomName: schedule?.RoomName || null
		};

		return json({ success: true, reportData });
	} catch (error) {
		console.error('Error generating attendance report:', error);
		return json({ error: 'Failed to generate report' }, { status: 500 });
	}
};
