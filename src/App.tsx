import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/contexts/AuthContext";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { AppLayout } from "@/components/layout/AppLayout";
import { PlaceholderPage } from "@/components/PlaceholderPage";

import Login from "./pages/auth/Login";
import ForgotPassword from "./pages/auth/ForgotPassword";
import ResetPassword from "./pages/auth/ResetPassword";
import ChangePassword from "./pages/auth/ChangePassword";
import Dashboard from "./pages/Dashboard";
import FacultiesPage from "./pages/admin/FacultiesPage";
import DepartmentsPage from "./pages/admin/DepartmentsPage";
import GroupsPage from "./pages/admin/GroupsPage";
import ClassroomsPage from "./pages/admin/ClassroomsPage";
import AcademicCalendarPage from "./pages/admin/AcademicCalendarPage";
import StudentsPage from "./pages/admin/StudentsPage";
import UsersPage from "./pages/admin/UsersPage";
import SubjectsPage from "./pages/admin/SubjectsPage";
import CurriculumPlansPage from "./pages/admin/CurriculumPlansPage";
import AuditLogsPage from "./pages/admin/AuditLogsPage";
import SchedulePage from "./pages/SchedulePage";
import JournalPage from "./pages/JournalPage";
import RatingsPage from "./pages/RatingsPage";
import ExamsPage from "./pages/ExamsPage";
import ResultsPage from "./pages/ResultsPage";
import TeacherProfilePage from "./pages/TeacherProfilePage";
import StudentProfilePage from "./pages/StudentProfilePage";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner position="top-right" />
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            {/* Public auth routes */}
            <Route path="/login" element={<Login />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />

            {/* Forced password change (still requires session) */}
            <Route
              path="/change-password"
              element={
                <ProtectedRoute>
                  <ChangePassword />
                </ProtectedRoute>
              }
            />

            {/* Protected app */}
            <Route
              element={
                <ProtectedRoute>
                  <AppLayout />
                </ProtectedRoute>
              }
            >
              <Route path="/" element={<Navigate to="/dashboard" replace />} />
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/notifications" element={<PlaceholderPage titleKey="nav.notifications" />} />
              <Route path="/profile" element={<PlaceholderPage titleKey="common.profile" />} />
              <Route
                path="/teacher-profile"
                element={
                  <ProtectedRoute roles={["teacher", "head_of_department", "dean", "vice_dean", "curator", "super_admin"]}>
                    <TeacherProfilePage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/student-profile"
                element={
                  <ProtectedRoute roles={["student"]}>
                    <StudentProfilePage />
                  </ProtectedRoute>
                }
              />

              {/* Super admin */}
              <Route
                path="/admin/users"
                element={
                  <ProtectedRoute roles={["super_admin"]}>
                    <UsersPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/roles"
                element={
                  <ProtectedRoute roles={["super_admin"]}>
                    <PlaceholderPage titleKey="nav.roles" />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/faculties"
                element={
                  <ProtectedRoute roles={["super_admin", "rector"]}>
                    <FacultiesPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/departments"
                element={
                  <ProtectedRoute roles={["super_admin", "rector", "dean", "vice_dean", "head_of_department"]}>
                    <DepartmentsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/groups"
                element={
                  <ProtectedRoute roles={["super_admin", "rector", "dean", "vice_dean"]}>
                    <GroupsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/classrooms"
                element={
                  <ProtectedRoute roles={["super_admin", "rector", "dean", "vice_dean"]}>
                    <ClassroomsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/calendar"
                element={
                  <ProtectedRoute roles={["super_admin", "rector"]}>
                    <AcademicCalendarPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/students"
                element={
                  <ProtectedRoute roles={["super_admin", "rector", "registrar", "dean", "vice_dean", "head_of_department", "curator", "teacher"]}>
                    <StudentsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/subjects"
                element={
                  <ProtectedRoute roles={["super_admin", "rector", "academic_council", "dean", "head_of_department"]}>
                    <SubjectsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/curriculum"
                element={
                  <ProtectedRoute roles={["super_admin", "rector", "academic_council", "dean", "vice_dean"]}>
                    <CurriculumPlansPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/audit-logs"
                element={
                  <ProtectedRoute roles={["super_admin"]}>
                    <AuditLogsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/settings"
                element={
                  <ProtectedRoute roles={["super_admin"]}>
                    <PlaceholderPage titleKey="common.settings" />
                  </ProtectedRoute>
                }
              />

              {/* Phase 3-6 */}
              <Route path="/schedule" element={<SchedulePage />} />
              <Route path="/journal" element={
                <ProtectedRoute roles={["super_admin", "teacher", "head_of_department", "dean", "vice_dean", "curator"]}>
                  <JournalPage />
                </ProtectedRoute>
              } />
              <Route path="/ratings" element={
                <ProtectedRoute roles={["super_admin", "teacher", "vice_dean", "dean", "head_of_department", "curator"]}>
                  <RatingsPage />
                </ProtectedRoute>
              } />
              <Route path="/exams" element={<ExamsPage />} />
              <Route path="/results" element={<ResultsPage />} />
              <Route path="/contracts" element={<PlaceholderPage titleKey="nav.contracts" />} />
              <Route path="/library" element={<PlaceholderPage titleKey="nav.library" />} />
              <Route path="/dormitory" element={<PlaceholderPage titleKey="nav.dormitory" />} />
            </Route>

            <Route path="*" element={<NotFound />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
