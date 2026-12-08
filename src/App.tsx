"use client";
import { AppShell } from "@/components/shell/AppShell";
import { Empty } from "@/components/ui/primitives";
import { RouterProvider, R, useRouter } from "@/lib/router";
import { StoreProvider, useStore } from "@/state/store";
import { UIProvider } from "@/state/ui";
import { Attention } from "@/screens/Attention";
import { Home } from "@/screens/Home";
import { Library } from "@/screens/Library";
import { NewProject } from "@/screens/NewProject";
import { Projects } from "@/screens/Projects";
import { Settings } from "@/screens/Settings";
import { ProjectRoutes } from "@/screens/project/ProjectRoutes";

function Routes() {
  const { route, go } = useRouter();
  const { state } = useStore();
  switch (route.name) {
    case "home":
      return <Home />;
    case "attention":
      return <Attention />;
    case "projects":
      return <Projects />;
    case "new-project":
      return <NewProject key={route.template ?? "blank"} />;
    case "settings":
      return <Settings />;
    case "library":
      return <Library />;
    case "project": {
      const p = state.projects.find((x) => x.id === route.projectId);
      if (!p)
        return (
          <Empty icon="proj" title="This project does not exist in the sample data" action={<button className="btn" onClick={() => go(R.projects())}>See all projects</button>}>
            It may have been created before a reset of the sample data.
          </Empty>
        );
      if (p.workspaceId !== state.workspaceId)
        return (
          <Empty icon="building" title={`${p.name} is in another workspace`} action={<button className="btn" onClick={() => go(R.home())}>Go home</button>}>
            Switch workspace from the project selector to open it.
          </Empty>
        );
      return <ProjectRoutes project={p} />;
    }
  }
}

export function App() {
  return (
    <StoreProvider>
      <RouterProvider>
        <UIProvider>
          <AppShell>
            <Routes />
          </AppShell>
        </UIProvider>
      </RouterProvider>
    </StoreProvider>
  );
}
