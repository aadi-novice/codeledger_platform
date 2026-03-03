"""
Code Templates Generator
Generates LeetCode-style solution templates based on test cases
"""
import json
import re
from typing import List, Dict, Any, Optional, Tuple

def parse_test_case_input(input_str: str) -> Dict[str, Any]:
    """Parse a test case input string into a dictionary"""
    if not input_str:
        return {}
    
    try:
        # Try to parse as JSON
        # Handle both single and double quotes
        normalized = input_str.replace("'", '"')
        return json.loads(normalized)
    except:
        # If not JSON, return as raw input
        return {"input": input_str}

def infer_type_from_value(value: Any) -> str:
    """Infer Python type hint from a value"""
    if isinstance(value, bool):
        return "bool"
    elif isinstance(value, int):
        return "int"
    elif isinstance(value, float):
        return "float"
    elif isinstance(value, str):
        return "str"
    elif isinstance(value, list):
        if len(value) == 0:
            return "List"
        # Check element types
        elem_type = infer_type_from_value(value[0])
        return f"List[{elem_type}]"
    elif isinstance(value, dict):
        return "Dict"
    elif value is None:
        return "Optional[Any]"
    else:
        return "Any"

def infer_return_type(output_str: str) -> str:
    """Infer return type from expected output"""
    if not output_str:
        return "Any"
    
    try:
        # Try to parse the output
        normalized = output_str.strip().replace("'", '"')
        
        # Handle common Python literals
        if normalized.lower() == "true":
            return "bool"
        elif normalized.lower() == "false":
            return "bool"
        elif normalized.lower() == "none" or normalized.lower() == "null":
            return "Optional[Any]"
        
        try:
            parsed = json.loads(normalized)
            return infer_type_from_value(parsed)
        except:
            # Try as Python literal
            try:
                parsed = eval(normalized)
                return infer_type_from_value(parsed)
            except:
                pass
        
        # Check if it's a number
        try:
            if '.' in output_str:
                float(output_str)
                return "float"
            else:
                int(output_str)
                return "int"
        except:
            pass
        
        return "str"
    except:
        return "Any"

def extract_function_signature(test_cases: List[Dict[str, str]], title: str) -> Dict[str, Any]:
    """
    Extract function signature from test cases
    Returns: {
        "function_name": str,
        "parameters": [{"name": str, "type": str, "example": Any}],
        "return_type": str
    }
    """
    if not test_cases:
        return {
            "function_name": "solution",
            "parameters": [],
            "return_type": "Any"
        }
    
    # Parse all test case inputs to find consistent parameters
    all_params = []
    for tc in test_cases:
        parsed = parse_test_case_input(tc.get("input", ""))
        if parsed and "input" not in parsed:  # Has structured params
            all_params.append(parsed)
    
    if not all_params:
        # Fallback to raw input style
        return {
            "function_name": generate_function_name(title),
            "parameters": [{"name": "input_data", "type": "str", "example": test_cases[0].get("input", "")}],
            "return_type": infer_return_type(test_cases[0].get("output", ""))
        }
    
    # Use first test case as reference for parameter names and types
    first_params = all_params[0]
    parameters = []
    
    for name, value in first_params.items():
        param_type = infer_type_from_value(value)
        parameters.append({
            "name": name,
            "type": param_type,
            "example": value
        })
    
    # Infer return type from first test case output
    return_type = infer_return_type(test_cases[0].get("output", ""))
    
    return {
        "function_name": generate_function_name(title),
        "parameters": parameters,
        "return_type": return_type
    }

def generate_function_name(title: str) -> str:
    """Generate a valid Python function name from title"""
    if not title:
        return "solution"
    
    # Remove special characters and convert to snake_case
    # Keep only alphanumeric and spaces
    cleaned = re.sub(r'[^a-zA-Z0-9\s]', '', title)
    # Convert to snake_case
    words = cleaned.lower().split()
    
    # Limit to first few meaningful words
    if len(words) > 4:
        words = words[:4]
    
    func_name = '_'.join(words)
    
    # Ensure it's a valid identifier
    if func_name and func_name[0].isdigit():
        func_name = 'solve_' + func_name
    
    return func_name or "solution"

