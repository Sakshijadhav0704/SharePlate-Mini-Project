import { useCallback, useEffect, useRef, useState } from "react";
import { Eye, RefreshCw, Search, Users, X } from "lucide-react";
import api from "../../services/api";
import useAdminModalAccessibility from "./useAdminModalAccessibility";

const PAGE_SIZE = 10;

const formatDate = (value) => {
    if (!value) return "Not available";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "Not available" : date.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
};

const roleLabel = (role) => role ? role.charAt(0).toUpperCase() + role.slice(1) : "Unknown";

function AdminUsers() {
    const requestSequence = useRef(0);
    const detailsSequence = useRef(0);
    const userModalRef = useRef(null);
    const [users, setUsers] = useState([]);
    const [searchInput, setSearchInput] = useState("");
    const [search, setSearch] = useState("");
    const [role, setRole] = useState("");
    const [page, setPage] = useState(1);
    const [pagination, setPagination] = useState({ total: 0, currentPage: 1, totalPages: 0, pageSize: PAGE_SIZE });
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState("");
    const [selectedUser, setSelectedUser] = useState(null);
    const [detailsLoading, setDetailsLoading] = useState(false);
    const [detailsError, setDetailsError] = useState("");
    const userModalOpen = detailsLoading || Boolean(detailsError) || Boolean(selectedUser);
    const closeUserModal = () => {
        detailsSequence.current += 1;
        setSelectedUser(null);
        setDetailsError("");
        setDetailsLoading(false);
    };

    useAdminModalAccessibility(userModalOpen, userModalRef, closeUserModal);

    useEffect(() => () => {
        requestSequence.current += 1;
        detailsSequence.current += 1;
    }, []);

    useEffect(() => {
        const timer = window.setTimeout(() => setSearch(searchInput.trim()), 300);
        return () => window.clearTimeout(timer);
    }, [searchInput]);

    const fetchUsers = useCallback(async (isRefresh = false) => {
        const requestId = ++requestSequence.current;
        if (isRefresh) setRefreshing(true);
        else setLoading(true);
        setError("");
        try {
            const response = await api.get("/admin/users", {
                params: { page, limit: PAGE_SIZE, ...(role ? { role } : {}), ...(search ? { search } : {}) }
            });
            if (requestId !== requestSequence.current) return;
            setUsers(Array.isArray(response.data?.users) ? response.data.users : []);
            setPagination(response.data?.pagination || { total: 0, currentPage: page, totalPages: 0, pageSize: PAGE_SIZE });
        } catch (requestError) {
            if (requestId !== requestSequence.current) return;
            setError(requestError.response?.data?.message || "Unable to load users.");
        } finally {
            if (requestId === requestSequence.current) {
                setLoading(false);
                setRefreshing(false);
            }
        }
    }, [page, role, search]);

    useEffect(() => {
        const loadUsers = async () => {
            await Promise.resolve();
            fetchUsers();
        };
        loadUsers();
    }, [fetchUsers]);

    const viewDetails = async (userId) => {
        const requestId = ++detailsSequence.current;
        setSelectedUser(null);
        setDetailsError("");
        setDetailsLoading(true);
        try {
            const response = await api.get(`/admin/users/${userId}`);
            if (requestId !== detailsSequence.current) return;
            setSelectedUser(response.data?.user || null);
            if (!response.data?.user) setDetailsError("User details were not returned.");
        } catch (requestError) {
            if (requestId !== detailsSequence.current) return;
            setDetailsError(requestError.response?.data?.message || "Unable to load user details.");
        } finally {
            if (requestId === detailsSequence.current) setDetailsLoading(false);
        }
    };

    const totalPages = Number(pagination.totalPages) || 0;
    const currentPage = Number(pagination.currentPage) || page;

    return (
        <section className="admin-page">
            <div className="admin-page-intro">
                <div><p className="admin-section-kicker">ACCOUNT DIRECTORY</p><h2>User Management</h2><p>Browse registered Donors, NGOs and Volunteers.</p></div>
                <button className="admin-secondary-button" type="button" onClick={() => fetchUsers(true)} disabled={loading || refreshing}><RefreshCw size={16} className={refreshing ? "admin-spin" : ""} />{refreshing ? "Refreshing…" : "Refresh"}</button>
            </div>

            <div className="admin-user-controls">
                <label className="admin-search-box"><Search size={17} /><span className="admin-visually-hidden">Search users by name, email or area</span><input type="search" value={searchInput} onChange={(event) => { setSearchInput(event.target.value); setPage(1); }} placeholder="Search by name, email or area" /></label>
                <label className="admin-role-filter"><span>Role</span><select value={role} onChange={(event) => { setRole(event.target.value); setPage(1); }}><option value="">All users</option><option value="donor">Donor</option><option value="ngo">NGO</option><option value="volunteer">Volunteer</option></select></label>
            </div>

            {error && <div className="admin-feedback admin-error-feedback" role="alert">{error}<button type="button" className="admin-inline-retry" onClick={() => fetchUsers()}>Try again</button></div>}

            {loading ? (
                <div className="admin-state-panel" role="status">Loading users…</div>
            ) : error ? (
                <div className="admin-state-panel admin-error-panel">User records are unavailable until the request succeeds.</div>
            ) : users.length === 0 ? (
                <div className="admin-state-panel admin-empty-panel"><span className="admin-empty-icon"><Users size={23} /></span><strong>No users found.</strong><p>Try another search or role filter.</p></div>
            ) : (
                <>
                    <div className="admin-user-table-wrap">
                        <table className="admin-user-table">
                            <thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>Role</th><th>Area</th><th>Registered</th><th>Status</th><th><span className="admin-visually-hidden">Actions</span></th></tr></thead>
                            <tbody>{users.map((user) => <tr key={user._id}>
                                <td data-label="Name"><strong>{user.name || "Unnamed user"}</strong></td>
                                <td data-label="Email">{user.email || "—"}</td>
                                <td data-label="Phone">{user.phone || "—"}</td>
                                <td data-label="Role"><span className={`admin-role-badge ${user.role}`}>{roleLabel(user.role)}</span></td>
                                <td data-label="Area">{user.area || "—"}</td>
                                <td data-label="Registered">{formatDate(user.createdAt)}</td>
                                <td data-label="Status">{user.role === "ngo" ? <span className={`admin-status ${user.isVerified ? "is-verified" : "is-pending"}`}>{user.isVerified ? "Verified" : "Pending"}</span> : <span className="admin-status is-neutral">Registered</span>}</td>
                                <td data-label="Details"><button className="admin-view-user-button" type="button" onClick={() => viewDetails(user._id)} aria-label={`View details for ${user.name || "user"}`}><Eye size={15} /><span>View</span></button></td>
                            </tr>)}</tbody>
                        </table>
                    </div>
                    <div className="admin-pagination"><span>{pagination.total} user{pagination.total === 1 ? "" : "s"} · Page {currentPage} of {Math.max(totalPages, 1)}</span><div><button type="button" className="admin-secondary-button" onClick={() => setPage((value) => Math.max(1, value - 1))} disabled={loading || currentPage <= 1}>Previous</button><button type="button" className="admin-secondary-button" onClick={() => setPage((value) => value + 1)} disabled={loading || currentPage >= totalPages}>Next</button></div></div>
                </>
            )}

            {userModalOpen && <div className="admin-modal-backdrop" onClick={closeUserModal}>
                <section ref={userModalRef} className="admin-user-modal" role="dialog" aria-modal="true" aria-labelledby="admin-user-modal-title" tabIndex={-1} onClick={(event) => event.stopPropagation()}>
                    <div className="admin-user-modal-heading"><div><p className="admin-section-kicker">USER DETAILS</p><h2 id="admin-user-modal-title">Account information</h2></div><button className="admin-modal-close" type="button" onClick={closeUserModal} aria-label="Close user details"><X size={19} /></button></div>
                    {detailsLoading ? <div className="admin-modal-state" role="status">Loading user details…</div> : detailsError ? <div className="admin-modal-state admin-modal-error" role="alert">{detailsError}</div> : selectedUser && <dl className="admin-user-detail-list">
                        <div><dt>Name</dt><dd>{selectedUser.name || "Not provided"}</dd></div>
                        <div><dt>Email</dt><dd>{selectedUser.email || "Not provided"}</dd></div>
                        <div><dt>Phone</dt><dd>{selectedUser.phone || "Not provided"}</dd></div>
                        <div><dt>Role</dt><dd>{roleLabel(selectedUser.role)}</dd></div>
                        <div><dt>Area</dt><dd>{selectedUser.area || "Not provided"}</dd></div>
                        <div><dt>Registered</dt><dd>{formatDate(selectedUser.createdAt)}</dd></div>
                        {selectedUser.role === "ngo" && <div><dt>Verification</dt><dd>{selectedUser.isVerified ? "Verified" : "Pending verification"}</dd></div>}
                    </dl>}
                </section>
            </div>}
        </section>
    );
}

export default AdminUsers;
