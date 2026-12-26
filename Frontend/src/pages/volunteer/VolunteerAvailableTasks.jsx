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

function VolunteerAvailableTasks() {
    const { availableTasks, loading, refreshing, error, refreshTasks } = useOutletContext();
    const [processingTaskId, setProcessingTaskId] = useState("");
    const [actionError, setActionError] = useState("");
    const [success, setSuccess] = useState("");

    const claimTask = async (taskId) => {
        setProcessingTaskId(taskId);
        setActionError("");
        setSuccess("");
        try {
            await api.post(`/volunteers/tasks/${taskId}/claim`);
            setSuccess("Task claimed successfully.");
            await refreshTasks(false);
        } catch (requestError) {
            setActionError(requestError.response?.data?.message || "Unable to update this task. Please try again.");
        } finally {
            setProcessingTaskId("");
        }
    };

    return (
        <>
            <section className="volunteer-page-intro"><div><p className="volunteer-eyebrow">PICKUP OPPORTUNITIES</p><h2>Available Tasks</h2><p>Claim an approved donation delivery that is ready for pickup.</p></div><button className="volunteer-secondary-button" type="button" onClick={() => refreshTasks(false)} disabled={refreshing || loading}><RefreshCw size={15} />{refreshing ? "Refreshing…" : "Refresh Tasks"}</button></section>
            <div aria-live="polite">{error && <div className="volunteer-feedback error" role="alert">{error}<button className="volunteer-secondary-button" type="button" onClick={() => refreshTasks()} disabled={loading}>Try again</button></div>}{actionError && <div className="volunteer-feedback error" role="alert">{actionError}</div>}{success && <div className="volunteer-feedback success" role="status">{success}</div>}</div>
            {loading ? <div className="volunteer-state-panel" role="status">Loading available tasks…</div> : availableTasks.length === 0 ? <div className="volunteer-state-panel volunteer-empty-panel"><span className="volunteer-empty-icon"><MapPin size={22} /></span><strong>No available tasks right now.</strong><p>Check again later for approved deliveries.</p></div> : <section className="volunteer-task-grid" aria-label="Available delivery tasks">{availableTasks.map((task) => {
                const donation = task.donation;
                return <article className="volunteer-task-card" key={task._id}>
                    <div className="volunteer-task-card-heading"><span className="volunteer-task-icon"><MapPin size={18} /></span><span className="volunteer-status approved">Ready for pickup</span></div>
                    <h3>{donation?.foodName || "Food donation"}</h3>
                    <p className="volunteer-task-quantity">Quantity: {task.requestedQuantity} {donation?.unit || ""}</p>
                    <div className="volunteer-task-details">
                        <p><MapPin size={15} /><span><small>Pickup area</small><strong>{donation?.area || donation?.donor?.area || "Not provided"}</strong></span></p>
                        <p><UserRound size={15} /><span><small>Pickup contact</small><strong>{donation?.donor?.name || "Not provided"}{donation?.donor?.phone ? ` - ${donation.donor.phone}` : ""}</strong></span></p>
                        <p><span className="volunteer-detail-label">Deliver to</span><strong>{task.ngo?.name || "NGO"}{task.ngo?.area ? ` - ${task.ngo.area}` : ""}</strong></p>
                        <p><span className="volunteer-detail-label">Pickup deadline</span><strong>{formatDate(donation?.pickupDeadline)}</strong></p>
                    </div>
                    <button className="volunteer-primary-button" type="button" disabled={Boolean(processingTaskId) || refreshing} onClick={() => claimTask(task._id)}>{processingTaskId === task._id ? "Claiming…" : "Claim Task"}</button>
                </article>;
            })}</section>}
        </>
    );
}

export default VolunteerAvailableTasks;
