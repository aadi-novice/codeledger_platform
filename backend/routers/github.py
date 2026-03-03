"""
GitHub OAuth and Sync API
Device Flow authentication + Repository sync
"""
import os
import time
import httpx
from typing import Optional
from datetime import datetime
from fastapi import APIRouter, HTTPException, BackgroundTasks
from pydantic import BaseModel
from dotenv import load_dotenv

from database import get_connection

# Load .env file to ensure environment variables are available
load_dotenv()

router = APIRouter()

GITHUB_CLIENT_ID = os.getenv("GITHUB_CLIENT_ID", "")
GITHUB_CLIENT_SECRET = os.getenv("GITHUB_CLIENT_SECRET", "")
GITHUB_API = "https://api.github.com"
GITHUB_OAUTH = "https://github.com/login"

class DeviceCodeResponse(BaseModel):
    device_code: str
    user_code: str
    verification_uri: str
    expires_in: int
    interval: int

class GitHubStatus(BaseModel):
    connected: bool
    username: Optional[str] = None
    repo_name: Optional[str] = None
    repo_url: Optional[str] = None
    connected_at: Optional[str] = None
    last_sync_at: Optional[str] = None
    pending_syncs: int = 0

class SyncResult(BaseModel):
    success: bool
    synced_count: int
    failed_count: int
    errors: list[str] = []

# Store device codes temporarily (in production, use Redis or similar)
pending_device_codes = {}

@router.get("/status", response_model=GitHubStatus)
async def get_github_status():
    """Get GitHub connection status"""
    conn = get_connection()
    cur = conn.cursor()
    
    cur.execute("SELECT * FROM github_settings WHERE id = 1")
    settings = cur.fetchone()
    
    cur.execute("SELECT COUNT(*) as count FROM sync_queue WHERE attempts < 3")
    pending = cur.fetchone()["count"]
    
    conn.close()
    
    if not settings or not settings["access_token"]:
        return GitHubStatus(connected=False, pending_syncs=pending)
    
    return GitHubStatus(
        connected=True,
        username=settings["username"],
        repo_name=settings["repo_name"],
        repo_url=f"https://github.com/{settings['username']}/{settings['repo_name']}",
        connected_at=settings["connected_at"],
        last_sync_at=settings["last_sync_at"],
        pending_syncs=pending
    )

@router.post("/device-code", response_model=DeviceCodeResponse)
async def start_device_flow():
    """Start GitHub OAuth device flow"""
    if not GITHUB_CLIENT_ID:
        raise HTTPException(
            status_code=500, 
            detail="GitHub OAuth not configured. Set GITHUB_CLIENT_ID in .env"
        )
    
    async with httpx.AsyncClient() as client:
        response = await client.post(
            f"{GITHUB_OAUTH}/device/code",
            data={
                "client_id": GITHUB_CLIENT_ID,
                "scope": "repo"
            },
            headers={"Accept": "application/json"}
        )
        
        if response.status_code != 200:
            raise HTTPException(status_code=500, detail="Failed to start device flow")
        
        data = response.json()
        
        # Store device code for polling
        pending_device_codes[data["device_code"]] = {
            "user_code": data["user_code"],
            "expires_at": time.time() + data["expires_in"]
        }
        
        return DeviceCodeResponse(
            device_code=data["device_code"],
            user_code=data["user_code"],
            verification_uri=data["verification_uri"],
            expires_in=data["expires_in"],
            interval=data.get("interval", 5)
        )

@router.post("/poll-token")
async def poll_for_token(device_code: str):
    """Poll for access token after user authorizes"""
    if not GITHUB_CLIENT_ID:
        raise HTTPException(status_code=500, detail="GitHub OAuth not configured")
    
    async with httpx.AsyncClient() as client:
        response = await client.post(
            f"{GITHUB_OAUTH}/oauth/access_token",
            data={
                "client_id": GITHUB_CLIENT_ID,
                "device_code": device_code,
                "grant_type": "urn:ietf:params:oauth:grant-type:device_code"
            },
            headers={"Accept": "application/json"}
        )
        
        data = response.json()
        
        if "error" in data:
            if data["error"] == "authorization_pending":
                return {"status": "pending", "message": "Waiting for user authorization"}
            elif data["error"] == "slow_down":
                return {"status": "slow_down", "message": "Please wait longer between requests"}
            elif data["error"] == "expired_token":
                return {"status": "expired", "message": "Device code expired. Please restart."}
            else:
                raise HTTPException(status_code=400, detail=data.get("error_description", data["error"]))
        
        if "access_token" in data:
            access_token = data["access_token"]
            
            # Get user info
            user_response = await client.get(
                f"{GITHUB_API}/user",
                headers={
                    "Authorization": f"Bearer {access_token}",
                    "Accept": "application/vnd.github+json"
                }
            )
            user_data = user_response.json()
            username = user_data.get("login")
            
            # Save to database
            conn = get_connection()
            cur = conn.cursor()
            cur.execute("""
                INSERT OR REPLACE INTO github_settings 
                (id, access_token, username, repo_name, connected_at)
                VALUES (1, ?, ?, 'codeledger', ?)
            """, (access_token, username, datetime.now().isoformat()))
            conn.commit()
            conn.close()
            
            # Create/verify repo
            await ensure_repo_exists(access_token, username)
            
            # Cleanup
            if device_code in pending_device_codes:
                del pending_device_codes[device_code]
            
            return {
                "status": "success",
                "username": username,
                "message": f"Connected as {username}"
            }
    
    return {"status": "error", "message": "Unknown error"}

