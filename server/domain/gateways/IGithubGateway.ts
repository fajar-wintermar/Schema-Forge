export interface GithubRepoMetadata {
  fullName: string;
  defaultBranch: string;
  isPrivate: boolean;
  htmlUrl: string;
}

export interface GithubBranchSummary {
  name: string;
  headCommitSha?: string;
}

export interface GithubTreeEntry {
  path: string;
  size: number;
  sha: string;
}

export interface GithubTreeResult {
  entries: GithubTreeEntry[];
  truncated: boolean;
  isEmpty: boolean;
}

export interface GithubFileResult {
  content: string;
  sha: string;
  path: string;
  htmlUrl?: string;
}

export interface GithubCommitEntry {
  sha: string;
  shortSha: string;
  message: string;
  authorName: string;
  authorLogin: string | null;
  date: string;
  htmlUrl: string;
}

export interface GithubGistFileResult {
  filename: string;
  content: string;
  rawUrl?: string;
}

export interface IGithubGateway {
  getRepository(
    owner: string,
    repo: string,
    accessToken?: string
  ): Promise<GithubRepoMetadata>;
  listBranches(
    owner: string,
    repo: string,
    accessToken?: string
  ): Promise<GithubBranchSummary[]>;
  getRecursiveTree(
    owner: string,
    repo: string,
    ref: string,
    accessToken?: string,
    options?: { treatEmptyAsEmptyResult?: boolean }
  ): Promise<GithubTreeResult>;
  getFileContents(
    owner: string,
    repo: string,
    path: string,
    ref?: string,
    accessToken?: string
  ): Promise<GithubFileResult>;
  getGistFile(gistId: string): Promise<GithubGistFileResult | null>;
  batchReadBlobs(params: {
    owner: string;
    repo: string;
    items: Array<{ path: string; sha: string }>;
    accessToken?: string;
  }): Promise<Array<{ path: string; content: string; sha: string }>>;
  listCommits(params: {
    owner: string;
    repo: string;
    branch?: string;
    path?: string;
    perPage: number;
    accessToken?: string;
  }): Promise<GithubCommitEntry[]>;
}
