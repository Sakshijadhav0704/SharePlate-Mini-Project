import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Activity, CheckCircle2, ClipboardList, HandHeart, Package, RefreshCw, Users } from "lucide-react";
import {
    Bar,
    BarChart,
    CartesianGrid,
    Cell,
    Legend,
    Line,
    LineChart,
    Pie,
    PieChart,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis
} from "recharts";
import api from "../../services/api";

const CHART_COLORS = ["#218653", "#75a985", "#d7a94c", "#7188b6", "#c77969", "#81aeb0"];
const FOOD_UNITS = ["Meals", "Kg", "Packets"];

const summaryCards = [
    { key: "totalDonations", label: "Total Donations", icon: Package },
    { key: "availableDonations", label: "Available Donations", icon: Activity },
    { key: "completedDonations", label: "Completed Donations", icon: CheckCircle2 },
    { key: "totalRequests", label: "Total Requests", icon: ClipboardList },
    { key: "completedRequests", label: "Completed Requests", icon: CheckCircle2 },
    { key: "receiptConfirmedRequests", label: "Receipt Confirmed", icon: CheckCircle2 },
    { key: "donors", label: "Total Donors", icon: HandHeart },
    { key: "ngos", label: "Total NGOs", icon: Users },
    { key: "verifiedNGOs", label: "Verified NGOs", icon: CheckCircle2 },
    { key: "volunteers", label: "Total Volunteers", icon: Users }
];

const formatCount = (value) => Number(value || 0).toLocaleString(undefined, { maximumFractionDigits: 2 });

function ChartPanel({ title, description, data, children, className = "", toolbar = null }) {
    return (
        <section className={`admin-analytics-panel ${className}`}>
            <div className="admin-analytics-panel-heading"><div><h3>{title}</h3>{description && <p>{description}</p>}</div>{toolbar}</div>
            {data?.length ? <div className="admin-chart-container">{children}</div> : <div className="admin-chart-empty">No data is available for this selection.</div>}
        </section>
    );
}

