import { Suspense } from "react";
import { lazyRetry as lazy } from "@/lib/lazyRetry";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { ThemeProvider } from "next-themes";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/contexts/AuthContext";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { SmartLayout, SmartLayoutAuto } from "@/components/smart/SmartLayout";
import { UnifiedAISystem } from "./components/ai/UnifiedAISystem";
import { LoadingScreen } from "./components/layout/LoadingScreen";

// Route modules
import { AdminRoutes } from "./routes/AdminRoutes";
import { StudentRoutes } from "./routes/StudentRoutes";
import { TeacherRoutes } from "./routes/TeacherRoutes";
import { DeanRoutes, ViceDeanRoutes } from "./routes/DeanRoutes";
import { AIScheduleRoutes } from "./routes/AIScheduleRoutes";
import {
  RectorRoutes,
  AcademicCouncilRoutes,
  HodRoutes,
  CuratorRoutes,
  RegistrarRoutes,
  LibrarianRoutes,
  DormitoryRoutes,
  ExamManagerRoutes,
  TestCenterRoutes,
  ParentRoutes,
  SharedProfileRoutes,
} from "./routes/OtherRoutes";

// Public pages
const Login = lazy(() => import("./pages/auth/Login"));
const ForgotPassword = lazy(() => import("./pages/auth/ForgotPassword"));
const ResetPassword = lazy(() => import("./pages/auth/ResetPassword"));
const StudentIntakeFormPage = lazy(() => import("./pages/public/StudentIntakeFormPage"));
const ChangePassword = lazy(() => import("./pages/auth/ChangePassword"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const StudentProfilePage = lazy(() => import("./pages/StudentProfilePage"));
const TeacherProfilePage = lazy(() => import("./pages/TeacherProfilePage"));
const NotFound = lazy(() => import("./pages/NotFound"));
const AIScheduleLayout = lazy(() => import("./pages/vice-dean/ai-schedule/AIScheduleLayout"));
const AboutPage = lazy(() => import("./pages/public/AboutPage"));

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
  <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false} storageKey="smart-ums-theme">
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
              <Route path="/intake/:token" element={<StudentIntakeFormPage />} />
              <Route path="/change-password" element={<ProtectedRoute><ChangePassword /></ProtectedRoute>} />
              <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/" element={<Navigate to="/login" replace />} />

              {/* ── Role-based routes (Modularized) ─────────────────────────── */}
              
              {/* Super Admin */}
              <Route element={<ProtectedRoute roles={["super_admin"]}><SmartLayout role="super_admin" /></ProtectedRoute>}>
                {AdminRoutes}
              </Route>

              {/* Rector */}
              <Route element={<ProtectedRoute roles={["rector", "super_admin"]}><SmartLayout role="rector" /></ProtectedRoute>}>
                {RectorRoutes}
              </Route>

              {/* Academic Council */}
              <Route element={<ProtectedRoute roles={["academic_council", "super_admin"]}><SmartLayout role="academic_council" /></ProtectedRoute>}>
                {AcademicCouncilRoutes}
              </Route>

              {/* Dean */}
              <Route element={<ProtectedRoute roles={["dean", "super_admin"]}><SmartLayout role="dean" /></ProtectedRoute>}>
                {DeanRoutes}
              </Route>

              {/* Vice Dean */}
              <Route element={<ProtectedRoute roles={["vice_dean", "dean", "super_admin"]}><SmartLayout role="vice_dean" /></ProtectedRoute>}>
                {ViceDeanRoutes}
              </Route>

              {/* Vice Dean — AI Schedule Management Center (standalone environment, own layout) */}
              <Route element={<ProtectedRoute roles={["vice_dean", "dean", "super_admin"]}><AIScheduleLayout /></ProtectedRoute>}>
                {AIScheduleRoutes}
              </Route>

              {/* Head of Department */}
              <Route element={<ProtectedRoute roles={["head_of_department", "super_admin"]}><SmartLayout role="head_of_department" /></ProtectedRoute>}>
                {HodRoutes}
              </Route>

              {/* Teacher */}
              <Route element={<ProtectedRoute roles={["teacher", "super_admin"]}><SmartLayout role="teacher" /></ProtectedRoute>}>
                {TeacherRoutes}
              </Route>

              {/* Curator */}
              <Route element={<ProtectedRoute roles={["curator", "super_admin"]}><SmartLayout role="curator" /></ProtectedRoute>}>
                {CuratorRoutes}
              </Route>

              {/* Student */}
              <Route element={<ProtectedRoute roles={["student"]}><SmartLayout role="student" /></ProtectedRoute>}>
                {StudentRoutes}
              </Route>

              {/* Parent */}
              <Route element={<ProtectedRoute roles={["parent", "super_admin"]}><SmartLayout role="parent" /></ProtectedRoute>}>
                {ParentRoutes}
              </Route>

              {/* Registrar */}
              <Route element={<ProtectedRoute roles={["registrar", "super_admin"]}><SmartLayout role="registrar" /></ProtectedRoute>}>
                {RegistrarRoutes}
              </Route>

              {/* Librarian */}
              <Route element={<ProtectedRoute roles={["librarian", "super_admin"]}><SmartLayout role="librarian" /></ProtectedRoute>}>
                {LibrarianRoutes}
              </Route>

              {/* Dormitory */}
              <Route element={<ProtectedRoute roles={["dormitory_manager", "super_admin"]}><SmartLayout role="dormitory_manager" /></ProtectedRoute>}>
                {DormitoryRoutes}
              </Route>

              {/* Exam Manager */}
              <Route element={<ProtectedRoute roles={["exam_manager", "super_admin"]}><SmartLayout role="exam_manager" /></ProtectedRoute>}>
                {ExamManagerRoutes}
              </Route>

              {/* Test Center */}
              <Route element={<ProtectedRoute roles={["test_center_admin", "super_admin"]}><SmartLayout role="test_center_admin" /></ProtectedRoute>}>
                {TestCenterRoutes}
              </Route>

              {/*
                Shared profile viewer (student/teacher 360) — registered ONCE here,
                not duplicated per role. Duplicating it under every role's pathless
                wrapper (as before) meant React Router always resolved the FIRST
                declared copy (Rector's) regardless of which role actually clicked
                through, so every non-Rector/super_admin viewer got bounced back to
                their own dashboard by that copy's role check. SmartLayoutAuto reads
                the signed-in user's own activeRole/primaryRole instead of a
                hardcoded one, so the sidebar still matches whoever is viewing.
              */}
              <Route element={<ProtectedRoute roles={["rector", "super_admin", "academic_council", "head_of_department", "curator", "registrar", "exam_manager", "test_center_admin", "parent", "dormitory_manager", "dean", "vice_dean", "librarian"]}><SmartLayoutAuto /></ProtectedRoute>}>
                {SharedProfileRoutes}
              </Route>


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
  </ThemeProvider>
);

export default App;
