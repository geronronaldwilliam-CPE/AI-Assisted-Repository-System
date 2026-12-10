import { Suspense } from "react";
import CPEHubWorkspace from "../workspace-client";

export default function WorkspaceRoute() {
  return (
    <Suspense fallback={<div className="min-h-screen" role="status">Loading workspace...</div>}>
      <CPEHubWorkspace />
    </Suspense>
  );
}
