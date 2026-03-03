import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Filter, CheckCircle2, Circle, Loader2, ChevronLeft, ChevronRight, Tag } from 'lucide-react';
import { useQuestionsStore } from '../store';

const ITEMS_PER_PAGE = 50;

// Category tag component with tooltip
function CategoryTag({ category }) {
  const [showTooltip, setShowTooltip] = useState(false);
  
  if (!category) return <span className="text-gray-500">-</span>;
  
  return (
    <div className="relative inline-block">
      <span
        onMouseEnter={() => setShowTooltip(true)}
        onMouseLeave={() => setShowTooltip(false)}
        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs bg-accent/20 text-accent border border-accent/30 cursor-help whitespace-nowrap"
      >
        <Tag className="w-3 h-3" />
        {category.name}
      </span>
      
      {/* Tooltip */}
      {showTooltip && category.desc && (
        <div className="absolute z-50 bottom-full left-0 mb-2 px-3 py-2 bg-gray-800 border border-gray-600 rounded-lg shadow-lg max-w-xs">
          <p className="text-xs text-white font-medium mb-1">{category.name}</p>
          <p className="text-xs text-gray-400">{category.desc}</p>
          <div className="absolute top-full left-4 -mt-px">
            <div className="border-8 border-transparent border-t-gray-800"></div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function QuestionList() {
  const navigate = useNavigate();
  const { questions, loading, totalCount, filters, fetchQuestions, setFilter } = useQuestionsStore();
  const [searchInput, setSearchInput] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    fetchQuestions(currentPage, ITEMS_PER_PAGE);
  }, [currentPage]);

  const handleSearch = (e) => {
    e.preventDefault();
    setCurrentPage(1);
    setFilter('search', searchInput, currentPage, ITEMS_PER_PAGE);
  };

  const handleLevelFilter = (level) => {
    setCurrentPage(1);
    setFilter('level', level === 'All' ? null : level, 1, ITEMS_PER_PAGE);
  };

  const handleQuestionClick = (questionId) => {
    navigate(`/problem/${questionId}`);
  };

  const totalPages = Math.ceil((totalCount || questions.length) / ITEMS_PER_PAGE);

  const getLevelBadge = (level) => {
    const normalized = level?.toLowerCase();
    const classes = {
      easy: 'badge-easy',
      medium: 'badge-medium',
      hard: 'badge-hard',
    };
    return classes[normalized] || 'bg-gray-600';
  };

  const formatLevel = (level) => {
    if (!level) return '-';
    return level.charAt(0).toUpperCase() + level.slice(1).toLowerCase();
  };

  return (
    <div className="h-full flex flex-col p-6">
      {/* Filters */}
      <div className="flex items-center gap-4 mb-6">
        <form onSubmit={handleSearch} className="flex-1 max-w-md">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search questions..."
              className="w-full pl-10 pr-4 py-2 bg-sidebar-bg border border-gray-600 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:border-accent"
            />
          </div>
        </form>

        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-gray-400" />
          {['All', 'Easy', 'Medium', 'Hard'].map((level) => (
            <button
              key={level}
              onClick={() => handleLevelFilter(level)}
              className={`px-3 py-1.5 rounded text-sm transition-colors ${
                (level === 'All' && !filters.level) || filters.level?.toLowerCase() === level.toLowerCase()
                  ? 'bg-accent text-white'
                  : 'bg-sidebar-bg text-gray-300 hover:bg-gray-700'
              }`}
            >
              {level}
            </button>
          ))}
        </div>
      </div>

      {/* Question list */}
      {loading ? (
        <div className="flex-1 flex items-center justify-center">
          <Loader2 className="w-8 h-8 animate-spin text-accent" />
        </div>
      ) : (
        <div className="flex-1 overflow-auto">
          <table className="w-full table-fixed">
            <thead className="sticky top-0 bg-editor-bg">
              <tr className="text-left text-gray-400 text-sm border-b border-gray-700">
                <th className="pb-3 w-14">#</th>
                <th className="pb-3 w-14">Status</th>
                <th className="pb-3">Title</th>
                <th className="pb-3 w-24 text-center">Level</th>
                <th className="pb-3 w-36">Category</th>
              </tr>
            </thead>
            <tbody>
              {questions.map((q) => (
                <tr
                  key={q.id}
                  onClick={() => handleQuestionClick(q.id)}
                  className="border-b border-gray-800 hover:bg-sidebar-bg cursor-pointer transition-colors"
                >
                  <td className="py-3 text-gray-400">{q.number}</td>
                  <td className="py-3">
                    {q.solved ? (
                      <CheckCircle2 className="w-5 h-5 text-green-400" />
                    ) : (
                      <Circle className="w-5 h-5 text-gray-600" />
                    )}
                  </td>
                  <td className="py-3 text-white font-medium truncate pr-4">{q.title}</td>
                  <td className="py-3 text-center">
                    <span className={`px-2 py-0.5 rounded text-xs ${getLevelBadge(q.level)}`}>
                      {formatLevel(q.level)}
                    </span>
                  </td>
                  <td className="py-3">
                    <CategoryTag category={q.category} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {questions.length === 0 && !loading && (
            <div className="text-center py-12 text-gray-400">
              No questions found. Try adjusting your filters.
            </div>
          )}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-4 border-t border-gray-700 mt-4">
          <div className="text-sm text-gray-400">
            Showing {((currentPage - 1) * ITEMS_PER_PAGE) + 1} - {Math.min(currentPage * ITEMS_PER_PAGE, totalCount || questions.length)} of {totalCount || questions.length} questions
          </div>
          
          <div className="flex items-center gap-2">
            <button
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="p-2 rounded hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            
            <div className="flex items-center gap-1">
              {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                let pageNum;
                if (totalPages <= 5) {
                  pageNum = i + 1;
                } else if (currentPage <= 3) {
                  pageNum = i + 1;
                } else if (currentPage >= totalPages - 2) {
                  pageNum = totalPages - 4 + i;
                } else {
                  pageNum = currentPage - 2 + i;
                }
                return (
                  <button
                    key={pageNum}
                    onClick={() => setCurrentPage(pageNum)}
                    className={`w-8 h-8 rounded text-sm ${
                      currentPage === pageNum
                        ? 'bg-accent text-white'
                        : 'hover:bg-gray-700 text-gray-300'
                    }`}
                  >
                    {pageNum}
                  </button>
                );
              })}
            </div>
            
            <button
              onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              className="p-2 rounded hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
