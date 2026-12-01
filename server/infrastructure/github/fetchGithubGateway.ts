import {
  ExternalGatewayError,
  ValidationError,
} from '../../../shared/domain/errors';
import type {
  GithubBranchSummary,
  GithubCommitEntry,
  GithubFileResult,
  GithubGistFileResult,
  GithubRepoMetadata,
  GithubTreeEntry,
  GithubTreeResult,
  IGithubGateway,
} from '../../domain/gateways/IGithubGateway';
import {
  isRecord,
  readBoolean,
  readNumber,
  readString,
} from '../../domain/policies/typeGuards';
import { encodeGithubPath } from '../../domain/policies/urlSafetyPolicy';
import { decodeBase64Utf8 } from '../security/webCryptoTokenCipher';

async function readJsonUnknown(res: Response): Promise<unknown> {
  try {
    return await res.json();
  } catch {
    return null;
  }
}

async function githubApiFetch(
  endpoint: string,
  accessToken?: string,
  init: RequestInit = {}
): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set('Accept', 'application/vnd.github+json');
  headers.set('User-Agent', 'SchemaForge-DBML-Studio');
  headers.set('X-GitHub-Api-Version', '2022-11-28');
  if (accessToken) {
    headers.set('Authorization', `Bearer ${accessToken}`);
  }
  return fetch(`https://api.github.com${endpoint}`, {
    ...init,
    headers,
  });
}

export class FetchGithubGateway implements IGithubGateway {
  async getRepository(
    owner: string,
    repo: string,
    accessToken?: string
  ): Promise<GithubRepoMetadata> {
    const repoRes = await githubApiFetch(
      `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`,
      accessToken
    );
    const repoJson = await readJsonUnknown(repoRes);
    const repoRecord = isRecord(repoJson) ? repoJson : {};

    if (!repoRes.ok) {
      throw new ExternalGatewayError(
        readString(repoRecord, 'message') ||
          'Repository not found or inaccessible.',
        { upstreamStatus: repoRes.status || 400 }
      );
    }

    return {
      fullName: readString(repoRecord, 'full_name') || `${owner}/${repo}`,
      defaultBranch: readString(repoRecord, 'default_branch') || 'main',
      isPrivate: Boolean(readBoolean(repoRecord, 'private')),
      htmlUrl:
        readString(repoRecord, 'html_url') ||
        `https://github.com/${owner}/${repo}`,
    };
  }

  async listBranches(
    owner: string,
    repo: string,
    accessToken?: string
  ): Promise<GithubBranchSummary[]> {
    const branchesRes = await githubApiFetch(
      `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(
        repo
      )}/branches?per_page=100`,
      accessToken
    );
    const branchesJson = await readJsonUnknown(branchesRes);
    if (!branchesRes.ok) {
      const errMsg = isRecord(branchesJson)
        ? readString(branchesJson, 'message')
        : undefined;
      throw new ExternalGatewayError(
        errMsg || 'Repository not found or inaccessible.',
        { upstreamStatus: branchesRes.status || 400 }
      );
    }

    const branches: GithubBranchSummary[] = [];
    if (Array.isArray(branchesJson)) {
      for (const b of branchesJson) {
        if (!isRecord(b)) continue;
        const name = readString(b, 'name');
        if (!name) continue;
        const commitObj = isRecord(b.commit) ? b.commit : null;
        branches.push({
          name,
          headCommitSha: commitObj ? readString(commitObj, 'sha') : undefined,
        });
      }
    }
    return branches;
  }

  async getRecursiveTree(
    owner: string,
    repo: string,
    ref: string,
    accessToken?: string,
    options?: { treatEmptyAsEmptyResult?: boolean }
  ): Promise<GithubTreeResult> {
    const treeRes = await githubApiFetch(
      `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(
        repo
      )}/git/trees/${encodeURIComponent(ref)}?recursive=1`,
      accessToken
    );

    const treeJson = await readJsonUnknown(treeRes);
    const treeRecord = isRecord(treeJson) ? treeJson : {};
    const treeMsg = readString(treeRecord, 'message') || '';

    if (!treeRes.ok) {
      if (
        options?.treatEmptyAsEmptyResult &&
        (treeRes.status === 409 || /empty/i.test(treeMsg))
      ) {
        return {
          entries: [],
          truncated: false,
          isEmpty: true,
        };
      }
      throw new ExternalGatewayError(
        treeMsg || 'Failed to read repository tree.',
        { upstreamStatus: treeRes.status || 400 }
      );
    }

    const rawTree = Array.isArray(treeRecord.tree) ? treeRecord.tree : [];
    const entries: GithubTreeEntry[] = [];
    for (const item of rawTree) {
      if (!isRecord(item)) continue;
      if (readString(item, 'type') !== 'blob') continue;
      const itemPath = readString(item, 'path');
      const itemSha = readString(item, 'sha');
      if (!itemPath || !itemSha) continue;
      entries.push({
        path: itemPath,
        size: readNumber(item, 'size') || 0,
        sha: itemSha,
      });
    }

    return {
      entries,
      truncated: Boolean(readBoolean(treeRecord, 'truncated')),
      isEmpty: false,
    };
  }

