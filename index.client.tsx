import type { PluginClientContext } from "@getpaseo/plugin/client";
import { BranchField } from "./client/branch-field";

export default function contribute(client: PluginClientContext) {
  client.addNewWorkspaceItem({ id: "branch", Component: BranchField });
  return () => {};
}
