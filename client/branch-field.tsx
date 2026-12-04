import { useNewWorkspace, useRpc, useTranslation } from "@getpaseo/plugin/client";
import { Select } from "@getpaseo/plugin/client/ui";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useMemo } from "react";
import {
  branchRunRpc,
  branchStatusRpc,
  type BranchOperation,
  type BranchStatus,
} from "../shared/branch";
import { messages } from "./messages";

type Choice = "status" | BranchOperation;

const REFRESH_INTERVAL_MS = 30_000;

/** The branch line: name, commits behind and ahead of upstream, and a dot for local changes. */
function summarize(status: Extract<BranchStatus, { isGit: true }>, name: string): string {
  const parts = [name];
  if (status.upstream && (status.behind > 0 || status.ahead > 0)) {
    parts.push(`↓${status.behind} ↑${status.ahead}`);
  }
  if (status.dirty) parts.push("●");
  return parts.join("  ");
}

/**
 * A New workspace field that shows the selected project's current branch and pulls or fetches it
 * before the workspace is created.
 */
export function BranchField() {
  const newWorkspace = useNewWorkspace();
  const { t } = useTranslation(messages);
  const queryClient = useQueryClient();
  const getStatus = useRpc(branchStatusRpc);
  const runOperation = useRpc(branchRunRpc);
  const projectId = newWorkspace.project?.id ?? null;
  const queryKey = useMemo(
    () => ["paseo-branch-op", "status", newWorkspace.host.id, projectId] as const,
    [newWorkspace.host.id, projectId],
  );

  const status = useQuery({
    queryKey,
    queryFn: () => getStatus({ projectId: projectId ?? "" }),
    enabled: projectId !== null,
    refetchInterval: REFRESH_INTERVAL_MS,
  });

  const run = useCallback(
    async (operation: BranchOperation) => {
      if (!projectId) return;
      try {
        queryClient.setQueryData(queryKey, await runOperation({ projectId, operation }));
      } finally {
        await queryClient.invalidateQueries({ queryKey });
      }
    },
    [projectId, queryClient, queryKey, runOperation],
  );

  const onValueChange = useCallback(
    async ({ value }: { value: Choice }) => {
      if (value !== "status") await run(value);
    },
    [run],
  );

  const options = useMemo(() => {
    const data = status.data;
    if (!data) {
      const label = status.isError ? t("unavailable") : t("loading");
      return [
        { value: "status" as Choice, label, description: status.error?.message },
        { value: "fetch" as Choice, label: t("fetch"), description: t("fetchDescription") },
      ];
    }
    if (!data.isGit) return null;
    const details = [data.upstream ? t("tracking", { upstream: data.upstream }) : t("noUpstream")];
    if (data.dirty) details.push(t("dirty"));
    const choices: { value: Choice; label: string; description?: string }[] = [
      {
        value: "status",
        label: summarize(
          data,
          data.branch ?? (data.head ? t("detached", { head: data.head }) : t("noCommits")),
        ),
        description: details.join(" · "),
      },
    ];
    if (data.upstream) {
      const behind = data.behind > 0 ? ` (↓${data.behind})` : "";
      choices.push({ value: "pull", label: `${t("pull")}${behind}`, description: t("pullDescription") });
    }
    choices.push({ value: "fetch", label: t("fetch"), description: t("fetchDescription") });
    return choices;
  }, [status.data, status.error, status.isError, t]);

  if (!projectId || !options) return null;
  return (
    <Select
      title={t("title")}
      icon="GitBranch"
      value="status"
      options={options}
      onValueChange={onValueChange}
    />
  );
}