async def ensure_repo_exists(access_token: str, username: str):
    """Create codeledger repo if it doesn't exist"""
    async with httpx.AsyncClient() as client:
        # Check if repo exists
        response = await client.get(
            f"{GITHUB_API}/repos/{username}/codeledger",
            headers={
                "Authorization": f"Bearer {access_token}",
                "Accept": "application/vnd.github+json"
            }
        )
        
        if response.status_code == 404:
            # Create repo
            create_response = await client.post(
                f"{GITHUB_API}/user/repos",
                json={
                    "name": "codeledger",
                    "description": "My coding practice solutions - powered by CodeLedger",
                    "private": False,
                    "auto_init": True
                },
                headers={
                    "Authorization": f"Bearer {access_token}",
                    "Accept": "application/vnd.github+json"
                }
            )
            
            if create_response.status_code not in [200, 201]:
                print(f"Failed to create repo: {create_response.text}")

@router.post("/disconnect")
async def disconnect_github():
    """Disconnect GitHub account"""
    conn = get_connection()
    cur = conn.cursor()
    cur.execute("DELETE FROM github_settings WHERE id = 1")
    conn.commit()
    conn.close()
    
    return {"message": "GitHub disconnected"}

@router.post("/sync", response_model=SyncResult)
async def sync_solutions(background_tasks: BackgroundTasks):
    """Sync pending solutions to GitHub"""
    conn = get_connection()
    cur = conn.cursor()
    
    # Get GitHub settings
    cur.execute("SELECT * FROM github_settings WHERE id = 1")
    settings = cur.fetchone()
    
    if not settings or not settings["access_token"]:
        conn.close()
        raise HTTPException(status_code=400, detail="GitHub not connected")
    
    # Get pending syncs
    cur.execute("""
        SELECT sq.id as queue_id, sq.solution_id, s.*, q.number, q.title
        FROM sync_queue sq
        JOIN solutions s ON sq.solution_id = s.id
        JOIN questions q ON s.question_id = q.id
        WHERE sq.attempts < 3
        ORDER BY sq.created_at ASC
    """)
    pending = cur.fetchall()
    conn.close()
    
    if not pending:
        return SyncResult(success=True, synced_count=0, failed_count=0)
    
    # Sync in background
    background_tasks.add_task(
        sync_solutions_background,
        settings["access_token"],
        settings["username"],
        settings["repo_name"],
        [dict(row) for row in pending]
    )
    
    return SyncResult(
        success=True,
        synced_count=len(pending),
        failed_count=0,
        errors=[]
    )

async def sync_solutions_background(access_token: str, username: str, repo_name: str, solutions: list):
    """Background task to sync solutions"""
    async with httpx.AsyncClient() as client:
        for sol in solutions:
            try:
                # Format path: solutions/001-two-sum/python/solution.py
                folder_name = f"{sol['number']:03d}-{slugify(sol['title'])}"
                file_path = f"solutions/{folder_name}/{sol['language']}/solution.py"
                
                # Get file SHA if exists (needed for update)
                sha = None
                check_response = await client.get(
                    f"{GITHUB_API}/repos/{username}/{repo_name}/contents/{file_path}",
                    headers={
                        "Authorization": f"Bearer {access_token}",
                        "Accept": "application/vnd.github+json"
                    }
                )
                if check_response.status_code == 200:
                    sha = check_response.json().get("sha")
                
                # Create/update file
                import base64
                content = base64.b64encode(sol["code"].encode()).decode()
                
                payload = {
                    "message": f"{'Update' if sha else 'Add'} solution for {sol['title']}",
                    "content": content,
                }
                if sha:
                    payload["sha"] = sha
                
                response = await client.put(
                    f"{GITHUB_API}/repos/{username}/{repo_name}/contents/{file_path}",
                    json=payload,
                    headers={
                        "Authorization": f"Bearer {access_token}",
                        "Accept": "application/vnd.github+json"
                    }
                )
                
                if response.status_code in [200, 201]:
                    # Mark as synced
                    conn = get_connection()
                    cur = conn.cursor()
                    github_url = f"https://github.com/{username}/{repo_name}/blob/main/{file_path}"
                    cur.execute(
                        "UPDATE solutions SET synced = 1, github_url = ? WHERE id = ?",
                        (github_url, sol["solution_id"])
                    )
                    cur.execute("DELETE FROM sync_queue WHERE id = ?", (sol["queue_id"],))
                    conn.commit()
                    conn.close()
                else:
                    # Mark attempt
                    conn = get_connection()
                    cur = conn.cursor()
                    cur.execute(
                        "UPDATE sync_queue SET attempts = attempts + 1, last_error = ? WHERE id = ?",
                        (response.text[:500], sol["queue_id"])
                    )
                    conn.commit()
                    conn.close()
                    
            except Exception as e:
                print(f"Sync error: {e}")
                conn = get_connection()
                cur = conn.cursor()
                cur.execute(
                    "UPDATE sync_queue SET attempts = attempts + 1, last_error = ? WHERE id = ?",
                    (str(e)[:500], sol["queue_id"])
                )
                conn.commit()
                conn.close()
    
    # Update last sync time
    conn = get_connection()
    cur = conn.cursor()
    cur.execute("UPDATE github_settings SET last_sync_at = ? WHERE id = 1", (datetime.now().isoformat(),))
    conn.commit()
    conn.close()

def slugify(text: str) -> str:
    """Convert text to URL-friendly slug"""
    import re
    text = text.lower()
    text = re.sub(r'[^a-z0-9]+', '-', text)
    text = text.strip('-')
    return text
