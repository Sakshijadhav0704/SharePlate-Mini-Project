import { useEffect, useState } from "react";
import { UserRound } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import api from "../../services/api";

const emptyDraft = { name: "", phone: "", area: "" };

function NGOProfile() {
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
            setDraft({
                name: fetchedProfile.name || "",
                phone: fetchedProfile.phone || "",
                area: fetchedProfile.area || ""
            });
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
        const updates = {
            name: draft.name.trim(),
            phone: draft.phone.trim(),
            area: draft.area.trim()
        };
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
            <section className="ngo-page-intro" aria-labelledby="ngo-profile-title">
                <div>
                    <p className="ngo-eyebrow">ACCOUNT DETAILS</p>
                    <h2 id="ngo-profile-title">My profile</h2>
                    <p>Manage the contact details associated with your NGO account.</p>
                </div>
                {!loading && profile && !editing && (
                    <button className="ngo-secondary-button" type="button" onClick={beginEdit}>Edit profile</button>
                )}
            </section>

            {loading ? (
                <div className="ngo-state-panel" role="status">Loading your profile…</div>
            ) : error && !profile ? (
                <div className="ngo-state-panel ngo-error-panel" role="alert">
                    <p>{error}</p>
                    <button className="ngo-secondary-button" type="button" onClick={fetchProfile}>Try again</button>
                </div>
            ) : profile ? (
                <form className="ngo-profile-card" onSubmit={saveProfile}>
                    <div className="ngo-profile-card-heading">
                        <span className="ngo-profile-icon"><UserRound size={19} /></span>
                        <div>
                            <strong>Organization profile</strong>
                            <p>Update your account contact details. Login email and verification are managed separately.</p>
                        </div>
                    </div>

                    {error && <div className="ngo-profile-feedback error" role="alert">{error}</div>}
                    {message && <div className="ngo-profile-feedback success" role="status">{message}</div>}

                    <div className="ngo-profile-fields">
                        <label className="ngo-profile-field">
                            <span>NGO name</span>
                            <input type="text" value={editing ? draft.name : profile.name || ""} onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))} maxLength={120} autoComplete="organization" required readOnly={!editing} />
                        </label>
                        <label className="ngo-profile-field">
                            <span>Phone</span>
                            <input type="tel" value={editing ? draft.phone : profile.phone || ""} onChange={(event) => setDraft((current) => ({ ...current, phone: event.target.value }))} maxLength={32} inputMode="tel" autoComplete="tel" required readOnly={!editing} />
                        </label>
                        <label className="ngo-profile-field">
                            <span>Area</span>
                            <input type="text" value={editing ? draft.area : profile.area || ""} onChange={(event) => setDraft((current) => ({ ...current, area: event.target.value }))} maxLength={120} autoComplete="address-level2" required readOnly={!editing} />
                        </label>
                        <label className="ngo-profile-field">
                            <span>Email <small>Read only</small></span>
                            <input type="email" value={profile.email || ""} readOnly aria-readonly="true" />
                        </label>
                        <div className="ngo-profile-field ngo-profile-verification">
                            <span>Verification status</span>
                            <strong className={profile.isVerified ? "verified" : "not-verified"}>
                                {profile.isVerified ? "Verified" : "Not verified"}
                            </strong>
                        </div>
                    </div>

                    {editing && (
                        <div className="ngo-profile-actions">
                            <button className="ngo-secondary-button" type="button" onClick={cancelEdit} disabled={saving}>Cancel</button>
                            <button className="ngo-request-button ngo-profile-save" type="submit" disabled={saving}>
                                {saving ? "Saving…" : "Save changes"}
                            </button>
                        </div>
                    )}
                </form>
            ) : null}
        </>
    );
}

export default NGOProfile;
