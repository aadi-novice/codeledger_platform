"""
Code Runner API - Execute user code against test cases
Starts with subprocess isolation, can evolve to Docker
"""
import subprocess
import tempfile
import os
import json
import time
from typing import List, Optional
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

router = APIRouter()

# Configuration
CODE_TIMEOUT = int(os.getenv("CODE_TIMEOUT_SECONDS", 10))
MEMORY_LIMIT_MB = int(os.getenv("CODE_MEMORY_LIMIT_MB", 256))

class TestCase(BaseModel):
    input: str
    expected_output: str

class RunRequest(BaseModel):
    code: str
    language: str = "python"
    test_cases: List[TestCase]

class TestCaseResult(BaseModel):
    input: str
    expected_output: str
    actual_output: str
    passed: bool
    error: Optional[str] = None
    execution_time_ms: float

class RunResponse(BaseModel):
    success: bool
    all_passed: bool
    total_tests: int
    passed_tests: int
    results: List[TestCaseResult]
    error: Optional[str] = None

# Language configurations
LANGUAGE_CONFIG = {
    "python": {
        "extension": ".py",
        "command": ["python", "-u"],
        "template": '''
{code}

# Test runner
import sys
import json

def run_tests():
    test_input = sys.stdin.read().strip()
    if test_input:
        # Parse input and call solution
        result = Solution().{entry_point}({parse_input})
        print(json.dumps(result) if isinstance(result, (list, dict)) else result)

if __name__ == "__main__":
    run_tests()
'''
    },
    "javascript": {
        "extension": ".js",
        "command": ["node"],
        "template": '''
{code}

const readline = require('readline');
const rl = readline.createInterface({{ input: process.stdin }});

rl.on('line', (line) => {{
    const input = line.trim();
    // Parse and run
    console.log(input);
}});
'''
    },
    "java": {
        "extension": ".java",
        "command": ["java"],
        "template": '''
{code}
'''
    }
}

def create_python_runner(code: str, test_input: str) -> str:
    """Create a Python script that runs user code with test input"""
    return f'''
import sys
import json
from io import StringIO

# User code starts here
{code}
# User code ends here

# Capture the result
if __name__ == "__main__":
    # The test input is provided via stdin
    test_input = """{test_input}"""
    
    # Try to execute
    try:
        # For function-based solutions, we'll call the main function
        # For now, we assume the code reads from input and prints output
        old_stdin = sys.stdin
        sys.stdin = StringIO(test_input)
        
        # Execute the code block if it has a main execution
        exec_globals = {{"__name__": "__main__"}}
        exec(compile(open(__file__).read().split("# User code starts here")[1].split("# User code ends here")[0], "<string>", "exec"), exec_globals)
        
        sys.stdin = old_stdin
    except Exception as e:
        print(f"Error: {{e}}", file=sys.stderr)
        sys.exit(1)
'''

def run_python_code(code: str, test_input: str, timeout: int = CODE_TIMEOUT) -> tuple[str, str, float, int]:
    """
    Run Python code with given input
    Returns: (stdout, stderr, execution_time_ms, return_code)
    """
    # Create temporary file
    with tempfile.NamedTemporaryFile(mode='w', suffix='.py', delete=False, encoding='utf-8') as f:
        # Write the user's code directly
        f.write(code)
        temp_path = f.name
    
    try:
        start_time = time.perf_counter()
        
        # Run the code
        process = subprocess.Popen(
            ["python", "-u", temp_path],
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
            creationflags=subprocess.CREATE_NO_WINDOW if os.name == 'nt' else 0
        )
        
        try:
            stdout, stderr = process.communicate(input=test_input, timeout=timeout)
            execution_time = (time.perf_counter() - start_time) * 1000
            return stdout.strip(), stderr.strip(), execution_time, process.returncode
        except subprocess.TimeoutExpired:
            process.kill()
            process.communicate()
            execution_time = timeout * 1000
            return "", "Time Limit Exceeded", execution_time, -1
            
    finally:
        # Cleanup temp file
        try:
            os.unlink(temp_path)
        except:
            pass


