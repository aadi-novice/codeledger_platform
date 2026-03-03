import { useEffect, useRef, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import Editor from '@monaco-editor/react';
import {
  ArrowLeft,
  Play,
  Save,
  CheckCircle2,
  XCircle,
  Loader2,
  Clock,
  Github,
  Cloud,
  CloudOff,
  GripVertical,
  RotateCcw,
  Code2,
} from 'lucide-react';
import { useProblemStore, useGitHubStore } from '../store';

export default function ProblemView() {
  const { id } = useParams();
  const navigate = useNavigate();
  const editorRef = useRef(null);
  const containerRef = useRef(null);
  const [activeTab, setActiveTab] = useState('description');
  const [leftPanelWidth, setLeftPanelWidth] = useState(400);
  const [isResizing, setIsResizing] = useState(false);

  const {
    problem,
    solution,
    code,
    language,
    loading,
    running,
    saving,
    testResults,
    error,
    fetchProblem,
    setCode,
    setLanguage,
    runCode,
    saveSolution,
    reset,
  } = useProblemStore();

  const { status: githubStatus, sync } = useGitHubStore();

  useEffect(() => {
    if (id) {
      fetchProblem(id);
    }
    return () => reset();
  }, [id]);

  // Resizer logic
  const handleMouseDown = useCallback((e) => {
    e.preventDefault();
    setIsResizing(true);
  }, []);

  const handleMouseMove = useCallback((e) => {
    if (!isResizing || !containerRef.current) return;
    
    const containerRect = containerRef.current.getBoundingClientRect();
    const newWidth = e.clientX - containerRect.left;
    
    // Clamp between 250px and 60% of container width
    const minWidth = 250;
    const maxWidth = containerRect.width * 0.6;
    setLeftPanelWidth(Math.max(minWidth, Math.min(maxWidth, newWidth)));
  }, [isResizing]);

  const handleMouseUp = useCallback(() => {
    setIsResizing(false);
  }, []);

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

  const handleEditorMount = (editor) => {
    editorRef.current = editor;
  };

  const handleRun = async () => {
    const results = await runCode();
    if (results) {
      setActiveTab('results');
    }
  };

  const handleSave = async () => {
    const saved = await saveSolution();
    if (saved && testResults?.all_passed && githubStatus?.connected) {
      await sync();
    }
  };

  const handleResetToTemplate = () => {
    if (problem?.code_template?.template) {
      if (window.confirm('Reset code to template? Your current code will be lost.')) {
        setCode(problem.code_template.template);
      }
    }
  };

  const getLevelColor = (level) => {
    const normalized = level?.toLowerCase();
    const colors = {
      easy: 'text-green-400',
      medium: 'text-yellow-400',
      hard: 'text-red-400',
    };
    return colors[normalized] || 'text-gray-400';
  };

  const formatLevel = (level) => {
    if (!level) return '';
    return level.charAt(0).toUpperCase() + level.slice(1).toLowerCase();
  };

  // Show loading state
  if (loading) {
    return (
      <div className="h-full flex flex-col items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-accent" />
        <p className="mt-4 text-gray-400">Loading problem...</p>
      </div>
    );
  }

  // Only show error when not loading and there's an actual error or no problem
  if (!problem && error) {
    return (
      <div className="h-full flex flex-col items-center justify-center text-gray-400">
        <p className="mb-2 text-xl">Failed to load problem</p>
        <p className="mb-4 text-red-400 text-sm max-w-md text-center">{error}</p>
        <p className="mb-4 text-sm">Problem ID: {id}</p>
        <div className="flex gap-3">
          <button
            onClick={() => fetchProblem(id)}
            className="btn btn-primary"
          >
            Retry
          </button>
          <button
            onClick={() => navigate('/linux-socials')}
            className="btn btn-secondary"
          >
            Go back
          </button>
        </div>
      </div>
    );
  }

  // If no problem and no error, might still be initializing
  if (!problem) {
    return (
      <div className="h-full flex flex-col items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-accent" />
        <p className="mt-4 text-gray-400">Loading...</p>
      </div>
    );
  }

  // From here, problem is guaranteed to exist
  const problemData = problem; // TypeScript-friendly alias

  if (false) {  // Placeholder for removed duplicate check
    return (
      <div className="h-full flex flex-col items-center justify-center text-gray-400">
        <p className="mb-2 text-xl">Problem not found</p>
        {error && (
          <p className="mb-4 text-red-400 text-sm max-w-md text-center">{error}</p>
        )}
        <p className="mb-4 text-sm">Problem ID: {id}</p>
        <div className="flex gap-3">
          <button
            onClick={() => fetchProblem(id)}
            className="btn btn-primary"
          >
            Retry
          </button>
          <button
            onClick={() => navigate('/')}
            className="btn btn-ghost"
          >
            Back to Questions
          </button>
        </div>
      </div>
    );
  }

  return (
    <div ref={containerRef} className="h-full flex">
      {/* Left panel - Problem description */}
      <div 
        className="flex flex-col border-r border-gray-700 bg-sidebar-bg"
        style={{ width: leftPanelWidth, minWidth: 250 }}
      >
        {/* Header */}
        <div className="p-4 border-b border-gray-700">
          <button
            onClick={() => navigate('/linux-socials')}
            className="flex items-center gap-2 text-gray-400 hover:text-white mb-3"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to list</span>
          </button>

          <h1 className="text-xl font-semibold text-white mb-2">
            {problem.number}. {problem.title}
          </h1>

          <div className="flex items-center gap-3 flex-wrap">
            <span className={`font-medium ${getLevelColor(problem.level)}`}>
              {formatLevel(problem.level)}
            </span>
            {solution?.passed && (
              <span className="flex items-center gap-1 text-green-400 text-sm">
                <CheckCircle2 className="w-4 h-4" />
                Solved
              </span>
            )}
            {solution?.synced ? (
              <span className="flex items-center gap-1 text-accent text-sm">
                <Cloud className="w-4 h-4" />
                Synced
              </span>
            ) : solution ? (
              <span className="flex items-center gap-1 text-gray-400 text-sm">
                <CloudOff className="w-4 h-4" />
                Local only
              </span>
            ) : null}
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
              {/* Function Signature Card */}
              {problem.code_template && (
                <div className="mb-6 bg-editor-bg rounded-lg p-4 border border-gray-700">
                  <h3 className="text-white font-medium mb-3 flex items-center gap-2">
                    <Code2 className="w-4 h-4 text-accent" />
                    Function Signature
                  </h3>
                  <div className="font-mono text-sm bg-gray-900/50 p-3 rounded">
                    <span className="text-purple-400">def </span>
                    <span className="text-yellow-400">{problem.code_template.function_name}</span>
                    <span className="text-white">(self, </span>
                    {problem.code_template.parameters.map((p, i) => (
                      <span key={p.name}>
                        <span className="text-orange-300">{p.name}</span>
                        <span className="text-gray-400">: </span>
                        <span className="text-blue-400">{p.type}</span>
                        {i < problem.code_template.parameters.length - 1 && (
                          <span className="text-white">, </span>
                        )}
                      </span>
                    ))}
                    <span className="text-white">) → </span>
                    <span className="text-green-400">{problem.code_template.return_type}</span>
                  </div>
                  
                  {/* Parameters explanation */}
                  {problem.code_template.parameters.length > 0 && (
                    <div className="mt-3 space-y-1">
                      <p className="text-xs text-gray-400 font-medium">Parameters:</p>
                      {problem.code_template.parameters.map((p) => (
                        <div key={p.name} className="flex items-start gap-2 text-xs">
                          <code className="text-orange-300 bg-gray-800 px-1 rounded">{p.name}</code>
                          <span className="text-gray-400">({p.type})</span>
                          {p.example && (
                            <span className="text-gray-500">e.g., {p.example}</span>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
              
              <div
                className="text-gray-300 whitespace-pre-wrap"
                dangerouslySetInnerHTML={{
                  __html: problem.description || 'No description available.',
                }}
              />

              {problem.test_cases?.length > 0 && (
                <div className="mt-6">
                  <h3 className="text-white font-medium mb-3">Example Test Cases</h3>
                  {problem.test_cases.slice(0, 3).map((tc, i) => (
                    <div key={i} className="mb-4 bg-editor-bg rounded p-3">
                      <div className="mb-2">
                        <span className="text-gray-400 text-xs">Input:</span>
                        <pre className="mt-1 text-sm text-white overflow-x-auto">{tc.input || '(empty)'}</pre>
                      </div>
                      <div>
                        <span className="text-gray-400 text-xs">Output:</span>
                        <pre className="mt-1 text-sm text-white overflow-x-auto">{tc.output || '(empty)'}</pre>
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
                <div className="text-gray-400 text-center py-8">
                  Run your code to see results
                </div>
              ) : (
                <div className="space-y-3">
                  {/* Summary */}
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
                        className={
                          testResults.all_passed ? 'text-green-400' : 'text-red-400'
                        }
                      >
                        {testResults.all_passed
                          ? 'All tests passed!'
                          : `${testResults.passed_tests}/${testResults.total_tests} tests passed`}
                      </span>
                    </div>
                  </div>

                  {/* Individual results */}
                  {testResults.results.map((result, i) => (
                    <div
                      key={i}
                      className={`p-3 rounded ${
                        result.passed ? 'test-pass' : 'test-fail'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-medium text-white">
                          Test Case {i + 1}
                        </span>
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
                            className={`break-all ${result.passed ? 'text-green-400' : 'text-red-400'}`}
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

      {/* Resizer handle */}
      <div
        onMouseDown={handleMouseDown}
        className={`w-1 cursor-col-resize hover:bg-accent/50 transition-colors flex items-center justify-center group ${
          isResizing ? 'bg-accent' : 'bg-gray-700'
        }`}
      >
        <GripVertical className="w-3 h-3 text-gray-500 group-hover:text-accent opacity-0 group-hover:opacity-100" />
      </div>

      {/* Right panel - Code editor */}
      <div className="flex-1 flex flex-col min-w-[400px]">
        {/* Editor toolbar */}
        <div className="h-12 flex items-center justify-between px-4 border-b border-gray-700 bg-sidebar-bg">
          <div className="flex items-center gap-3">
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="bg-editor-bg border border-gray-600 rounded px-2 py-1 text-sm text-white"
            >
              <option value="python">Python</option>
              <option value="java">Java</option>
            </select>
            
            {/* Function signature hint */}
            {problem?.code_template && (
              <div className="hidden md:flex items-center gap-2 text-xs text-gray-400 bg-editor-bg px-2 py-1 rounded">
                <Code2 className="w-3 h-3" />
                <span className="font-mono">
                  {problem.code_template.function_name}(
                  {problem.code_template.parameters.map(p => p.name).join(', ')}
                  )
                </span>
                <span className="text-gray-500">→</span>
                <span className="text-accent">{problem.code_template.return_type}</span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            {/* Reset to template button */}
            {problem?.code_template && (
              <button
                onClick={handleResetToTemplate}
                className="btn btn-ghost flex items-center gap-1 text-gray-400 hover:text-white text-sm"
                title="Reset to template"
              >
                <RotateCcw className="w-4 h-4" />
                <span className="hidden sm:inline">Reset</span>
              </button>
            )}
            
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

            <button
              onClick={handleSave}
              disabled={saving || !code}
              className="btn btn-success flex items-center gap-2"
            >
              {saving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              Save
            </button>

            {testResults?.all_passed && githubStatus?.connected && !solution?.synced && (
              <button
                onClick={() => sync()}
                className="btn btn-ghost flex items-center gap-2 text-accent"
              >
                <Github className="w-4 h-4" />
                Sync to GitHub
              </button>
            )}
          </div>
        </div>

        {/* Monaco Editor */}
        <div className="flex-1">
          <Editor
            height="100%"
            language={language}
            value={code}
            onChange={setCode}
            onMount={handleEditorMount}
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

        {/* Error banner */}
        {error && (
          <div className="p-3 bg-red-500/10 border-t border-red-500 text-red-400 text-sm">
            {error}
          </div>
        )}
      </div>
    </div>
  );
}
