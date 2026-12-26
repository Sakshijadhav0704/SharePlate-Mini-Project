import { useCallback, useEffect, useRef, useState } from "react";
import { Building2, RefreshCw, Search } from "lucide-react";
import api from "../../services/api";

function AdminNGOs() {
    const PAGE_SIZE = 10;
    const requestSequence = useRef(0);
    const [ngos, setNgos] = useState([]);
    const [search, setSearch] = useState("");
    const [page, setPage] = useState(1);
    const [pagination, setPagination] = useState({ total: 0, currentPage: 1, totalPages: 0, pageSize: PAGE_SIZE });
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");
    const [processingId, setProcessingId] = useState("");

    useEffect(() => () => {
        requestSequence.current += 1;
    }, []);

    const fetchNGOs = useCallback(async (isRefresh = false) => {
        const requestId = ++requestSequence.current;
        if (isRefresh) setRefreshing(true);
        else setLoading(true);
        setError("");
        try {
            const response = await api.get("/admin/ngos", { params: { page, limit: PAGE_SIZE, ...(search.trim() ? { search: search.trim() } : {}) } });
            if (requestId !== requestSequence.current) return;
            setNgos(Array.isArray(response.data?.ngos) ? response.data.ngos : []);
            setPagination(response.data?.pagination || { total: 0, currentPage: page, totalPages: 0, pageSize: PAGE_SIZE });
        } catch (requestError) {
            if (requestId !== requestSequence.current) return;
            setError(requestError.response?.data?.message || "Unable to load NGOs.");
        } finally {
            if (requestId === requestSequence.current) {
                setLoading(false);
                setRefreshing(false);
            }
        }
    }, [page, search]);

    useEffect(() => {
        const loadNGOs = async () => {
            await Promise.resolve();
            fetchNGOs();
        };
        loadNGOs();
    }, [fetchNGOs]);

    const handleVerify = async (ngoId) => {
        try {
            setProcessingId(ngoId);
            setMessage("");
            setError("");
            const response = await api.put(`/admin/ngos/${ngoId}/verify`, { isVerified: true });
            setMessage(response.data.message || "NGO verified successfully!");
            if (response.data?.ngo) {
                setNgos((currentNGOs) => currentNGOs.map((ngo) => ngo._id === ngoId ? response.data.ngo : ngo));
            }
        } catch (requestError) {
            setError(requestError.response?.data?.message || "Failed to verify NGO.");
        } finally {
            setProcessingId("");
        }
    };

    return (
        <section className="admin-page">
            <div className="admin-page-intro">
                <div><p className="admin-section-kicker">ORGANIZATION REVIEW</p><h2>NGO Verification</h2><p>Review registered NGOs and verify eligible organizations.</p></div>
                <button className="admin-secondary-button" type="button" onClick={() => fetchNGOs(true)} disabled={loading || refreshing}><RefreshCw size={16} className={refreshing ? "admin-spin" : ""} />{refreshing ? "Refreshing…" : "Refresh"}</button>
            </div>

            {message && <div className="admin-feedback admin-success-feedback" role="status">{message}</div>}
            {error && <div className="admin-feedback admin-error-feedback" role="alert">{error}{!loading && <button type="button" className="admin-inline-retry" onClick={() => fetchNGOs()}>Try again</button>}</div>}

            <label className="admin-search-box"><Search size={17} /><span className="admin-visually-hidden">Search NGOs by name, email or area</span><input type="search" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Search by NGO name, email or area" /></label>

            {loading ? (
                <div className="admin-state-panel" role="status">Loading NGOs…</div>
            ) : error && ngos.length === 0 ? (
                <div className="admin-state-panel admin-error-panel">NGO records are unavailable until the request succeeds.</div>
            ) : ngos.length === 0 ? (
                <div className="admin-state-panel admin-empty-panel"><span className="admin-empty-icon"><Building2 size={23} /></span><strong>{search.trim() ? "No NGOs match your search." : "No NGOs registered yet."}</strong><p>{search.trim() ? "Try another name, email or area." : "Registered NGOs will appear here for review."}</p></div>
            ) : (
                <>
                <div className="admin-ngo-grid">
                    {ngos.map((ngo) => <article className="admin-ngo-card" key={ngo._id}>
                        <div className="admin-ngo-card-heading"><span className="admin-ngo-icon"><Building2 size={18} /></span><span className={`admin-status ${ngo.isVerified ? "is-verified" : "is-pending"}`}>{ngo.isVerified ? "Verified" : "Pending verification"}</span></div>
                        <h3>{ngo.name || "Unnamed NGO"}</h3>
                        <dl className="admin-ngo-details">
                            <div><dt>Email</dt><dd>{ngo.email || "Not provided"}</dd></div>
                            <div><dt>Phone</dt><dd>{ngo.phone || "Not provided"}</dd></div>
                            <div><dt>Area</dt><dd>{ngo.area || "Not provided"}</dd></div>
                        </dl>
                        {!ngo.isVerified && <button className="admin-primary-button" type="button" onClick={() => handleVerify(ngo._id)} disabled={processingId === ngo._id}>{processingId === ngo._id ? "Verifying…" : "Verify NGO"}</button>}
                    </article>)}
                </div>
                <div className="admin-pagination"><span>{pagination.total} NGO{pagination.total === 1 ? "" : "s"} · Page {pagination.currentPage} of {Math.max(pagination.totalPages, 1)}</span><div><button type="button" className="admin-secondary-button" onClick={() => setPage((value) => Math.max(1, value - 1))} disabled={loading || pagination.currentPage <= 1}>Previous</button><button type="button" className="admin-secondary-button" onClick={() => setPage((value) => value + 1)} disabled={loading || pagination.currentPage >= pagination.totalPages}>Next</button></div></div>
                </>
            )}
        </section>
    );
}

export default AdminNGOs;
