import { useNavigate } from 'react-router-dom';
import { Code2, Terminal, FolderPlus, ChevronRight, BookOpen, Layers } from 'lucide-react';

export default function Home() {
  const navigate = useNavigate();

  return (
    <div className="h-full flex flex-col items-center justify-center p-8">
      <div className="max-w-3xl w-full">
        {/* Header */}
        <div className="text-center mb-12">
          <div className="flex items-center justify-center gap-3 mb-4">
            <Code2 className="w-10 h-10 text-accent" />
            <h1 className="text-4xl font-bold text-white">CodeLedger</h1>
          </div>
          <p className="text-gray-400 text-lg">Choose a question series to get started</p>
        </div>

        {/* Series Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Linux Socials Card */}
          <button
            onClick={() => navigate('/linux-socials')}
            className="group relative bg-sidebar-bg border border-gray-700 rounded-xl p-6 text-left hover:border-accent/60 hover:bg-sidebar-bg/80 transition-all duration-200 cursor-pointer"
          >
            <div className="flex items-start gap-4">
              <div className="p-3 bg-accent/10 rounded-lg group-hover:bg-accent/20 transition-colors">
                <Terminal className="w-8 h-8 text-accent" />
              </div>
              <div className="flex-1">
                <h2 className="text-xl font-semibold text-white mb-2 flex items-center gap-2">
                  Linux Socials
                  <ChevronRight className="w-5 h-5 text-gray-500 group-hover:text-accent group-hover:translate-x-1 transition-all" />
                </h2>
                <p className="text-gray-400 text-sm leading-relaxed">
                  Curated coding problems from the community. Practice data structures, algorithms, and problem-solving with test cases included.
                </p>
              </div>
            </div>
            <div className="mt-4 flex items-center gap-4 text-xs text-gray-500">
              <span className="flex items-center gap-1">
                <BookOpen className="w-3.5 h-3.5" />
                Pre-built questions
              </span>
              <span className="flex items-center gap-1">
                <Layers className="w-3.5 h-3.5" />
                Auto test cases
              </span>
            </div>
          </button>

          {/* Custom Card */}
          <button
            onClick={() => navigate('/custom')}
            className="group relative bg-sidebar-bg border border-gray-700 rounded-xl p-6 text-left hover:border-green-500/60 hover:bg-sidebar-bg/80 transition-all duration-200 cursor-pointer"
          >
            <div className="flex items-start gap-4">
              <div className="p-3 bg-green-500/10 rounded-lg group-hover:bg-green-500/20 transition-colors">
                <FolderPlus className="w-8 h-8 text-green-400" />
              </div>
              <div className="flex-1">
                <h2 className="text-xl font-semibold text-white mb-2 flex items-center gap-2">
                  Custom
                  <ChevronRight className="w-5 h-5 text-gray-500 group-hover:text-green-400 group-hover:translate-x-1 transition-all" />
                </h2>
                <p className="text-gray-400 text-sm leading-relaxed">
                  Create your own series and add custom questions. Write code in Python or Java and run it against your own test cases.
                </p>
              </div>
            </div>
            <div className="mt-4 flex items-center gap-4 text-xs text-gray-500">
              <span className="flex items-center gap-1">
                <FolderPlus className="w-3.5 h-3.5" />
                Create series
              </span>
              <span className="flex items-center gap-1">
                <Code2 className="w-3.5 h-3.5" />
                Run your code
              </span>
            </div>
          </button>
        </div>
      </div>
    </div>
  );
}
