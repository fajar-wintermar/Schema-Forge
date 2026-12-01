import { WorkspaceProject } from '@shared/domain/schemaTypes';
import {
  GithubFileResult,
  GithubFolderResult,
} from '../../services/api/remoteService';

export interface GitHubModalProps {
  workspace: WorkspaceProject;
  initialTab?: 'browse' | 'migrations';
  onLoadGithubFile: (
    file: GithubFileResult,
    openInNewWorkspace: boolean,
    layoutJson?: string
  ) => void;
  onLoadGithubFolder?: (
    result: GithubFolderResult,
    openInNewWorkspace: boolean,
    layoutJson?: string
  ) => void;
  onClose: () => void;
}

