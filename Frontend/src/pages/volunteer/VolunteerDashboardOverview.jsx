import { ArrowRight, CheckCircle2, ClipboardList, HandHeart, RefreshCw, Truck } from "lucide-react";
import { Link, useOutletContext } from "react-router-dom";

function VolunteerDashboardOverview() {
    const { availableTasks, assignments, loading, refreshing, error, refreshTasks } = useOutletContext();
    const completedDeliveries = assignments.filter((assignment) => assignment.deliveryStatus === "delivered").length;
    const recentAssignments = [...assignments].sort((first, second) => new Date(second.createdAt || 0) - new Date(first.createdAt || 0)).slice(0, 4);
    const stats = [
        { label: "Available Tasks", value: availableTasks.length, icon: HandHeart },
        { label: "My Assigned Tasks", value: assignments.length, icon: ClipboardList },
        { label: "Completed Deliveries", value: completedDeliveries, icon: CheckCircle2 }
    ];

    return (
        <>
            <section className="volunteer-page-intro">
                <div><p className="volunteer-eyebrow">YOUR DELIVERY WORKSPACE</p><h2>Welcome to your dashboard</h2><p>Manage food pickups and deliveries assigned to you.</p></div>
                <button className="volunteer-secondary-button" type="button" onClick={() => refreshTasks(false)} disabled={loading || refreshing}><RefreshCw size={15} />{refreshing ? "Refreshing…" : "Refresh Tasks"}</button>
            </section>
            {error && <div className="volunteer-feedback error" role="alert"><p>{error}</p><button className="volunteer-secondary-button" type="button" onClick={() => refreshTasks()} disabled={loading}>Try again</button></div>}
            <section className="volunteer-stats-grid" aria-label="Task overview">
                {stats.map(({ label, value, icon: Icon }) => <article className="volunteer-stat-card" key={label}><span className="volunteer-stat-icon"><Icon size={19} /></span><div><p>{label}</p><strong>{loading ? "—" : value}</strong></div></article>)}
            </section>
            <section className="volunteer-section">
                <div className="volunteer-section-heading"><div><p className="volunteer-eyebrow">RECENT ACTIVITY</p><h2>Recently Assigned Tasks</h2></div><Link className="volunteer-text-link" to="/volunteer/my-tasks">View my tasks <ArrowRight size={15} /></Link></div>
                {loading ? <div className="volunteer-state-panel" role="status">Loading volunteer tasks…</div> : recentAssignments.length === 0 ? <div className="volunteer-state-panel volunteer-empty-panel"><span className="volunteer-empty-icon"><Truck size={22} /></span><strong>You have not claimed any tasks yet.</strong><p>Available delivery tasks will appear in the task list.</p><Link className="volunteer-secondary-link" to="/volunteer/available-tasks">Browse available tasks</Link></div> : <div className="volunteer-recent-list">{recentAssignments.map((assignment) => <article className="volunteer-recent-card" key={assignment._id}><span className="volunteer-recent-icon"><Truck size={17} /></span><div className="volunteer-recent-copy"><strong>{assignment.request?.donation?.foodName || "Food donation"}</strong><small>Deliver to {assignment.request?.ngo?.name || "NGO"}</small></div><span className={`volunteer-status ${assignment.deliveryStatus || "pending"}`}>{assignment.deliveryStatus || "pending"}</span></article>)}</div>}
            </section>
        </>
    );
}

export default VolunteerDashboardOverview;
