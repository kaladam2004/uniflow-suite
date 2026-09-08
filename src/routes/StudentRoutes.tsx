import { lazyRetry as lazy } from "@/lib/lazyRetry";
import { Route } from "react-router-dom";

const StudentDashboardPage = lazy(() => import("../pages/student/StudentDashboardPage"));
const StudentCoursesPage = lazy(() => import("../pages/student/StudentCoursesPage"));
const StudentCourseDetailPage = lazy(() => import("../pages/student/StudentCourseDetailPage"));
const StudentSchedulePage = lazy(() => import("../pages/student/StudentSchedulePage"));
const StudentJournalPage = lazy(() => import("../pages/student/StudentJournalPage"));
const StudentHomeworkPage = lazy(() => import("../pages/student/StudentHomeworkPage"));
const StudentExamsPage = lazy(() => import("../pages/student/StudentExamsPage"));
const StudentResultsPage = lazy(() => import("../pages/student/StudentResultsPage"));
const StudentRatingsPage = lazy(() => import("../pages/student/StudentRatingsPage"));
const StudentQuizListPage = lazy(() => import("../pages/student/StudentQuizListPage"));
const StudentQuizPlayPage = lazy(() => import("../pages/student/StudentQuizPlayPage"));
const StudentTranscriptPage = lazy(() => import("../pages/student/StudentTranscriptPage"));
const StudentContractsPage = lazy(() => import("../pages/student/StudentContractsPage"));
const DormitoryPage = lazy(() => import("../pages/DormitoryPage"));
const StudentForumPage = lazy(() => import("../pages/student/StudentForumPage"));
const StudentBadgesPage = lazy(() => import("../pages/student/StudentBadgesPage"));
const StudentNotificationsPage = lazy(() => import("../pages/student/StudentNotificationsPage"));
const StudentMyProfilePage = lazy(() => import("../pages/student/StudentMyProfilePage"));
const StudentComplaintsPage = lazy(() => import("../pages/student/StudentComplaintsPage"));
const LibraryAIChatPage = lazy(() => import("../pages/library/LibraryAIChatPage"));
const StudentLibraryPage = lazy(() => import("../pages/student/StudentLibraryPage"));
const StudentAnnouncementsPage = lazy(() => import("../pages/student/StudentAnnouncementsPage"));

export const StudentRoutes = (
  <>
    <Route path="/student"                      element={<StudentDashboardPage />} />
    <Route path="/student/courses"              element={<StudentCoursesPage />} />
    <Route path="/student/courses/:id"          element={<StudentCourseDetailPage />} />
    <Route path="/student/schedule"             element={<StudentSchedulePage />} />
    <Route path="/student/journal"              element={<StudentJournalPage />} />
    <Route path="/student/homework"             element={<StudentHomeworkPage />} />
    <Route path="/student/exams"                element={<StudentExamsPage />} />
    <Route path="/student/results"              element={<StudentResultsPage />} />
    <Route path="/student/ratings"              element={<StudentRatingsPage />} />
    <Route path="/student/quizzes"              element={<StudentQuizListPage />} />
    <Route path="/student/quizzes/:id/play"     element={<StudentQuizPlayPage />} />
    <Route path="/student/transcript"           element={<StudentTranscriptPage />} />
    <Route path="/student/contracts"            element={<StudentContractsPage />} />
    <Route path="/student/library"              element={<StudentLibraryPage />} />
    <Route path="/student/library/chat"         element={<LibraryAIChatPage />} />
    <Route path="/student/dormitory"            element={<DormitoryPage />} />
    <Route path="/student/complaints"           element={<StudentComplaintsPage />} />
    <Route path="/student/forum"                element={<StudentForumPage />} />
    <Route path="/student/badges"               element={<StudentBadgesPage />} />
    <Route path="/student/announcements"        element={<StudentAnnouncementsPage />} />
    <Route path="/student/notifications"        element={<StudentNotificationsPage />} />
    <Route path="/student/profile"              element={<StudentMyProfilePage />} />
  </>
);
