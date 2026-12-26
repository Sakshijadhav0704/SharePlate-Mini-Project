import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const roleRoutes = {
    admin: "/admin",
    donor: "/donor",
    ngo: "/ngo",
    volunteer: "/volunteer"
};

function ProtectedRoute({ allowedRole, children }) {
    const { user } = useAuth();
    const token = localStorage.getItem("shareplateToken");

    if (!token || !user) {
        return <Navigate to="/login" replace />;
    }

    const userDashboard = roleRoutes[user.role];

    if (!userDashboard) {
        return <Navigate to="/login" replace />;
    }

    if (user.role !== allowedRole) {
        return <Navigate to={userDashboard} replace />;
    }

    return children;
}

export default ProtectedRoute;
