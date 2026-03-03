import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Plus,
  Trash2,
  Edit3,
  Play,
  Loader2,
  X,
  Check,
  Code2,
  ChevronRight,
  PlusCircle,
  MinusCircle,
} from 'lucide-react';
import { api } from '../api';

export default function CustomQuestions() {
  const { seriesId } = useParams();
  const navigate = useNavigate();
  const [questions, setQuestions] = useState([]);
  const [seriesName, setSeriesName] = useState('');
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState(null);

  // Form state
  const [formTitle, setFormTitle] = useState('');
  const [formDesc, setFormDesc] = useState('');
  const [formLevel, setFormLevel] = useState('Medium');
  const [formLang, setFormLang] = useState('python');
  const [formTemplate, setFormTemplate] = useState('');
  const [formTestCases, setFormTestCases] = useState([{ input: '', output: '' }]);
  const [saving, setSaving] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [questionsData, seriesList] = await Promise.all([
        api.get(`/custom/questions/${seriesId}`),
        api.get('/custom/series'),
      ]);
      setQuestions(questionsData);
      const currentSeries = seriesList.find((s) => s.id === parseInt(seriesId));
      setSeriesName(currentSeries?.name || 'Custom Series');
    } catch (e) {
      console.error('Failed to fetch:', e);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, [seriesId]);

  const resetForm = () => {
    setFormTitle('');
    setFormDesc('');
    setFormLevel('Medium');
    setFormLang('python');
    setFormTemplate('');
    setFormTestCases([{ input: '', output: '' }]);
    setShowForm(false);
    setEditingQuestion(null);
  };

  const openEdit = (q) => {
    setEditingQuestion(q);
    setFormTitle(q.title);
    setFormDesc(q.description || '');
    setFormLevel(q.level);
    setFormLang(q.language);
    setFormTemplate(q.code_template || '');
    setFormTestCases(
      q.test_cases.length > 0
        ? q.test_cases.map((tc) => ({ input: tc.input, output: tc.output }))
        : [{ input: '', output: '' }]
    );
    setShowForm(true);
  };

  const handleSave = async () => {
    if (!formTitle.trim()) return;
    setSaving(true);

    const payload = {
      title: formTitle.trim(),
      description: formDesc.trim() || null,
      level: formLevel,
      language: formLang,
      code_template: formTemplate.trim() || null,
      test_cases: formTestCases.filter((tc) => tc.input.trim() || tc.output.trim()),
    };

    try {
      if (editingQuestion) {
        await api.put(`/custom/question/${editingQuestion.id}`, payload);
      } else {
        await api.post('/custom/questions', { ...payload, series_id: parseInt(seriesId) });
      }
      resetForm();
      fetchData();
    } catch (e) {
      alert(e.message);
    }
    setSaving(false);
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this question?')) return;
    try {
      await api.delete(`/custom/question/${id}`);
      fetchData();
    } catch (e) {
      alert(e.message);
    }
  };

  const addTestCase = () => {
    setFormTestCases([...formTestCases, { input: '', output: '' }]);
  };

  const removeTestCase = (index) => {
    if (formTestCases.length <= 1) return;
    setFormTestCases(formTestCases.filter((_, i) => i !== index));
  };

  const updateTestCase = (index, field, value) => {
    const updated = [...formTestCases];
    updated[index] = { ...updated[index], [field]: value };
    setFormTestCases(updated);
  };

  const getLevelColor = (level) => {
    const colors = { Easy: 'badge-easy', Medium: 'badge-medium', Hard: 'badge-hard' };
    return colors[level] || 'bg-gray-600';
  };

  return (
    <div className="h-full flex flex-col p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-4">
          <button
            onClick={() => navigate('/custom')}
            className="flex items-center gap-2 text-gray-400 hover:text-white transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-2xl font-bold text-white">{seriesName}</h1>
            <p className="text-sm text-gray-400 mt-1">
              {questions.length} {questions.length === 1 ? 'question' : 'questions'}
            </p>
          </div>
        </div>

        <button
          onClick={() => { resetForm(); setShowForm(true); }}
          className="btn btn-primary flex items-center gap-2"
        >
          <Plus className="w-4 h-4" />
          Add Question
        </button>
      </div>

      {/* Questions List */}
      {loading ? (
        <div className="flex-1 flex items-center justify-center">
          <Loader2 className="w-8 h-8 animate-spin text-accent" />
        </div>
      ) : questions.length === 0 && !showForm ? (
        <div className="flex-1 flex flex-col items-center justify-center text-gray-400">
          <Code2 className="w-16 h-16 mb-4 text-gray-600" />
          <p className="text-xl mb-2">No questions yet</p>
          <p className="text-sm mb-6">Add your first question to this series</p>
          <button
            onClick={() => setShowForm(true)}
            className="btn btn-primary flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            Add Question
          </button>
        </div>
      ) : (
        <div className="flex-1 overflow-auto">
          <div className="grid gap-3">
            {questions.map((q, idx) => (
              <div
                key={q.id}
                className="group bg-sidebar-bg border border-gray-700 rounded-lg p-4 hover:border-accent/40 transition-all"
              >
                <div className="flex items-center justify-between">
                  <div
                    className="flex-1 cursor-pointer"
                    onClick={() => navigate(`/custom/solve/${q.id}`)}
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-gray-500 font-mono text-sm w-6">{idx + 1}.</span>
                      <h3 className="text-white font-medium group-hover:text-accent transition-colors">
                        {q.title}
                      </h3>
                      <span className={`px-2 py-0.5 rounded text-xs ${getLevelColor(q.level)}`}>
                        {q.level}
                      </span>
                      <span className="text-xs text-gray-500 bg-gray-800 px-2 py-0.5 rounded">
                        {q.language}
                      </span>
                      <span className="text-xs text-gray-500">
                        {q.test_cases.length} test case{q.test_cases.length !== 1 ? 's' : ''}
                      </span>
                      <ChevronRight className="w-4 h-4 text-gray-600 group-hover:text-accent group-hover:translate-x-1 transition-all" />
                    </div>
                    {q.description && (
                      <p className="text-sm text-gray-400 mt-1 ml-9 line-clamp-1">{q.description}</p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={(e) => { e.stopPropagation(); navigate(`/custom/solve/${q.id}`); }}
                      className="p-2 text-gray-400 hover:text-green-400 hover:bg-green-500/10 rounded"
                      title="Solve"
                    >
                      <Play className="w-4 h-4" />
                    </button>
                    <button
                      onClick={(e) => { e.stopPropagation(); openEdit(q); }}
                      className="p-2 text-gray-400 hover:text-white hover:bg-gray-700 rounded"
                      title="Edit"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={(e) => { e.stopPropagation(); handleDelete(q.id); }}
                      className="p-2 text-gray-400 hover:text-red-400 hover:bg-red-500/10 rounded"
                      title="Delete"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Create/Edit Form Modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-editor-bg border border-gray-700 rounded-xl w-full max-w-2xl max-h-[90vh] overflow-auto shadow-2xl">
            <div className="sticky top-0 bg-editor-bg border-b border-gray-700 p-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-white">
                {editingQuestion ? 'Edit Question' : 'New Question'}
              </h2>
              <button onClick={resetForm} className="text-gray-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 space-y-4">
              {/* Title */}
              <div>
                <label className="block text-sm text-gray-400 mb-1">Title *</label>
                <input
                  type="text"
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="e.g., Two Sum"
                  className="w-full px-3 py-2 bg-sidebar-bg border border-gray-600 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-accent"
                  autoFocus
                />
              </div>

              {/* Description */}
              <div>
                <label className="block text-sm text-gray-400 mb-1">Description</label>
                <textarea
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                  placeholder="Problem description..."
                  rows={3}
                  className="w-full px-3 py-2 bg-sidebar-bg border border-gray-600 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-accent resize-none"
                />
              </div>

              {/* Level & Language */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm text-gray-400 mb-1">Difficulty</label>
                  <select
                    value={formLevel}
                    onChange={(e) => setFormLevel(e.target.value)}
                    className="w-full px-3 py-2 bg-sidebar-bg border border-gray-600 rounded-lg text-white focus:outline-none focus:border-accent"
                  >
                    <option value="Easy">Easy</option>
                    <option value="Medium">Medium</option>
                    <option value="Hard">Hard</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm text-gray-400 mb-1">Language</label>
                  <select
                    value={formLang}
                    onChange={(e) => setFormLang(e.target.value)}
                    className="w-full px-3 py-2 bg-sidebar-bg border border-gray-600 rounded-lg text-white focus:outline-none focus:border-accent"
                  >
                    <option value="python">Python</option>
                    <option value="java">Java</option>
                  </select>
                </div>
              </div>

              {/* Starter Code Template */}
              <div>
                <label className="block text-sm text-gray-400 mb-1">
                  Starter Code Template (optional)
                </label>
                <textarea
                  value={formTemplate}
                  onChange={(e) => setFormTemplate(e.target.value)}
                  placeholder={formLang === 'java' 
                    ? 'import java.util.*;\n\npublic class Solution {\n    public static void main(String[] args) {\n        // Your code here\n    }\n}'
                    : '# Your starter code here\n\ndef solution():\n    pass'
                  }
                  rows={6}
                  className="w-full px-3 py-2 bg-sidebar-bg border border-gray-600 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-accent font-mono text-sm resize-none"
                />
              </div>

              {/* Test Cases */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-sm text-gray-400">Test Cases</label>
                  <button
                    onClick={addTestCase}
                    className="flex items-center gap-1 text-xs text-accent hover:text-accent/80"
                  >
                    <PlusCircle className="w-4 h-4" />
                    Add Test Case
                  </button>
                </div>

                <div className="space-y-3">
                  {formTestCases.map((tc, i) => (
                    <div key={i} className="bg-sidebar-bg border border-gray-700 rounded-lg p-3">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs text-gray-400">Test Case {i + 1}</span>
                        {formTestCases.length > 1 && (
                          <button
                            onClick={() => removeTestCase(i)}
                            className="text-gray-500 hover:text-red-400"
                          >
                            <MinusCircle className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs text-gray-500 mb-1">Input</label>
                          <textarea
                            value={tc.input}
                            onChange={(e) => updateTestCase(i, 'input', e.target.value)}
                            rows={2}
                            className="w-full px-2 py-1 bg-editor-bg border border-gray-600 rounded text-white text-sm font-mono focus:outline-none focus:border-accent resize-none"
                          />
                        </div>
                        <div>
                          <label className="block text-xs text-gray-500 mb-1">Expected Output</label>
                          <textarea
                            value={tc.output}
                            onChange={(e) => updateTestCase(i, 'output', e.target.value)}
                            rows={2}
                            className="w-full px-2 py-1 bg-editor-bg border border-gray-600 rounded text-white text-sm font-mono focus:outline-none focus:border-accent resize-none"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="sticky bottom-0 bg-editor-bg border-t border-gray-700 p-4 flex justify-end gap-3">
              <button onClick={resetForm} className="btn btn-ghost">
                Cancel
              </button>
              <button
                onClick={handleSave}
                disabled={!formTitle.trim() || saving}
                className="btn btn-primary flex items-center gap-2"
              >
                {saving ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Check className="w-4 h-4" />
                )}
                {editingQuestion ? 'Update' : 'Create'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
