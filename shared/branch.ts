import { defineRpc } from "@getpaseo/plugin";
import { z } from "zod";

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
