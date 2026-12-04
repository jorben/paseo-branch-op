import {
  type PluginIconProps,
  type PluginNewWorkspaceItemProps,
  useNewWorkspace,
  useRpc,
  useTranslation,
} from "@getpaseo/plugin/client";
import { Icon, Select, useToast } from "@getpaseo/plugin/client/ui";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { type ComponentType, useCallback, useMemo } from "react";
import { View } from "react-native";
import { branchRunRpc, branchStatusRpc, type BranchOperation } from "../shared/branch";
import { messages } from "./messages";

type Choice = "status" | BranchOperation;
type Option = { value: Choice; label: string; description?: string };

const REFRESH_INTERVAL_MS = 30_000;

/**
 * The branch glyph, with a small accent dot when upstream has commits to pull. The host colours
 * and sizes it like its own field icons; the dot is the only state the badge carries.
 */
function branchIcon(indicatorColor: string | null): ComponentType<PluginIconProps> {
  return function BranchIcon({ size, color }: PluginIconProps) {
    const dot = Math.max(5, Math.round(size * 0.4));
    return (
      <View style={{ width: size, height: size }}>
        <Icon name="GitBranch" size={size} color={color} />
        {indicatorColor ? (
          <View
            style={{
              position: "absolute",
              top: -1,
              right: -1,
              width: dot,
              height: dot,
              borderRadius: dot / 2,
              backgroundColor: indicatorColor,
            }}
          />
        ) : null}
      </View>
    );
  };
}

/**
 * A New workspace field that shows the selected project's current branch, and pulls or fetches it
 * before the workspace is created. The badge shows only the branch name; the list carries the
 * details.
 */
export function BranchField({ theme }: PluginNewWorkspaceItemProps) {
  const newWorkspace = useNewWorkspace();
  const { t } = useTranslation(messages);
  const toast = useToast();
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
  const data = status.data;
  const behind = data?.isGit ? data.behind : 0;

  const onValueChange = useCallback(
    async ({ value }: { value: Choice }) => {
      if (value === "status" || !projectId) return;
      try {
        const next = await runOperation({ projectId, operation: value });
        queryClient.setQueryData(queryKey, next);
        const behindAfter = next.isGit && next.upstream ? next.behind : 0;
        const message =
          value === "pull"
            ? t("pulled")
            : behindAfter > 0
              ? `${t("fetched")} · ${t("behind", { count: behindAfter })}`
              : t("upToDate");
        toast.show(message, { variant: "success" });
      } finally {
        await queryClient.invalidateQueries({ queryKey });
      }
    },
    [projectId, queryClient, queryKey, runOperation, t, toast],
  );

  const icon = useMemo(
    () => branchIcon(behind > 0 ? theme.colors.accent : null),
    [behind, theme.colors.accent],
  );

  const options = useMemo((): Option[] | null => {
    if (!data) {
      const fetchOption: Option = { value: "fetch", label: t("fetch"), description: t("fetchHint") };
      const description = status.error ? t("unavailable", { error: status.error.message }) : undefined;
      return [{ value: "status", label: t("title"), description }, fetchOption];
    }
    if (!data.isGit) return null;

    const name = data.branch ?? (data.head ? t("detached", { head: data.head }) : t("noCommits"));
    const sync: string[] = [];
    if (data.upstream) {
      if (data.behind > 0) sync.push(t("behind", { count: data.behind }));
      if (data.ahead > 0) sync.push(t("ahead", { count: data.ahead }));
      if (sync.length === 0) sync.push(t("upToDate"));
    }
    const details = [
      data.upstream ? t("tracking", { upstream: data.upstream }) : t("noUpstream"),
      ...sync,
      ...(data.dirty ? [t("dirty")] : []),
    ];

    const choices: Option[] = [{ value: "status", label: name, description: details.join(" · ") }];
    if (data.upstream) {
      const pullDetails = [data.behind > 0 ? t("behind", { count: data.behind }) : t("upToDate"), t("pullHint")];
      choices.push({ value: "pull", label: t("pull"), description: pullDetails.join(" · ") });
    }
    choices.push({ value: "fetch", label: t("fetch"), description: t("fetchHint") });
    return choices;
  }, [data, status.error, t]);

  if (!projectId || !options) return null;
  return (
    <Select title={t("title")} icon={icon} value="status" options={options} onValueChange={onValueChange} />
  );
}
