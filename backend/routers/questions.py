"""
Questions API endpoints
"""
import json
from typing import Optional, List
from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel

from database import get_connection
from routers.templates import generate_template_with_metadata

router = APIRouter()

class TestCase(BaseModel):
    id: int
    input: str
    output: str

class Company(BaseModel):
    name: str
    logo: Optional[str] = None
    website: Optional[str] = None
    description: Optional[str] = None

class TemplateParam(BaseModel):
    name: str
    type: str
    example: Optional[str] = None

class CodeTemplate(BaseModel):
    template: str
    function_name: str
    parameters: List[TemplateParam]
    return_type: str
    language: str

class Question(BaseModel):
    id: str
    number: int
    title: str
    level: str
    category: Optional[str] = None
    purpose: Optional[str] = None
    description: Optional[str] = None
    companies: List[Company] = []
    cp_enabled: bool = False
    test_cases: List[TestCase] = []
    code_template: Optional[CodeTemplate] = None

class CategoryInfo(BaseModel):
    name: str
    desc: Optional[str] = None

class QuestionListItem(BaseModel):
    id: str
    number: int
    title: str
    level: str
    category: Optional[CategoryInfo] = None
    solved: bool = False

class QuestionListResponse(BaseModel):
    questions: List[QuestionListItem]
    total: int

@router.get("/", response_model=QuestionListResponse)
async def list_questions(
    level: Optional[str] = Query(None, description="Filter by level (Easy, Medium, Hard)"),
    category: Optional[str] = Query(None, description="Filter by category"),
    search: Optional[str] = Query(None, description="Search in title"),
    limit: int = Query(50, ge=1, le=500),
    offset: int = Query(0, ge=0)
):
    """List all questions with optional filters"""
    conn = get_connection()
    cur = conn.cursor()
    
    # Base query for filtering
    base_where = " WHERE 1=1"
    params = []
    
    if level:
        base_where += " AND LOWER(q.level) = LOWER(?)"
        params.append(level)
    
    if category:
        base_where += " AND q.category LIKE ?"
        params.append(f"%{category}%")
    
    if search:
        base_where += " AND q.title LIKE ?"
        params.append(f"%{search}%")
    
    # Get total count
    count_query = f"SELECT COUNT(*) as total FROM questions q {base_where}"
    cur.execute(count_query, params)
    total = cur.fetchone()["total"]
    
    # Get paginated results
    query = f"""
        SELECT q.id, q.number, q.title, q.level, q.category,
               CASE WHEN s.passed = 1 THEN 1 ELSE 0 END as solved
        FROM questions q
        LEFT JOIN solutions s ON q.id = s.question_id
        {base_where}
        ORDER BY q.number ASC LIMIT ? OFFSET ?
    """
    params.extend([limit, offset])
    
    cur.execute(query, params)
    rows = cur.fetchall()
    conn.close()
    
    questions = []
    for row in rows:
        cat_info = None
        cat = row["category"]
        if cat:
            try:
                # Parse JSON category string
                if cat.startswith("{"):
                    cat_data = json.loads(cat.replace("'", '"'))
                    cat_info = CategoryInfo(
                        name=cat_data.get("name", "Unknown"),
                        desc=cat_data.get("desc")
                    )
                else:
                    cat_info = CategoryInfo(name=cat)
            except:
                cat_info = CategoryInfo(name=str(cat))
        
        questions.append(QuestionListItem(
            id=row["id"],
            number=row["number"],
            title=row["title"],
            level=row["level"],
            category=cat_info,
            solved=bool(row["solved"])
        ))
    
    return QuestionListResponse(questions=questions, total=total)

@router.get("/stats")
async def get_stats():
    """Get question statistics"""
    conn = get_connection()
    cur = conn.cursor()
    
    # Total questions
    cur.execute("SELECT COUNT(*) as total FROM questions")
    total = cur.fetchone()["total"]
    
    # By level
    cur.execute("""
        SELECT level, COUNT(*) as count 
        FROM questions 
        GROUP BY level
    """)
    by_level = {row["level"]: row["count"] for row in cur.fetchall()}
    
    # Solved
    cur.execute("SELECT COUNT(*) as solved FROM solutions WHERE passed = 1")
    solved = cur.fetchone()["solved"]
    
    conn.close()
    
    return {
        "total": total,
        "solved": solved,
        "by_level": by_level,
        "progress_percent": round((solved / total * 100), 1) if total > 0 else 0
    }

@router.get("/{question_id}", response_model=Question)
async def get_question(question_id: str, lang: str = "python"):
    """Get a single question with test cases"""
    conn = get_connection()
    cur = conn.cursor()
    
    cur.execute("SELECT * FROM questions WHERE id = ?", (question_id,))
    row = cur.fetchone()
    
    if not row:
        conn.close()
        raise HTTPException(status_code=404, detail="Question not found")
    
    # Get test cases
    cur.execute(
        "SELECT id, input, output FROM test_cases WHERE question_id = ?",
        (question_id,)
    )
    test_cases = [
        TestCase(id=tc["id"], input=tc["input"] or "", output=tc["output"] or "")
        for tc in cur.fetchall()
    ]
    
    conn.close()
    
    # Parse JSON fields
    companies = []
    if row["companies"]:
        try:
            raw_companies = json.loads(row["companies"])
            for c in raw_companies:
                if isinstance(c, dict):
                    # Full company object
                    companies.append(Company(
                        name=c.get("name", ""),
                        logo=c.get("logo"),
                        website=c.get("website"),
                        description=c.get("description")
                    ))
                elif isinstance(c, str):
                    # Just a company name string
                    companies.append(Company(name=c))
        except:
            pass
    
    # Generate code template from test cases
    code_template = None
    if test_cases:
        try:
            template_data = generate_template_with_metadata(
                title=row["title"],
                test_cases=[{"input": tc.input, "output": tc.output} for tc in test_cases],
                level=row["level"],
                language=lang
            )
            code_template = CodeTemplate(
                template=template_data["template"],
                function_name=template_data["function_name"],
                parameters=[
                    TemplateParam(
                        name=p["name"],
                        type=p["type"],
                        example=json.dumps(p["example"]) if isinstance(p["example"], (list, dict)) else str(p["example"])
                    )
                    for p in template_data["parameters"]
                ],
                return_type=template_data["return_type"],
                language=template_data["language"]
            )
        except Exception as e:
            print(f"Failed to generate template: {e}")
    
    return Question(
        id=row["id"],
        number=row["number"],
        title=row["title"],
        level=row["level"],
        category=row["category"],
        purpose=row["purpose"],
        description=row["description"],
        companies=companies,
        cp_enabled=bool(row["cp_enabled"]),
        test_cases=test_cases,
        code_template=code_template
    )
