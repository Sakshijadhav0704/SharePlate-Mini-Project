
import { lazy, Suspense } from "react";
import { Routes, Route, Navigate } from "react-router-dom";

import Login from "./pages/Login";
import Register from "./pages/Register";
import HomePage from "./pages/HomePage";
import DonorDashboard from "./pages/DonorDashboard";
import DonorDashboardOverview from "./pages/donor/DonorDashboardOverview";
import DonorAddDonation from "./pages/donor/DonorAddDonation";
import DonorDonations from "./pages/donor/DonorDonations";
import DonorRequests from "./pages/donor/DonorRequests";
import DonorProfile from "./pages/donor/DonorProfile";
import DonorNotifications from "./pages/donor/DonorNotifications";
import NGODashboard from "./pages/NGODashboard";
import NGODashboardOverview from "./pages/ngo/NGODashboardOverview";
import NGOMarketplace from "./pages/ngo/NGOMarketplace";
import NGORequests from "./pages/ngo/NGORequests";
import NGOProfile from "./pages/ngo/NGOProfile";
import NGONotifications from "./pages/ngo/NGONotifications";
import AdminDashboard from "./pages/AdminDashboard";
import AdminOverview from "./pages/admin/AdminOverview";
import AdminNGOs from "./pages/admin/AdminNGOs";
import AdminUsers from "./pages/admin/AdminUsers";
import AdminDonations from "./pages/admin/AdminDonations";
import AdminRequests from "./pages/admin/AdminRequests";
import VolunteerDashboard from "./pages/VolunteerDashboard";
import VolunteerDashboardOverview from "./pages/volunteer/VolunteerDashboardOverview";
import VolunteerAvailableTasks from "./pages/volunteer/VolunteerAvailableTasks";
import VolunteerMyTasks from "./pages/volunteer/VolunteerMyTasks";
import VolunteerProfile from "./pages/volunteer/VolunteerProfile";
import VolunteerNotifications from "./pages/volunteer/VolunteerNotifications";
import ProtectedRoute from "./components/ProtectedRoute";

const AdminAnalytics = lazy(() => import("./pages/admin/AdminAnalytics"));

function App() {
    return (
        <Routes>
            <Route path="/" element={<HomePage />} />

            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />

            <Route
                path="/donor"
                element={
                    <ProtectedRoute allowedRole="donor">
                        <DonorDashboard />
                    </ProtectedRoute>
                }
            >
                <Route index element={<DonorDashboardOverview />} />
                <Route path="add-donation" element={<DonorAddDonation />} />
                <Route path="donations" element={<DonorDonations />} />
                <Route path="requests" element={<DonorRequests />} />
                <Route path="profile" element={<DonorProfile />} />
                <Route path="notifications" element={<DonorNotifications />} />
            </Route>
            <Route
                path="/ngo"
                element={
                    <ProtectedRoute allowedRole="ngo">
                        <NGODashboard />
                    </ProtectedRoute>
                }
            >
                <Route index element={<NGODashboardOverview />} />
                <Route path="marketplace" element={<NGOMarketplace />} />
                <Route path="requests" element={<NGORequests />} />
                <Route path="profile" element={<NGOProfile />} />
                <Route path="notifications" element={<NGONotifications />} />
            </Route>
            <Route
                path="/admin"
                element={
                    <ProtectedRoute allowedRole="admin">
                        <AdminDashboard />
                    </ProtectedRoute>
                }
            >
                <Route index element={<AdminOverview />} />
                <Route path="ngos" element={<AdminNGOs />} />
                <Route path="users" element={<AdminUsers />} />
                <Route path="donations" element={<AdminDonations />} />
                <Route path="requests" element={<AdminRequests />} />
                <Route path="analytics" element={<Suspense fallback={<div className="admin-state-panel" role="status">Loading analytics…</div>}><AdminAnalytics /></Suspense>} />
            </Route>
            <Route
                path="/volunteer"
                element={
                    <ProtectedRoute allowedRole="volunteer">
                        <VolunteerDashboard />
                    </ProtectedRoute>
                }
            >
                <Route index element={<VolunteerDashboardOverview />} />
                <Route path="available-tasks" element={<VolunteerAvailableTasks />} />
                <Route path="my-tasks" element={<VolunteerMyTasks />} />
                <Route path="profile" element={<VolunteerProfile />} />
                <Route path="notifications" element={<VolunteerNotifications />} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
    );
}

export default App;
