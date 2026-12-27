import { lazy, Suspense } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext.jsx";
import { GamificationProvider } from "./context/GamificationContext.jsx";
import Navbar from "./components/Navbar.jsx";
import RewardToast from "./components/RewardToast.jsx";
import ProtectedRoute from "./components/ProtectedRoute.jsx";
import RoleRoute from "./components/RoleRoute.jsx";
import Loader from "./components/Loader.jsx";
import { PageTransition } from "./animation/PageTransition.jsx";

const Landing = lazy(() => import("./pages/Landing.jsx"));
const Login = lazy(() => import("./pages/Login.jsx"));
const Register = lazy(() => import("./pages/Register.jsx"));
const Dashboard = lazy(() => import("./pages/Dashboard.jsx"));
const InterviewSetup = lazy(() => import("./pages/InterviewSetup.jsx"));
const InterviewSession = lazy(() => import("./pages/InterviewSession.jsx"));
const Results = lazy(() => import("./pages/Results.jsx"));
const LiveInterview = lazy(() => import("./pages/LiveInterview.jsx"));
const ConversationReport = lazy(() => import("./pages/ConversationReport.jsx"));
const PeerLobby = lazy(() => import("./pages/PeerLobby.jsx"));
const PeerRoom = lazy(() => import("./pages/PeerRoom.jsx"));
const Badges = lazy(() => import("./pages/Badges.jsx"));
const Leaderboard = lazy(() => import("./pages/Leaderboard.jsx"));
const Roadmap = lazy(() => import("./pages/Roadmap.jsx"));
const Review = lazy(() => import("./pages/Review.jsx"));
const Settings = lazy(() => import("./pages/Settings.jsx"));
const NotFound = lazy(() => import("./pages/NotFound.jsx"));
const AdminArea = lazy(() => import("./pages/admin/AdminArea.jsx"));
const TpoDashboard = lazy(() => import("./pages/tpo/TpoDashboard.jsx"));

const App = () => {
  return (
    <BrowserRouter>
      <AuthProvider>
        <GamificationProvider>
          <div className="min-h-screen bg-slate-950 text-slate-100 overflow-x-hidden">
            <Navbar />
            <RewardToast />
            <Suspense fallback={<Loader fullScreen label="Loading..." />}>
              <PageTransition>
                <Routes>
                  <Route path="/" element={<Landing />} />
                  <Route path="/login" element={<Login />} />
                  <Route path="/register" element={<Register />} />
                  <Route
                    path="/dashboard"
                    element={
                      <ProtectedRoute>
                        <Dashboard />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/interviews/new"
                    element={
                      <ProtectedRoute>
                        <InterviewSetup />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/interviews/:id"
                    element={
                      <ProtectedRoute>
                        <InterviewSession />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/interviews/:id/results"
                    element={
                      <ProtectedRoute>
                        <Results />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/live-interview"
                    element={
                      <ProtectedRoute>
                        <LiveInterview />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/conversations/:id/report"
                    element={
                      <ProtectedRoute>
                        <ConversationReport />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/badges"
                    element={
                      <ProtectedRoute>
                        <Badges />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/leaderboard"
                    element={
                      <ProtectedRoute>
                        <Leaderboard />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/peer"
                    element={
                      <ProtectedRoute>
                        <PeerLobby />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/peer/room/:id"
                    element={
                      <ProtectedRoute>
                        <PeerRoom />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/roadmap"
                    element={
                      <ProtectedRoute>
                        <Roadmap />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/review"
                    element={
                      <ProtectedRoute>
                        <Review />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/settings"
                    element={
                      <ProtectedRoute>
                        <Settings />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin"
                    element={
                      <RoleRoute allowedRoles={["admin"]}>
                        <AdminArea />
                      </RoleRoute>
                    }
                  />
                  <Route
                    path="/tpo"
                    element={
                      <RoleRoute allowedRoles={["tpo"]}>
                        <TpoDashboard />
                      </RoleRoute>
                    }
                  />
                  <Route path="*" element={<NotFound />} />
                </Routes>
              </PageTransition>
            </Suspense>
          </div>
        </GamificationProvider>
      </AuthProvider>
    </BrowserRouter>
  );
};

export default App;