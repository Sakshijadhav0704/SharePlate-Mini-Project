import { useEffect, useState } from "react";
import { Mail, MapPin, Phone, UserRound } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import api from "../../services/api";

const emptyDraft = { name: "", phone: "", area: "" };

function DonorProfile() {
    const { updateProfile } = useAuth();
    const [profile, setProfile] = useState(null);
    const [draft, setDraft] = useState(emptyDraft);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [editing, setEditing] = useState(false);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");

    const fetchProfile = async () => {
        try {
            setLoading(true);
            setError("");
            const response = await api.get("/profile/me");
            const fetchedProfile = response.data.user;
            setProfile(fetchedProfile);
            setDraft({ name: fetchedProfile.name || "", phone: fetchedProfile.phone || "", area: fetchedProfile.area || "" });
        } catch (profileError) {
            setError(profileError.response?.data?.message || "Unable to load your profile.");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        let active = true;
        const load = async () => {
            await Promise.resolve();
            if (active) fetchProfile();
        };
        load();
        return () => { active = false; };
    }, []);

    const beginEdit = () => {
        setDraft({ name: profile.name || "", phone: profile.phone || "", area: profile.area || "" });
        setError("");
        setMessage("");
        setEditing(true);
    };

    const cancelEdit = () => {
        setDraft({ name: profile?.name || "", phone: profile?.phone || "", area: profile?.area || "" });
        setError("");
        setMessage("");
        setEditing(false);
    };

    const saveProfile = async (event) => {
        event.preventDefault();
        setError("");
        setMessage("");
        const updates = { name: draft.name.trim(), phone: draft.phone.trim(), area: draft.area.trim() };
        if (!updates.name || !updates.phone || !updates.area) {
            setError("Name, phone, and area are required.");
            return;
        }

        try {
            setSaving(true);
            const response = await api.put("/profile/me", updates);
            const updatedProfile = response.data.user;
            setProfile(updatedProfile);
            setDraft({ name: updatedProfile.name, phone: updatedProfile.phone, area: updatedProfile.area });
            updateProfile(updatedProfile);
            setEditing(false);
            setMessage("Your profile has been updated.");
        } catch (profileError) {
            setError(profileError.response?.data?.message || "Unable to update your profile.");
        } finally {
            setSaving(false);
        }
    };

    return (
        <>
            <section className="donor-page-intro" aria-labelledby="donor-profile-title">
                <div><p className="donor-eyebrow">ACCOUNT DETAILS</p><h2 id="donor-profile-title">My Profile</h2><p>Manage the contact details associated with your donor account.</p></div>
                {!loading && profile && !editing && <button className="donor-secondary-button" type="button" onClick={beginEdit}>Edit Profile</button>}
            </section>
            {loading ? <div className="donor-state-panel" role="status">Loading your profile…</div> : error && !profile ? <div className="donor-state-panel donor-error-panel" role="alert"><p>{error}</p><button className="donor-secondary-button" type="button" onClick={fetchProfile}>Try again</button></div> : profile ? (
                <form className="donor-profile-card" onSubmit={saveProfile}>
                    <div className="donor-profile-heading"><span className="donor-stat-icon"><UserRound size={19} /></span><div><strong>Donor profile</strong><p>Update your contact details. Your email and account role are read only.</p></div></div>
                    {error && <div className="donor-feedback error" role="alert">{error}</div>}
                    {message && <div className="donor-feedback success" role="status">{message}</div>}
                    <div className="donor-profile-fields">
                        <label><span><UserRound size={14} /> Name</span><input type="text" value={editing ? draft.name : profile.name || ""} onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))} maxLength={120} autoComplete="name" required readOnly={!editing} /></label>
                        <label><span><Phone size={14} /> Phone Number</span><input type="tel" value={editing ? draft.phone : profile.phone || ""} onChange={(event) => setDraft((current) => ({ ...current, phone: event.target.value }))} maxLength={32} inputMode="tel" autoComplete="tel" required readOnly={!editing} /></label>
                        <label><span><MapPin size={14} /> Area</span><input type="text" value={editing ? draft.area : profile.area || ""} onChange={(event) => setDraft((current) => ({ ...current, area: event.target.value }))} maxLength={120} autoComplete="address-level2" required readOnly={!editing} /></label>
                        <label><span><Mail size={14} /> Email <small>Read only</small></span><input type="email" value={profile.email || ""} readOnly aria-readonly="true" /></label>
                        <label><span>Role <small>Read only</small></span><input type="text" value="Donor" readOnly aria-readonly="true" /></label>
                    </div>
                    {editing && <div className="donor-profile-actions"><button className="donor-secondary-button" type="button" onClick={cancelEdit} disabled={saving}>Cancel</button><button className="donor-primary-button" type="submit" disabled={saving}>{saving ? "Saving…" : "Save Changes"}</button></div>}
                </form>
            ) : null}
        </>
    );
}

export default DonorProfile;
