import { useCallback, useEffect, useRef, useState } from "react";
import { CalendarClock, MapPin, Package, RefreshCw, Search, X } from "lucide-react";
import api from "../../services/api";
import useAdminModalAccessibility from "./useAdminModalAccessibility";

const PAGE_SIZE = 10;
const statuses = ["available", "requested", "approved", "completed", "expired"];
const foodTypes = ["Vegetarian", "Non-Vegetarian", "Vegan"];

const formatDate = (value) => {
    if (!value) return "Not available";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "Not available" : date.toLocaleString();
};

const displayLabel = (value) => value ? value.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase()) : "Not available";

function AdminDonations() {
    const requestSequence = useRef(0);
    const donationModalRef = useRef(null);
    const [donations, setDonations] = useState([]);
    const [searchInput, setSearchInput] = useState("");
    const [search, setSearch] = useState("");
    const [status, setStatus] = useState("");
    const [foodType, setFoodType] = useState("");
    const [page, setPage] = useState(1);
    const [pagination, setPagination] = useState({ total: 0, currentPage: 1, totalPages: 0, pageSize: PAGE_SIZE });
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState("");
    const [selectedDonation, setSelectedDonation] = useState(null);
    const closeDonationModal = () => setSelectedDonation(null);

    useAdminModalAccessibility(Boolean(selectedDonation), donationModalRef, closeDonationModal);

    useEffect(() => () => {
        requestSequence.current += 1;
    }, []);

    useEffect(() => {
        const timer = window.setTimeout(() => setSearch(searchInput.trim()), 300);
        return () => window.clearTimeout(timer);
    }, [searchInput]);

    const fetchDonations = useCallback(async (isRefresh = false) => {
        const requestId = ++requestSequence.current;
        if (isRefresh) setRefreshing(true);
        else setLoading(true);
        setError("");
        try {
            const response = await api.get("/admin/donations", {
                params: {
                    page,
                    limit: PAGE_SIZE,
                    ...(status ? { status } : {}),
                    ...(foodType ? { foodType } : {}),
                    ...(search ? { search } : {})
                }
            });
            if (requestId !== requestSequence.current) return;
            setDonations(Array.isArray(response.data?.donations) ? response.data.donations : []);
            setPagination(response.data?.pagination || { total: 0, currentPage: page, totalPages: 0, pageSize: PAGE_SIZE });
        } catch (requestError) {
            if (requestId !== requestSequence.current) return;
            setError(requestError.response?.data?.message || "Unable to load donations.");
        } finally {
            if (requestId === requestSequence.current) {
                setLoading(false);
                setRefreshing(false);
            }
        }
    }, [page, status, foodType, search]);

    useEffect(() => {
        const loadDonations = async () => {
            await Promise.resolve();
            fetchDonations();
        };
        loadDonations();
    }, [fetchDonations]);

    const clearFilters = () => {
        setSearchInput("");
        setSearch("");
        setStatus("");
        setFoodType("");
        setPage(1);
    };

    const totalPages = Number(pagination.totalPages) || 0;
    const currentPage = Number(pagination.currentPage) || page;

    return (
        <section className="admin-page">
            <div className="admin-page-intro">
                <div><p className="admin-section-kicker">PLATFORM INVENTORY</p><h2>Donation Management</h2><p>Monitor donations and their request and delivery progress.</p></div>
                <button className="admin-secondary-button" type="button" onClick={() => fetchDonations(true)} disabled={loading || refreshing}><RefreshCw size={16} className={refreshing ? "admin-spin" : ""} />{refreshing ? "Refreshing…" : "Refresh"}</button>
            </div>

            <div className="admin-donation-filters">
                <label className="admin-search-box"><Search size={17} /><span className="admin-visually-hidden">Search food, donor or area</span><input type="search" value={searchInput} onChange={(event) => { setSearchInput(event.target.value); setPage(1); }} placeholder="Search food, donor name, email or area" /></label>
                <label className="admin-role-filter"><span>Effective status</span><select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}><option value="">All statuses</option>{statuses.map((item) => <option key={item} value={item}>{displayLabel(item)}</option>)}</select></label>
                <label className="admin-role-filter"><span>Food type</span><select value={foodType} onChange={(event) => { setFoodType(event.target.value); setPage(1); }}><option value="">All food types</option>{foodTypes.map((item) => <option key={item} value={item}>{item}</option>)}</select></label>
                <button className="admin-filter-reset" type="button" onClick={clearFilters} disabled={!searchInput && !status && !foodType}>Clear filters</button>
            </div>

            {error && <div className="admin-feedback admin-error-feedback" role="alert">{error}<button type="button" className="admin-inline-retry" onClick={() => fetchDonations()}>Try again</button></div>}

            {loading ? (
                <div className="admin-state-panel" role="status">Loading donations…</div>
            ) : error ? (
                <div className="admin-state-panel admin-error-panel">Donation records are unavailable until the request succeeds.</div>
            ) : donations.length === 0 ? (
                <div className="admin-state-panel admin-empty-panel"><span className="admin-empty-icon"><Package size={23} /></span><strong>No donations found.</strong><p>Try changing or clearing the selected filters.</p></div>
            ) : (
                <>
                    <div className="admin-donation-grid">
                        {donations.map((donation) => <article className="admin-donation-card" key={donation._id}>
                            <div className="admin-donation-card-top"><span className="admin-donation-icon"><Package size={17} /></span><span className={`admin-donation-status ${donation.effectiveStatus || donation.status}`}>{displayLabel(donation.effectiveStatus || donation.status)}</span></div>
                            <h3>{donation.foodName}</h3>
                            <p className="admin-donation-type">{donation.foodType} · {donation.quantity} {donation.unit}</p>
                            {donation.status !== donation.effectiveStatus && <p className="admin-stored-status">Stored status: {displayLabel(donation.status)}</p>}
                            <div className="admin-donation-meta"><p><strong>Donor</strong><span>{donation.donor?.name || "Details unavailable"}</span></p><p><strong>Area</strong><span><MapPin size={13} />{donation.area || "Not provided"}</span></p><p><strong>Pickup deadline</strong><span><CalendarClock size={13} />{formatDate(donation.pickupDeadline)}</span></p></div>
                            <div className="admin-donation-progress"><strong>Requests and delivery</strong>{donation.requests?.length ? donation.requests.map((request) => <p key={request._id}><span>{request.ngo?.name || "NGO"}: {displayLabel(request.status)}</span><span>{request.assignment ? `Pickup ${displayLabel(request.assignment.pickupStatus)} · Delivery ${displayLabel(request.assignment.deliveryStatus)}` : "No volunteer assigned"}</span></p>) : <small>No NGO requests</small>}</div>
                            <button className="admin-secondary-button admin-donation-details-button" type="button" onClick={() => setSelectedDonation(donation)}>View Details</button>
                        </article>)}
                    </div>
                    <div className="admin-pagination"><span>{pagination.total} donation{pagination.total === 1 ? "" : "s"} · Page {currentPage} of {Math.max(totalPages, 1)}</span><div><button type="button" className="admin-secondary-button" onClick={() => setPage((value) => Math.max(1, value - 1))} disabled={loading || currentPage <= 1}>Previous</button><button type="button" className="admin-secondary-button" onClick={() => setPage((value) => value + 1)} disabled={loading || currentPage >= totalPages}>Next</button></div></div>
                </>
            )}

            {selectedDonation && <div className="admin-modal-backdrop" onClick={closeDonationModal}>
                <section ref={donationModalRef} className="admin-user-modal admin-donation-modal" role="dialog" aria-modal="true" aria-labelledby="admin-donation-modal-title" tabIndex={-1} onClick={(event) => event.stopPropagation()}>
                    <div className="admin-user-modal-heading"><div><p className="admin-section-kicker">DONATION DETAILS</p><h2 id="admin-donation-modal-title">{selectedDonation.foodName}</h2></div><button className="admin-modal-close" type="button" onClick={closeDonationModal} aria-label="Close donation details"><X size={19} /></button></div>
                    <dl className="admin-user-detail-list">
                        <div><dt>Food type</dt><dd>{selectedDonation.foodType}</dd></div>
                        <div><dt>Quantity</dt><dd>{selectedDonation.quantity} {selectedDonation.unit}</dd></div>
                        <div><dt>Description</dt><dd>{selectedDonation.description || "Not provided"}</dd></div>
                        <div><dt>Area</dt><dd>{selectedDonation.area || "Not provided"}</dd></div>
                        <div><dt>Prepared at</dt><dd>{formatDate(selectedDonation.preparedAt)}</dd></div>
                        <div><dt>Pickup deadline</dt><dd>{formatDate(selectedDonation.pickupDeadline)}</dd></div>
                        <div><dt>Stored status</dt><dd>{displayLabel(selectedDonation.status)}</dd></div>
                        <div><dt>Effective status</dt><dd>{displayLabel(selectedDonation.effectiveStatus)}</dd></div>
                        <div><dt>Submitted</dt><dd>{formatDate(selectedDonation.createdAt)}</dd></div>
                        <div><dt>Donor</dt><dd>{selectedDonation.donor?.name || "Not available"}</dd></div>
                        <div><dt>Donor email</dt><dd>{selectedDonation.donor?.email || "Not available"}</dd></div>
                        <div><dt>Donor phone</dt><dd>{selectedDonation.donor?.phone || "Not available"}</dd></div>
                        <div><dt>Donor area</dt><dd>{selectedDonation.donor?.area || "Not available"}</dd></div>
                    </dl>
                    <section className="admin-detail-related"><h3>NGO requests and volunteer delivery</h3>{selectedDonation.requests?.length ? selectedDonation.requests.map((request) => <article className="admin-related-card" key={request._id}>
                        <strong>{request.ngo?.name || "NGO details unavailable"}</strong>
                        <p>Requested quantity: {request.requestedQuantity} {selectedDonation.unit}</p>
                        <p>Request status: {displayLabel(request.status)}</p>
                        <p>Receipt confirmed: {request.receiptConfirmed ? "Yes" : "No"}</p>
                        {request.assignment ? <><p>Volunteer: {request.assignment.volunteer?.name || "Details unavailable"}</p><p>Volunteer email: {request.assignment.volunteer?.email || "Not available"}</p><p>Pickup: {displayLabel(request.assignment.pickupStatus)}</p><p>Delivery: {displayLabel(request.assignment.deliveryStatus)}</p><p>Picked up: {formatDate(request.assignment.pickedUpAt)}</p><p>Delivered: {formatDate(request.assignment.deliveredAt)}</p></> : <p>No volunteer assignment.</p>}
                    </article>) : <p className="admin-no-related">No NGO requests are associated with this donation.</p>}</section>
                </section>
            </div>}
        </section>
    );
}

export default AdminDonations;
