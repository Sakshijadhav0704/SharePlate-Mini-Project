import { useCallback, useEffect, useRef, useState } from "react";
import { ClipboardList, RefreshCw, Search, X } from "lucide-react";
import api from "../../services/api";
import useAdminModalAccessibility from "./useAdminModalAccessibility";

const PAGE_SIZE = 10;
const requestStatuses = ["pending", "approved", "rejected", "completed"];

const formatDate = (value) => {
    if (!value) return "Not available";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "Not available" : date.toLocaleString();
};

const displayLabel = (value) => value ? value.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase()) : "Not available";

function AdminRequests() {
    const requestSequence = useRef(0);
    const requestModalRef = useRef(null);
    const [requests, setRequests] = useState([]);
    const [searchInput, setSearchInput] = useState("");
    const [search, setSearch] = useState("");
    const [status, setStatus] = useState("all");
    const [page, setPage] = useState(1);
    const [pagination, setPagination] = useState({ total: 0, currentPage: 1, totalPages: 0, pageSize: PAGE_SIZE });
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState("");
    const [selectedRequest, setSelectedRequest] = useState(null);
    const closeRequestModal = () => setSelectedRequest(null);

    useAdminModalAccessibility(Boolean(selectedRequest), requestModalRef, closeRequestModal);

    useEffect(() => () => {
        requestSequence.current += 1;
    }, []);

    useEffect(() => {
        const timer = window.setTimeout(() => setSearch(searchInput.trim()), 300);
        return () => window.clearTimeout(timer);
    }, [searchInput]);

    const fetchRequests = useCallback(async (isRefresh = false) => {
        const requestId = ++requestSequence.current;
        if (isRefresh) setRefreshing(true);
        else setLoading(true);
        setError("");
        try {
            const response = await api.get("/admin/requests", {
                params: { page, limit: PAGE_SIZE, status, ...(search ? { search } : {}) }
            });
            if (requestId !== requestSequence.current) return;
            setRequests(Array.isArray(response.data?.requests) ? response.data.requests : []);
            setPagination(response.data?.pagination || { total: 0, currentPage: page, totalPages: 0, pageSize: PAGE_SIZE });
        } catch (requestError) {
            if (requestId !== requestSequence.current) return;
            setError(requestError.response?.data?.message || "Unable to load requests.");
        } finally {
            if (requestId === requestSequence.current) {
                setLoading(false);
                setRefreshing(false);
            }
        }
    }, [page, search, status]);

    useEffect(() => {
        const loadRequests = async () => {
            await Promise.resolve();
            fetchRequests();
        };
        loadRequests();
    }, [fetchRequests]);

    const clearFilters = () => {
        setSearchInput("");
        setSearch("");
        setStatus("all");
        setPage(1);
    };

    const hasFilters = Boolean(searchInput.trim() || search || status !== "all");
    const currentPage = Number(pagination.currentPage) || page;
    const totalPages = Number(pagination.totalPages) || 0;

    return (
        <section className="admin-page">
            <div className="admin-page-intro">
                <div><p className="admin-section-kicker">REQUEST OVERSIGHT</p><h2>Request Management</h2><p>Review NGO requests and their delivery progress.</p></div>
                <button className="admin-secondary-button" type="button" onClick={() => fetchRequests(true)} disabled={loading || refreshing}><RefreshCw size={16} className={refreshing ? "admin-spin" : ""} />{refreshing ? "Refreshing…" : "Refresh"}</button>
            </div>

            <div className="admin-request-filters">
                <label className="admin-search-box"><Search size={17} /><span className="admin-visually-hidden">Search food, NGO, donor or area</span><input type="search" value={searchInput} onChange={(event) => { setSearchInput(event.target.value); setPage(1); }} placeholder="Search food, NGO, donor or area" /></label>
                <label className="admin-role-filter"><span>Request status</span><select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}><option value="all">All statuses</option>{requestStatuses.map((item) => <option key={item} value={item}>{displayLabel(item)}</option>)}</select></label>
                <button className="admin-filter-reset" type="button" onClick={clearFilters} disabled={!hasFilters}>Clear filters</button>
            </div>

            {refreshing && <p className="admin-refresh-feedback" role="status">Refreshing request records…</p>}
            {error && <div className="admin-feedback admin-error-feedback" role="alert">{error}<button type="button" className="admin-inline-retry" onClick={() => fetchRequests()}>Try again</button></div>}

            {loading ? (
                <div className="admin-state-panel" role="status">Loading requests…</div>
            ) : error ? (
                <div className="admin-state-panel admin-error-panel">Request records are unavailable until the request succeeds.</div>
            ) : requests.length === 0 ? (
                <div className="admin-state-panel admin-empty-panel"><span className="admin-empty-icon"><ClipboardList size={23} /></span><strong>{hasFilters ? "No requests match these filters." : "No requests found."}</strong><p>{hasFilters ? "Try changing or clearing the search and status filter." : "NGO requests will appear here when they are submitted."}</p>{hasFilters && <button className="admin-secondary-button" type="button" onClick={clearFilters}>Clear filters</button>}</div>
            ) : (
                <>
                    <div className="admin-request-table-wrap">
                        <table className="admin-request-table">
                            <thead><tr><th>Food</th><th>NGO</th><th>Donor</th><th>Area</th><th>Requested</th><th>Request date</th><th>Status</th><th>Volunteer</th><th>Pickup</th><th>Delivery</th><th>Receipt</th><th><span className="admin-visually-hidden">Details</span></th></tr></thead>
                            <tbody>{requests.map((request) => <tr key={request._id}>
                                <td data-label="Food"><strong>{request.donation?.foodName || "Donation unavailable"}</strong></td>
                                <td data-label="NGO">{request.ngo?.name || "Unavailable"}</td>
                                <td data-label="Donor">{request.donation?.donor?.name || "Unavailable"}</td>
                                <td data-label="Area">{request.donation?.area || "Not provided"}</td>
                                <td data-label="Requested">{request.requestedQuantity ?? "—"} {request.donation?.unit || ""}</td>
                                <td data-label="Request date">{formatDate(request.createdAt)}</td>
                                <td data-label="Status"><span className={`admin-request-status ${request.status}`}>{displayLabel(request.status)}</span>{request.effectiveStatus && request.effectiveStatus !== request.status && <small className="admin-effective-status">Effective: {displayLabel(request.effectiveStatus)}</small>}</td>
                                <td data-label="Volunteer">{request.assignment?.volunteer?.name || "Not assigned"}</td>
                                <td data-label="Pickup">{request.assignment ? displayLabel(request.assignment.pickupStatus) : "—"}</td>
                                <td data-label="Delivery">{request.assignment ? displayLabel(request.assignment.deliveryStatus) : "—"}</td>
                                <td data-label="Receipt"><span className={`admin-receipt-state ${request.receiptConfirmed ? "confirmed" : "unconfirmed"}`}>{request.receiptConfirmed ? "Confirmed" : "Pending"}</span></td>
                                <td data-label="Details"><button className="admin-view-user-button" type="button" onClick={() => setSelectedRequest(request)} aria-label={`View details for ${request.donation?.foodName || "request"}`}><ClipboardList size={15} /><span>View</span></button></td>
                            </tr>)}</tbody>
                        </table>
                    </div>
                    <div className="admin-pagination"><span>{pagination.total} request{pagination.total === 1 ? "" : "s"} · Page {currentPage} of {Math.max(totalPages, 1)}</span><div><button className="admin-secondary-button" type="button" onClick={() => setPage((value) => Math.max(1, value - 1))} disabled={loading || currentPage <= 1}>Previous</button><button className="admin-secondary-button" type="button" onClick={() => setPage((value) => value + 1)} disabled={loading || currentPage >= totalPages}>Next</button></div></div>
                </>
            )}

            {selectedRequest && <div className="admin-modal-backdrop" onClick={closeRequestModal}>
                <section ref={requestModalRef} className="admin-user-modal admin-request-modal" role="dialog" aria-modal="true" aria-labelledby="admin-request-modal-title" tabIndex={-1} onClick={(event) => event.stopPropagation()}>
                    <div className="admin-user-modal-heading"><div><p className="admin-section-kicker">REQUEST DETAILS</p><h2 id="admin-request-modal-title">{selectedRequest.donation?.foodName || "Food request"}</h2></div><button className="admin-modal-close" type="button" onClick={closeRequestModal} aria-label="Close request details"><X size={19} /></button></div>
                    <dl className="admin-user-detail-list">
                        <div><dt>Request ID</dt><dd>{selectedRequest._id}</dd></div>
                        <div><dt>Requested quantity</dt><dd>{selectedRequest.requestedQuantity ?? "Not available"} {selectedRequest.donation?.unit || ""}</dd></div>
                        <div><dt>Match score</dt><dd>{selectedRequest.matchScore ?? "Not available"}</dd></div>
                        <div><dt>Stored status</dt><dd>{displayLabel(selectedRequest.status)}</dd></div>
                        <div><dt>Effective status</dt><dd>{displayLabel(selectedRequest.effectiveStatus || selectedRequest.status)}</dd></div>
                        <div><dt>Receipt confirmation</dt><dd>{selectedRequest.receiptConfirmed ? "Confirmed" : "Not confirmed"}</dd></div>
                        <div><dt>Requested at</dt><dd>{formatDate(selectedRequest.createdAt)}</dd></div>
                        <div><dt>Updated at</dt><dd>{formatDate(selectedRequest.updatedAt)}</dd></div>
                    </dl>
                    <section className="admin-detail-related"><h3>Donation</h3>{selectedRequest.donation ? <dl className="admin-user-detail-list admin-nested-detail-list">
                        <div><dt>Food name</dt><dd>{selectedRequest.donation.foodName || "Not available"}</dd></div>
                        <div><dt>Food type</dt><dd>{selectedRequest.donation.foodType || "Not available"}</dd></div>
                        <div><dt>Donation quantity</dt><dd>{selectedRequest.donation.quantity ?? "Not available"} {selectedRequest.donation.unit || ""}</dd></div>
                        <div><dt>Area</dt><dd>{selectedRequest.donation.area || "Not available"}</dd></div>
                        <div><dt>Prepared at</dt><dd>{formatDate(selectedRequest.donation.preparedAt)}</dd></div>
                        <div><dt>Pickup deadline</dt><dd>{formatDate(selectedRequest.donation.pickupDeadline)}</dd></div>
                        <div><dt>Donation status</dt><dd>{displayLabel(selectedRequest.donation.status)}</dd></div>
                    </dl> : <p className="admin-no-related">Donation details unavailable.</p>}</section>
                    <section className="admin-detail-related"><h3>NGO</h3>{selectedRequest.ngo ? <dl className="admin-user-detail-list admin-nested-detail-list">
                        <div><dt>Name</dt><dd>{selectedRequest.ngo.name || "Not available"}</dd></div>
                        <div><dt>Email</dt><dd>{selectedRequest.ngo.email || "Not available"}</dd></div>
                        <div><dt>Phone</dt><dd>{selectedRequest.ngo.phone || "Not available"}</dd></div>
                        <div><dt>Area</dt><dd>{selectedRequest.ngo.area || "Not available"}</dd></div>
                        <div><dt>Verification</dt><dd>{selectedRequest.ngo.isVerified ? "Verified" : "Not verified"}</dd></div>
                    </dl> : <p className="admin-no-related">NGO details unavailable.</p>}</section>
                    <section className="admin-detail-related"><h3>Donor</h3>{selectedRequest.donation?.donor ? <dl className="admin-user-detail-list admin-nested-detail-list">
                        <div><dt>Name</dt><dd>{selectedRequest.donation.donor.name || "Not available"}</dd></div>
                        <div><dt>Email</dt><dd>{selectedRequest.donation.donor.email || "Not available"}</dd></div>
                        <div><dt>Phone</dt><dd>{selectedRequest.donation.donor.phone || "Not available"}</dd></div>
                        <div><dt>Area</dt><dd>{selectedRequest.donation.donor.area || "Not available"}</dd></div>
                    </dl> : <p className="admin-no-related">Donor details unavailable.</p>}</section>
                    <section className="admin-detail-related"><h3>Volunteer delivery</h3>{selectedRequest.assignment ? <dl className="admin-user-detail-list admin-nested-detail-list">
                        <div><dt>Name</dt><dd>{selectedRequest.assignment.volunteer?.name || "Not available"}</dd></div>
                        <div><dt>Email</dt><dd>{selectedRequest.assignment.volunteer?.email || "Not available"}</dd></div>
                        <div><dt>Phone</dt><dd>{selectedRequest.assignment.volunteer?.phone || "Not available"}</dd></div>
                        <div><dt>Pickup status</dt><dd>{displayLabel(selectedRequest.assignment.pickupStatus)}</dd></div>
                        <div><dt>Delivery status</dt><dd>{displayLabel(selectedRequest.assignment.deliveryStatus)}</dd></div>
                        <div><dt>Picked up at</dt><dd>{formatDate(selectedRequest.assignment.pickedUpAt)}</dd></div>
                        <div><dt>Delivered at</dt><dd>{formatDate(selectedRequest.assignment.deliveredAt)}</dd></div>
                    </dl> : <p className="admin-no-related">No volunteer assignment is available.</p>}</section>
                </section>
            </div>}
        </section>
    );
}

export default AdminRequests;
