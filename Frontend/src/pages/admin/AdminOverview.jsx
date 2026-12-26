import { useCallback, useEffect, useState } from "react";
import { Activity, Building2, CheckCircle2, ClipboardList, HandHeart, Package, RefreshCw, Users, UtensilsCrossed } from "lucide-react";
import api from "../../services/api";

const statisticCards = [
    { key: "totalUsers", label: "Total Users", icon: Users },
    { key: "totalNGOs", label: "Total NGOs", icon: Building2 },
    { key: "verifiedNGOs", label: "Verified NGOs", icon: CheckCircle2 },
    { key: "totalDonors", label: "Total Donors", icon: HandHeart },
    { key: "totalVolunteers", label: "Total Volunteers", icon: Activity },
    { key: "totalDonations", label: "Total Donations", icon: Package },
    { key: "availableDonations", label: "Available Donations", icon: UtensilsCrossed },
    { key: "completedDonations", label: "Completed Donations", icon: CheckCircle2 },
    { key: "totalRequests", label: "Total Requests", icon: ClipboardList }
];

function AdminOverview() {
    const [stats, setStats] = useState(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState("");

    const fetchDashboard = useCallback(async (isRefresh = false) => {
        if (isRefresh) setRefreshing(true);
        else setLoading(true);
        setError("");
        try {
            const response = await api.get("/admin/dashboard");
            const dashboard = response.data?.stats || response.data;
            setStats(dashboard && typeof dashboard === "object" ? dashboard : null);
        } catch (requestError) {
            setError(requestError.response?.data?.message || "Unable to load admin dashboard.");
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, []);

    useEffect(() => {
        const loadDashboard = async () => {
            await Promise.resolve();
            fetchDashboard();
        };
        loadDashboard();
    }, [fetchDashboard]);

    return (
        <section className="admin-page">
            <div className="admin-page-intro">
                <div><p className="admin-section-kicker">OVERVIEW</p><h2>Platform at a glance</h2><p>Current SharePlate activity and participation totals.</p></div>
                <button className="admin-secondary-button" type="button" onClick={() => fetchDashboard(true)} disabled={loading || refreshing}><RefreshCw size={16} className={refreshing ? "admin-spin" : ""} />{refreshing ? "Refreshing…" : "Refresh Dashboard"}</button>
            </div>

            {loading ? (
                <div className="admin-state-panel" role="status">Loading dashboard statistics…</div>
            ) : error ? (
                <div className="admin-state-panel admin-error-panel" role="alert"><strong>Dashboard data could not be loaded</strong><p>{error}</p><button className="admin-secondary-button" type="button" onClick={() => fetchDashboard()} >Try again</button></div>
            ) : !stats ? (
                <div className="admin-state-panel admin-empty-panel"><strong>No dashboard statistics are available.</strong><p>Refresh to check for updated data.</p></div>
            ) : (
                <section className="admin-stats-grid" aria-label="Dashboard statistics">
                    {statisticCards.map(({ key, label, icon: Icon }) => {
                        const value = key === "totalNGOs" ? (stats.totalNGOs ?? stats.totalNgos ?? 0) : (stats[key] ?? 0);
                        return <article className="admin-stat-card" key={key}><span className="admin-stat-icon"><Icon size={18} /></span><div><strong>{Number(value).toLocaleString()}</strong><p>{label}</p></div></article>;
                    })}
                </section>
            )}
        </section>
    );
}

export default AdminOverview;
