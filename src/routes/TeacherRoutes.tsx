import { lazyRetry as lazy } from "@/lib/lazyRetry";
import { Route } from "react-router-dom";

const TeacherDashboardPage = lazy(() => import("../pages/TeacherDashboard"));
const MyCoursesPage = lazy(() => import("../pages/MyCoursesPage"));
const CourseDetailPage = lazy(() => import("../pages/CourseDetailPage"));

// Generic shared pages
const HomeworkPage = lazy(() => import("../pages/HomeworkPage"));
const SyllabusPage = lazy(() => import("../pages/SyllabusPage"));
const ExamsPage = lazy(() => import("../pages/ExamsPage"));
const ResultsPage = lazy(() => import("../pages/ResultsPage"));
const RatingsPage = lazy(() => import("../pages/RatingsPage"));
const ProfilePage = lazy(() => import("../pages/ProfilePage"));

// Dedicated teacher pages (richer)
const TeacherSchedulePage = lazy(() => import("../pages/teacher/TeacherSchedulePage"));
const TeacherJournalPage  = lazy(() => import("../pages/teacher/TeacherJournalPage"));
const TeacherGroupsPage   = lazy(() => import("../pages/teacher/TeacherGroupsPage"));
const TeacherSubjectsPage = lazy(() => import("../pages/teacher/TeacherSubjectsPage"));
const TeacherReportsPage  = lazy(() => import("../pages/teacher/TeacherReportsPage"));
const TeacherQuizListPage    = lazy(() => import("../pages/teacher/TeacherQuizListPage"));
const TeacherQuizBuilderPage = lazy(() => import("../pages/teacher/TeacherQuizBuilderPage"));
const TeacherQuizDetailPage  = lazy(() => import("../pages/teacher/TeacherQuizDetailPage"));
const TeacherLiveSessionPage = lazy(() => import("../pages/teacher/TeacherLiveSessionPage"));
const TeacherLiveHistoryPage = lazy(() => import("../pages/teacher/TeacherLiveHistoryPage"));
const TeacherLibrarySubmissionsPage = lazy(() => import("../pages/teacher/TeacherLibrarySubmissionsPage"));
const LibraryCatalogPage = lazy(() => import("../pages/library/LibraryCatalogPage"));
const LibraryAIChatPage = lazy(() => import("../pages/library/LibraryAIChatPage"));
const TeacherAnnouncementsPage = lazy(() => import("../pages/teacher/TeacherAnnouncementsPage"));

export const TeacherRoutes = (
  <>
    <Route path="/teacher"               element={<TeacherDashboardPage />} />
    <Route path="/teacher/courses"       element={<MyCoursesPage />} />
    <Route path="/teacher/courses/:id"   element={<CourseDetailPage />} />
    <Route path="/teacher/schedule"      element={<TeacherSchedulePage />} />
    <Route path="/teacher/groups"        element={<TeacherGroupsPage />} />
    <Route path="/teacher/subjects"      element={<TeacherSubjectsPage />} />
    <Route path="/teacher/journal"       element={<TeacherJournalPage />} />
    <Route path="/teacher/homework"      element={<HomeworkPage />} />
    <Route path="/teacher/syllabus"      element={<SyllabusPage />} />
    <Route path="/teacher/exams"         element={<ExamsPage />} />
    <Route path="/teacher/results"       element={<ResultsPage />} />
    <Route path="/teacher/ratings"       element={<RatingsPage />} />
    <Route path="/teacher/reports"       element={<TeacherReportsPage />} />
    <Route path="/teacher/library"       element={<TeacherLibrarySubmissionsPage />} />
    <Route path="/teacher/library/catalog" element={<LibraryCatalogPage />} />
    <Route path="/teacher/library/chat"  element={<LibraryAIChatPage />} />
    <Route path="/teacher/quizzes"               element={<TeacherQuizListPage />} />
    <Route path="/teacher/quizzes/new"           element={<TeacherQuizBuilderPage />} />
    <Route path="/teacher/quizzes/:id"           element={<TeacherQuizDetailPage />} />
    <Route path="/teacher/quizzes/:id/edit"      element={<TeacherQuizBuilderPage />} />
    <Route path="/teacher/quizzes/:id/live/:sessionId" element={<TeacherLiveSessionPage />} />
    <Route path="/teacher/quizzes/live-history"  element={<TeacherLiveHistoryPage />} />
    <Route path="/teacher/announcements" element={<TeacherAnnouncementsPage />} />
    <Route path="/teacher/profile"       element={<ProfilePage />} />
  </>
);
