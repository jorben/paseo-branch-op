import type { RpcInput } from "@getpaseo/plugin";
import { execCommand, type PluginHandlerContext } from "@getpaseo/plugin/server";
import type {
  BranchOperation,
  BranchStatus,
  branchRunRpc,
  branchStatusRpc,
} from "../shared/branch";

const STATUS_TIMEOUT_MS = 15_000;
const NETWORK_TIMEOUT_MS = 120_000;

/** Never wait on a credential prompt: the daemon has no terminal to answer it. */
const GIT_ENV: NodeJS.ProcessEnv = {
  ...process.env,
  GIT_TERMINAL_PROMPT: "0",
  GIT_OPTIONAL_LOCKS: "0",
};

/** One network operation per checkout at a time. */
const runningRoots = new Set<string>();

/**
 * Resolves the project's root directory on the daemon. The client only names a project, so the
 * plugin never runs git in a directory that is not a registered project.
 */
async function resolveProjectRoot(paseo: PluginHandlerContext["paseo"], projectId: string) {
  const { projects } = await paseo.projects.list();
  const project = projects.find((candidate) => candidate.projectId === projectId);
  if (!project) throw new Error(`Project not found: ${projectId}`);
  return project.projectRootPath;
}

async function git(cwd: string, args: string[], timeout: number) {
  try {
    return await execCommand("git", args, { cwd, env: GIT_ENV, timeout, maxBuffer: 8 * 1024 * 1024 });
  } catch (error) {
    throw new Error(describeGitError(args, error));
  }
}

function describeGitError(args: string[], error: unknown): string {
  const command = `git ${args.join(" ")}`;
  if (error && typeof error === "object") {
    const { stderr, stdout, killed, message } = error as {
      stderr?: unknown;
      stdout?: unknown;
      killed?: boolean;
      message?: unknown;
    };
    if (killed) return `${command} timed out`;
    const output = [stderr, stdout]
      .filter((part): part is string => typeof part === "string")
      .map((part) => part.trim())
      .find((part) => part.length > 0);
    if (output) return `${command} failed: ${output}`;
    if (typeof message === "string") return `${command} failed: ${message}`;
  }
  return `${command} failed`;
}

async function isGitCheckout(cwd: string): Promise<boolean> {
  try {
    const { stdout } = await execCommand("git", ["rev-parse", "--is-inside-work-tree"], {
      cwd,
      env: GIT_ENV,
      timeout: STATUS_TIMEOUT_MS,
    });
    return stdout.trim() === "true";
  } catch {
    return false;
  }
}

/** Parses `git status --porcelain=v2 --branch`. */
export function parseStatus(output: string): Extract<BranchStatus, { isGit: true }> {
  let branch: string | null = null;
  let head: string | null = null;
  let upstream: string | null = null;
  let ahead = 0;
  let behind = 0;
  let dirty = false;
  for (const line of output.split("\n")) {
    if (!line) continue;
    if (!line.startsWith("# ")) {
      dirty = true;
      continue;
    }
    const [key, ...rest] = line.slice(2).split(" ");
    const value = rest.join(" ");
    if (key === "branch.oid") head = value === "(initial)" ? null : value.slice(0, 7);
    else if (key === "branch.head") branch = value === "(detached)" ? null : value;
    else if (key === "branch.upstream") upstream = value || null;
    else if (key === "branch.ab") {
      const match = /^\+(\d+) -(\d+)$/.exec(value);
      if (match) {
        ahead = Number(match[1]);
        behind = Number(match[2]);
      }
    }
  }
  return { isGit: true, branch, head, upstream, ahead, behind, dirty };
}

async function readStatus(cwd: string): Promise<BranchStatus> {
  if (!(await isGitCheckout(cwd))) return { isGit: false };
  const { stdout } = await git(
    cwd,
    ["status", "--porcelain=v2", "--branch", "--untracked-files=normal"],
    STATUS_TIMEOUT_MS,
  );
  return parseStatus(stdout);
}

const OPERATION_ARGS: Record<BranchOperation, string[]> = {
  pull: ["pull", "--ff-only"],
  fetch: ["fetch", "--prune"],
};

export async function getBranchStatus(
  { projectId }: RpcInput<typeof branchStatusRpc>,
  { paseo }: PluginHandlerContext,
): Promise<BranchStatus> {
  return readStatus(await resolveProjectRoot(paseo, projectId));
}

export async function runBranchOperation(
  { projectId, operation }: RpcInput<typeof branchRunRpc>,
  { paseo }: PluginHandlerContext,
): Promise<BranchStatus> {
  const root = await resolveProjectRoot(paseo, projectId);
  if (!(await isGitCheckout(root))) throw new Error(`${root} is not a Git checkout`);
  if (runningRoots.has(root)) throw new Error(`A Git operation is already running in ${root}`);
  runningRoots.add(root);
  try {
    await git(root, OPERATION_ARGS[operation], NETWORK_TIMEOUT_MS);
  } finally {
    runningRoots.delete(root);
  }
  return readStatus(root);
}
