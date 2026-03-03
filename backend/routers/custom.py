"""
Custom Series & Questions API endpoints
Allows users to create their own problem series and add custom questions
"""
import json
from typing import Optional, List
from datetime import datetime
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from database import get_connection

router = APIRouter()


# ============ Models ============

class SeriesCreate(BaseModel):
    name: str
    description: Optional[str] = None

class SeriesUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None

class SeriesResponse(BaseModel):
    id: int
    name: str
    description: Optional[str] = None
    question_count: int = 0
    created_at: str
    updated_at: str

class CustomTestCase(BaseModel):
    input: str = ""
    output: str = ""

class CustomQuestionCreate(BaseModel):
    series_id: int
    title: str
    description: Optional[str] = None
    level: str = "Medium"
    language: str = "python"
    code_template: Optional[str] = None
    test_cases: List[CustomTestCase] = []

class CustomQuestionUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    level: Optional[str] = None
    language: Optional[str] = None
    code_template: Optional[str] = None
    test_cases: Optional[List[CustomTestCase]] = None

class CustomTestCaseResponse(BaseModel):
    id: int
    input: str
    output: str

class CustomQuestionResponse(BaseModel):
    id: int
    series_id: int
    title: str
    description: Optional[str] = None
    level: str
    language: str
    code_template: Optional[str] = None
    test_cases: List[CustomTestCaseResponse] = []
    created_at: str
    updated_at: str


# ============ Series Endpoints ============

@router.get("/series", response_model=List[SeriesResponse])
async def list_series():
    """List all custom series with question counts"""
    conn = get_connection()
    cur = conn.cursor()
    
    cur.execute("""
        SELECT cs.*, COUNT(cq.id) as question_count
        FROM custom_series cs
        LEFT JOIN custom_questions cq ON cs.id = cq.series_id
        GROUP BY cs.id
        ORDER BY cs.created_at DESC
    """)
    rows = cur.fetchall()
    conn.close()
    
    return [
        SeriesResponse(
            id=row["id"],
            name=row["name"],
            description=row["description"],
            question_count=row["question_count"],
            created_at=row["created_at"],
            updated_at=row["updated_at"]
        )
        for row in rows
    ]

@router.post("/series", response_model=SeriesResponse)
async def create_series(data: SeriesCreate):
    """Create a new custom series"""
    conn = get_connection()
    cur = conn.cursor()
    now = datetime.now().isoformat()
    
    try:
        cur.execute(
            "INSERT INTO custom_series (name, description, created_at, updated_at) VALUES (?, ?, ?, ?)",
            (data.name, data.description, now, now)
        )
        conn.commit()
        series_id = cur.lastrowid
    except Exception as e:
        conn.close()
        raise HTTPException(status_code=400, detail=f"Series name already exists: {e}")
    
    cur.execute("SELECT * FROM custom_series WHERE id = ?", (series_id,))
    row = cur.fetchone()
    conn.close()
    
    return SeriesResponse(
        id=row["id"],
        name=row["name"],
        description=row["description"],
        question_count=0,
        created_at=row["created_at"],
        updated_at=row["updated_at"]
    )

@router.put("/series/{series_id}", response_model=SeriesResponse)
async def update_series(series_id: int, data: SeriesUpdate):
    """Update a custom series"""
    conn = get_connection()
    cur = conn.cursor()
    
    cur.execute("SELECT * FROM custom_series WHERE id = ?", (series_id,))
    existing = cur.fetchone()
    if not existing:
        conn.close()
        raise HTTPException(status_code=404, detail="Series not found")
    
    now = datetime.now().isoformat()
    name = data.name if data.name else existing["name"]
    description = data.description if data.description is not None else existing["description"]
    
    cur.execute(
        "UPDATE custom_series SET name = ?, description = ?, updated_at = ? WHERE id = ?",
        (name, description, now, series_id)
    )
    conn.commit()
    
    cur.execute("""
        SELECT cs.*, COUNT(cq.id) as question_count
        FROM custom_series cs
        LEFT JOIN custom_questions cq ON cs.id = cq.series_id
        WHERE cs.id = ?
        GROUP BY cs.id
    """, (series_id,))
    row = cur.fetchone()
    conn.close()
    
    return SeriesResponse(
        id=row["id"],
        name=row["name"],
        description=row["description"],
        question_count=row["question_count"],
        created_at=row["created_at"],
        updated_at=row["updated_at"]
    )

@router.delete("/series/{series_id}")
async def delete_series(series_id: int):
    """Delete a custom series and all its questions"""
    conn = get_connection()
    cur = conn.cursor()
    
    # Delete test cases for all questions in this series
    cur.execute("""
        DELETE FROM custom_test_cases WHERE question_id IN (
            SELECT id FROM custom_questions WHERE series_id = ?
        )
    """, (series_id,))
    
    # Delete questions
    cur.execute("DELETE FROM custom_questions WHERE series_id = ?", (series_id,))
    
    # Delete series
    cur.execute("DELETE FROM custom_series WHERE id = ?", (series_id,))
    
    conn.commit()
    conn.close()
    
    return {"message": "Series deleted successfully"}


# ============ Question Endpoints ============

@router.get("/questions/{series_id}", response_model=List[CustomQuestionResponse])
async def list_questions(series_id: int):
    """List all questions in a custom series"""
    conn = get_connection()
    cur = conn.cursor()
    
    cur.execute(
        "SELECT * FROM custom_questions WHERE series_id = ? ORDER BY created_at ASC",
        (series_id,)
    )
    questions = cur.fetchall()
    
    result = []
    for q in questions:
        cur.execute("SELECT * FROM custom_test_cases WHERE question_id = ?", (q["id"],))
        tcs = cur.fetchall()
        
        result.append(CustomQuestionResponse(
            id=q["id"],
            series_id=q["series_id"],
            title=q["title"],
            description=q["description"],
            level=q["level"],
            language=q["language"],
            code_template=q["code_template"],
            test_cases=[
                CustomTestCaseResponse(id=tc["id"], input=tc["input"] or "", output=tc["output"] or "")
                for tc in tcs
            ],
            created_at=q["created_at"],
            updated_at=q["updated_at"]
        ))
    
    conn.close()
    return result

