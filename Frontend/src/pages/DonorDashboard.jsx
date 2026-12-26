import { useCallback, useEffect, useState } from "react";
import { Bell, ClipboardList, HandHeart, LayoutDashboard, Leaf, LogOut, Menu, Plus, UserRound, X } from "lucide-react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import api from "../services/api";
import "./DonorDashboard.css";

const pageTitles = {
    "/donor": "Dashboard",
    "/donor/add-donation": "Add Donation",
    "/donor/donations": "My Donations",
    "/donor/requests": "Donation Requests",
    "/donor/profile": "My Profile",
    "/donor/notifications": "Notifications"
};

function DonorDashboard() {
    const { user, logout } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [unreadCount, setUnreadCount] = useState(0);
    const name = user?.name?.trim() || "Donor";
    const initials = name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();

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

    const handleLogout = () => {
        logout();
        navigate("/", { replace: true });
    };

    const closeSidebar = () => setSidebarOpen(false);

    return (
        <div className="donor-portal">
            {sidebarOpen && <button className="donor-sidebar-backdrop" type="button" aria-label="Close navigation menu" onClick={closeSidebar} />}
            <aside className={`donor-sidebar${sidebarOpen ? " is-open" : ""}`} aria-label="Donor dashboard navigation">
                <NavLink className="donor-brand" to="/donor" onClick={closeSidebar}>
                    <span className="donor-brand-mark"><Leaf size={19} /></span><span>SharePlate</span>
                </NavLink>
                <p className="donor-sidebar-label">WORKSPACE</p>
                <nav className="donor-navigation" aria-label="Main navigation">
                    <NavLink to="/donor" end onClick={closeSidebar}><LayoutDashboard size={18} /><span>Dashboard</span></NavLink>
                    <NavLink to="/donor/add-donation" onClick={closeSidebar}><Plus size={18} /><span>Add Donation</span></NavLink>
                    <NavLink to="/donor/donations" onClick={closeSidebar}><HandHeart size={18} /><span>My Donations</span></NavLink>
                    <NavLink to="/donor/requests" onClick={closeSidebar}><ClipboardList size={18} /><span>Donation Requests</span></NavLink>
                    <NavLink to="/donor/profile" onClick={closeSidebar}><UserRound size={18} /><span>My Profile</span></NavLink>
                    <NavLink to="/donor/notifications" onClick={closeSidebar}>
                        <Bell size={18} /><span>Notifications</span>
                        {unreadCount > 0 && <span className="donor-nav-badge" aria-label={`${unreadCount} unread notifications`}>{unreadCount > 99 ? "99+" : unreadCount}</span>}
                    </NavLink>
                </nav>
                <div className="donor-sidebar-bottom">
                    <div className="donor-account"><span className="donor-avatar">{initials || "D"}</span><span><strong>{name}</strong><small>Donor account</small></span></div>
                    <button className="donor-logout" type="button" onClick={handleLogout}><LogOut size={17} /><span>Log out</span></button>
                </div>
            </aside>
            <div className="donor-main-shell">
                <header className="donor-topbar">
                    <div className="donor-topbar-title">
                        <button className="donor-menu-toggle" type="button" aria-label={sidebarOpen ? "Close navigation menu" : "Open navigation menu"} aria-expanded={sidebarOpen} onClick={() => setSidebarOpen((open) => !open)}>
                            {sidebarOpen ? <X size={21} /> : <Menu size={21} />}
                        </button>
                        <div><p className="donor-eyebrow">FOOD DONATION MANAGEMENT</p><h1>{pageTitles[location.pathname] || "Dashboard"}</h1></div>
                    </div>
                    <div className="donor-topbar-user"><div><strong>Welcome, {name}</strong><span>Donor account</span></div><span className="donor-avatar">{initials || "D"}</span></div>
                </header>
                <main className="donor-content"><Outlet context={{ refreshUnreadCount }} /><footer className="donor-footer">SharePlate <span>•</span> Connecting surplus food with communities.</footer></main>
            </div>
        </div>
    );
}

export default DonorDashboard;