def run_java_code(code: str, test_input: str, timeout: int = CODE_TIMEOUT) -> tuple[str, str, float, int]:
    """
    Run Java code with given input
    Returns: (stdout, stderr, execution_time_ms, return_code)
    """
    import re as _re
    
    # Extract public class name from code
    match = _re.search(r'public\s+class\s+(\w+)', code)
    class_name = match.group(1) if match else 'Solution'
    
    # Create a temp directory for Java files
    temp_dir = tempfile.mkdtemp()
    java_path = os.path.join(temp_dir, f"{class_name}.java")
    
    try:
        with open(java_path, 'w', encoding='utf-8') as f:
            f.write(code)
        
        # Compile
        start_time = time.perf_counter()
        compile_proc = subprocess.run(
            ["javac", java_path],
            capture_output=True, text=True,
            timeout=30,
            creationflags=subprocess.CREATE_NO_WINDOW if os.name == 'nt' else 0
        )
        
        if compile_proc.returncode != 0:
            execution_time = (time.perf_counter() - start_time) * 1000
            return "", f"Compilation Error:\n{compile_proc.stderr.strip()}", execution_time, compile_proc.returncode
        
        # Run
        process = subprocess.Popen(
            ["java", "-cp", temp_dir, class_name],
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
            creationflags=subprocess.CREATE_NO_WINDOW if os.name == 'nt' else 0
        )
        
        try:
            stdout, stderr = process.communicate(input=test_input, timeout=timeout)
            execution_time = (time.perf_counter() - start_time) * 1000
            return stdout.strip(), stderr.strip(), execution_time, process.returncode
        except subprocess.TimeoutExpired:
            process.kill()
            process.communicate()
            execution_time = timeout * 1000
            return "", "Time Limit Exceeded", execution_time, -1
    
    except FileNotFoundError:
        return "", "Java not found. Please install JDK and ensure 'javac' and 'java' are in your PATH.", 0, -1
    
    finally:
        # Cleanup
        import shutil
        try:
            shutil.rmtree(temp_dir)
        except:
            pass

def normalize_output(output: str) -> str:
    """Normalize output for comparison"""
    # Strip whitespace, normalize line endings
    lines = output.strip().split('\n')
    return '\n'.join(line.strip() for line in lines)

@router.post("/run", response_model=RunResponse)
async def run_code(request: RunRequest):
    """Run code against test cases"""
    
    supported_languages = ["python", "java"]
    if request.language not in supported_languages:
        raise HTTPException(
            status_code=400, 
            detail=f"Language '{request.language}' not supported yet. Available: {', '.join(supported_languages)}"
        )
    
    # Select the right runner
    runner_fn = run_python_code if request.language == "python" else run_java_code
    
    results: List[TestCaseResult] = []
    passed_count = 0
    
    for tc in request.test_cases:
        stdout, stderr, exec_time, return_code = runner_fn(
            request.code, 
            tc.input
        )
        
        actual = normalize_output(stdout)
        expected = normalize_output(tc.expected_output)
        passed = actual == expected and return_code == 0
        
        if passed:
            passed_count += 1
        
        results.append(TestCaseResult(
            input=tc.input,
            expected_output=tc.expected_output,
            actual_output=stdout if stdout else stderr,
            passed=passed,
            error=stderr if stderr and not passed else None,
            execution_time_ms=round(exec_time, 2)
        ))
    
    all_passed = passed_count == len(request.test_cases)
    
    return RunResponse(
        success=True,
        all_passed=all_passed,
        total_tests=len(request.test_cases),
        passed_tests=passed_count,
        results=results
    )

@router.post("/validate")
async def validate_code(code: str, language: str = "python"):
    """Validate code syntax without running"""
    if language == "python":
        try:
            compile(code, "<string>", "exec")
            return {"valid": True, "error": None}
        except SyntaxError as e:
            return {
                "valid": False,
                "error": f"Line {e.lineno}: {e.msg}"
            }
    elif language == "java":
        # Basic syntax check for Java - ensure it has a class declaration
        if "class " not in code:
            return {"valid": False, "error": "Java code must contain a class declaration"}
        return {"valid": True, "error": None}
    
    return {"valid": True, "error": None}

@router.get("/languages")
async def get_supported_languages():
    """Get list of supported languages"""
    return {
        "languages": [
            {"id": "python", "name": "Python", "version": "3.x", "available": True},
            {"id": "java", "name": "Java", "version": "17+", "available": True},
            {"id": "javascript", "name": "JavaScript", "version": "Node.js", "available": False},
            {"id": "cpp", "name": "C++", "version": "17", "available": False},
        ]
    }
