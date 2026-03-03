import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Plus,
  Trash2,
  Edit3,
  FolderPlus,
  ChevronRight,
  Loader2,
  X,
  Check,
  Layers,
} from 'lucide-react';
import { api } from '../api';

export default function CustomSeries() {
  const navigate = useNavigate();
  const [series, setSeries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingSeries, setEditingSeries] = useState(null);
  const [formName, setFormName] = useState('');
  const [formDesc, setFormDesc] = useState('');
  const [saving, setSaving] = useState(false);

  const fetchSeries = async () => {
    setLoading(true);
    try {
      const data = await api.get('/custom/series');
      setSeries(data);
    } catch (e) {
      console.error('Failed to fetch series:', e);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchSeries();
  }, []);

  const handleCreate = async () => {
    if (!formName.trim()) return;
    setSaving(true);
    try {
      await api.post('/custom/series', { name: formName.trim(), description: formDesc.trim() || null });
      setShowCreateModal(false);
      setFormName('');
      setFormDesc('');
      fetchSeries();
    } catch (e) {
      alert(e.message);
    }
    setSaving(false);
  };

  const handleUpdate = async () => {
    if (!formName.trim() || !editingSeries) return;
    setSaving(true);
    try {
      await api.put(`/custom/series/${editingSeries.id}`, {
        name: formName.trim(),
        description: formDesc.trim() || null,
      });
      setEditingSeries(null);
      setFormName('');
      setFormDesc('');
      fetchSeries();
    } catch (e) {
      alert(e.message);
    }
    setSaving(false);
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this series and all its questions?')) return;
    try {
      await api.delete(`/custom/series/${id}`);
      fetchSeries();
    } catch (e) {
      alert(e.message);
    }
  };

  const openEdit = (s) => {
    setEditingSeries(s);
    setFormName(s.name);
    setFormDesc(s.description || '');
  };

  const closeModal = () => {
    setShowCreateModal(false);
    setEditingSeries(null);
    setFormName('');
    setFormDesc('');
  };

  return (
    <div className="h-full flex flex-col p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-4">
          <button
            onClick={() => navigate('/')}
            className="flex items-center gap-2 text-gray-400 hover:text-white transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-2xl font-bold text-white flex items-center gap-2">
              <FolderPlus className="w-6 h-6 text-green-400" />
              Custom Series
            </h1>
            <p className="text-sm text-gray-400 mt-1">
              Create and manage your own question series
            </p>
          </div>
        </div>

        <button
          onClick={() => setShowCreateModal(true)}
          className="btn btn-primary flex items-center gap-2"
        >
          <Plus className="w-4 h-4" />
          New Series
        </button>
      </div>

      {/* Series List */}
      {loading ? (
        <div className="flex-1 flex items-center justify-center">
          <Loader2 className="w-8 h-8 animate-spin text-accent" />
        </div>
      ) : series.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center text-gray-400">
          <Layers className="w-16 h-16 mb-4 text-gray-600" />
          <p className="text-xl mb-2">No series yet</p>
          <p className="text-sm mb-6">Create your first series to start adding custom questions</p>
          <button
            onClick={() => setShowCreateModal(true)}
            className="btn btn-primary flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            Create Series
          </button>
        </div>
      ) : (
        <div className="flex-1 overflow-auto">
          <div className="grid gap-4">
            {series.map((s) => (
              <div
                key={s.id}
                className="group bg-sidebar-bg border border-gray-700 rounded-lg p-4 hover:border-green-500/40 transition-all"
              >
                <div className="flex items-center justify-between">
                  <div
                    className="flex-1 cursor-pointer"
                    onClick={() => navigate(`/custom/${s.id}`)}
                  >
                    <div className="flex items-center gap-3">
                      <h3 className="text-lg font-semibold text-white group-hover:text-green-400 transition-colors">
                        {s.name}
                      </h3>
                      <span className="text-xs text-gray-500 bg-gray-800 px-2 py-0.5 rounded-full">
                        {s.question_count} {s.question_count === 1 ? 'question' : 'questions'}
                      </span>
                      <ChevronRight className="w-4 h-4 text-gray-500 group-hover:text-green-400 group-hover:translate-x-1 transition-all" />
                    </div>
                    {s.description && (
                      <p className="text-sm text-gray-400 mt-1">{s.description}</p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={(e) => { e.stopPropagation(); openEdit(s); }}
                      className="p-2 text-gray-400 hover:text-white hover:bg-gray-700 rounded"
                      title="Edit series"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={(e) => { e.stopPropagation(); handleDelete(s.id); }}
                      className="p-2 text-gray-400 hover:text-red-400 hover:bg-red-500/10 rounded"
                      title="Delete series"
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

      {/* Create/Edit Modal */}
      {(showCreateModal || editingSeries) && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50">
          <div className="bg-editor-bg border border-gray-700 rounded-xl p-6 w-full max-w-md shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-white">
                {editingSeries ? 'Edit Series' : 'New Series'}
              </h2>
              <button onClick={closeModal} className="text-gray-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm text-gray-400 mb-1">Series Name</label>
                <input
                  type="text"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="e.g., Dynamic Programming"
                  className="w-full px-3 py-2 bg-sidebar-bg border border-gray-600 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-accent"
                  autoFocus
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') editingSeries ? handleUpdate() : handleCreate();
                  }}
                />
              </div>

              <div>
                <label className="block text-sm text-gray-400 mb-1">Description (optional)</label>
                <textarea
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                  placeholder="Brief description of this series..."
                  rows={3}
                  className="w-full px-3 py-2 bg-sidebar-bg border border-gray-600 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-accent resize-none"
                />
              </div>
            </div>

            <div className="flex justify-end gap-3 mt-6">
              <button onClick={closeModal} className="btn btn-ghost">
                Cancel
              </button>
              <button
                onClick={editingSeries ? handleUpdate : handleCreate}
                disabled={!formName.trim() || saving}
                className="btn btn-primary flex items-center gap-2"
              >
                {saving ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Check className="w-4 h-4" />
                )}
                {editingSeries ? 'Save' : 'Create'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
