import { useEffect, useRef, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import Editor from '@monaco-editor/react';
import {
  ArrowLeft,
  Play,
  CheckCircle2,
  XCircle,
  Loader2,
  Clock,
  GripVertical,
  Code2,
} from 'lucide-react';
import { api } from '../api';

export default function CustomProblemView() {
  const { questionId } = useParams();
  const navigate = useNavigate();
  const editorRef = useRef(null);
  const containerRef = useRef(null);

  const [question, setQuestion] = useState(null);
  const [code, setCode] = useState('');
  const [language, setLanguage] = useState('python');
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [testResults, setTestResults] = useState(null);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState('description');
  const [leftPanelWidth, setLeftPanelWidth] = useState(400);
  const [isResizing, setIsResizing] = useState(false);

  useEffect(() => {
    if (questionId) fetchQuestion();
  }, [questionId]);

  const fetchQuestion = async () => {
    setLoading(true);
    setError(null);
    try {
      const q = await api.get(`/custom/question/${questionId}`);
      setQuestion(q);
      setLanguage(q.language || 'python');
      setCode(q.code_template || getDefaultCode(q.language || 'python', q.title));
    } catch (e) {
      setError(e.message);
    }
    setLoading(false);
  };

  const getDefaultCode = (lang, title) => {
    if (lang === 'java') {
      return `import java.util.*;

public class Solution {
    public static void main(String[] args) {
        Scanner scanner = new Scanner(System.in);
        // ${title || 'Your solution here'}
        
    }
}
`;
    }
    return `# ${title || 'Solution'}

def solution():
    # Your code here
    pass

if __name__ == "__main__":
    result = solution()
    print(result)
`;
  };

  const handleRun = async () => {
    if (!question?.test_cases?.length) {
      setError('No test cases available for this question');
      return;
    }

    setRunning(true);
    setTestResults(null);
    setError(null);

    try {
      const result = await api.post('/runner/run', {
        code,
        language,
        test_cases: question.test_cases.map((tc) => ({
          input: tc.input,
          expected_output: tc.output,
        })),
      });
      setTestResults(result);
      setActiveTab('results');
    } catch (e) {
      setError(e.message);
    }
    setRunning(false);
  };

  // Resizer
  const handleMouseDown = useCallback((e) => {
    e.preventDefault();
    setIsResizing(true);
  }, []);

  const handleMouseMove = useCallback(
    (e) => {
      if (!isResizing || !containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const newW = e.clientX - rect.left;
      setLeftPanelWidth(Math.max(250, Math.min(rect.width * 0.6, newW)));
    },
    [isResizing]
  );

  const handleMouseUp = useCallback(() => setIsResizing(false), []);

  useEffect(() => {
    if (isResizing) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
      document.body.style.cursor = 'col-resize';
      document.body.style.userSelect = 'none';
    } else {
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    }
    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
  }, [isResizing, handleMouseMove, handleMouseUp]);

  const getLevelColor = (level) => {
    const colors = { easy: 'text-green-400', medium: 'text-yellow-400', hard: 'text-red-400' };
    return colors[level?.toLowerCase()] || 'text-gray-400';
  };

  if (loading) {
    return (
      <div className="h-full flex flex-col items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-accent" />
        <p className="mt-4 text-gray-400">Loading question...</p>
      </div>
    );
  }

  if (!question) {
    return (
      <div className="h-full flex flex-col items-center justify-center text-gray-400">
        <p className="mb-2 text-xl">Question not found</p>
        {error && <p className="mb-4 text-red-400 text-sm">{error}</p>}
        <button onClick={() => navigate(-1)} className="btn btn-primary">
          Go back
        </button>
      </div>
    );
  }

  const editorLanguage = language === 'java' ? 'java' : 'python';

  return (
    <div ref={containerRef} className="h-full flex">
      {/* Left panel */}
      <div
        className="flex flex-col border-r border-gray-700 bg-sidebar-bg"
        style={{ width: leftPanelWidth, minWidth: 250 }}
      >
        {/* Header */}
        <div className="p-4 border-b border-gray-700">
          <button
            onClick={() => navigate(-1)}
            className="flex items-center gap-2 text-gray-400 hover:text-white mb-3"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>
          <h1 className="text-xl font-semibold text-white mb-2">{question.title}</h1>
          <div className="flex items-center gap-3">
            <span className={`font-medium ${getLevelColor(question.level)}`}>
              {question.level}
            </span>
            <span className="text-xs text-gray-500 bg-gray-800 px-2 py-0.5 rounded">
              {question.language}
            </span>
            <span className="text-xs text-gray-500">Custom</span>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-gray-700">
          {['description', 'results'].map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`flex-1 py-2 text-sm font-medium transition-colors ${
                activeTab === tab
                  ? 'text-white border-b-2 border-accent'
                  : 'text-gray-400 hover:text-white'
              }`}
            >
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
              {tab === 'results' && testResults && (
                <span
                  className={`ml-2 px-1.5 py-0.5 rounded text-xs ${
                    testResults.all_passed
                      ? 'bg-green-500/20 text-green-400'
                      : 'bg-red-500/20 text-red-400'
                  }`}
                >
                  {testResults.passed_tests}/{testResults.total_tests}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Tab content */}
        <div className="flex-1 overflow-auto p-4">
          {activeTab === 'description' && (
            <div className="prose prose-invert prose-sm max-w-none">
              <div className="text-gray-300 whitespace-pre-wrap">
                {question.description || 'No description provided.'}
              </div>

              {question.test_cases?.length > 0 && (
                <div className="mt-6">
                  <h3 className="text-white font-medium mb-3">Test Cases</h3>
                  {question.test_cases.map((tc, i) => (
                    <div key={i} className="mb-4 bg-editor-bg rounded p-3">
                      <div className="mb-2">
                        <span className="text-gray-400 text-xs">Input:</span>
                        <pre className="mt-1 text-sm text-white overflow-x-auto">
                          {tc.input || '(empty)'}
                        </pre>
                      </div>
                      <div>
                        <span className="text-gray-400 text-xs">Output:</span>
                        <pre className="mt-1 text-sm text-white overflow-x-auto">
                          {tc.output || '(empty)'}
                        </pre>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'results' && (
            <div>
              {!testResults ? (
                <div className="text-gray-400 text-center py-8">Run your code to see results</div>
              ) : (
                <div className="space-y-3">
                  <div
                    className={`p-3 rounded-lg ${
                      testResults.all_passed ? 'bg-green-500/10' : 'bg-red-500/10'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      {testResults.all_passed ? (
                        <CheckCircle2 className="w-5 h-5 text-green-400" />
                      ) : (
                        <XCircle className="w-5 h-5 text-red-400" />
                      )}
                      <span
                        className={testResults.all_passed ? 'text-green-400' : 'text-red-400'}
                      >
                        {testResults.all_passed
                          ? 'All tests passed!'
                          : `${testResults.passed_tests}/${testResults.total_tests} tests passed`}
                      </span>
                    </div>
                  </div>

                  {testResults.results.map((result, i) => (
                    <div
                      key={i}
                      className={`p-3 rounded ${result.passed ? 'test-pass' : 'test-fail'}`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-medium text-white">Test Case {i + 1}</span>
                        <div className="flex items-center gap-2 text-sm text-gray-400">
                          <Clock className="w-3 h-3" />
                          {result.execution_time_ms}ms
                        </div>
                      </div>
                      <div className="space-y-2 text-sm">
                        <div>
                          <span className="text-gray-400">Input: </span>
                          <code className="text-white break-all">{result.input || '(empty)'}</code>
                        </div>
                        <div>
                          <span className="text-gray-400">Expected: </span>
                          <code className="text-white break-all">{result.expected_output}</code>
                        </div>
                        <div>
                          <span className="text-gray-400">Got: </span>
                          <code
                            className={`break-all ${
                              result.passed ? 'text-green-400' : 'text-red-400'
                            }`}
                          >
                            {result.actual_output || '(no output)'}
                          </code>
                        </div>
                        {result.error && (
                          <div className="mt-2 p-2 bg-red-500/10 rounded text-red-400 text-xs overflow-x-auto">
                            {result.error}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Resizer */}
      <div
        onMouseDown={handleMouseDown}
        className={`w-1 cursor-col-resize hover:bg-accent/50 transition-colors flex items-center justify-center group ${
          isResizing ? 'bg-accent' : 'bg-gray-700'
        }`}
      >
        <GripVertical className="w-3 h-3 text-gray-500 group-hover:text-accent opacity-0 group-hover:opacity-100" />
      </div>

      {/* Right panel - Editor */}
      <div className="flex-1 flex flex-col min-w-[400px]">
        {/* Toolbar */}
        <div className="h-12 flex items-center justify-between px-4 border-b border-gray-700 bg-sidebar-bg">
          <div className="flex items-center gap-3">
            <select
              value={language}
              onChange={(e) => {
                setLanguage(e.target.value);
                if (!code || code === getDefaultCode(language, question.title)) {
                  setCode(getDefaultCode(e.target.value, question.title));
                }
              }}
              className="bg-editor-bg border border-gray-600 rounded px-2 py-1 text-sm text-white"
            >
              <option value="python">Python</option>
              <option value="java">Java</option>
            </select>
            <span className="text-xs text-gray-500 flex items-center gap-1">
              <Code2 className="w-3 h-3" />
              Custom Question
            </span>
          </div>

          <button
            onClick={handleRun}
            disabled={running}
            className="btn btn-primary flex items-center gap-2"
          >
            {running ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Play className="w-4 h-4" />
            )}
            Run
          </button>
        </div>

        {/* Editor */}
        <div className="flex-1">
          <Editor
            height="100%"
            language={editorLanguage}
            value={code}
            onChange={(v) => setCode(v || '')}
            onMount={(editor) => { editorRef.current = editor; }}
            theme="vs-dark"
            options={{
              fontSize: 14,
              fontFamily: "'Fira Code', 'Consolas', monospace",
              minimap: { enabled: false },
              scrollBeyondLastLine: false,
              automaticLayout: true,
              tabSize: 4,
              wordWrap: 'on',
              padding: { top: 16 },
            }}
          />
        </div>

        {error && (
          <div className="p-3 bg-red-500/10 border-t border-red-500 text-red-400 text-sm">
            {error}
          </div>
        )}
      </div>
    </div>
  );
}
