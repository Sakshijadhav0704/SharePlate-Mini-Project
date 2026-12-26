import { useState } from "react";
import { CalendarClock, MapPin, PackagePlus } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import api from "../../services/api";

function DonorAddDonation() {
    const { user } = useAuth();
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [formData, setFormData] = useState({
        foodName: "", foodType: "Vegetarian", quantity: "", unit: "Meals", description: "", area: user?.area || "", preparedAt: "", pickupDeadline: ""
    });

    const handleChange = (event) => setFormData((current) => ({ ...current, [event.target.name]: event.target.value }));

    const handleSubmit = async (event) => {
        event.preventDefault();
        setError("");
        setSuccess("");
        if (new Date(formData.pickupDeadline) <= new Date(formData.preparedAt)) {
            setError("Pickup deadline must be after preparation time.");
            return;
        }
        setSaving(true);
        try {
            const donationData = {
                ...formData,
                quantity: Number(formData.quantity),
                preparedAt: new Date(formData.preparedAt).toISOString(),
                pickupDeadline: new Date(formData.pickupDeadline).toISOString()
            };
            await api.post("/donations", donationData);
            setSuccess("Food donation added successfully!");
            setFormData({ foodName: "", foodType: "Vegetarian", quantity: "", unit: "Meals", description: "", area: user?.area || "", preparedAt: "", pickupDeadline: "" });
            try {
                await api.get("/donations/mine");
            } catch (refreshError) {
                setError(refreshError.response?.data?.message || "Unable to reload donations.");
            }
        } catch (requestError) {
            setError(requestError.response?.data?.message || "Unable to add donation. Please try again.");
        } finally {
            setSaving(false);
        }
    };

    return (
        <>
            <section className="donor-page-intro"><div><p className="donor-eyebrow">SHARE SURPLUS FOOD</p><h2>Add Food Donation</h2><p>Provide the food details and pickup timing for local NGOs.</p></div></section>
            <section className="donor-form-card">
                <div className="donor-form-heading"><span className="donor-stat-icon"><PackagePlus size={20} /></span><div><strong>Donation details</strong><p>Fields marked as required must be completed.</p></div></div>
                {error && <div className="donor-feedback error" role="alert">{error}</div>}
                {success && <div className="donor-feedback success" role="status">{success}</div>}
                <form className="donor-form" onSubmit={handleSubmit}>
                    <label>Food Name<input type="text" name="foodName" placeholder="Example: Vegetable Biryani" value={formData.foodName} onChange={handleChange} required /></label>
                    <label>Food Type<select name="foodType" value={formData.foodType} onChange={handleChange}><option value="Vegetarian">Vegetarian</option><option value="Non-Vegetarian">Non-Vegetarian</option><option value="Vegan">Vegan</option></select></label>
                    <label>Quantity<input type="number" name="quantity" min="1" placeholder="Enter quantity" value={formData.quantity} onChange={handleChange} required /></label>
                    <label>Unit<select name="unit" value={formData.unit} onChange={handleChange}><option value="Meals">Meals</option><option value="Kg">Kg</option><option value="Packets">Packets</option></select></label>
                    <label className="donor-form-wide">Description<textarea name="description" placeholder="Describe the available food" value={formData.description} onChange={handleChange} rows="3" /></label>
                    <label>Area / City<span className="donor-input-icon"><MapPin size={15} /><input type="text" name="area" placeholder="Example: Thane" value={formData.area} onChange={handleChange} required /></span></label>
                    <label>Food Preparation Date &amp; Time<span className="donor-input-icon"><CalendarClock size={15} /><input type="datetime-local" name="preparedAt" value={formData.preparedAt} onChange={handleChange} required /></span></label>
                    <label className="donor-form-wide">Pickup Deadline<span className="donor-input-icon"><CalendarClock size={15} /><input type="datetime-local" name="pickupDeadline" value={formData.pickupDeadline} onChange={handleChange} required /></span></label>
                    <div className="donor-form-wide donor-form-actions"><button className="donor-primary-button" type="submit" disabled={saving}>{saving ? "Adding Donation…" : "Add Donation"}</button></div>
                </form>
            </section>
        </>
    );
}

export default DonorAddDonation;
