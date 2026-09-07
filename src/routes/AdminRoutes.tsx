import { lazyRetry as lazy } from "@/lib/lazyRetry";
import { Route } from "react-router-dom";

const SuperAdminDashboard = lazy(() => import("../pages/super-admin/SuperAdminDashboard"));
const UsersPage = lazy(() => import("../pages/admin/UsersPage"));
const FacultiesPage = lazy(() => import("../pages/admin/FacultiesPage"));
const FacultyDetailPage = lazy(() => import("../pages/admin/FacultyDetailPage"));
const DepartmentDetailPage = lazy(() => import("../pages/admin/DepartmentDetailPage"));
const GroupDetailPage = lazy(() => import("../pages/admin/GroupDetailPage"));
const DepartmentsPage = lazy(() => import("../pages/admin/DepartmentsPage"));
const GroupsPage = lazy(() => import("../pages/admin/GroupsPage"));
const StudentsPage = lazy(() => import("../pages/admin/StudentsPage"));
const ClassroomsPage = lazy(() => import("../pages/admin/ClassroomsPage"));
const SubjectsPage = lazy(() => import("../pages/admin/SubjectsPage"));
const CurriculumPlansPage = lazy(() => import("../pages/admin/CurriculumPlansPage"));
const SyllabusPage = lazy(() => import("../pages/SyllabusPage"));
const HomeworkPage = lazy(() => import("../pages/HomeworkPage"));
const SchedulePage = lazy(() => import("../pages/SchedulePage"));
const JournalPage = lazy(() => import("../pages/JournalPage"));
const SuperAdminJournalPage = lazy(() => import("../pages/super-admin/SuperAdminJournalPage"));
const RatingsPage = lazy(() => import("../pages/RatingsPage"));
const ExamsPage = lazy(() => import("../pages/ExamsPage"));
const ResultsPage = lazy(() => import("../pages/ResultsPage"));
const ContractsPage = lazy(() => import("../pages/ContractsPage"));
const LibraryPage = lazy(() => import("../pages/LibraryPage"));
const AdminDormitoryPage = lazy(() => import("../pages/admin/AdminDormitoryPage"));
const DormitoryDetailPage = lazy(() => import("../pages/admin/DormitoryDetailPage"));
const AnnouncementsPage = lazy(() => import("../pages/AnnouncementsPage"));
const AuditLogsPage = lazy(() => import("../pages/admin/AuditLogsPage"));
const AcademicCalendarPage = lazy(() => import("../pages/admin/AcademicCalendarPage"));
const DocumentOperationsCenterPage = lazy(() => import("../pages/admin/approvals/DocumentOperationsCenterPage"));
const AdminDocumentViewerPage = lazy(() => import("../pages/admin/approvals/AdminDocumentViewerPage"));
const DataExchangeCenterPage = lazy(() => import("../pages/admin/data-exchange/DataExchangeCenterPage"));
const AIOperationsCenterPage = lazy(() => import("../pages/admin/ai-ops/AIOperationsCenterPage"));
const RolesPage = lazy(() => import("../pages/admin/RolesPage"));
const SystemControlCenterPage = lazy(() => import("../pages/admin/system-control/SystemControlCenterPage"));
const RatingPeriodsPage = lazy(() => import("../pages/RatingPeriodsPage"));
const ProfilePage = lazy(() => import("../pages/ProfilePage"));
const TeacherProfilePage = lazy(() => import("../pages/TeacherProfilePage"));
const StudentProfilePage = lazy(() => import("../pages/StudentProfilePage"));

export const AdminRoutes = (
  <>
    <Route path="/super-admin"                element={<SuperAdminDashboard />} />
    <Route path="/super-admin/users"          element={<UsersPage />} />
    <Route path="/super-admin/teachers/:teacherId" element={<TeacherProfilePage />} />
    <Route path="/super-admin/students/:studentId" element={<StudentProfilePage />} />
    <Route path="/super-admin/faculties"      element={<FacultiesPage />} />
    <Route path="/super-admin/faculties/:id"  element={<FacultyDetailPage />} />
    <Route path="/super-admin/departments/:id" element={<DepartmentDetailPage />} />
    <Route path="/super-admin/groups/:id"     element={<GroupDetailPage />} />
    <Route path="/super-admin/departments"    element={<DepartmentsPage />} />
    <Route path="/super-admin/groups"         element={<GroupsPage />} />
    <Route path="/super-admin/students"       element={<StudentsPage />} />
    <Route path="/super-admin/classrooms"     element={<ClassroomsPage />} />
    <Route path="/super-admin/subjects"       element={<SubjectsPage />} />
    <Route path="/super-admin/curriculum"     element={<CurriculumPlansPage />} />
    <Route path="/super-admin/syllabus"       element={<SyllabusPage />} />
    <Route path="/super-admin/homework"       element={<HomeworkPage />} />
    <Route path="/super-admin/schedule"       element={<SchedulePage />} />
    <Route path="/super-admin/journal"        element={<SuperAdminJournalPage />} />
    <Route path="/super-admin/ratings"        element={<RatingsPage />} />
    <Route path="/super-admin/exams"          element={<ExamsPage />} />
    <Route path="/super-admin/results"        element={<ResultsPage />} />
    <Route path="/super-admin/contracts"      element={<ContractsPage />} />
    <Route path="/super-admin/library"        element={<LibraryPage />} />
    <Route path="/super-admin/dormitory"      element={<AdminDormitoryPage />} />
    <Route path="/super-admin/dormitory/:id"  element={<DormitoryDetailPage />} />
    <Route path="/super-admin/announcements"  element={<AnnouncementsPage />} />
    <Route path="/super-admin/audit-logs"     element={<AuditLogsPage />} />
    <Route path="/super-admin/calendar"       element={<AcademicCalendarPage />} />
    <Route path="/super-admin/rating-periods" element={<RatingPeriodsPage />} />
    <Route path="/super-admin/approvals"      element={<DocumentOperationsCenterPage />} />
    <Route path="/super-admin/documents/:type/:id" element={<AdminDocumentViewerPage />} />
    <Route path="/super-admin/import-export"  element={<DataExchangeCenterPage />} />
    <Route path="/super-admin/ai-settings"    element={<AIOperationsCenterPage />} />
    <Route path="/super-admin/roles"           element={<RolesPage />} />
    <Route path="/super-admin/settings"       element={<SystemControlCenterPage />} />
    <Route path="/super-admin/profile"        element={<ProfilePage />} />
  </>
);
