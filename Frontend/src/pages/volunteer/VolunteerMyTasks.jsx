import { useState } from "react";
import { MapPin, RefreshCw, UserRound } from "lucide-react";
import { useOutletContext } from "react-router-dom";
import api from "../../services/api";

const formatDate = (value) => {
    if (!value) return "Not provided";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "Not provided";
    return date.toLocaleString("en-IN");
};

function VolunteerMyTasks() {
    const { assignments, loading, refreshing, error, refreshTasks } = useOutletContext();
    const [processingTaskId, setProcessingTaskId] = useState("");
    const [actionError, setActionError] = useState("");
    const [success, setSuccess] = useState("");

    const runTaskAction = async (assignmentId, action, successMessage) => {
        setProcessingTaskId(assignmentId);
        setActionError("");
        setSuccess("");
        try {
            await action();
            setSuccess(successMessage);
            await refreshTasks(false);
        } catch (requestError) {
            setActionError(requestError.response?.data?.message || "Unable to update this task. Please try again.");
        } finally {
            setProcessingTaskId("");
        }
    };

    return (
        <>
            <section className="volunteer-page-intro"><div><p className="volunteer-eyebrow">YOUR DELIVERY WORK</p><h2>My Tasks</h2><p>Track pickup and delivery progress for tasks you have claimed.</p></div><button className="volunteer-secondary-button" type="button" onClick={() => refreshTasks(false)} disabled={refreshing || loading}><RefreshCw size={15} />{refreshing ? "Refreshing…" : "Refresh Tasks"}</button></section>
            <div aria-live="polite">{error && <div className="volunteer-feedback error" role="alert">{error}<button className="volunteer-secondary-button" type="button" onClick={() => refreshTasks()} disabled={loading}>Try again</button></div>}{actionError && <div className="volunteer-feedback error" role="alert">{actionError}</div>}{success && <div className="volunteer-feedback success" role="status">{success}</div>}</div>
            {loading ? <div className="volunteer-state-panel" role="status">Loading assigned tasks…</div> : assignments.length === 0 ? <div className="volunteer-state-panel volunteer-empty-panel"><span className="volunteer-empty-icon"><MapPin size={22} /></span><strong>You have not claimed any tasks yet.</strong><p>Claim an available task to see it here.</p></div> : <section className="volunteer-task-grid" aria-label="My assigned tasks">{assignments.map((assignment) => {
                const request = assignment.request;
                const donation = request?.donation;
                const isProcessing = processingTaskId === assignment._id;
                const canPickUp = assignment.pickupStatus === "pending" && assignment.deliveryStatus === "pending";
                const canDeliver = assignment.pickupStatus === "picked_up" && assignment.deliveryStatus === "pending";
                return <article className="volunteer-task-card" key={assignment._id}>
                    <div className="volunteer-task-card-heading"><span className="volunteer-task-icon"><MapPin size={18} /></span><span className={`volunteer-status ${assignment.deliveryStatus || "pending"}`}>{assignment.deliveryStatus || "pending"}</span></div>
                    <h3>{donation?.foodName || "Food donation"}</h3>
                    <p className="volunteer-task-quantity">Quantity: {request?.requestedQuantity} {donation?.unit || ""}</p>
                    <div className="volunteer-task-details">
                        <p><MapPin size={15} /><span><small>Pickup area</small><strong>{donation?.area || donation?.donor?.area || "Not provided"}</strong></span></p>
                        <p><UserRound size={15} /><span><small>Pickup contact</small><strong>{donation?.donor?.name || "Not provided"}{donation?.donor?.phone ? ` - ${donation.donor.phone}` : ""}</strong></span></p>
                        <p><span className="volunteer-detail-label">Deliver to</span><strong>{request?.ngo?.name || "NGO"}{request?.ngo?.area ? ` - ${request.ngo.area}` : ""}</strong></p>
                        <p><span className="volunteer-detail-label">Pickup deadline</span><strong>{formatDate(donation?.pickupDeadline)}</strong></p>
                    </div>
                    <div className="volunteer-task-status-row"><p>Pickup status <strong className={`volunteer-status ${assignment.pickupStatus || "pending"}`}>{assignment.pickupStatus || "pending"}</strong></p><p>Delivery status <strong className={`volunteer-status ${assignment.deliveryStatus || "pending"}`}>{assignment.deliveryStatus || "pending"}</strong></p></div>
                    {canPickUp && <button className="volunteer-primary-button" type="button" disabled={Boolean(processingTaskId) || refreshing} onClick={() => runTaskAction(assignment._id, () => api.put(`/volunteers/${assignment._id}/pickup`), "Pickup marked successfully.")}>{isProcessing ? "Updating…" : "Mark as Picked Up"}</button>}
                    {canDeliver && <button className="volunteer-primary-button" type="button" disabled={Boolean(processingTaskId) || refreshing} onClick={() => runTaskAction(assignment._id, () => api.put(`/volunteers/${assignment._id}/deliver`), "Delivery marked successfully.")}>{isProcessing ? "Updating…" : "Mark as Delivered"}</button>}
                </article>;
            })}</section>}
        </>
    );
}

export default VolunteerMyTasks;
