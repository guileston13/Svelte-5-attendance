/**
 * Database Service
 * 
 * Handles MariaDB/MySQL connection pooling and query execution.
 * Provides type-safe database operations with parameterized queries
 * to prevent SQL injection.
 */

import mysql, { type Pool, type PoolConnection, type ResultSetHeader, type RowDataPacket } from 'mysql2/promise';

// ============================================================================
// CONFIGURATION
// ============================================================================

/**
 * Database connection configuration
 * Uses environment variables with sensible defaults for development
 */
interface DatabaseConfig {
	host: string;
	user: string;
	password: string;
	port: number;
	database: string;
	waitForConnections: boolean;
	connectionLimit: number;
	queueLimit: number;
}

const dbConfig: DatabaseConfig = {
	host: process.env.DB_HOST || 'localhost',
	user: process.env.DB_USER || 'root',
	password: process.env.DB_PASSWORD || '1234',
	port: parseInt(process.env.DB_PORT || '3306', 10),
	database: process.env.DB_NAME || 'school_management',
	waitForConnections: true,
	connectionLimit: 10,
	queueLimit: 0
};

// Create connection pool - single instance for the entire application
// Exported for direct access when needed by legacy code or face-api handler
export const pool: Pool = mysql.createPool(dbConfig);

// ============================================================================
// QUERY TYPES
// ============================================================================

/**
 * Query parameters - can be primitives or arrays of primitives
 */
type QueryParam = string | number | boolean | null | undefined | Date;
type QueryParams = QueryParam[];

/**
 * Transaction query with parameters
 */
interface TransactionQuery {
	query: string;
	params?: QueryParams;
}

// ============================================================================
// QUERY EXECUTION
// ============================================================================

/**
 * Execute a parameterized SQL query
 * 
 * Uses prepared statements to prevent SQL injection.
 * Returns typed results based on the query type.
 * 
 * @param query - SQL query string with ? placeholders
 * @param params - Array of parameter values
 * @returns Query results (rows for SELECT, ResultSetHeader for INSERT/UPDATE/DELETE)
 * 
 * @example
 * // SELECT query
 * const users = await executeQuery<User[]>('SELECT * FROM users WHERE role = ?', ['Admin']);
 * 
 * // INSERT query
 * const result = await executeQuery<ResultSetHeader>('INSERT INTO users (email) VALUES (?)', ['test@example.com']);
 * console.log(result.insertId);
 */
export async function executeQuery<T = RowDataPacket[]>(
	query: string,
	params: QueryParams = []
): Promise<T> {
	try {
		const [results] = await pool.execute(query, params);
		return results as T;
	} catch (error) {
		console.error('Database query error:', error);
		throw error;
	}
}

/**
 * Execute multiple queries within a single transaction
 * 
 * All queries succeed together or fail together (atomic operation).
 * Automatically handles commit/rollback and connection release.
 * 
 * @param queries - Array of query objects with SQL and parameters
 * @returns Array of results for each query
 * 
 * @example
 * const results = await executeTransaction([
 *   { query: 'INSERT INTO users (email) VALUES (?)', params: ['user@example.com'] },
 *   { query: 'INSERT INTO students (user_id) VALUES (?)', params: [1] }
 * ]);
 */
export async function executeTransaction(
	queries: TransactionQuery[]
): Promise<Array<RowDataPacket[] | ResultSetHeader>> {
	const connection: PoolConnection = await pool.getConnection();
	
	try {
		await connection.beginTransaction();
		
		const results: Array<RowDataPacket[] | ResultSetHeader> = [];
		
		for (const { query, params = [] } of queries) {
			const [result] = await connection.execute(query, params);
			results.push(result as RowDataPacket[] | ResultSetHeader);
		}
		
		await connection.commit();
		return results;
		
	} catch (error) {
		await connection.rollback();
		console.error('Transaction error:', error);
		throw error;
		
	} finally {
		connection.release();
	}
}

/**
 * Close the database connection pool
 * 
 * Call this when shutting down the application gracefully.
 * After calling this, no more queries can be executed.
 */
export async function closePool(): Promise<void> {
	await pool.end();
}

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

/**
 * Check if the database connection is healthy
 * 
 * Useful for health check endpoints.
 * 
 * @returns true if connection is successful, false otherwise
 */
export async function checkConnection(): Promise<boolean> {
	try {
		await pool.execute('SELECT 1');
		return true;
	} catch {
		return false;
	}
}

/**
 * Get the current pool statistics
 * 
 * Useful for monitoring connection usage.
 */
export function getPoolStats(): { 
	totalConnections: number; 
	idleConnections: number;
	waitingRequests: number;
} {
	const poolInfo = pool.pool;
	return {
		totalConnections: poolInfo._allConnections?.length ?? 0,
		idleConnections: poolInfo._freeConnections?.length ?? 0,
		waitingRequests: poolInfo._connectionQueue?.length ?? 0
	};
}
