import requests
import sqlite3
import json

API_URL = "https://www.linuxsocials.com/api/question"
DB_NAME = "questions.db"


def create_db():
    conn = sqlite3.connect(DB_NAME)
    cur = conn.cursor()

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

    cur.execute("""
    CREATE TABLE IF NOT EXISTS test_cases (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        question_id TEXT,
        input TEXT,
        output TEXT,
        FOREIGN KEY(question_id) REFERENCES questions(id)
    )
    """)

    conn.commit()
    conn.close()


def fetch_questions():
    res = requests.get(API_URL)
    res.raise_for_status()
    return res.json()["data"]

def store_questions(questions):
    conn = sqlite3.connect(DB_NAME)
    cur = conn.cursor()

    for q in questions:
        cur.execute("""
        INSERT OR REPLACE INTO questions
        (id, number, title, level, category, purpose, description, companies, cp_enabled)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            q["id"],
            q["number"],
            q["title"],
            q["level"],
            json.dumps(q.get("category")) if isinstance(q.get("category"), dict) else q.get("category"),
            json.dumps(q.get("purpose")) if isinstance(q.get("purpose"), dict) else q.get("purpose"),
            q.get("desc"),
            json.dumps(q.get("companies", [])),
            q.get("cpEnabled", False)
        ))

        for tc in q.get("testCases", []):
            cur.execute("""
            INSERT INTO test_cases (question_id, input, output)
            VALUES (?, ?, ?)
            """, (
                q["id"],
                tc.get("input"),
                tc.get("output")
            ))

    conn.commit()
    conn.close()

if __name__ == "__main__":
    print("Creating database...")
    create_db()

    print("Fetching questions...")
    questions = fetch_questions()
    print(f"Fetched {len(questions)} questions")

    print("Storing in database...")
    store_questions(questions)

    print("Done ✅")

