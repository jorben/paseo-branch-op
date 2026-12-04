import { defineTranslations } from "@getpaseo/plugin/client";

export const messages = defineTranslations({
  resources: {
    en: {
      title: "Branch",
      loading: "Checking branch…",
      unavailable: "Branch status unavailable",
      detached: "Detached at {{head}}",
      noCommits: "No commits yet",
      tracking: "Tracking {{upstream}}",
      noUpstream: "No upstream branch",
      dirty: "uncommitted changes",
      pull: "Pull",
      pullDescription:
        "git pull --ff-only in the project directory. Local workspaces on this directory see the update too.",
      fetch: "Refresh",
      fetchDescription: "git fetch --prune, then recount commits ahead and behind",
    },
    "zh-CN": {
      title: "分支",
      loading: "正在读取分支…",
      unavailable: "无法读取分支状态",
      detached: "游离于 {{head}}",
      noCommits: "尚无提交",
      tracking: "跟踪 {{upstream}}",
      noUpstream: "未设置上游分支",
      dirty: "有未提交改动",
      pull: "拉取",
      pullDescription:
        "在项目目录执行 git pull --ff-only，使用该目录的本地工作区也会随之更新。",
      fetch: "刷新",
      fetchDescription: "执行 git fetch --prune，并重新计算领先/落后的提交数",
    },
  },
});