  async getFileContents(
    owner: string,
    repo: string,
    path: string,
    ref?: string,
    accessToken?: string
  ): Promise<GithubFileResult> {
    const refQuery = ref ? `?ref=${encodeURIComponent(ref)}` : '';
    const fileRes = await githubApiFetch(
      `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(
        repo
      )}/contents/${encodeGithubPath(path)}${refQuery}`,
      accessToken
    );

    const fileJson = await readJsonUnknown(fileRes);
    const fileRecord = isRecord(fileJson) ? fileJson : {};

    if (!fileRes.ok) {
      throw new ExternalGatewayError(
        readString(fileRecord, 'message') || 'Failed to read file from GitHub.',
        { upstreamStatus: fileRes.status || 400 }
      );
    }

    const fileType = readString(fileRecord, 'type');
    const encodedContent = readString(fileRecord, 'content');
    if (fileType !== 'file' || encodedContent === undefined) {
      throw new ValidationError('Target path is not a readable text file.');
    }

    return {
      content: decodeBase64Utf8(encodedContent),
      sha: readString(fileRecord, 'sha') || '',
      path: readString(fileRecord, 'path') || path,
      htmlUrl: readString(fileRecord, 'html_url'),
    };
  }

  async getGistFile(gistId: string): Promise<GithubGistFileResult | null> {
    const gistApiRes = await githubApiFetch(
      `/gists/${encodeURIComponent(gistId)}`
    );
    if (!gistApiRes.ok) return null;

    const gistJson = await readJsonUnknown(gistApiRes);
    if (!isRecord(gistJson) || !isRecord(gistJson.files)) return null;

    const files = Object.values(gistJson.files).filter(isRecord);
    const dbmlFile =
      files.find((f) => {
        const name = readString(f, 'filename') || '';
        return name.toLowerCase().endsWith('.dbml');
      }) || files[0];

    const content = dbmlFile ? readString(dbmlFile, 'content') : undefined;
    const filename = dbmlFile ? readString(dbmlFile, 'filename') : undefined;
    if (!content || !filename) return null;

    return {
      filename,
      content,
      rawUrl: readString(dbmlFile, 'raw_url'),
    };
  }

  private async fetchBlobText(params: {
    owner: string;
    repo: string;
    sha: string;
    path: string;
    accessToken?: string;
  }): Promise<{ path: string; content: string; sha: string }> {
    const { owner, repo, sha, path, accessToken } = params;
    const blobRes = await githubApiFetch(
      `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(
        repo
      )}/git/blobs/${encodeURIComponent(sha)}`,
      accessToken
    );
    const blobJson = await readJsonUnknown(blobRes);
    const blobRecord = isRecord(blobJson) ? blobJson : {};
    const rawContent = readString(blobRecord, 'content');
    if (!blobRes.ok || rawContent === undefined) {
      throw new ExternalGatewayError(
        readString(blobRecord, 'message') || `Failed to read blob for ${path}`
      );
    }
    const content =
      readString(blobRecord, 'encoding') === 'base64'
        ? decodeBase64Utf8(rawContent)
        : rawContent;
    return { path, content, sha };
  }

