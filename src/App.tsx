import { lazy, Suspense } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/contexts/AuthContext";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { SmartLayout } from "@/components/smart/SmartLayout";
import { UnifiedAISystem } from "./components/ai/UnifiedAISystem";
import { LoadingScreen } from "./components/layout/LoadingScreen";

// Route modules
import { AdminRoutes } from "./routes/AdminRoutes";
import { StudentRoutes } from "./routes/StudentRoutes";
import { TeacherRoutes } from "./routes/TeacherRoutes";
import { DeanRoutes, ViceDeanRoutes } from "./routes/DeanRoutes";
import { OtherRoutes } from "./routes/OtherRoutes";

// Public pages
const Login = lazy(() => import("./pages/auth/Login"));
const ForgotPassword = lazy(() => import("./pages/auth/ForgotPassword"));
const ResetPassword = lazy(() => import("./pages/auth/ResetPassword"));
const ChangePassword = lazy(() => import("./pages/auth/ChangePassword"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const StudentProfilePage = lazy(() => import("./pages/StudentProfilePage"));
const TeacherProfilePage = lazy(() => import("./pages/TeacherProfilePage"));
const NotFound = lazy(() => import("./pages/NotFound"));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      gcTime: 5 * 60_000,
      refetchOnWindowFocus: false,
      retry: 1,
    },
    mutations: {
      retry: 0,
    },
  },
});

const App = () => (
  <QueryClientProvider client={queryClient}>
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <AuthProvider>
        <TooltipProvider>
          <Suspense fallback={<LoadingScreen />}>
            <Routes>
              {/* ── Public auth routes ─────────────────────────────────────── */}
              <Route path="/login" element={<Login />} />
              <Route path="/forgot-password" element={<ForgotPassword />} />
              <Route path="/reset-password" element={<ResetPassword />} />
              <Route path="/change-password" element={<ProtectedRoute><ChangePassword /></ProtectedRoute>} />
              <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
              <Route path="/" element={<Navigate to="/login" replace />} />

              {/* ── Role-based routes (Modularized) ─────────────────────────── */}
              
              {/* Super Admin */}
              <Route element={<ProtectedRoute roles={["super_admin"]}><SmartLayout role="super_admin" /></ProtectedRoute>}>
                {AdminRoutes}
              </Route>

              {/* Rector */}
              <Route element={<ProtectedRoute roles={["rector", "super_admin"]}><SmartLayout role="rector" /></ProtectedRoute>}>
                {OtherRoutes}
              </Route>

              {/* Academic Council */}
              <Route element={<ProtectedRoute roles={["academic_council", "super_admin"]}><SmartLayout role="academic_council" /></ProtectedRoute>}>
                {OtherRoutes}
              </Route>

              {/* Dean */}
              <Route element={<ProtectedRoute roles={["dean", "super_admin"]}><SmartLayout role="dean" /></ProtectedRoute>}>
                {DeanRoutes}
              </Route>

              {/* Vice Dean */}
              <Route element={<ProtectedRoute roles={["vice_dean", "dean", "super_admin"]}><SmartLayout role="vice_dean" /></ProtectedRoute>}>
                {ViceDeanRoutes}
              </Route>

              {/* Head of Department */}
              <Route element={<ProtectedRoute roles={["head_of_department", "super_admin"]}><SmartLayout role="head_of_department" /></ProtectedRoute>}>
                {OtherRoutes}
              </Route>

              {/* Teacher */}
              <Route element={<ProtectedRoute roles={["teacher", "super_admin"]}><SmartLayout role="teacher" /></ProtectedRoute>}>
                {TeacherRoutes}
              </Route>

              {/* Curator */}
              <Route element={<ProtectedRoute roles={["curator", "super_admin"]}><SmartLayout role="curator" /></ProtectedRoute>}>
                {OtherRoutes}
              </Route>

              {/* Student */}
              <Route element={<ProtectedRoute roles={["student"]}><SmartLayout role="student" /></ProtectedRoute>}>
                {StudentRoutes}
              </Route>

              {/* Parent */}
              <Route element={<ProtectedRoute roles={["parent", "super_admin"]}><SmartLayout role="parent" /></ProtectedRoute>}>
                {OtherRoutes}
              </Route>

              {/* Registrar */}
              <Route element={<ProtectedRoute roles={["registrar", "super_admin"]}><SmartLayout role="registrar" /></ProtectedRoute>}>
                {OtherRoutes}
              </Route>

              {/* Librarian */}
              <Route element={<ProtectedRoute roles={["librarian", "super_admin"]}><SmartLayout role="librarian" /></ProtectedRoute>}>
                {OtherRoutes}
              </Route>

              {/* Dormitory */}
              <Route element={<ProtectedRoute roles={["dormitory_manager", "super_admin"]}><SmartLayout role="dormitory_manager" /></ProtectedRoute>}>
                {OtherRoutes}
              </Route>

              {/* Exam Manager */}
              <Route element={<ProtectedRoute roles={["exam_manager", "super_admin"]}><SmartLayout role="exam_manager" /></ProtectedRoute>}>
                {OtherRoutes}
              </Route>

              {/* Test Center */}
              <Route element={<ProtectedRoute roles={["test_center_admin", "super_admin"]}><SmartLayout role="test_center_admin" /></ProtectedRoute>}>
                {OtherRoutes}
              </Route>

              {/* ── Shared student profile (dean/vice_dean/curator/registrar) ── */}
              <Route path="/shared/students/:studentId" element={<ProtectedRoute roles={["super_admin", "rector", "dean", "vice_dean", "curator", "registrar", "head_of_department"]}><StudentProfilePage /></ProtectedRoute>} />
              <Route path="/shared/teachers/:teacherId" element={<ProtectedRoute roles={["super_admin", "rector", "dean", "vice_dean", "head_of_department", "registrar"]}><TeacherProfilePage /></ProtectedRoute>} />

              {/* ── 404 ────────────────────────────────────────────────────── */}
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
          <UnifiedAISystem />
          <Toaster />
          <Sonner position="top-right" />
        </TooltipProvider>
      </AuthProvider>
    </BrowserRouter>
  </QueryClientProvider>
);

export default App;
