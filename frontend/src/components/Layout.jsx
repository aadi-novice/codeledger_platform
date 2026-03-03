import { Outlet, Link, useLocation } from 'react-router-dom';
import { useEffect } from 'react';
import { 
  Code2, 
  Settings, 
  Github, 
  Wifi, 
  WifiOff,
  BarChart3,
  Home,
} from 'lucide-react';
import { useGitHubStore, useQuestionsStore } from '../store';

export default function Layout() {
  const location = useLocation();
  const { status, fetchStatus } = useGitHubStore();
  const { stats, fetchStats } = useQuestionsStore();

  useEffect(() => {
    fetchStatus();
    fetchStats();
  }, []);

  const isOnline = navigator.onLine;

  return (
    <div className="h-full flex flex-col bg-editor-bg">
      {/* Header */}
      <header className="h-12 flex items-center justify-between px-4 bg-sidebar-bg border-b border-gray-700">
        <div className="flex items-center gap-4">
          <Link to="/" className="flex items-center gap-2 text-white font-semibold">
            <Code2 className="w-5 h-5 text-accent" />
            <span>CodeLedger</span>
          </Link>
          
          {/* Quick nav */}
          {location.pathname !== '/' && (
            <Link 
              to="/" 
              className="flex items-center gap-1 text-sm text-gray-400 hover:text-white transition-colors"
            >
              <Home className="w-4 h-4" />
              <span>Home</span>
            </Link>
          )}
          
          {stats && (
            <div className="flex items-center gap-2 text-sm text-gray-400">
              <BarChart3 className="w-4 h-4" />
              <span>{stats.solved}/{stats.total} solved</span>
              <span className="text-accent">({stats.progress_percent}%)</span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-4">
          {/* Connection status */}
          <div className="flex items-center gap-2 text-sm">
            {isOnline ? (
              <Wifi className="w-4 h-4 text-green-400" />
            ) : (
              <WifiOff className="w-4 h-4 text-gray-500" />
            )}
            
            {status?.connected ? (
              <div className="flex items-center gap-1 text-green-400">
                <Github className="w-4 h-4" />
                <span>{status.username}</span>
                {status.pending_syncs > 0 && (
                  <span className="bg-yellow-500 text-black text-xs px-1.5 rounded-full">
                    {status.pending_syncs}
                  </span>
                )}
              </div>
            ) : (
              <Link to="/settings" className="text-gray-400 hover:text-white flex items-center gap-1">
                <Github className="w-4 h-4" />
                <span>Connect</span>
              </Link>
            )}
          </div>

          <Link 
            to="/settings"
            className={`p-2 rounded hover:bg-gray-700 ${
              location.pathname === '/settings' ? 'text-white' : 'text-gray-400'
            }`}
          >
            <Settings className="w-5 h-5" />
          </Link>
        </div>
      </header>

      {/* Main content */}
      <main className="flex-1 overflow-hidden">
        <Outlet />
      </main>
    </div>
  );
}
