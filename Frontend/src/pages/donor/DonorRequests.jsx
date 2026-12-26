import { useCallback, useEffect, useState } from "react";
import { Check, ClipboardList, RefreshCw, X } from "lucide-react";
import api from "../../services/api";

function DonorRequests() {
    const [requests, setRequests] = useState([]);
    const [requestLoading, setRequestLoading] = useState(true);
    const [requestError, setRequestError] = useState("");
    const [requestMessage, setRequestMessage] = useState("");
    const [processingRequest, setProcessingRequest] = useState("");
    const [donationRefreshError, setDonationRefreshError] = useState("");

    const fetchRequests = useCallback(async () => {
        setRequestLoading(true);
        setRequestError("");
        try {
            const response = await api.get("/requests/received");
            const data = response.data;
            setRequests(Array.isArray(data) ? data : data.requests || []);
        } catch (error) {
            setRequestError(error.response?.data?.message || "Unable to load NGO requests.");
        } finally {
            setRequestLoading(false);
        }
    }, []);

    useEffect(() => {
        let active = true;
        const load = async () => {
            await Promise.resolve();
            if (active) fetchRequests();
        };
        load();
        return () => { active = false; };
    }, [fetchRequests]);

    const refreshDonations = async () => {
        setDonationRefreshError("");
        try {
            await api.get("/donations/mine");
        } catch (error) {
            setDonationRefreshError(error.response?.data?.message || "Unable to refresh donations.");
        }
    };

    const handleDecision = async (requestId, decision) => {
        setRequestMessage("");
        setProcessingRequest(requestId);
        try {
            await api.put(`/requests/${requestId}/decision`, { decision });
            setRequestMessage(`NGO request ${decision} successfully!`);
            await Promise.all([fetchRequests(), refreshDonations()]);
        } catch (error) {
            const conflictMessage = error.response?.data?.message || "Unable to update NGO request.";
            setRequestMessage(conflictMessage);
            if (error.response?.status === 409) {
                await Promise.all([fetchRequests(), refreshDonations()]);
                setRequestMessage(conflictMessage);
            }
        } finally {
            setProcessingRequest("");
        }
    };

    return (
        <>
            <section className="donor-page-intro"><div><p className="donor-eyebrow">COMMUNITY REQUESTS</p><h2>Donation Requests</h2><p>Review requests from NGOs for your food donations.</p></div><button className="donor-secondary-button" type="button" onClick={fetchRequests} disabled={requestLoading || Boolean(processingRequest)}><RefreshCw size={15} />{requestLoading ? "Refreshing Requests…" : "Refresh Requests"}</button></section>
            {requestMessage && <div className="donor-feedback success" role="status">{requestMessage}</div>}
            {requestError && <div className="donor-feedback error" role="alert">{requestError}</div>}
            {donationRefreshError && <div className="donor-feedback error" role="alert">{donationRefreshError}</div>}
            {requestLoading ? <div className="donor-state-panel" role="status">Loading NGO requests…</div> : requestError ? <div className="donor-state-panel donor-error-panel"><button className="donor-secondary-button" type="button" onClick={fetchRequests}>Try again</button></div> : requests.length === 0 ? <div className="donor-state-panel donor-empty-panel"><span className="donor-empty-icon"><ClipboardList size={23} /></span><strong>No NGO requests received yet.</strong><p>Requests for your donations will appear here.</p></div> : <section className="donor-request-list" aria-label="NGO donation requests">{requests.map((request) => <article className="donor-request-card" key={request._id}><div className="donor-request-heading"><div><p className="donor-eyebrow">{request.donation?.foodName || "Food Donation"}</p><h3>{request.ngo?.name || "NGO"}</h3></div><span className={`donor-status ${request.status}`}>{request.status}</span></div><div className="donor-request-details"><p><span>Requested quantity</span><strong>{request.requestedQuantity} {request.donation?.unit || ""}</strong></p><p><span>Match score</span><strong>{request.matchScore}%</strong></p><p><span>Donation area</span><strong>{request.donation?.area || "Not provided"}</strong></p></div>{request.status === "pending" && <div className="donor-request-actions"><button className="donor-primary-button" type="button" disabled={processingRequest === request._id} onClick={() => handleDecision(request._id, "approved")}><Check size={15} />{processingRequest === request._id ? "Processing…" : "Approve"}</button><button className="donor-reject-button" type="button" disabled={processingRequest === request._id} onClick={() => handleDecision(request._id, "rejected")}><X size={15} />Reject</button></div>}</article>)}</section>}
        </>
    );
}

export default DonorRequests;
