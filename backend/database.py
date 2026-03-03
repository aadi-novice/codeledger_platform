"""
Database connection and initialization
"""
import sqlite3
import os
import sys
from pathlib import Path

def _get_base_dir():
    """Get base directory - handles both dev and PyInstaller frozen mode"""
    if getattr(sys, 'frozen', False):
        # Running as PyInstaller bundle - use the exe's directory
        return Path(sys.executable).parent
    else:
        # Running as normal Python script
        return Path(__file__).parent

DATABASE_PATH = os.getenv("DATABASE_PATH", "questions.db")

def get_db_path() -> str:
    """Get absolute path to database"""
    base_dir = _get_base_dir()
    if getattr(sys, 'frozen', False):
        # In frozen mode, db is alongside the exe
        return str(base_dir / DATABASE_PATH)
    else:
        # In dev mode, db is in parent directory
        return str(base_dir / ".." / DATABASE_PATH)

def get_connection():
    """Get database connection with row factory"""
    conn = sqlite3.connect(get_db_path())
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    """Initialize database with required tables"""
    conn = get_connection()
    cur = conn.cursor()
    
    # Ensure questions table exists (from fetch_questions.py)
    cur.execute("""
    CREATE TABLE IF NOT EXISTS questions (
        id TEXT PRIMARY KEY,
        number INTEGER,
        title TEXT,
        level TEXT,
        category TEXT,
        purpose TEXT,
        description TEXT,
        companies TEXT,
        cp_enabled BOOLEAN
    )
    """)
    
    # Ensure test_cases table exists
    cur.execute("""
    CREATE TABLE IF NOT EXISTS test_cases (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        question_id TEXT,
        input TEXT,
        output TEXT,
        FOREIGN KEY(question_id) REFERENCES questions(id)
    )
    """)
    
    # Solutions table for saving user progress
    cur.execute("""
    CREATE TABLE IF NOT EXISTS solutions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        question_id TEXT NOT NULL,
        language TEXT NOT NULL,
        code TEXT NOT NULL,
        test_result TEXT,
        passed BOOLEAN DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        synced BOOLEAN DEFAULT 0,
        github_url TEXT,
        FOREIGN KEY(question_id) REFERENCES questions(id),
        UNIQUE(question_id, language)
    )
    """)
    
    # GitHub settings table
    cur.execute("""
    CREATE TABLE IF NOT EXISTS github_settings (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        access_token TEXT,
        username TEXT,
        repo_name TEXT DEFAULT 'codeledger',
        connected_at TIMESTAMP,
        last_sync_at TIMESTAMP
    )
    """)
    
    # Sync queue for offline-first
    cur.execute("""
    CREATE TABLE IF NOT EXISTS sync_queue (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        solution_id INTEGER,
        action TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        attempts INTEGER DEFAULT 0,
        last_error TEXT,
        FOREIGN KEY(solution_id) REFERENCES solutions(id)
    )
    """)
    
    # Custom series table
    cur.execute("""
    CREATE TABLE IF NOT EXISTS custom_series (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL UNIQUE,
        description TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
    """)
    
    # Custom questions table
    cur.execute("""
    CREATE TABLE IF NOT EXISTS custom_questions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        series_id INTEGER NOT NULL,
        title TEXT NOT NULL,
        description TEXT,
        level TEXT DEFAULT 'Medium',
        code_template TEXT,
        language TEXT DEFAULT 'python',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(series_id) REFERENCES custom_series(id) ON DELETE CASCADE
    )
    """)
    
    # Custom test cases
    cur.execute("""
    CREATE TABLE IF NOT EXISTS custom_test_cases (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        question_id INTEGER NOT NULL,
        input TEXT,
        output TEXT,
        FOREIGN KEY(question_id) REFERENCES custom_questions(id) ON DELETE CASCADE
    )
    """)
    
    conn.commit()
    conn.close()
    print("[OK] Database initialized")
