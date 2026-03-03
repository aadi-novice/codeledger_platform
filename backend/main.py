"""
CodeLedger Backend - FastAPI Application
Main entry point for the API server
"""
import os
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv

from routers import questions, runner, solutions, github, custom
from database import init_db

load_dotenv()

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: Initialize database
    init_db()
    yield
    # Shutdown: cleanup if needed

app = FastAPI(
    title="CodeLedger API",
    description="Personal coding practice tracker with GitHub sync",
    version="1.0.0",
    lifespan=lifespan
)

# CORS for Electron/React frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000", "file://", "app://"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include routers
app.include_router(questions.router, prefix="/api/questions", tags=["Questions"])
app.include_router(runner.router, prefix="/api/runner", tags=["Code Runner"])
app.include_router(solutions.router, prefix="/api/solutions", tags=["Solutions"])
app.include_router(github.router, prefix="/api/github", tags=["GitHub Sync"])
app.include_router(custom.router, prefix="/api/custom", tags=["Custom Series"])

@app.get("/")
async def root():
    return {"message": "CodeLedger API is running", "version": "1.0.0"}

@app.get("/health")
async def health_check():
    return {"status": "healthy"}

if __name__ == "__main__":
    import uvicorn
    import sys
    is_frozen = getattr(sys, 'frozen', False)
    uvicorn.run(
        app if is_frozen else "main:app",
        host="127.0.0.1",
        port=8000,
        reload=not is_frozen,
    )