@router.get("/question/{question_id}", response_model=CustomQuestionResponse)
async def get_question(question_id: int):
    """Get a single custom question"""
    conn = get_connection()
    cur = conn.cursor()
    
    cur.execute("SELECT * FROM custom_questions WHERE id = ?", (question_id,))
    q = cur.fetchone()
    
    if not q:
        conn.close()
        raise HTTPException(status_code=404, detail="Question not found")
    
    cur.execute("SELECT * FROM custom_test_cases WHERE question_id = ?", (question_id,))
    tcs = cur.fetchall()
    conn.close()
    
    return CustomQuestionResponse(
        id=q["id"],
        series_id=q["series_id"],
        title=q["title"],
        description=q["description"],
        level=q["level"],
        language=q["language"],
        code_template=q["code_template"],
        test_cases=[
            CustomTestCaseResponse(id=tc["id"], input=tc["input"] or "", output=tc["output"] or "")
            for tc in tcs
        ],
        created_at=q["created_at"],
        updated_at=q["updated_at"]
    )

@router.post("/questions", response_model=CustomQuestionResponse)
async def create_question(data: CustomQuestionCreate):
    """Create a new custom question"""
    conn = get_connection()
    cur = conn.cursor()
    
    # Verify series exists
    cur.execute("SELECT id FROM custom_series WHERE id = ?", (data.series_id,))
    if not cur.fetchone():
        conn.close()
        raise HTTPException(status_code=404, detail="Series not found")
    
    now = datetime.now().isoformat()
    
    cur.execute("""
        INSERT INTO custom_questions (series_id, title, description, level, language, code_template, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    """, (data.series_id, data.title, data.description, data.level, data.language, data.code_template, now, now))
    
    question_id = cur.lastrowid
    
    # Insert test cases
    for tc in data.test_cases:
        cur.execute(
            "INSERT INTO custom_test_cases (question_id, input, output) VALUES (?, ?, ?)",
            (question_id, tc.input, tc.output)
        )
    
    conn.commit()
    
    # Fetch and return
    cur.execute("SELECT * FROM custom_questions WHERE id = ?", (question_id,))
    q = cur.fetchone()
    cur.execute("SELECT * FROM custom_test_cases WHERE question_id = ?", (question_id,))
    tcs = cur.fetchall()
    conn.close()
    
    return CustomQuestionResponse(
        id=q["id"],
        series_id=q["series_id"],
        title=q["title"],
        description=q["description"],
        level=q["level"],
        language=q["language"],
        code_template=q["code_template"],
        test_cases=[
            CustomTestCaseResponse(id=tc["id"], input=tc["input"] or "", output=tc["output"] or "")
            for tc in tcs
        ],
        created_at=q["created_at"],
        updated_at=q["updated_at"]
    )

@router.put("/question/{question_id}", response_model=CustomQuestionResponse)
async def update_question(question_id: int, data: CustomQuestionUpdate):
    """Update a custom question"""
    conn = get_connection()
    cur = conn.cursor()
    
    cur.execute("SELECT * FROM custom_questions WHERE id = ?", (question_id,))
    existing = cur.fetchone()
    if not existing:
        conn.close()
        raise HTTPException(status_code=404, detail="Question not found")
    
    now = datetime.now().isoformat()
    
    cur.execute("""
        UPDATE custom_questions SET
            title = ?, description = ?, level = ?, language = ?,
            code_template = ?, updated_at = ?
        WHERE id = ?
    """, (
        data.title or existing["title"],
        data.description if data.description is not None else existing["description"],
        data.level or existing["level"],
        data.language or existing["language"],
        data.code_template if data.code_template is not None else existing["code_template"],
        now,
        question_id
    ))
    
    # Update test cases if provided
    if data.test_cases is not None:
        cur.execute("DELETE FROM custom_test_cases WHERE question_id = ?", (question_id,))
        for tc in data.test_cases:
            cur.execute(
                "INSERT INTO custom_test_cases (question_id, input, output) VALUES (?, ?, ?)",
                (question_id, tc.input, tc.output)
            )
    
    conn.commit()
    
    cur.execute("SELECT * FROM custom_questions WHERE id = ?", (question_id,))
    q = cur.fetchone()
    cur.execute("SELECT * FROM custom_test_cases WHERE question_id = ?", (question_id,))
    tcs = cur.fetchall()
    conn.close()
    
    return CustomQuestionResponse(
        id=q["id"],
        series_id=q["series_id"],
        title=q["title"],
        description=q["description"],
        level=q["level"],
        language=q["language"],
        code_template=q["code_template"],
        test_cases=[
            CustomTestCaseResponse(id=tc["id"], input=tc["input"] or "", output=tc["output"] or "")
            for tc in tcs
        ],
        created_at=q["created_at"],
        updated_at=q["updated_at"]
    )

@router.delete("/question/{question_id}")
async def delete_question(question_id: int):
    """Delete a custom question"""
    conn = get_connection()
    cur = conn.cursor()
    
    cur.execute("DELETE FROM custom_test_cases WHERE question_id = ?", (question_id,))
    cur.execute("DELETE FROM custom_questions WHERE id = ?", (question_id,))
    
    conn.commit()
    conn.close()
    
    return {"message": "Question deleted successfully"}
