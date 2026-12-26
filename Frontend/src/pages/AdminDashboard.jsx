import { useState } from "react";
import { Building2, ChartNoAxesCombined, ClipboardList, LayoutDashboard, Leaf, LogOut, Menu, Package, Users, X } from "lucide-react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import "./admin/AdminDashboard.css";

const pageTitles = {
    "/admin": "Dashboard Overview",
    "/admin/ngos": "NGO Verification",
    "/admin/users": "User Management",
    "/admin/donations": "Donation Management",
    "/admin/requests": "Request Management",
    "/admin/analytics": "Analytics & Reports"
};

function AdminDashboard() {
    const { user, logout } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const name = user?.name?.trim() || "Admin";
    const initials = name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
    const closeSidebar = () => setSidebarOpen(false);

    const handleLogout = () => {
        logout();
        navigate("/", { replace: true });
    };

    return (
        <div className="admin-portal">
            {sidebarOpen && <button className="admin-sidebar-backdrop" type="button" aria-label="Close navigation menu" onClick={closeSidebar} />}
            <aside className={`admin-sidebar${sidebarOpen ? " is-open" : ""}`} aria-label="Admin dashboard navigation">
                <NavLink className="admin-brand" to="/admin" onClick={closeSidebar}>
                    <span className="admin-brand-mark"><Leaf size={19} /></span><span>SharePlate</span>
                </NavLink>
                <p className="admin-sidebar-label">ADMIN PANEL</p>
                <nav className="admin-navigation" aria-label="Main navigation">
                    <NavLink to="/admin" end onClick={closeSidebar}><LayoutDashboard size={18} /><span>Dashboard</span></NavLink>
                    <NavLink to="/admin/ngos" onClick={closeSidebar}><Building2 size={18} /><span>NGO Verification</span></NavLink>
                    <NavLink to="/admin/users" onClick={closeSidebar}><Users size={18} /><span>User Management</span></NavLink>
                    <NavLink to="/admin/donations" onClick={closeSidebar}><Package size={18} /><span>Donations</span></NavLink>
                    <NavLink to="/admin/requests" onClick={closeSidebar}><ClipboardList size={18} /><span>Requests</span></NavLink>
                    <NavLink to="/admin/analytics" onClick={closeSidebar}><ChartNoAxesCombined size={18} /><span>Analytics</span></NavLink>
                </nav>
                <div className="admin-sidebar-bottom">
                    <div className="admin-account"><span className="admin-avatar">{initials || "A"}</span><span><strong>{name}</strong><small>Administrator</small></span></div>
                    <button className="admin-logout" type="button" onClick={handleLogout}><LogOut size={17} /><span>Log out</span></button>
                </div>
            </aside>
            <div className="admin-main-shell">
                <header className="admin-topbar">
                    <div className="admin-topbar-title">
                        <button className="admin-menu-toggle" type="button" aria-label={sidebarOpen ? "Close navigation menu" : "Open navigation menu"} aria-expanded={sidebarOpen} onClick={() => setSidebarOpen((open) => !open)}>
                            {sidebarOpen ? <X size={21} /> : <Menu size={21} />}
                        </button>
                        <div><p className="admin-eyebrow">SHAREPLATE ADMINISTRATION</p><h1>{pageTitles[location.pathname] || "Admin Dashboard"}</h1></div>
                    </div>
                    <div className="admin-topbar-user"><div><strong>Welcome, {name}</strong><span>Administrator</span></div><span className="admin-avatar">{initials || "A"}</span></div>
                </header>
                <main className="admin-content"><Outlet /><footer className="admin-footer">SharePlate <span>·</span> Food redistribution management</footer></main>
            </div>
        </div>
    );
}

export default AdminDashboard;
