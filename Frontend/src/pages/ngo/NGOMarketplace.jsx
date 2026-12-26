import { useEffect, useMemo, useState } from "react";
import { ChevronRight, Clock3, MapPin, Search, SlidersHorizontal, UserRound } from "lucide-react";
import api from "../../services/api";

const foodTypes = ["Vegetarian", "Non-Vegetarian", "Vegan"];
const foodImages = {
    vegetarian: "https://images.unsplash.com/photo-1542838132-92c53300491e?w=900",
    "non-vegetarian": "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=900",
    vegan: "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=900"
};

function NGOMarketplace() {
    const [donations, setDonations] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");
    const [search, setSearch] = useState("");
    const [selectedFoodTypes, setSelectedFoodTypes] = useState([]);
    const [sortBy, setSortBy] = useState("");
    const [processingId, setProcessingId] = useState("");
    const [location, setLocation] = useState("Use my location");

    const fetchDonations = async () => {
        try {
            setLoading(true);
            setError("");
            const response = await api.get("/donations");
            const data = response.data;
            setDonations(Array.isArray(data) ? data : data.donations || []);
        } catch (fetchError) {
            setError(fetchError.response?.data?.message || "Unable to load food donations.");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        let active = true;
        const load = async () => {
            await Promise.resolve();
            if (active) fetchDonations();
        };
        load();
        return () => { active = false; };
    }, []);

    const filteredDonations = useMemo(() => {
        const query = search.trim().toLowerCase();
        const result = donations.filter((donation) => {
            const matchesSearch = [donation.foodName, donation.foodType, donation.area, donation.donor?.name]
                .some((value) => (value || "").toLowerCase().includes(query));
            const matchesType = selectedFoodTypes.length === 0 || selectedFoodTypes.includes(donation.foodType);
            return matchesSearch && matchesType;
        });

        if (sortBy === "newest") {
            result.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
        } else if (sortBy === "quantity-low") {
            result.sort((a, b) => Number(a.quantity || 0) - Number(b.quantity || 0));
        } else if (sortBy === "quantity-high") {
            result.sort((a, b) => Number(b.quantity || 0) - Number(a.quantity || 0));
        }
        return result;
    }, [donations, search, selectedFoodTypes, sortBy]);

    const formatDate = (date) => {
        if (!date) return "N/A";
        const parsed = new Date(date);
        return Number.isNaN(parsed.getTime()) ? "N/A" : parsed.toLocaleDateString("en-IN");
    };

    const handleLocation = () => {
        if (!navigator.geolocation) {
            setMessage("Location is not supported by your browser.");
            return;
        }
        navigator.geolocation.getCurrentPosition(
            () => {
                setLocation("Location enabled");
                setMessage("Your location has been enabled.");
            },
            () => setMessage("Unable to access your location.")
        );
    };

    const handleRequest = async (donation) => {
        const quantity = Number(donation.quantity);
        if (!quantity || quantity <= 0) {
            setMessage("Invalid donation quantity.");
            return;
        }
        try {
            setProcessingId(donation._id);
            setMessage("");
            await api.post("/requests", {
                donationId: donation._id,
                requestedQuantity: quantity
            });
            setMessage("Donation claimed successfully! Your request has been submitted.");
            await fetchDonations();
        } catch (requestError) {
            setMessage(requestError.response?.data?.message || "Unable to claim this donation.");
        } finally {
            setProcessingId("");
        }
    };

    const getFoodImage = (donation) => donation.imageUrl || donation.image || donation.foodImage ||
        foodImages[(donation.foodType || "").toLowerCase()] || foodImages.vegetarian;

    return (
        <>
            <section className="ngo-page-intro" aria-labelledby="ngo-marketplace-title">
                <div>
                    <p className="ngo-eyebrow">COMMUNITY FOOD NETWORK</p>
                    <h2 id="ngo-marketplace-title">Find donations</h2>
                    <p>Browse available food donations from local partners.</p>
                </div>
                <span className="ngo-result-count">{loading ? "Loading…" : `${filteredDonations.length} available`}</span>
            </section>

            {message && (
                <div className="ngo-message" role="status">
                    <span>{message}</span>
                    <button type="button" aria-label="Dismiss message" onClick={() => setMessage("")}>×</button>
                </div>
            )}

            <div className="ngo-marketplace-toolbar">
                <label className="ngo-search-box">
                    <Search size={18} />
                    <span className="ngo-sr-only">Search donations</span>
                    <input type="search" placeholder="Search food, type, area, or donor" value={search} onChange={(event) => setSearch(event.target.value)} />
                </label>
                <label className="ngo-sort-label">
                    <SlidersHorizontal size={17} />
                    <span className="ngo-sr-only">Sort donations</span>
                    <select value={sortBy} onChange={(event) => setSortBy(event.target.value)}>
                        <option value="">Sort by</option>
                        <option value="newest">Newest first</option>
                        <option value="quantity-low">Quantity: low to high</option>
                        <option value="quantity-high">Quantity: high to low</option>
                    </select>
                </label>
                <button className="ngo-location-button" type="button" onClick={handleLocation}>
                    <MapPin size={17} /> {location}
                </button>
            </div>

            <div className="ngo-marketplace-layout">
                <aside className="ngo-filter-panel" aria-label="Donation filters">
                    <div className="ngo-filter-title"><SlidersHorizontal size={17} /><strong>Food type</strong></div>
                    {foodTypes.map((foodType) => (
                        <label className="ngo-filter-option" key={foodType}>
                            <input
                                type="checkbox"
                                checked={selectedFoodTypes.includes(foodType)}
                                onChange={() => setSelectedFoodTypes((previous) => previous.includes(foodType)
                                    ? previous.filter((item) => item !== foodType)
                                    : [...previous, foodType])}
                            />
                            <span>{foodType}</span>
                        </label>
                    ))}
                    <button className="ngo-clear-button" type="button" onClick={() => {
                        setSelectedFoodTypes([]);
                        setSearch("");
                        setSortBy("");
                    }}>Clear filters</button>
                </aside>

                <div className="ngo-marketplace-content">
                    {loading ? (
                        <div className="ngo-state-panel" role="status">Loading available donations…</div>
                    ) : error ? (
                        <div className="ngo-state-panel ngo-error-panel" role="alert">
                            <p>{error}</p>
                            <button className="ngo-secondary-button" type="button" onClick={fetchDonations}>Try again</button>
                        </div>
                    ) : filteredDonations.length === 0 ? (
                        <div className="ngo-state-panel ngo-empty-panel">
                            <span className="ngo-empty-icon"><Search size={24} /></span>
                            <strong>No donations match your search</strong>
                            <p>Try another search term or clear the food type filters.</p>
                        </div>
                    ) : (
                        <div className="ngo-donation-grid">
                            {filteredDonations.map((donation) => (
                                <article className="ngo-donation-card" key={donation._id}>
                                    <div className="ngo-card-image">
                                        <img src={getFoodImage(donation)} alt={donation.foodName || "Food donation"} onError={(event) => { event.currentTarget.src = foodImages.vegetarian; }} />
                                        <span className="ngo-food-category">{donation.foodType || "Food"}</span>
                                        <span className="ngo-free-badge">FREE</span>
                                    </div>
                                    <div className="ngo-card-content">
                                        <div className="ngo-card-title-row">
                                            <h3>{donation.foodName}</h3>
                                            <span className="ngo-available-dot">Available</span>
                                        </div>
                                        <p className="ngo-card-quantity">
                                            <strong>{donation.quantity} {donation.unit || "units"}</strong>
                                            <span>Posted {formatDate(donation.createdAt)}</span>
                                        </p>
                                        <div className="ngo-card-meta">
                                            <p><MapPin size={15} /> {donation.area || "Location unavailable"}</p>
                                            <p><UserRound size={15} /> {donation.donor?.name || "Donor"}</p>
                                            <p><Clock3 size={15} /> Pickup by {formatDate(donation.pickupDeadline)}</p>
                                        </div>
                                        {donation.description && <p className="ngo-card-description">{donation.description}</p>}
                                        <button className="ngo-request-button" type="button" onClick={() => handleRequest(donation)} disabled={processingId === donation._id}>
                                            {processingId === donation._id ? "Requesting…" : "Request full donation"}
                                            {processingId !== donation._id && <ChevronRight size={17} />}
                                        </button>
                                    </div>
                                </article>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </>
    );
}

export default NGOMarketplace;
