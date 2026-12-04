import type { PluginServerContext } from "@getpaseo/plugin/server";
import { getBranchStatus, runBranchOperation } from "./server/git";
import { branchRunRpc, branchStatusRpc } from "./shared/branch";

export default function contribute(server: PluginServerContext) {
  server.handle(branchStatusRpc, getBranchStatus);
  server.handle(branchRunRpc, runBranchOperation);
  return () => {};
}
