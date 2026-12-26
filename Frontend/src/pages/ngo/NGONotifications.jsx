import { useCallback, useEffect, useState } from "react";
import { Bell, CheckCheck, CheckCircle2, RefreshCw } from "lucide-react";
import { useOutletContext } from "react-router-dom";
import api from "../../services/api";

function NGONotifications() {
    const { refreshUnreadCount } = useOutletContext();
    const [notifications, setNotifications] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [markingAll, setMarkingAll] = useState(false);
    const [processingId, setProcessingId] = useState("");
    const [error, setError] = useState("");
    const [actionError, setActionError] = useState("");

    const fetchNotifications = useCallback(async (showLoading = true, syncUnreadCount = true) => {
        try {
            if (showLoading) setLoading(true);
            else setRefreshing(true);
            setError("");
            const response = await api.get("/notifications");
            const rows = Array.isArray(response.data?.notifications) ? response.data.notifications : [];
            setNotifications(rows);
            if (syncUnreadCount) await refreshUnreadCount();
        } catch (fetchError) {
            setError(fetchError.response?.data?.message || "Unable to load notifications.");
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [refreshUnreadCount]);

    useEffect(() => {
        let active = true;
        const load = async () => {
            await Promise.resolve();
            if (active) fetchNotifications();
        };
        load();
        return () => { active = false; };
    }, [fetchNotifications]);

    useEffect(() => {
        const intervalId = window.setInterval(() => {
            fetchNotifications(false, false);
        }, 45000);
        return () => window.clearInterval(intervalId);
    }, [fetchNotifications]);

    const markAsRead = async (notificationId) => {
        try {
            setProcessingId(notificationId);
            setActionError("");
            const response = await api.patch(`/notifications/${notificationId}/read`);
            setNotifications((current) => current.map((notification) =>
                notification._id === notificationId ? response.data.notification : notification
            ));
            await refreshUnreadCount();
        } catch (requestError) {
            setActionError(requestError.response?.data?.message || "Unable to mark this notification as read.");
        } finally {
            setProcessingId("");
        }
    };

    const markAllAsRead = async () => {
        try {
            setMarkingAll(true);
            setActionError("");
            await api.patch("/notifications/read-all");
            await fetchNotifications(false);
        } catch (requestError) {
            setActionError(requestError.response?.data?.message || "Unable to mark notifications as read.");
        } finally {
            setMarkingAll(false);
        }
    };

    const unreadCount = notifications.filter((notification) => !notification.readAt).length;

    return (
        <>
            <section className="ngo-page-intro" aria-labelledby="ngo-notifications-title">
                <div>
                    <p className="ngo-eyebrow">ACCOUNT UPDATES</p>
                    <h2 id="ngo-notifications-title">Notifications</h2>
                    <p>Updates about request decisions and volunteer deliveries.</p>
                </div>
                <div className="ngo-notification-actions">
                    <button
                        className="ngo-secondary-button"
                        type="button"
                        onClick={() => fetchNotifications(false)}
                        disabled={refreshing || loading}
                    >
                        <RefreshCw size={15} /> {refreshing ? "Refreshing…" : "Refresh"}
                    </button>
                    <button
                        className="ngo-secondary-button"
                        type="button"
                        onClick={markAllAsRead}
                        disabled={unreadCount === 0 || markingAll || loading}
                    >
                        <CheckCheck size={15} /> {markingAll ? "Marking…" : "Mark all as read"}
                    </button>
                </div>
            </section>

            {actionError && <div className="ngo-profile-feedback error" role="alert">{actionError}</div>}

            {loading ? (
                <div className="ngo-state-panel" role="status">Loading notifications…</div>
            ) : error ? (
                <div className="ngo-state-panel ngo-error-panel" role="alert">
                    <p>{error}</p>
                    <button className="ngo-secondary-button" type="button" onClick={() => fetchNotifications(true)}>Try again</button>
                </div>
            ) : notifications.length === 0 ? (
                <div className="ngo-state-panel ngo-empty-panel ngo-notifications-empty">
                    <span className="ngo-empty-icon"><Bell size={24} /></span>
                    <strong>No notifications yet</strong>
                    <p>Updates about your requests and deliveries will appear here.</p>
                </div>
            ) : (
                <section className="ngo-notification-list" aria-label="Your notifications">
                    {notifications.map((notification) => {
                        const unread = !notification.readAt;
                        const createdAt = new Date(notification.createdAt);
                        const dateLabel = Number.isNaN(createdAt.getTime())
                            ? "Date unavailable"
                            : createdAt.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
                        return (
                            <article className={`ngo-notification-card${unread ? " is-unread" : ""}`} key={notification._id}>
                                <span className="ngo-notification-icon">
                                    {unread ? <Bell size={18} /> : <CheckCircle2 size={18} />}
                                </span>
                                <div className="ngo-notification-copy">
                                    <div className="ngo-notification-title-row">
                                        <h3>{notification.title}</h3>
                                        <span className={`ngo-notification-state${unread ? " unread" : ""}`}>
                                            {unread ? "Unread" : "Read"}
                                        </span>
                                    </div>
                                    <p>{notification.message}</p>
                                    <time dateTime={notification.createdAt}>{dateLabel}</time>
                                </div>
                                {unread && (
                                    <button
                                        className="ngo-mark-read-button"
                                        type="button"
                                        onClick={() => markAsRead(notification._id)}
                                        disabled={processingId === notification._id || markingAll}
                                    >
                                        {processingId === notification._id ? "Saving…" : "Mark as read"}
                                    </button>
                                )}
                            </article>
                        );
                    })}
                </section>
            )}
        </>
    );
}

export default NGONotifications;
