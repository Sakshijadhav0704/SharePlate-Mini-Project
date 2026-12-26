import { useEffect, useState } from "react";
import { ArrowRight, CheckCircle2, Clock3, HandHeart, Plus, Utensils } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import api from "../../services/api";

const stats = [
    { key: "total", label: "Total Donations", icon: HandHeart },
    { key: "available", label: "Available Donations", icon: Utensils },
    { key: "completed", label: "Completed Donations", icon: CheckCircle2 },
    { key: "pending", label: "Pending NGO Requests", icon: Clock3 }
];

function DonorDashboardOverview() {
    const { user } = useAuth();
    const [donations, setDonations] = useState([]);
    const [requests, setRequests] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        let active = true;
        Promise.all([api.get("/donations/mine"), api.get("/requests/received")])
            .then(([donationResponse, requestResponse]) => {
                if (!active) return;
                const donationData = donationResponse.data;
                const requestData = requestResponse.data;
                setDonations(Array.isArray(donationData) ? donationData : donationData.donations || []);
                setRequests(Array.isArray(requestData) ? requestData : requestData.requests || []);
            })
            .catch((loadError) => {
                if (active) setError(loadError.response?.data?.message || "Unable to load donor dashboard data.");
            })
            .finally(() => { if (active) setLoading(false); });
        return () => { active = false; };
    }, []);

    const counts = {
        total: donations.length,
        available: donations.filter((donation) => donation.status === "available").length,
        completed: donations.filter((donation) => donation.status === "completed").length,
        pending: requests.filter((request) => request.status === "pending").length
    };

    return (
        <>
            <section className="donor-page-intro">
                <div><p className="donor-eyebrow">YOUR COMMUNITY IMPACT</p><h2>Welcome, {user?.name || "Donor"}!</h2><p>Manage your food donations and support local communities.</p></div>
                <Link className="donor-primary-link" to="/donor/add-donation"><Plus size={16} /> Add Donation</Link>
            </section>
            {error && <div className="donor-feedback error" role="alert">{error}</div>}
            <section className="donor-stats-grid" aria-label="Donation statistics">
                {stats.map(({ key, label, icon: Icon }) => <article className="donor-stat-card" key={key}><span className="donor-stat-icon"><Icon size={19} /></span><div><p>{label}</p><strong>{loading ? "—" : counts[key]}</strong></div></article>)}
            </section>
            <section className="donor-section">
                <div className="donor-section-heading"><div><p className="donor-eyebrow">LATEST ACTIVITY</p><h2>Recent Donations</h2></div><Link className="donor-text-link" to="/donor/donations">View all <ArrowRight size={15} /></Link></div>
                {loading ? <div className="donor-state-panel" role="status">Loading dashboard…</div> : donations.length === 0 ? <div className="donor-state-panel donor-empty-panel"><strong>No donations yet</strong><p>Your recent donations will appear here.</p><Link className="donor-secondary-link" to="/donor/add-donation">Add your first donation</Link></div> : (
                    <div className="donor-recent-list">{donations.slice(0, 4).map((donation) => <article className="donor-recent-card" key={donation._id}><span className="donor-recent-icon"><Utensils size={17} /></span><div className="donor-recent-copy"><strong>{donation.foodName}</strong><small>{donation.quantity} {donation.unit} · {donation.area}</small></div><span className={`donor-status ${donation.status}`}>{donation.status}</span></article>)}</div>
                )}
            </section>
            <section className="donor-quick-links" aria-label="Quick navigation">
                <Link to="/donor/add-donation"><span><Plus size={18} /></span><strong>Add a donation</strong><ArrowRight size={16} /></Link>
                <Link to="/donor/donations"><span><HandHeart size={18} /></span><strong>Manage donations</strong><ArrowRight size={16} /></Link>
                <Link to="/donor/requests"><span><Clock3 size={18} /></span><strong>Review NGO requests</strong><ArrowRight size={16} /></Link>
            </section>
        </>
    );
}

export default DonorDashboardOverview;
