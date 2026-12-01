import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate, useLocation, useParams } from "react-router-dom";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/AppSidebar";
import { Menu, Telescope } from "lucide-react";
import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/react"
import { useEffect } from "react";
import posthog from "posthog-js";

import { useScrollMemory } from "./hooks/useScrollMemory";
import { AuthProvider } from "./lib/auth";
import { FreeClusterProvider } from "./contexts/FreeClusterContext";

// ── Pages ──────────────────────────────────────────────────────────────────
import HomePage                   from "./pages/HomePage";
import TransparencyPage           from "./pages/TransparencyPage";
import ClusterListPage            from "./pages/ClusterListPage";
import WatchPage                  from "./pages/WatchPage";
import WatchVideoPage             from "./pages/WatchVideoPage";
import NarrativeIntelligencePage  from "./pages/NarrativeIntelligencePage";
import NotFound                   from "./pages/NotFound";

// ── Admin ──────────────────────────────────────────────────────────────────
import AdminLoginPage             from "./pages/AdminLoginPage";
import AdminPage                  from "./pages/AdminPage";
import AdminGuard                 from "./components/AdminGuard";

const queryClient = new QueryClient();

function OldStoryLink() {
  const { clusterId } = useParams();
  return <Navigate to={`/cluster/${clusterId}`} replace />;
}

function PostHogPageView() {
  const location = useLocation();
  useEffect(() => {
    posthog.capture("$pageview", { $current_url: window.location.href });
  }, [location]);
  return null;
}

function AppHeader() {
  return (
    <header className="h-13 flex items-center border-b bg-card px-4 shrink-0 gap-3">
      <SidebarTrigger className="flex items-center gap-2 rounded-md px-2.5 py-1.5 text-sm text-muted-foreground hover:text-foreground hover:bg-muted transition-colors">
        <Menu className="h-4 w-4" />
        <span className="text-xs font-medium tracking-wide">Menu</span>
      </SidebarTrigger>
      <div className="flex items-center gap-2 ml-1">
        <Telescope className="h-4 w-4 text-primary" />
        <span className="text-sm font-semibold tracking-tight">SCRY</span>
      </div>
    </header>
  )
}

function AppLayout() {
  const mainRef = useScrollMemory();

  return (
    <SidebarProvider defaultOpen={false}>
      <div className="flex min-h-screen w-full">

        <AppSidebar />

        <div className="flex-1 flex flex-col min-w-0">

          <AppHeader />

          <main ref={mainRef} className="flex-1 overflow-auto">
            <Routes>

              {/* Scry shows stories, breaking stories and story arcs, and how
                  outlets report them. Other sections were removed on 1 Dec 2026. */}
              <Route path="/"                   element={<HomePage />} />
              <Route path="/clusters"           element={<ClusterListPage />} />
              <Route path="/clusters/trending"  element={<ClusterListPage trending />} />
              <Route path="/cluster/:clusterId" element={<NarrativeIntelligencePage />} />
              <Route path="/watch"              element={<WatchPage />} />
              <Route path="/watch/:id"          element={<WatchVideoPage />} />
              <Route path="/transparency"       element={<TransparencyPage />} />

              {/* Old links to stories under the newsroom section */}
              <Route path="/newsroom/observatory/:clusterId" element={<OldStoryLink />} />
              <Route path="/newsroom/*"         element={<Navigate to="/clusters" replace />} />

              <Route path="*" element={<NotFound />} />

            </Routes>
          </main>

        </div>
      </div>
    </SidebarProvider>
  );
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <PostHogPageView />
        <AuthProvider>
          <FreeClusterProvider>
            {/* Admin routes — outside AppLayout so no sidebar is shown */}
            <Routes>
              <Route path="/admin/login" element={<AdminLoginPage />} />
              <Route path="/admin"       element={<AdminGuard><AdminPage /></AdminGuard>} />
              <Route path="/*"           element={<AppLayout />} />
            </Routes>
          </FreeClusterProvider>
        </AuthProvider>
        <Analytics />
        <SpeedInsights />
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
