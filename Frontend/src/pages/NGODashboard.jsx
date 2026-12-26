import { useCallback, useEffect, useState } from "react";
import {
    Bell,
    ClipboardList,
    LayoutDashboard,
    Leaf,
    LogOut,
    Menu,
    Search,
    UserRound,
    X
} from "lucide-react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import api from "../services/api";
import "./NGODashboard.css";

const routeTitles = {
    "/ngo": "Dashboard",
    "/ngo/marketplace": "Find Donations",
    "/ngo/requests": "My Requests",
    "/ngo/profile": "My Profile",
    "/ngo/notifications": "Notifications"
};

function NGODashboard() {
    const { user, logout } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [unreadCount, setUnreadCount] = useState(0);
    const displayName = user?.name?.trim() || "NGO partner";
    const initials = displayName
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part[0])
        .join("")
        .toUpperCase();
    const pageTitle = routeTitles[location.pathname] || "Dashboard";

    const refreshUnreadCount = useCallback(async () => {
        try {
            const response = await api.get("/notifications/unread-count");
            const count = Number(response.data?.unreadCount);
            if (Number.isInteger(count) && count >= 0) setUnreadCount(count);
        } catch {
            // Keep the last known badge count when polling is temporarily unavailable.
        }
    }, []);

    useEffect(() => {
        let active = true;
        const initialRefresh = async () => {
            await Promise.resolve();
            if (active) refreshUnreadCount();
        };
        initialRefresh();
        const intervalId = window.setInterval(refreshUnreadCount, 45000);
        return () => {
            active = false;
            window.clearInterval(intervalId);
        };
    }, [refreshUnreadCount]);

    const closeSidebar = () => setSidebarOpen(false);
    const handleLogout = () => {
        logout();
        navigate("/", { replace: true });
    };

    return (
        <div className="ngo-dashboard">
            {sidebarOpen && (
                <button
                    className="ngo-sidebar-backdrop"
                    type="button"
                    aria-label="Close navigation menu"
                    onClick={closeSidebar}
                />
            )}

            <aside className={`ngo-sidebar${sidebarOpen ? " is-open" : ""}`} aria-label="NGO dashboard navigation">
                <NavLink className="ngo-brand" to="/ngo" onClick={closeSidebar}>
                    <span className="ngo-brand-mark"><Leaf size={19} /></span>
                    <span>SharePlate</span>
                </NavLink>

                <p className="ngo-sidebar-label">WORKSPACE</p>
                <nav className="ngo-navigation" aria-label="Main navigation">
                    <NavLink to="/ngo" end onClick={closeSidebar}>
                        <LayoutDashboard size={18} /> <span>Dashboard</span>
                    </NavLink>
                    <NavLink to="/ngo/marketplace" onClick={closeSidebar}>
                        <Search size={18} /> <span>Find Donations</span>
                    </NavLink>
                    <NavLink to="/ngo/requests" onClick={closeSidebar}>
                        <ClipboardList size={18} /> <span>My Requests</span>
                    </NavLink>
                    <NavLink to="/ngo/profile" onClick={closeSidebar}>
                        <UserRound size={18} /> <span>My Profile</span>
                    </NavLink>
                    <NavLink to="/ngo/notifications" onClick={closeSidebar}>
                        <Bell size={18} /> <span>Notifications</span>
                        {unreadCount > 0 && (
                            <span className="ngo-nav-badge" aria-label={`${unreadCount} unread notifications`}>
                                {unreadCount > 99 ? "99+" : unreadCount}
                            </span>
                        )}
                    </NavLink>
                </nav>

                <div className="ngo-sidebar-bottom">
                    <div className="ngo-sidebar-account">
                        <span className="ngo-avatar ngo-avatar-small">{initials || "NG"}</span>
                        <span className="ngo-sidebar-account-copy">
                            <strong>{displayName}</strong>
                            <small>NGO account</small>
                        </span>
                    </div>
                    <button className="ngo-logout" type="button" onClick={handleLogout}>
                        <LogOut size={17} /> <span>Log out</span>
                    </button>
                </div>
            </aside>

            <div className="ngo-main-shell">
                <header className="ngo-topbar">
                    <div className="ngo-topbar-title">
                        <button
                            className="ngo-menu-toggle"
                            type="button"
                            aria-label={sidebarOpen ? "Close navigation menu" : "Open navigation menu"}
                            aria-expanded={sidebarOpen}
                            onClick={() => setSidebarOpen((open) => !open)}
                        >
                            {sidebarOpen ? <X size={21} /> : <Menu size={21} />}
                        </button>
                        <div>
                            <p className="ngo-eyebrow">NGO MANAGEMENT PORTAL</p>
                            <h1>{pageTitle}</h1>
                        </div>
                    </div>
                    <div className="ngo-topbar-user">
                        <div className="ngo-welcome-copy">
                            <strong>Welcome, {displayName}</strong>
                            <span>{user?.isVerified ? "Verified NGO" : "Verification not complete"}</span>
                        </div>
                        <span className="ngo-avatar" aria-label={`${displayName} initials`}>{initials || "NG"}</span>
                    </div>
                </header>

                <main className="ngo-content">
                    <Outlet context={{ refreshUnreadCount }} />
                    <footer className="ngo-footer">SharePlate <span>•</span> Connecting surplus food with communities.</footer>
                </main>
            </div>
        </div>
    );
}

export default NGODashboard;
