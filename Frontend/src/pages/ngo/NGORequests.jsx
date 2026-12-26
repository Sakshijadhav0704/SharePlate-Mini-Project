import { useEffect, useState } from "react";
import { CheckCircle2, ChevronRight, ClipboardList, PackageCheck } from "lucide-react";
import { Link } from "react-router-dom";
import api from "../../services/api";

function NGORequests() {
    const [requests, setRequests] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");
    const [confirmingRequestId, setConfirmingRequestId] = useState("");

    const fetchRequests = async () => {
        try {
            setLoading(true);
            setError("");
            const response = await api.get("/requests/mine");
            setRequests(Array.isArray(response.data) ? response.data : []);
        } catch (requestError) {
            setError(
                requestError.response?.status === 401
                    ? "Your session has expired. Please log in again."
                    : requestError.response?.data?.message || "Unable to load your donation requests."
            );
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        let active = true;
        const load = async () => {
            await Promise.resolve();
            if (active) fetchRequests();
        };
        load();
        return () => { active = false; };
    }, []);

    const formatDate = (date) => {
        if (!date) return "N/A";
        const parsed = new Date(date);
        return Number.isNaN(parsed.getTime()) ? "N/A" : parsed.toLocaleDateString("en-IN");
    };

    const confirmReceipt = async (request) => {
        const foodName = request.donation?.foodName || "this donation";
        if (!window.confirm(`Confirm that you received ${foodName}?`)) return;

        try {
            setConfirmingRequestId(request._id);
            setMessage("");
            const response = await api.put(`/requests/${request._id}/confirm`);
            setMessage(response.data?.message || "Receipt confirmed successfully.");
            await fetchRequests();
        } catch (requestError) {
            setMessage(
                requestError.response?.status === 401
                    ? "Your session has expired. Please log in again."
                    : requestError.response?.data?.message || "Unable to confirm receipt."
            );
        } finally {
            setConfirmingRequestId("");
        }
    };

    return (
        <>
            <section className="ngo-page-intro" aria-labelledby="ngo-requests-title">
                <div>
                    <p className="ngo-eyebrow">TRACK YOUR DONATIONS</p>
                    <h2 id="ngo-requests-title">My requests</h2>
                    <p>Review request progress and confirm delivered donations.</p>
                </div>
                <button className="ngo-secondary-button" type="button" onClick={fetchRequests} disabled={loading}>
                    {loading ? "Refreshing…" : "Refresh requests"}
                </button>
            </section>

            {message && (
                <div className="ngo-message" role="status">
                    <span>{message}</span>
                    <button type="button" aria-label="Dismiss message" onClick={() => setMessage("")}>×</button>
                </div>
            )}

            {loading ? (
                <div className="ngo-state-panel" role="status">Loading your requests…</div>
            ) : error ? (
                <div className="ngo-state-panel ngo-error-panel" role="alert">
                    <p>{error}</p>
                    <button className="ngo-secondary-button" type="button" onClick={fetchRequests}>Try again</button>
                </div>
            ) : requests.length === 0 ? (
                <div className="ngo-state-panel ngo-empty-panel">
                    <span className="ngo-empty-icon"><ClipboardList size={24} /></span>
                    <strong>No requests yet</strong>
                    <p>Your donation requests will appear here.</p>
                    <Link className="ngo-text-link" to="/ngo/marketplace">Explore donations <ChevronRight size={16} /></Link>
                </div>
            ) : (
                <div className="ngo-request-list">
                    {requests.map((request) => {
                        const donation = request.donation || {};
                        const status = (request.status || "pending").toLowerCase();
                        const statusLabel = {
                            pending: "Pending",
                            approved: "Approved",
                            rejected: "Rejected",
                            completed: "Completed"
                        }[status] || "Unknown";
                        const deliveryStatus = request.deliveryStatus;
                        const deliveryLabel = deliveryStatus === "delivered"
                            ? "Delivered"
                            : deliveryStatus === "pending"
                                ? "Delivery in progress"
                                : "No volunteer assigned";
                        const canConfirmReceipt = status === "approved" &&
                            deliveryStatus === "delivered" &&
                            request.receiptConfirmed !== true;

                        return (
                            <article className="ngo-request-card" key={request._id}>
                                <div className="ngo-request-main">
                                    <span className="ngo-request-food-icon"><PackageCheck size={20} /></span>
                                    <div className="ngo-request-title">
                                        <h3>{donation.foodName || "Food donation"}</h3>
                                        <p>Requested {formatDate(request.createdAt)}</p>
                                    </div>
                                </div>
                                <div className="ngo-request-detail">
                                    <span>Quantity</span>
                                    <strong>{request.requestedQuantity ?? "N/A"} {donation.unit || "units"}</strong>
                                </div>
                                <div className="ngo-request-detail">
                                    <span>Donor</span>
                                    <strong>{donation.donor?.name || "Details unavailable"}</strong>
                                </div>
                                <div className="ngo-request-statuses">
                                    <span className={`ngo-status-pill ${status}`}>{statusLabel}</span>
                                    <span className={`ngo-status-pill delivery ${deliveryStatus === "delivered" ? "delivered" : ""}`}>
                                        {deliveryLabel}
                                    </span>
                                </div>
                                {canConfirmReceipt && (
                                    <button
                                        className="ngo-confirm-button"
                                        type="button"
                                        onClick={() => confirmReceipt(request)}
                                        disabled={confirmingRequestId === request._id}
                                    >
                                        {confirmingRequestId === request._id ? "Confirming…" : "Confirm receipt"}
                                    </button>
                                )}
                                {request.receiptConfirmed && (
                                    <span className="ngo-receipt-confirmed"><CheckCircle2 size={16} /> Receipt confirmed</span>
                                )}
                            </article>
                        );
                    })}
                </div>
            )}
        </>
    );
}

export default NGORequests;