def generate_python_template(
    title: str,
    test_cases: List[Dict[str, str]],
    description: Optional[str] = None
) -> str:
    """Generate a LeetCode-style Python solution template"""
    
    signature = extract_function_signature(test_cases, title)
    func_name = signature["function_name"]
    params = signature["parameters"]
    return_type = signature["return_type"]
    
    # Build parameter string with type hints
    param_str = ", ".join([
        f"{p['name']}: {p['type']}" for p in params
    ])
    
    # Build docstring with examples
    docstring_lines = [f'"""{title}']
    if params:
        docstring_lines.append("")
        docstring_lines.append("Args:")
        for p in params:
            example = json.dumps(p['example']) if isinstance(p['example'], (list, dict)) else str(p['example'])
            docstring_lines.append(f"    {p['name']}: {p['type']} - e.g., {example}")
    
    if test_cases:
        docstring_lines.append("")
        docstring_lines.append("Returns:")
        docstring_lines.append(f"    {return_type}")
        
        # Add example
        docstring_lines.append("")
        docstring_lines.append("Example:")
        tc = test_cases[0]
        docstring_lines.append(f"    Input: {tc.get('input', '')}")
        docstring_lines.append(f"    Output: {tc.get('output', '')}")
    
    docstring_lines.append('"""')
    docstring = "\n    ".join(docstring_lines)
    
    # Generate the template
    template = f'''from typing import List, Dict, Optional, Any

class Solution:
    def {func_name}(self, {param_str}) -> {return_type}:
        {docstring}
        
        # TODO: Implement your solution here
        
        pass


# ============ DO NOT MODIFY BELOW THIS LINE ============
# Test runner - automatically parses input and calls your solution

if __name__ == "__main__":
    import sys
    import json
    
    solution = Solution()
    
    # Read test input from stdin
    test_input = sys.stdin.read().strip()
    
    try:
        # Parse the input JSON
        params = json.loads(test_input.replace("'", '"'))
        
        # Call the solution method with parsed parameters
        result = solution.{func_name}(**params)
        
        # Output the result
        if isinstance(result, (list, dict)):
            print(json.dumps(result))
        elif isinstance(result, bool):
            print(str(result).lower())
        elif result is None:
            print("null")
        else:
            print(result)
    except json.JSONDecodeError:
        # If not JSON, pass raw input
        result = solution.{func_name}(test_input)
        print(result)
    except Exception as e:
        print(f"Error: {{e}}", file=sys.stderr)
        sys.exit(1)
'''
    
    return template

def generate_template_with_metadata(
    title: str,
    test_cases: List[Dict[str, str]],
    level: Optional[str] = None,
    language: str = "python"
) -> Dict[str, Any]:
    """
    Generate template with additional metadata for the frontend
    """
    signature = extract_function_signature(test_cases, title)
    
    if language == "java":
        template = generate_java_template(title, test_cases)
    else:
        template = generate_python_template(title, test_cases)
    
    return {
        "template": template,
        "function_name": signature["function_name"],
        "parameters": signature["parameters"],
        "return_type": signature["return_type"],
        "language": language
    }


# ============ Java Template Generation ============

PYTHON_TO_JAVA_TYPE = {
    "int": "int",
    "float": "double",
    "str": "String",
    "bool": "boolean",
    "List[int]": "int[]",
    "List[float]": "double[]",
    "List[str]": "String[]",
    "List[List[int]]": "int[][]",
    "List": "Object[]",
    "Dict": "HashMap<String, Object>",
    "Optional[Any]": "Object",
    "Any": "Object",
}

def python_type_to_java(py_type: str) -> str:
    """Convert a Python type hint to a Java type"""
    return PYTHON_TO_JAVA_TYPE.get(py_type, "Object")

def java_return_type(py_type: str) -> str:
    """Get the Java return type from a Python type"""
    return python_type_to_java(py_type)

