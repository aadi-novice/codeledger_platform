import { useEffect, useState, useRef } from 'react';
import {
  Github,
  ExternalLink,
  Loader2,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Unlink,
  Copy,
  Check,
} from 'lucide-react';
import { useGitHubStore } from '../store';

export default function Settings() {
  const {
    status,
    connecting,
    syncing,
    deviceCode,
    error,
    fetchStatus,
    startConnect,
    pollToken,
    disconnect,
    sync,
  } = useGitHubStore();

  const [copied, setCopied] = useState(false);
  const pollIntervalRef = useRef(null);

  useEffect(() => {
    fetchStatus();
  }, []);

  // Poll for token when device code is active
  useEffect(() => {
    if (deviceCode) {
      pollIntervalRef.current = setInterval(async () => {
        const result = await pollToken();
        if (result?.status === 'success' || result?.status === 'expired') {
          clearInterval(pollIntervalRef.current);
        }
      }, (deviceCode.interval || 5) * 1000);

      return () => clearInterval(pollIntervalRef.current);
    }
  }, [deviceCode]);

  const handleConnect = async () => {
    await startConnect();
  };

  const handleCopyCode = () => {
    if (deviceCode?.user_code) {
      navigator.clipboard.writeText(deviceCode.user_code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleOpenGitHub = () => {
    const url = deviceCode?.verification_uri || 'https://github.com/login/device';
    if (window.electronAPI) {
      window.electronAPI.openExternal(url);
    } else {
      window.open(url, '_blank');
    }
  };

  return (
    <div className="h-full overflow-auto p-8">
      <div className="max-w-2xl mx-auto">
        <h1 className="text-2xl font-bold text-white mb-8">Settings</h1>

        {/* GitHub Connection */}
        <section className="bg-sidebar-bg rounded-lg p-6 mb-6">
          <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <Github className="w-5 h-5" />
            GitHub Connection
          </h2>

          {status?.connected ? (
            <div className="space-y-4">
              {/* Connected state */}
              <div className="flex items-center gap-3 p-4 bg-green-500/10 rounded-lg border border-green-500/20">
                <CheckCircle2 className="w-6 h-6 text-green-400" />
                <div>
                  <p className="text-white font-medium">
                    Connected as @{status.username}
                  </p>
                  <p className="text-sm text-gray-400">
                    Repository: {status.repo_name}
                  </p>
                </div>
              </div>

              {/* Repo link */}
              <a
                href={status.repo_url}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => {
                  if (window.electronAPI) {
                    e.preventDefault();
                    window.electronAPI.openExternal(status.repo_url);
                  }
                }}
                className="flex items-center gap-2 text-accent hover:underline"
              >
                <ExternalLink className="w-4 h-4" />
                View repository on GitHub
              </a>

              {/* Sync status */}
              <div className="flex items-center justify-between p-3 bg-editor-bg rounded">
                <div>
                  <p className="text-white text-sm">Pending syncs</p>
                  <p className="text-2xl font-bold text-accent">
                    {status.pending_syncs || 0}
                  </p>
                </div>
                <button
                  onClick={sync}
                  disabled={syncing || !status.pending_syncs}
                  className="btn btn-primary flex items-center gap-2"
                >
                  {syncing ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <RefreshCw className="w-4 h-4" />
                  )}
                  Sync now
                </button>
              </div>

              {/* Last sync */}
              {status.last_sync_at && (
                <p className="text-sm text-gray-400">
                  Last synced: {new Date(status.last_sync_at).toLocaleString()}
                </p>
              )}

              {/* Disconnect */}
              <button
                onClick={disconnect}
                className="flex items-center gap-2 text-red-400 hover:text-red-300 text-sm"
              >
                <Unlink className="w-4 h-4" />
                Disconnect GitHub
              </button>
            </div>
          ) : deviceCode ? (
            /* Device flow in progress */
            <div className="space-y-4">
              <div className="p-4 bg-accent/10 rounded-lg border border-accent/20">
                <p className="text-white mb-3">
                  Enter this code on GitHub to connect:
                </p>
                <div className="flex items-center gap-3">
                  <code className="text-3xl font-mono font-bold text-accent tracking-wider">
                    {deviceCode.user_code}
                  </code>
                  <button
                    onClick={handleCopyCode}
                    className="p-2 hover:bg-gray-700 rounded"
                  >
                    {copied ? (
                      <Check className="w-5 h-5 text-green-400" />
                    ) : (
                      <Copy className="w-5 h-5 text-gray-400" />
                    )}
                  </button>
                </div>
              </div>

              <button
                onClick={handleOpenGitHub}
                className="btn btn-primary w-full flex items-center justify-center gap-2"
              >
                <ExternalLink className="w-4 h-4" />
                Open GitHub to authorize
              </button>

              <div className="flex items-center gap-2 text-gray-400 text-sm">
                <Loader2 className="w-4 h-4 animate-spin" />
                Waiting for authorization...
              </div>

              <p className="text-xs text-gray-500">
                Code expires in {Math.floor(deviceCode.expires_in / 60)} minutes
              </p>
            </div>
          ) : (
            /* Not connected */
            <div className="space-y-4">
              <p className="text-gray-400">
                Connect your GitHub account to automatically sync your solutions
                to your personal <code className="text-accent">codeledger</code>{' '}
                repository.
              </p>

              <button
                onClick={handleConnect}
                disabled={connecting}
                className="btn btn-primary flex items-center gap-2"
              >
                {connecting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Github className="w-4 h-4" />
                )}
                Connect GitHub
              </button>

              {error && (
                <div className="flex items-center gap-2 text-red-400 text-sm">
                  <XCircle className="w-4 h-4" />
                  {error}
                </div>
              )}
            </div>
          )}
        </section>

        {/* About */}
        <section className="bg-sidebar-bg rounded-lg p-6">
          <h2 className="text-lg font-semibold text-white mb-4">About</h2>
          <div className="space-y-2 text-gray-400 text-sm">
            <p>
              <strong className="text-white">CodeLedger</strong> - Your personal
              coding practice tracker
            </p>
            <p>Version: 1.0.0</p>
            <p>
              Solutions are saved locally and synced to GitHub when connected.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
