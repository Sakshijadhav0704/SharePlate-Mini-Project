import { useCallback, useEffect, useState } from "react";
import { HandHeart, MapPin, Package, RefreshCw } from "lucide-react";
import api from "../../services/api";

function DonorDonations() {
    const [donations, setDonations] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState("");

    const fetchDonations = useCallback(async (showLoading = true) => {
        if (showLoading) setLoading(true);
        else setRefreshing(true);
        setError("");
        try {
            const response = await api.get("/donations/mine");
            const data = response.data;
            setDonations(Array.isArray(data) ? data : data.donations || []);
        } catch (requestError) {
            setError(requestError.response?.data?.message || "Unable to load donations.");
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, []);

    useEffect(() => {
        let active = true;
        const load = async () => {
            await Promise.resolve();
            if (active) fetchDonations();
        };
        load();
        return () => { active = false; };
    }, [fetchDonations]);

    return (
        <>
            <section className="donor-page-intro"><div><p className="donor-eyebrow">YOUR CONTRIBUTIONS</p><h2>My Donations</h2><p>Review donation details, deadlines, and current status.</p></div><button className="donor-secondary-button" type="button" onClick={() => fetchDonations(false)} disabled={loading || refreshing}><RefreshCw size={15} />{refreshing ? "Refreshing…" : "Refresh"}</button></section>
            {error && <div className="donor-feedback error" role="alert">{error}</div>}
            {loading ? <div className="donor-state-panel" role="status">Loading donations…</div> : error && donations.length === 0 ? <div className="donor-state-panel donor-error-panel"><button className="donor-secondary-button" type="button" onClick={() => fetchDonations()}>Try again</button></div> : donations.length === 0 ? <div className="donor-state-panel donor-empty-panel"><span className="donor-empty-icon"><HandHeart size={23} /></span><strong>You have not added any donations yet.</strong><p>Your donations will appear here after you add them.</p></div> : <section className="donor-donation-grid" aria-label="My food donations">{donations.map((donation) => <article className="donor-donation-card" key={donation._id}><div className="donor-donation-card-head"><span className="donor-stat-icon"><Package size={18} /></span><span className={`donor-status ${donation.status}`}>{donation.status}</span></div><h3>{donation.foodName}</h3><p className="donor-donation-quantity">{donation.quantity} {donation.unit} <span>·</span> {donation.foodType}</p><div className="donor-donation-meta"><p><MapPin size={15} />{donation.area}</p><p><span className="donor-meta-label">Pickup deadline</span><strong>{new Date(donation.pickupDeadline).toLocaleString()}</strong></p></div></article>)}</section>}
        </>
    );
}

export default DonorDonations;
