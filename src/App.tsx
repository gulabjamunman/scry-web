import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate, useLocation, useParams } from "react-router-dom";
import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/react"
import { useEffect } from "react";
import posthog from "posthog-js";

import { useScrollMemory } from "./hooks/useScrollMemory";
import { AuthProvider } from "./lib/auth";
import { FreeClusterProvider } from "./contexts/FreeClusterContext";

// ── Pages ──────────────────────────────────────────────────────────────────
import FeedPage                   from "./pages/FeedPage";
import WatchPage                  from "./pages/WatchPage";
import WatchVideoPage             from "./pages/WatchVideoPage";
import NarrativeIntelligencePage  from "./pages/NarrativeIntelligencePage";
import NotFound                   from "./pages/NotFound";

// ── Admin ──────────────────────────────────────────────────────────────────
import AdminLoginPage             from "./pages/AdminLoginPage";
import AdminPage                  from "./pages/AdminPage";
import AdminInstagramPage                  from "./pages/AdminInstagramPage";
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

function AppLayout() {
  const mainRef = useScrollMemory();

  return (
    <div className="flex min-h-screen w-full">
        <div className="flex-1 flex flex-col min-w-0">

          <main ref={mainRef} className="flex-1 overflow-auto">
            <Routes>

              {/* One feed of stories (breaking first, everything searchable, YouTube
                  coverage mixed in) and a page per story. Other sections were removed on 1 Dec 2026. */}
              <Route path="/"                   element={<FeedPage />} />
              <Route path="/cluster/:clusterId" element={<NarrativeIntelligencePage />} />
              <Route path="/watch"              element={<WatchPage />} />
              <Route path="/watch/:id"          element={<WatchVideoPage />} />
              <Route path="/clusters"           element={<Navigate to="/" replace />} />
              <Route path="/clusters/trending"  element={<Navigate to="/" replace />} />

              {/* Old links to stories under the newsroom section */}
              <Route path="/newsroom/observatory/:clusterId" element={<OldStoryLink />} />
              <Route path="/newsroom/*"         element={<Navigate to="/" replace />} />

              <Route path="*" element={<NotFound />} />

            </Routes>
          </main>

        </div>
    </div>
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
              <Route path="/admin/instagram" element={<AdminGuard><AdminInstagramPage /></AdminGuard>} />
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
