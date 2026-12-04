import type { PluginServerContext } from "@getpaseo/plugin/server";
import { getBranchStatus, runBranchOperation, switchBranch } from "./server/git";
import { branchRunRpc, branchStatusRpc, branchSwitchRpc } from "./shared/branch";

export default function contribute(server: PluginServerContext) {
  server.handle(branchStatusRpc, getBranchStatus);
  server.handle(branchRunRpc, runBranchOperation);
  server.handle(branchSwitchRpc, switchBranch);
  return () => {};
}