  async batchReadBlobs(params: {
    owner: string;
    repo: string;
    items: Array<{ path: string; sha: string }>;
    accessToken?: string;
  }): Promise<Array<{ path: string; content: string; sha: string }>> {
    const { owner, repo, items, accessToken } = params;
    const loadedFiles: Array<{ path: string; content: string; sha: string }> =
      [];

    if (accessToken) {
      const gqlChunkSize = 40;
      for (let i = 0; i < items.length; i += gqlChunkSize) {
        const slice = items
          .slice(i, i + gqlChunkSize)
          .filter((item) => /^[a-fA-F0-9]{40}$/.test(item.sha));
        if (slice.length === 0) continue;

        const aliasFields = slice
          .map(
            (item, idx) =>
              `f${idx}: object(oid: ${JSON.stringify(
                item.sha
              )}) { ... on Blob { text } }`
          )
          .join('\n');

        const gqlQuery = `query($owner: String!, $repo: String!) {
  repository(owner: $owner, name: $repo) {
    ${aliasFields}
  }
}`;
        const gqlRes = await fetch('https://api.github.com/graphql', {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            'User-Agent': 'SchemaForge-DBML-Studio',
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({
            query: gqlQuery,
            variables: { owner, repo },
          }),
        });

        const gqlJson = await readJsonUnknown(gqlRes);
        const gqlRecord = isRecord(gqlJson) ? gqlJson : {};
        const gqlData = isRecord(gqlRecord.data) ? gqlRecord.data : null;
        const repoData =
          gqlData && isRecord(gqlData.repository) ? gqlData.repository : null;

        if (!gqlRes.ok || !repoData) {
          const firstError =
            Array.isArray(gqlRecord.errors) &&
            gqlRecord.errors[0] &&
            isRecord(gqlRecord.errors[0])
              ? readString(gqlRecord.errors[0], 'message')
              : undefined;
          throw new ExternalGatewayError(
            firstError || 'Failed to batch-load modular files from GitHub.'
          );
        }

        for (let idx = 0; idx < slice.length; idx++) {
          const item = slice[idx];
          const blobEntry = repoData[`f${idx}`];
          const text = isRecord(blobEntry)
            ? readString(blobEntry, 'text')
            : undefined;
          if (text !== undefined) {
            loadedFiles.push({
              path: item.path,
              content: text,
              sha: item.sha,
            });
          } else {
            loadedFiles.push(
              await this.fetchBlobText({
                owner,
                repo,
                sha: item.sha,
                path: item.path,
                accessToken,
              })
            );
          }
        }
      }
      return loadedFiles;
    }

    const batchSize = 8;
    for (let i = 0; i < items.length; i += batchSize) {
      const slice = items.slice(i, i + batchSize);
      const results = await Promise.all(
        slice.map((item) =>
          this.fetchBlobText({
            owner,
            repo,
            sha: item.sha,
            path: item.path,
          })
        )
      );
      loadedFiles.push(...results);
    }

    return loadedFiles;
  }

  async listCommits(params: {
    owner: string;
    repo: string;
    branch?: string;
    path?: string;
    perPage: number;
    accessToken?: string;
  }): Promise<GithubCommitEntry[]> {
    const qs = new URLSearchParams({ per_page: String(params.perPage) });
    if (params.branch) qs.set('sha', params.branch);
    if (params.path) qs.set('path', params.path);

    const res = await githubApiFetch(
      `/repos/${encodeURIComponent(params.owner)}/${encodeURIComponent(
        params.repo
      )}/commits?${qs.toString()}`,
      params.accessToken
    );

    const json = await readJsonUnknown(res);
    if (!res.ok || !Array.isArray(json)) {
      const errMsg = isRecord(json) ? readString(json, 'message') : undefined;
      throw new ExternalGatewayError(
        errMsg || 'Failed to fetch GitHub commit history.',
        { upstreamStatus: res.status || 400 }
      );
    }

    const commits: GithubCommitEntry[] = [];
    for (const item of json) {
      if (!isRecord(item)) continue;
      const sha = readString(item, 'sha');
      if (!sha) continue;
      const commitObj = isRecord(item.commit) ? item.commit : null;
      const commitAuthor =
        commitObj && isRecord(commitObj.author) ? commitObj.author : null;
      const authorObj = isRecord(item.author) ? item.author : null;
      const authorLogin = authorObj
        ? readString(authorObj, 'login') || null
        : null;
      const rawMessage = commitObj ? readString(commitObj, 'message') || '' : '';

      commits.push({
        sha,
        shortSha: sha.slice(0, 7),
        message: rawMessage.split('\n')[0],
        authorName:
          (commitAuthor ? readString(commitAuthor, 'name') : undefined) ||
          authorLogin ||
          'Unknown',
        authorLogin,
        date:
          (commitAuthor ? readString(commitAuthor, 'date') : undefined) || '',
        htmlUrl: readString(item, 'html_url') || '',
      });
    }

    return commits;
  }
}
