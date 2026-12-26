import { useCallback, useEffect, useState } from "react";
import { Bell, ClipboardList, HandHeart, LayoutDashboard, Leaf, LogOut, Menu, UserRound, X } from "lucide-react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import api from "../services/api";
import "./VolunteerDashboard.css";

const pageTitles = {
    "/volunteer": "Dashboard",
    "/volunteer/available-tasks": "Available Tasks",
    "/volunteer/my-tasks": "My Tasks",
    "/volunteer/profile": "My Profile",
    "/volunteer/notifications": "Notifications"
};

function VolunteerDashboard() {
    const { user, logout } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [availableTasks, setAvailableTasks] = useState([]);
    const [assignments, setAssignments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState("");
    const [unreadCount, setUnreadCount] = useState(0);

    const refreshTasks = useCallback(async (showLoading = true) => {
        if (showLoading) setLoading(true);
        else setRefreshing(true);
        setError("");
        try {
            const [availableResponse, assignmentsResponse] = await Promise.all([
                api.get("/volunteers/tasks"),
                api.get("/volunteers/my-tasks")
            ]);
            setAvailableTasks(Array.isArray(availableResponse.data) ? availableResponse.data : []);
            setAssignments(Array.isArray(assignmentsResponse.data) ? assignmentsResponse.data : []);
        } catch (requestError) {
            setError(requestError.response?.data?.message || "Unable to load volunteer tasks. Please try again.");
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, []);

    const refreshUnreadCount = useCallback(async () => {
        try {
            const response = await api.get("/notifications/unread-count");
            const count = Number(response.data?.unreadCount);
            if (Number.isInteger(count) && count >= 0) setUnreadCount(count);
        } catch {
            // Keep the last known badge count if polling is temporarily unavailable.
        }
    }, []);

    useEffect(() => {
        let active = true;
        const loadCount = async () => {
            await Promise.resolve();
            if (active) refreshUnreadCount();
        };
        loadCount();
        const intervalId = window.setInterval(refreshUnreadCount, 45000);
        return () => {
            active = false;
            window.clearInterval(intervalId);
        };
    }, [refreshUnreadCount]);

    useEffect(() => {
        let active = true;
        const load = async () => {
            await Promise.resolve();
            if (active) refreshTasks();
        };
        load();
        return () => { active = false; };
    }, [refreshTasks]);

    const closeSidebar = () => setSidebarOpen(false);
    const handleLogout = () => {
        logout();
        navigate("/", { replace: true });
    };
    const name = user?.name?.trim() || "Volunteer";
    const initials = name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();

    return (
        <div className="volunteer-portal">
            {sidebarOpen && <button className="volunteer-sidebar-backdrop" type="button" aria-label="Close navigation menu" onClick={closeSidebar} />}
            <aside className={`volunteer-sidebar${sidebarOpen ? " is-open" : ""}`} aria-label="Volunteer dashboard navigation">
                <NavLink className="volunteer-brand" to="/volunteer" onClick={closeSidebar}><span className="volunteer-brand-mark"><Leaf size={19} /></span><span>SharePlate</span></NavLink>
                <p className="volunteer-sidebar-label">WORKSPACE</p>
                <nav className="volunteer-navigation" aria-label="Main navigation">
                    <NavLink to="/volunteer" end onClick={closeSidebar}><LayoutDashboard size={18} /><span>Dashboard</span></NavLink>
                    <NavLink to="/volunteer/available-tasks" onClick={closeSidebar}><HandHeart size={18} /><span>Available Tasks</span></NavLink>
                    <NavLink to="/volunteer/my-tasks" onClick={closeSidebar}><ClipboardList size={18} /><span>My Tasks</span></NavLink>
                    <NavLink to="/volunteer/profile" onClick={closeSidebar}><UserRound size={18} /><span>My Profile</span></NavLink>
                    <NavLink to="/volunteer/notifications" onClick={closeSidebar}>
                        <Bell size={18} /><span>Notifications</span>
                        {unreadCount > 0 && <span className="volunteer-nav-badge" aria-label={`${unreadCount} unread notifications`}>{unreadCount > 99 ? "99+" : unreadCount}</span>}
                    </NavLink>
                </nav>
                <div className="volunteer-sidebar-bottom">
                    <div className="volunteer-account"><span className="volunteer-avatar">{initials || "V"}</span><span><strong>{name}</strong><small>Volunteer account</small></span></div>
                    <button className="volunteer-logout" type="button" onClick={handleLogout}><LogOut size={17} /><span>Log out</span></button>
                </div>
            </aside>
            <div className="volunteer-main-shell">
                <header className="volunteer-topbar">
                    <div className="volunteer-topbar-title">
                        <button className="volunteer-menu-toggle" type="button" aria-label={sidebarOpen ? "Close navigation menu" : "Open navigation menu"} aria-expanded={sidebarOpen} onClick={() => setSidebarOpen((open) => !open)}>{sidebarOpen ? <X size={21} /> : <Menu size={21} />}</button>
                        <div><p className="volunteer-eyebrow">VOLUNTEER DELIVERY PORTAL</p><h1>{pageTitles[location.pathname] || "Dashboard"}</h1></div>
                    </div>
                    <div className="volunteer-topbar-user"><div><strong>Welcome, {name}</strong><span>Volunteer</span></div><span className="volunteer-avatar">{initials || "V"}</span></div>
                </header>
                <main className="volunteer-content">
                    <Outlet context={{ availableTasks, assignments, loading, refreshing, error, refreshTasks, refreshUnreadCount }} />
                    <footer className="volunteer-footer">SharePlate <span>•</span> Connecting surplus food with communities.</footer>
                </main>
            </div>
        </div>
    );
}

export default VolunteerDashboard;
