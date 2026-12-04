import { defineRpc } from "@getpaseo/plugin";
import { z } from "zod";

/** A branch other than the current one, newest commit first. */
export const branchRefSchema = z.object({
  /** `feature/foo` for a local branch, `origin/feature/foo` for a remote one. */
  name: z.string(),
  /** Unix seconds of the branch's newest commit. */
  committedAt: z.number().int(),
});

export type BranchRef = z.infer<typeof branchRefSchema>;

/** The checkout state of a project's root directory. */
export const branchStatusSchema = z.discriminatedUnion("isGit", [
  z.object({ isGit: z.literal(false) }),
  z.object({
    isGit: z.literal(true),
    /** The current branch, or null on a detached HEAD. */
    branch: z.string().nullable(),
    /** The short commit id HEAD points at, or null before the first commit. */
    head: z.string().nullable(),
    /** The upstream branch, such as `origin/main`, or null when none is set. */
    upstream: z.string().nullable(),
    ahead: z.number().int().nonnegative(),
    behind: z.number().int().nonnegative(),
    /** Tracked changes or untracked files in the working tree. */
    dirty: z.boolean(),
    /** Local branches other than the current one. */
    localBranches: z.array(branchRefSchema),
    /** Remote branches with no local branch of the same name. */
    remoteBranches: z.array(branchRefSchema),
  }),
]);

export type BranchStatus = z.infer<typeof branchStatusSchema>;

export const branchStatusRpc = defineRpc({
  name: "branch-op.status",
  input: z.object({ projectId: z.string().min(1) }),
  output: branchStatusSchema,
});

export const branchOperationSchema = z.enum(["pull", "fetch"]);

export type BranchOperation = z.infer<typeof branchOperationSchema>;

export const branchRunRpc = defineRpc({
  name: "branch-op.run",
  input: z.object({ projectId: z.string().min(1), operation: branchOperationSchema }),
  output: branchStatusSchema,
});

/**
 * Switches the project directory to `branch`. A remote branch, such as `origin/foo`, creates a
 * local `foo` that tracks it.
 */
export const branchSwitchRpc = defineRpc({
  name: "branch-op.switch",
  input: z.object({
    projectId: z.string().min(1),
    kind: z.enum(["local", "remote"]),
    branch: z.string().min(1),
  }),
  output: branchStatusSchema,
});
