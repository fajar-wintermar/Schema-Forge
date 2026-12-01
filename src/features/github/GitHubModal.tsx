import React, { useState } from 'react';
import { AlertCircle, GitBranch } from 'lucide-react';
import {
  AuthStatusHeader,
  OAuthConfigNotice,
} from './components/AuthStatusHeader';
import { GitCommitsMigrationTab } from './components/GitCommitsMigrationTab';
import { LoadFromGithubTab } from './components/LoadFromGithubTab';
import { RepoSelectorCard } from './components/RepoSelectorCard';
import { useGithubAuthAndRepo } from './hooks/useGithubAuthAndRepo';
import { GitHubModalProps } from './types';

export const GitHubModal: React.FC<GitHubModalProps> = ({
  workspace,
  initialTab,
  onLoadGithubFile,
  onLoadGithubFolder,
  onClose,
}) => {
  const isModularWorkspace = Boolean(
    workspace.schemaFiles && workspace.schemaFiles.length > 0
  );
  const linked = workspace.githubLink;
  const repoLinked = workspace.githubRepoLink;
  const hasLocalChanges = isModularWorkspace
    ? Boolean(
        workspace.schemaFiles?.some(
          (f) =>
            f.lastSyncedContent === undefined ||
            f.content !== f.lastSyncedContent
        )
      )
    : Boolean(linked && workspace.dbml !== linked.lastSyncedDbml);

  const [tab, setTab] = useState<'browse' | 'migrations'>(
    initialTab || 'browse'
  );
  const [error, setError] = useState<string | null>(null);

  const repo = useGithubAuthAndRepo({
    workspace,
    tab,
    onLoadGithubFile,
    onLoadGithubFolder,
    onClose,
    onError: setError,
  });

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl overflow-hidden"
      >
        <AuthStatusHeader
          authStatus={repo.authStatus}
          authLoading={repo.authLoading}
          connecting={repo.connecting}
          onConnect={repo.handleConnectGithub}
          onLogout={repo.handleLogout}
          onClose={onClose}
        />

        {/* Mode Tabs */}
        <div className="shrink-0 px-5 pt-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 bg-slate-50/60 dark:bg-slate-900/60">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                setTab('browse');
                setError(null);
              }}
              className={`px-3.5 py-2 text-xs font-semibold border-b-2 transition-colors ${
                tab === 'browse'
                  ? 'border-blue-600 text-blue-600 dark:text-blue-400'
                  : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              Load from GitHub
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('migrations');
                setError(null);
              }}
              className={`px-3.5 py-2 text-xs font-semibold border-b-2 transition-colors ${
                tab === 'migrations'
                  ? 'border-blue-600 text-blue-600 dark:text-blue-400'
                  : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              SQL Migrations
            </button>
          </div>

          {(repoLinked || linked) && (
            <div className="hidden sm:flex items-center gap-1.5 text-[11px] font-mono text-slate-500 dark:text-slate-400 pb-1.5">
              <GitBranch className="w-3 h-3" />
              <span>
                {repoLinked
                  ? `${repoLinked.owner}/${repoLinked.repo}:${repoLinked.branch}/${repoLinked.schemaFolder}/`
                  : `${linked!.owner}/${linked!.repo}:${linked!.branch}/${linked!.path}`}
              </span>
            </div>
          )}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {repo.authStatus && !repo.authStatus.configured && (
            <OAuthConfigNotice
              callbackUrl={repo.authStatus.callbackUrl}
              copiedCallback={repo.copiedCallback}
              onCopyCallback={repo.handleCopyCallback}
            />
          )}

          {error && (
            <div className="px-3.5 py-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 space-y-2">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            </div>
          )}

          <RepoSelectorCard
            repoInput={repo.repoInput}
            onRepoInputChange={repo.setRepoInput}
            selectedRepo={repo.selectedRepo}
            treeLoading={repo.treeLoading}
            loadingFile={repo.loadingFile}
            onSelectRepository={repo.handleSelectRepository}
            onChangeRepository={repo.handleChangeRepository}
          />

          {tab === 'browse' ? (
            <LoadFromGithubTab
              selectedRepo={repo.selectedRepo}
              selectedBranch={repo.selectedBranch}
              onBranchChange={repo.handleBranchChange}
              fileSearch={repo.fileSearch}
              onFileSearchChange={repo.setFileSearch}
              onlyDbmlFiles={repo.onlyDbmlFiles}
              onToggleOnlyDbml={repo.setOnlyDbmlFiles}
              treeLoading={repo.treeLoading}
              treeFilesCount={repo.treeFiles.length}
              filteredFiles={repo.filteredFiles}
              selectedFilePath={repo.selectedFilePath}
              onSelectFilePath={repo.setSelectedFilePath}
              canLoadFolder={Boolean(onLoadGithubFolder)}
              dbmlFolders={repo.dbmlFolders}
              selectedFolderToLoad={repo.selectedFolderToLoad}
              onSelectFolderToLoad={repo.setSelectedFolderToLoad}
              loadingFolder={repo.loadingFolder}
              onLoadFolder={repo.handleLoadSelectedFolder}
              openInNewWorkspace={repo.openInNewWorkspace}
              onChangeOpenInNewWorkspace={repo.setOpenInNewWorkspace}
              loadingFile={repo.loadingFile}
              onLoadFile={repo.handleLoadSelectedFile}
            />
          ) : (
            <GitCommitsMigrationTab
              workspace={workspace}
              isModularWorkspace={isModularWorkspace}
              linked={linked}
              repoLinked={repoLinked}
              hasLocalChanges={hasLocalChanges}
              selectedRepo={repo.selectedRepo}
              selectedBranch={repo.selectedBranch}
              onBranchChange={repo.handleBranchChange}
              treeFiles={repo.treeFiles}
              dbmlFolders={repo.dbmlFolders}
              onError={setError}
            />
          )}
        </div>
      </div>
    </div>
  );
};