def java_parse_expression(java_type: str, var_name: str) -> str:
    """Generate Java parsing code for a given type"""
    if java_type == "int":
        return f"Integer.parseInt({var_name})"
    elif java_type == "double":
        return f"Double.parseDouble({var_name})"
    elif java_type == "boolean":
        return f"Boolean.parseBoolean({var_name})"
    elif java_type == "String":
        return var_name
    elif java_type == "int[]":
        return f"parseIntArray({var_name})"
    elif java_type == "String[]":
        return f"parseStringArray({var_name})"
    else:
        return var_name

def generate_java_template(
    title: str,
    test_cases: List[Dict[str, str]],
    description: Optional[str] = None
) -> str:
    """Generate a Java solution template"""
    
    signature = extract_function_signature(test_cases, title)
    func_name = signature["function_name"]
    # Convert to camelCase for Java
    parts = func_name.split('_')
    java_func = parts[0] + ''.join(p.capitalize() for p in parts[1:])
    
    params = signature["parameters"]
    return_type_str = signature["return_type"]
    java_ret = java_return_type(return_type_str)
    
    # Build parameter list  
    java_params = []
    for p in params:
        jt = python_type_to_java(p["type"])
        java_params.append(f"{jt} {p['name']}")
    param_str = ", ".join(java_params)
    
    # Build input parsing
    parse_lines = []
    needs_array_parser = False
    for i, p in enumerate(params):
        jt = python_type_to_java(p["type"])
        if jt in ("int[]", "String[]"):
            needs_array_parser = True
        parse_lines.append(f"            {jt} {p['name']} = {java_parse_expression(jt, f'parts[{i}]')};")
    
    parse_block = "\n".join(parse_lines)
    
    # Build method call args
    call_args = ", ".join(p["name"] for p in params)
    
    # Output formatting
    if java_ret in ("int", "double", "boolean", "String"):
        output_line = f"            System.out.println(result);"
    elif java_ret in ("int[]", "String[]", "double[]"):
        output_line = f"            System.out.println(java.util.Arrays.toString(result));"
    else:
        output_line = f"            System.out.println(result);"
    
    # Array parser helpers
    array_helpers = ""
    if needs_array_parser:
        array_helpers = """
    static int[] parseIntArray(String s) {
        s = s.trim().replaceAll("[\\\\[\\\\]]", "");
        if (s.isEmpty()) return new int[0];
        String[] parts = s.split(",");
        int[] arr = new int[parts.length];
        for (int i = 0; i < parts.length; i++) arr[i] = Integer.parseInt(parts[i].trim());
        return arr;
    }

    static String[] parseStringArray(String s) {
        s = s.trim().replaceAll("[\\\\[\\\\]]", "");
        if (s.isEmpty()) return new String[0];
        String[] parts = s.split(",");
        for (int i = 0; i < parts.length; i++) parts[i] = parts[i].trim().replaceAll("^\\\"|\\\"$", "");
        return parts;
    }
"""
    
    # Determine default return value
    default_return = {
        "int": "0",
        "double": "0.0",
        "boolean": "false",
        "String": "\"\"",
        "int[]": "new int[0]",
        "String[]": "new String[0]",
        "Object": "null"
    }.get(java_ret, "null")

    template = f'''import java.util.*;

public class Solution {{
    /**
     * {title}
     *
     * @return {java_ret}
     */
    public {java_ret} {java_func}({param_str}) {{
        // TODO: Implement your solution here
        
        return {default_return};
    }}
{array_helpers}
    // ============ DO NOT MODIFY BELOW THIS LINE ============
    public static void main(String[] args) {{
        Scanner scanner = new Scanner(System.in);
        StringBuilder sb = new StringBuilder();
        while (scanner.hasNextLine()) {{
            sb.append(scanner.nextLine());
        }}
        String input = sb.toString().trim();

        try {{
            String[] parts = input.split("\\\\n");
            Solution sol = new Solution();
{parse_block}
            {java_ret} result = sol.{java_func}({call_args});
{output_line}
        }} catch (Exception e) {{
            System.err.println("Error: " + e.getMessage());
            System.exit(1);
        }}
    }}
}}
'''
    return template
