import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, ChevronRight, ClipboardList, Clock3, PackageCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import api from "../../services/api";

const stats = [
    { key: "total", label: "Total requests", icon: ClipboardList, tone: "green" },
    { key: "pending", label: "Pending", icon: Clock3, tone: "amber" },
    { key: "approved", label: "Approved", icon: CheckCircle2, tone: "blue" },
    { key: "completed", label: "Completed", icon: PackageCheck, tone: "purple" }
];

function NGODashboardOverview() {
    const { user } = useAuth();
    const [requests, setRequests] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        let active = true;
        const loadRequests = async () => {
            await Promise.resolve();
            if (!active) return;
            try {
                const response = await api.get("/requests/mine");
                setRequests(Array.isArray(response.data) ? response.data : []);
            } catch (requestError) {
                setError(requestError.response?.data?.message || "Unable to load request overview.");
            } finally {
                setLoading(false);
            }
        };
        loadRequests();
        return () => { active = false; };
    }, []);

    const counts = useMemo(() => {
        const result = { total: requests.length, pending: 0, approved: 0, completed: 0 };
        requests.forEach((request) => {
            const status = (request.status || "").toLowerCase();
            if (status in result && status !== "total") result[status] += 1;
        });
        return result;
    }, [requests]);

    const firstName = user?.name?.trim().split(/\s+/)[0] || "there";
    const formatDate = (date) => {
        if (!date) return "Date unavailable";
        const parsed = new Date(date);
        return Number.isNaN(parsed.getTime()) ? "Date unavailable" : parsed.toLocaleDateString("en-IN");
    };

    return (
        <>
            <section className="ngo-page-intro" aria-labelledby="ngo-overview-title">
                <div>
                    <p className="ngo-eyebrow">YOUR COMMUNITY AT A GLANCE</p>
                    <h2 id="ngo-overview-title">Good to see you, {firstName}.</h2>
                    <p>Manage food requests and connect surplus donations with your community.</p>
                </div>
                <Link className="ngo-primary-link" to="/ngo/marketplace">Find donations <ChevronRight size={17} /></Link>
            </section>

            <section className={`ngo-verification-notice ${user?.isVerified ? "is-verified" : ""}`} role="status">
                <span className="ngo-notice-icon">{user?.isVerified ? <CheckCircle2 size={19} /> : <Clock3 size={19} />}</span>
                <div>
                    <strong>{user?.isVerified ? "Your NGO is verified" : "Your NGO is not verified yet"}</strong>
                    <p>{user?.isVerified
                        ? "Your account can access the donation marketplace and request donations."
                        : "Marketplace access and donation requests remain restricted until an administrator verifies your account."}</p>
                </div>
            </section>

            <section className="ngo-section-block" aria-labelledby="ngo-overview-activity-title">
                <div className="ngo-section-heading">
                    <div>
                        <p className="ngo-eyebrow">REQUEST OVERVIEW</p>
                        <h2 id="ngo-overview-activity-title">Your activity</h2>
                    </div>
                    <Link className="ngo-text-link" to="/ngo/requests">View requests <ChevronRight size={16} /></Link>
                </div>
                <div className="ngo-stats-grid">
                    {stats.map(({ key, label, icon: Icon, tone }) => (
                        <article className="ngo-stat-card" key={key}>
                            <span className={`ngo-stat-icon ${tone}`}><Icon size={19} /></span>
                            <div>
                                <p>{label}</p>
                                <strong>{loading ? "—" : counts[key]}</strong>
                            </div>
                        </article>
                    ))}
                </div>
                {error && <p className="ngo-inline-error" role="alert">{error}</p>}
            </section>

            {!loading && !error && requests.length > 0 && (
                <section className="ngo-section-block" aria-labelledby="ngo-recent-title">
                    <div className="ngo-section-heading">
                        <div>
                            <p className="ngo-eyebrow">LATEST UPDATES</p>
                            <h2 id="ngo-recent-title">Recent requests</h2>
                        </div>
                        <Link className="ngo-text-link" to="/ngo/requests">All requests <ChevronRight size={16} /></Link>
                    </div>
                    <div className="ngo-overview-recent-list">
                        {requests.slice(0, 3).map((request) => (
                            <Link className="ngo-overview-recent-item" to="/ngo/requests" key={request._id}>
                                <span className="ngo-request-food-icon"><PackageCheck size={19} /></span>
                                <span className="ngo-overview-recent-copy">
                                    <strong>{request.donation?.foodName || "Food donation"}</strong>
                                    <small>Requested {formatDate(request.createdAt)}</small>
                                </span>
                                <span className={`ngo-status-pill ${(request.status || "pending").toLowerCase()}`}>
                                    {(request.status || "pending").charAt(0).toUpperCase() + (request.status || "pending").slice(1)}
                                </span>
                                <ChevronRight size={16} className="ngo-recent-chevron" />
                            </Link>
                        ))}
                    </div>
                </section>
            )}

            <section className="ngo-overview-quick-links" aria-label="Quick navigation">
                <Link to="/ngo/marketplace"><span><PackageCheck size={19} /></span><strong>Find available donations</strong><ChevronRight size={17} /></Link>
                <Link to="/ngo/requests"><span><ClipboardList size={19} /></span><strong>Review your requests</strong><ChevronRight size={17} /></Link>
            </section>
        </>
    );
}

export default NGODashboardOverview;