function AdminAnalytics() {
    const requestSequence = useRef(0);
    const [analytics, setAnalytics] = useState(null);
    const [startInput, setStartInput] = useState("");
    const [endInput, setEndInput] = useState("");
    const [appliedRange, setAppliedRange] = useState({ startDate: "", endDate: "" });
    const [selectedUnit, setSelectedUnit] = useState("Meals");
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState("");
    const [validationError, setValidationError] = useState("");

    useEffect(() => () => {
        requestSequence.current += 1;
    }, []);

    const fetchAnalytics = useCallback(async (range, isRefresh = false) => {
        const requestId = ++requestSequence.current;
        if (isRefresh) setRefreshing(true);
        else setLoading(true);
        setError("");
        try {
            const response = await api.get("/admin/analytics", {
                params: {
                    ...(range.startDate ? { startDate: range.startDate } : {}),
                    ...(range.endDate ? { endDate: range.endDate } : {})
                }
            });
            if (requestId !== requestSequence.current) return;
            setAnalytics(response.data);
            setAppliedRange(range);
        } catch (requestError) {
            if (requestId !== requestSequence.current) return;
            setError(requestError.response?.data?.message || "Unable to load analytics.");
        } finally {
            if (requestId === requestSequence.current) {
                setLoading(false);
                setRefreshing(false);
            }
        }
    }, []);

    useEffect(() => {
        const loadAnalytics = async () => {
            await Promise.resolve();
            fetchAnalytics({ startDate: "", endDate: "" });
        };
        loadAnalytics();
    }, [fetchAnalytics]);

    const applyRange = () => {
        setValidationError("");
        if (startInput && endInput && startInput > endInput) {
            setValidationError("Start date must not be later than end date.");
            return;
        }
        fetchAnalytics({ startDate: startInput, endDate: endInput });
    };

    const clearRange = () => {
        setStartInput("");
        setEndInput("");
        setValidationError("");
        fetchAnalytics({ startDate: "", endDate: "" });
    };

    const unitTotals = useMemo(() => {
        const quantityByUnit = analytics?.impact?.completedQuantityByUnit || [];
        return Object.fromEntries(FOOD_UNITS.map((unit) => [
            unit,
            quantityByUnit.find((item) => item.unit === unit)?.quantity || 0
        ]));
    }, [analytics]);
    const areaQuantity = useMemo(() => (analytics?.impact?.completedQuantityByAreaAndUnit || [])
        .filter((item) => item.unit === selectedUnit)
        .sort((first, second) => Number(second.quantity) - Number(first.quantity))
        .slice(0, 10)
        .map((item) => ({ label: item.area, value: item.quantity })), [analytics, selectedUnit]);
    const summary = analytics?.summary || {};
    const hasRecords = Number(summary.totalDonations || 0) + Number(summary.totalRequests || 0) + Number(summary.totalUsers || 0) > 0;

    const renderDonut = (items, name) => <ResponsiveContainer width="100%" height="100%"><PieChart>
        <Pie data={items} dataKey="value" nameKey="label" cx="50%" cy="48%" innerRadius={54} outerRadius={86} paddingAngle={2} labelLine={false}>
            {items.map((item, index) => <Cell key={`${name}-${item.label}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />)}
        </Pie>
        <Tooltip formatter={(value) => [formatCount(value), name]} />
        <Legend verticalAlign="bottom" height={32} />
    </PieChart></ResponsiveContainer>;

    const renderMonthlyLine = (items, color, metric) => <ResponsiveContainer width="100%" height="100%"><LineChart data={items} margin={{ top: 10, right: 12, left: -15, bottom: 22 }}>
        <CartesianGrid stroke="#edf1ee" strokeDasharray="3 3" />
        <XAxis dataKey="label" tick={{ fill: "#78867c", fontSize: 9 }} angle={-35} textAnchor="end" height={45} label={{ value: "Creation month (UTC)", position: "insideBottom", offset: -8, fill: "#7b897f", fontSize: 9 }} />
        <YAxis allowDecimals={false} tick={{ fill: "#78867c", fontSize: 9 }} label={{ value: "Records", angle: -90, position: "insideLeft", fill: "#7b897f", fontSize: 9 }} />
        <Tooltip formatter={(value) => [formatCount(value), metric]} />
        <Legend verticalAlign="top" height={25} />
        <Line type="monotone" dataKey="value" name={metric} stroke={color} strokeWidth={2.5} dot={{ r: 3, fill: color }} activeDot={{ r: 5 }} />
    </LineChart></ResponsiveContainer>;

    const renderBar = (items, labelName, valueName) => <ResponsiveContainer width="100%" height="100%"><BarChart data={items} layout="vertical" margin={{ top: 8, right: 14, left: 8, bottom: 8 }}>
        <CartesianGrid stroke="#edf1ee" strokeDasharray="3 3" horizontal={false} />
        <XAxis type="number" allowDecimals={false} tick={{ fill: "#78867c", fontSize: 9 }} label={{ value: valueName, position: "insideBottom", offset: -4, fill: "#7b897f", fontSize: 9 }} />
        <YAxis type="category" dataKey="label" width={105} tick={{ fill: "#66756a", fontSize: 9 }} />
        <Tooltip formatter={(value) => [formatCount(value), valueName]} />
        <Legend verticalAlign="top" height={25} />
        <Bar dataKey="value" name={labelName} fill="#38845a" radius={[0, 5, 5, 0]} />
    </BarChart></ResponsiveContainer>;

    return (
        <section className="admin-page admin-analytics-page">
            <div className="admin-page-intro">
                <div><p className="admin-section-kicker">PLATFORM REPORTS</p><h2>Analytics &amp; Reports</h2><p>Current platform activity and completed redistribution impact.</p></div>
                <button className="admin-secondary-button" type="button" onClick={() => fetchAnalytics(appliedRange, true)} disabled={loading || refreshing}><RefreshCw size={16} className={refreshing ? "admin-spin" : ""} />{refreshing ? "Refreshing…" : "Refresh"}</button>
            </div>

            <div className="admin-analytics-date-filter">
                <label><span>Start date</span><input type="date" value={startInput} onChange={(event) => setStartInput(event.target.value)} /></label>
                <label><span>End date</span><input type="date" value={endInput} onChange={(event) => setEndInput(event.target.value)} /></label>
                <button className="admin-primary-button" type="button" onClick={applyRange} disabled={loading || refreshing}>Apply Filter</button>
                <button className="admin-secondary-button" type="button" onClick={clearRange} disabled={loading || refreshing || (!startInput && !endInput && !appliedRange.startDate && !appliedRange.endDate)}>Clear Filter</button>
            </div>
            {validationError && <div className="admin-feedback admin-error-feedback" role="alert">{validationError}</div>}
            {appliedRange.startDate || appliedRange.endDate ? <p className="admin-analytics-range">Selected creation date range: {appliedRange.startDate || "Beginning"} to {appliedRange.endDate || "Today"} (UTC).</p> : <p className="admin-analytics-range">Showing all available records.</p>}
            {analytics?.interpretation && <p className="admin-analytics-note">{analytics.interpretation}</p>}

            {error && <div className="admin-feedback admin-error-feedback" role="alert">{error}<button className="admin-inline-retry" type="button" onClick={() => fetchAnalytics(appliedRange)}>Try again</button></div>}

            {loading ? <div className="admin-state-panel" role="status">Loading analytics…</div> : error ? <div className="admin-state-panel admin-error-panel">Analytics are unavailable until the request succeeds.</div> : !analytics ? <div className="admin-state-panel admin-empty-panel"><strong>No analytics data is available.</strong><p>Refresh to check again.</p></div> : (
                <>
                    {!hasRecords && <div className="admin-state-panel admin-empty-panel"><strong>No records were found for this date range.</strong><p>Summary cards show zero values; charts below will indicate where no grouped data exists.</p></div>}
                    <section className="admin-analytics-summary" aria-label="Analytics summary">
                        {summaryCards.map(({ key, label, icon: Icon }) => <article className="admin-stat-card" key={key}><span className="admin-stat-icon"><Icon size={18} /></span><div><strong>{formatCount(summary[key])}</strong><p>{label}</p></div></article>)}
                    </section>

                    <section className="admin-analytics-section"><div className="admin-analytics-section-heading"><h2>Donation Analytics</h2><p>Stored status distributions and donation creation activity.</p></div>
                        <div className="admin-analytics-chart-grid">
                            <ChartPanel title="Current stored donation status" description="Current status counts for donations created in the selected range." data={analytics.donations?.byStoredStatus}>{renderDonut(analytics.donations.byStoredStatus, "Donations")}</ChartPanel>
                            <ChartPanel title="Food type distribution" description="Donation records grouped by food type." data={analytics.donations?.byFoodType}>{renderBar(analytics.donations.byFoodType, "Donations", "Donation records")}</ChartPanel>
                            <ChartPanel title="Monthly donation creation" description="Donations grouped by createdAt month (UTC)." data={analytics.donations?.monthlyCreationTrend} className="wide">{renderMonthlyLine(analytics.donations.monthlyCreationTrend, "#218653", "Donations")}</ChartPanel>
                            <ChartPanel title="Donations by area" description="Top 10 stored area labels by donation count." data={analytics.donations?.byArea?.slice(0, 10)}>{renderBar((analytics.donations?.byArea || []).slice(0, 10), "Donations", "Donation records")}</ChartPanel>
                        </div>
                        <div className="admin-expiry-summary"><div><span>Stored expired</span><strong>{formatCount(analytics.donations?.effectiveExpiry?.storedExpired)}</strong></div><div><span>Overdue stored available</span><strong>{formatCount(analytics.donations?.effectiveExpiry?.overdueAvailable)}</strong></div><div><span>Overdue stored requested</span><strong>{formatCount(analytics.donations?.effectiveExpiry?.overdueRequested)}</strong></div><p>Derived overdue counts do not modify stored statuses and exclude approved or completed donations.</p></div>
                    </section>

                    <section className="admin-analytics-section"><div className="admin-analytics-section-heading"><h2>Request Analytics</h2><p>Current request statuses and receipt-confirmation counts; no historical approval or receipt trends are inferred.</p></div>
                        <div className="admin-analytics-chart-grid">
                            <ChartPanel title="Current stored request status" description="Current status counts for requests created in the selected range." data={analytics.requests?.byStoredStatus}>{renderDonut(analytics.requests.byStoredStatus, "Requests")}</ChartPanel>
                            <ChartPanel title="Receipt confirmation" description="Current confirmation state, not a historical confirmation trend." data={analytics.requests?.byReceiptConfirmation}>{renderDonut(analytics.requests.byReceiptConfirmation, "Requests")}</ChartPanel>
                            <ChartPanel title="Monthly request creation" description="Requests grouped by createdAt month (UTC)." data={analytics.requests?.monthlyCreationTrend} className="wide">{renderMonthlyLine(analytics.requests.monthlyCreationTrend, "#607eaa", "Requests")}</ChartPanel>
                        </div>
                    </section>

                    <section className="admin-analytics-section"><div className="admin-analytics-section-heading"><h2>User Analytics</h2><p>Registration counts use each user’s createdAt date.</p></div>
                        <div className="admin-analytics-chart-grid">
                            <ChartPanel title="User distribution by role" description="Current role counts among users created in the selected range." data={analytics.users?.byRole}>{renderDonut(analytics.users.byRole, "Users")}</ChartPanel>
                            <ChartPanel title="NGO verification" description="Current verified state for NGOs created in the selected range." data={analytics.users?.ngoVerification}>{renderDonut(analytics.users.ngoVerification, "NGOs")}</ChartPanel>
                            <ChartPanel title="Monthly user registrations" description="Users grouped by createdAt month (UTC)." data={analytics.users?.monthlyRegistrationTrend} className="wide">{renderMonthlyLine(analytics.users.monthlyRegistrationTrend, "#9a7540", "Users")}</ChartPanel>
                        </div>
                    </section>

                    <section className="admin-analytics-section"><div className="admin-analytics-section-heading"><h2>Food Redistribution Impact</h2><p>Completed donation quantities only. Units are kept separate and never summed together.</p></div>
                        <div className="admin-impact-unit-grid">{FOOD_UNITS.map((unit) => <article className="admin-impact-unit-card" key={unit}><span>{unit}</span><strong>{formatCount(unitTotals[unit])}</strong><small>Completed quantity</small></article>)}</div>
                        <ChartPanel title="Completed quantity by area" description={`Top 10 areas for completed donations measured in ${selectedUnit}.`} data={areaQuantity} className="admin-impact-area-panel" toolbar={<div className="admin-chart-unit-filter"><label htmlFor="admin-impact-unit">Unit</label><select id="admin-impact-unit" value={selectedUnit} onChange={(event) => setSelectedUnit(event.target.value)}>{FOOD_UNITS.map((unit) => <option key={unit} value={unit}>{unit}</option>)}</select></div>}>
                            {renderBar(areaQuantity, selectedUnit, `Completed ${selectedUnit}`)}
                        </ChartPanel>
                    </section>
                </>
            )}
        </section>
    );
}

export default AdminAnalytics;
