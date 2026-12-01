import React from 'react';
import {
  ExternalLink,
  Globe,
  Loader2,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import { GithubRepoInfo } from '../../../services/api/remoteService';
import { sanitizeExternalUrl } from '../../../utils/urlSafety';

interface RepoSelectorCardProps {
  repoInput: string;
  onRepoInputChange: (val: string) => void;
  selectedRepo: GithubRepoInfo | null;
  treeLoading: boolean;
  loadingFile: boolean;
  onSelectRepository: (e: React.FormEvent) => void;
  onChangeRepository: () => void;
}

export const RepoSelectorCard: React.FC<RepoSelectorCardProps> = ({
  repoInput,
  onRepoInputChange,
  selectedRepo,
  treeLoading,
  loadingFile,
  onSelectRepository,
  onChangeRepository,
}) => {
  return (
    <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-100">
          <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>Step 1 · Target Repository</span>
        </div>
        <span className="text-[11px] text-slate-500 dark:text-slate-400">
          Only the exact repository you specify is accessed
        </span>
      </div>

      {!selectedRepo ? (
        <form
          onSubmit={onSelectRepository}
          className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
        >
          <input
            type="text"
            value={repoInput}
            onChange={(e) => onRepoInputChange(e.target.value)}
            placeholder="owner/repo or https://github.com/owner/repo"
            className="flex-1 px-3 py-2 font-mono text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <button
            type="submit"
            disabled={loadingFile || treeLoading || !repoInput.trim()}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-900 disabled:opacity-50 whitespace-nowrap"
          >
            {(treeLoading || loadingFile) && (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            )}
            <span>
              {treeLoading
                ? 'Inspecting...'
                : loadingFile
                ? 'Loading...'
                : 'Select Repository'}
            </span>
          </button>
        </form>
      ) : (
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              {selectedRepo.private ? (
                <Lock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
              ) : (
                <Globe className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              )}
              <span className="font-mono text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                {selectedRepo.full_name}
              </span>
              <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                {selectedRepo.private ? 'Private' : 'Public'}
              </span>
              {(() => {
                const safeRepoUrl = sanitizeExternalUrl(selectedRepo.html_url);
                return safeRepoUrl ? (
                  <a
                    href={safeRepoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="Open repository on GitHub"
                    className="text-slate-400 hover:text-blue-600 dark:hover:text-blue-400"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                ) : null;
              })()}
            </div>

            <button
              type="button"
              onClick={onChangeRepository}
              className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Change Repository
            </button>
          </div>

        </div>
      )}
    </div>
  );
};
