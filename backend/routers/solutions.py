"""
Solutions API endpoints - Save and manage user solutions
"""
import json
from typing import Optional, List
from datetime import datetime
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from database import get_connection

router = APIRouter()

class SolutionCreate(BaseModel):
    question_id: str
    language: str
    code: str
    test_result: Optional[str] = None
    passed: bool = False

class SolutionResponse(BaseModel):
    id: int
    question_id: str
    language: str
    code: str
    test_result: Optional[str] = None
    passed: bool
    created_at: str
    updated_at: str
    synced: bool
    github_url: Optional[str] = None

class SolutionUpdate(BaseModel):
    code: Optional[str] = None
    test_result: Optional[str] = None
    passed: Optional[bool] = None

@router.post("/", response_model=SolutionResponse)
async def save_solution(solution: SolutionCreate):
    """Save or update a solution"""
    conn = get_connection()
    cur = conn.cursor()
    
    # Check if solution exists
    cur.execute(
        "SELECT id FROM solutions WHERE question_id = ? AND language = ?",
        (solution.question_id, solution.language)
    )
    existing = cur.fetchone()
    
    now = datetime.now().isoformat()
    
    if existing:
        # Update existing
        cur.execute("""
            UPDATE solutions 
            SET code = ?, test_result = ?, passed = ?, updated_at = ?, synced = 0
            WHERE id = ?
        """, (solution.code, solution.test_result, solution.passed, now, existing["id"]))
        solution_id = existing["id"]
    else:
        # Insert new
        cur.execute("""
            INSERT INTO solutions (question_id, language, code, test_result, passed, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        """, (solution.question_id, solution.language, solution.code, 
              solution.test_result, solution.passed, now, now))
        solution_id = cur.lastrowid
    
    # Add to sync queue if passed
    if solution.passed:
        cur.execute("""
            INSERT INTO sync_queue (solution_id, action)
            SELECT ?, 'push' WHERE NOT EXISTS (
                SELECT 1 FROM sync_queue WHERE solution_id = ? AND action = 'push'
            )
        """, (solution_id, solution_id))
    
    conn.commit()
    
    # Fetch and return
    cur.execute("SELECT * FROM solutions WHERE id = ?", (solution_id,))
    row = cur.fetchone()
    conn.close()
    
    return SolutionResponse(
        id=row["id"],
        question_id=row["question_id"],
        language=row["language"],
        code=row["code"],
        test_result=row["test_result"],
        passed=bool(row["passed"]),
        created_at=row["created_at"],
        updated_at=row["updated_at"],
        synced=bool(row["synced"]),
        github_url=row["github_url"]
    )

@router.get("/{question_id}")
async def get_solution(question_id: str, language: str = "python"):
    """Get solution for a question"""
    conn = get_connection()
    cur = conn.cursor()
    
    cur.execute(
        "SELECT * FROM solutions WHERE question_id = ? AND language = ?",
        (question_id, language)
    )
    row = cur.fetchone()
    conn.close()
    
    if not row:
        return None
    
    return SolutionResponse(
        id=row["id"],
        question_id=row["question_id"],
        language=row["language"],
        code=row["code"],
        test_result=row["test_result"],
        passed=bool(row["passed"]),
        created_at=row["created_at"],
        updated_at=row["updated_at"],
        synced=bool(row["synced"]),
        github_url=row["github_url"]
    )

@router.get("/")
async def list_solutions(synced: Optional[bool] = None, passed: Optional[bool] = None):
    """List all solutions with optional filters"""
    conn = get_connection()
    cur = conn.cursor()
    
    query = "SELECT * FROM solutions WHERE 1=1"
    params = []
    
    if synced is not None:
        query += " AND synced = ?"
        params.append(int(synced))
    
    if passed is not None:
        query += " AND passed = ?"
        params.append(int(passed))
    
    query += " ORDER BY updated_at DESC"
    
    cur.execute(query, params)
    rows = cur.fetchall()
    conn.close()
    
    return [
        SolutionResponse(
            id=row["id"],
            question_id=row["question_id"],
            language=row["language"],
            code=row["code"],
            test_result=row["test_result"],
            passed=bool(row["passed"]),
            created_at=row["created_at"],
            updated_at=row["updated_at"],
            synced=bool(row["synced"]),
            github_url=row["github_url"]
        )
        for row in rows
    ]

@router.get("/pending-sync")
async def get_pending_sync():
    """Get solutions pending GitHub sync"""
    conn = get_connection()
    cur = conn.cursor()
    
    cur.execute("""
        SELECT sq.*, s.question_id, s.language, s.code, q.number, q.title
        FROM sync_queue sq
        JOIN solutions s ON sq.solution_id = s.id
        JOIN questions q ON s.question_id = q.id
        WHERE sq.attempts < 3
        ORDER BY sq.created_at ASC
    """)
    rows = cur.fetchall()
    conn.close()
    
    return [dict(row) for row in rows]

@router.delete("/{solution_id}")
async def delete_solution(solution_id: int):
    """Delete a solution"""
    conn = get_connection()
    cur = conn.cursor()
    
    cur.execute("DELETE FROM sync_queue WHERE solution_id = ?", (solution_id,))
    cur.execute("DELETE FROM solutions WHERE id = ?", (solution_id,))
    
    conn.commit()
    conn.close()
    
    return {"message": "Solution deleted"}
