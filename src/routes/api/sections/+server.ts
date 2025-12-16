/**
 * Sections API Endpoint
 * 
 * Handles CRUD operations for sections management.
 * Includes subject assignment and student enrollment capabilities.
 */

import { json, type RequestHandler } from '@sveltejs/kit';
import { pool } from '$lib/server/database';
import type { RowDataPacket, ResultSetHeader } from 'mysql2';

/**
 * GET - Retrieve all sections or a specific section
 */
export const GET: RequestHandler = async ({ url, cookies }) => {
	// Verify authentication
	const sessionCookie = cookies.get('session');
	if (!sessionCookie) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}

	try {
		const sectionId = url.searchParams.get('id');
		
		if (sectionId) {
			// Get specific section with details
			const [sections] = await pool.query<RowDataPacket[]>(
				`SELECT s.*, st.StatusName 
				 FROM sections s 
				 LEFT JOIN status st ON s.StatusID = st.StatusID 
				 WHERE s.SectionID = ?`,
				[sectionId]
			);
			
			if (sections.length === 0) {
				return json({ error: 'Section not found' }, { status: 404 });
			}

			// Get section subjects
			const [subjects] = await pool.query<RowDataPacket[]>(
				`SELECT ss.*, sub.SubjectName, sub.SubjectCode,
				        CONCAT(t.FirstName, ' ', t.LastName) as TeacherName,
				        CONCAT(TIME_FORMAT(ss.TimeStart, '%h:%i %p'), ' - ', TIME_FORMAT(ss.TimeEnd, '%h:%i %p'), ' ', ss.Day) as Schedule
				 FROM section_subjects ss
				 LEFT JOIN subjects sub ON ss.SubjectID = sub.SubjectID
				 LEFT JOIN teachers t ON ss.TeacherID = t.TeacherID
				 WHERE ss.SectionID = ?`,
				[sectionId]
			);

			// Get enrolled students count
			const [studentCount] = await pool.query<RowDataPacket[]>(
				`SELECT COUNT(*) as count FROM students WHERE SectionID = ?`,
				[sectionId]
			);

			return json({
				section: sections[0],
				subjects,
				studentCount: studentCount[0]?.count || 0
			});
		}

		// Get all sections
		const [sections] = await pool.query<RowDataPacket[]>(
			`SELECT s.*, st.StatusName,
			        CONCAT(t.FirstName, ' ', t.LastName) as AdviserName
			 FROM sections s 
			 LEFT JOIN status st ON s.StatusID = st.StatusID
			 LEFT JOIN teachers t ON s.Adviser = t.TeacherID
			 ORDER BY s.YearLevel, s.SectionName`
		);

		return json({ sections });
	} catch (error) {
		console.error('Error fetching sections:', error);
		// Temporary: include error detail to aid debugging in dev
		return json({ error: 'Failed to fetch sections', detail: String(error?.message || error) }, { status: 500 });
	}
};

/**
 * POST - Create a new section
 */
export const POST: RequestHandler = async ({ request, cookies }) => {
	// Verify authentication and admin role
	const sessionCookie = cookies.get('session');
	if (!sessionCookie) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}

	try {
		const session = JSON.parse(Buffer.from(sessionCookie, 'base64').toString());
		if (session.role !== 'Admin') {
			return json({ error: 'Admin access required' }, { status: 403 });
		}
	} catch {
		return json({ error: 'Invalid session' }, { status: 401 });
	}

	try {
		const { sectionName, yearLevel, adviserId, statusId } = await request.json();

		if (!sectionName || !yearLevel) {
			return json({ error: 'Section name and year level are required' }, { status: 400 });
		}

		// Check for duplicate section name in same year level
		const [existing] = await pool.query<RowDataPacket[]>(
			'SELECT SectionID FROM sections WHERE SectionName = ? AND YearLevel = ?',
			[sectionName, yearLevel]
		);

		if (existing.length > 0) {
			return json({ error: 'A section with this name already exists for this year level' }, { status: 409 });
		}

		const [result] = await pool.query<ResultSetHeader>(
			`INSERT INTO sections (SectionName, YearLevel, Adviser, StatusID) VALUES (?, ?, ?, ?)`,
			[sectionName, yearLevel, adviserId || null, statusId || 1]
		);

		return json({ 
			success: true, 
			sectionId: result.insertId,
			message: 'Section created successfully' 
		}, { status: 201 });
	} catch (error) {
		console.error('Error creating section:', error);
		return json({ error: 'Failed to create section' }, { status: 500 });
	}
};

/**
 * PUT - Update an existing section
 */
export const PUT: RequestHandler = async ({ request, cookies }) => {
	// Verify authentication and admin role
	const sessionCookie = cookies.get('session');
	if (!sessionCookie) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}

	try {
		const session = JSON.parse(Buffer.from(sessionCookie, 'base64').toString());
		if (session.role !== 'Admin') {
			return json({ error: 'Admin access required' }, { status: 403 });
		}
	} catch {
		return json({ error: 'Invalid session' }, { status: 401 });
	}

	try {
		const { sectionId, sectionName, yearLevel, adviserId, statusId } = await request.json();

		if (!sectionId) {
			return json({ error: 'Section ID is required' }, { status: 400 });
		}

		if (!sectionName || !yearLevel) {
			return json({ error: 'Section name and year level are required' }, { status: 400 });
		}

		// Check for duplicate (excluding current section)
		const [existing] = await pool.query<RowDataPacket[]>(
			'SELECT SectionID FROM sections WHERE SectionName = ? AND YearLevel = ? AND SectionID != ?',
			[sectionName, yearLevel, sectionId]
		);

		if (existing.length > 0) {
			return json({ error: 'A section with this name already exists for this year level' }, { status: 409 });
		}

		await pool.query(
			`UPDATE sections SET SectionName = ?, YearLevel = ?, Adviser = ?, StatusID = ? WHERE SectionID = ?`,
			[sectionName, yearLevel, adviserId || null, statusId || 1, sectionId]
		);

		return json({ success: true, message: 'Section updated successfully' });
	} catch (error) {
		console.error('Error updating section:', error);
		return json({ error: 'Failed to update section' }, { status: 500 });
	}
};

/**
 * DELETE - Remove a section
 */
export const DELETE: RequestHandler = async ({ request, cookies }) => {
	// Verify authentication and admin role
	const sessionCookie = cookies.get('session');
	if (!sessionCookie) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}

	try {
		const session = JSON.parse(Buffer.from(sessionCookie, 'base64').toString());
		if (session.role !== 'Admin') {
			return json({ error: 'Admin access required' }, { status: 403 });
		}
	} catch {
		return json({ error: 'Invalid session' }, { status: 401 });
	}

	try {
		const { sectionId } = await request.json();

		if (!sectionId) {
			return json({ error: 'Section ID is required' }, { status: 400 });
		}

		// Check if section has enrolled students
		const [students] = await pool.query<RowDataPacket[]>(
			'SELECT COUNT(*) as count FROM students WHERE SectionID = ?',
			[sectionId]
		);

		if (students[0]?.count > 0) {
			return json({ 
				error: 'Cannot delete section with enrolled students. Please reassign students first.' 
			}, { status: 400 });
		}

		// Delete section subjects first
		await pool.query('DELETE FROM section_subjects WHERE SectionID = ?', [sectionId]);
		
		// Then delete the section
		await pool.query('DELETE FROM sections WHERE SectionID = ?', [sectionId]);

		return json({ success: true, message: 'Section deleted successfully' });
	} catch (error) {
		console.error('Error deleting section:', error);
		return json({ error: 'Failed to delete section' }, { status: 500 });
	}
};
