// RescueRider roadside emergency network logic

// In-memory mechanic/workshop database (with coordinates relative to our simulated bypass container)
let workshopsDatabase = [
    {
        id: 1,
        name: "Express Tyre & Puncture Hub",
        category: "puncture",
        categoryLabel: "🛞 Puncture & Tire",
        rating: 4.8,
        reviews: 142,
        phone: "+91 98765 00121",
        distance: 1.2,
        eta: 8,
        mapX: 30, // Percentage width position on road map
        mapY: 53, // Percentage height position on road map
        services: ["Tubeless repair", "Tyre patch", "Nitrogen inflation"]
    },
    {
        id: 2,
        name: "Highway Heavy Towing",
        category: "towing",
        categoryLabel: "🛻 Towing Service",
        rating: 4.6,
        reviews: 89,
        phone: "+91 98765 00122",
        distance: 4.5,
        eta: 18,
        mapX: 80,
        mapY: 48,
        services: ["Flatbed tow", "Underlift tow", "Chain recovery"]
    },
    {
        id: 3,
        name: "Bypass Auto Care & Parts",
        category: "mechanical",
        categoryLabel: "🔧 Engine Repair",
        rating: 4.9,
        reviews: 210,
        phone: "+91 98765 00123",
        distance: 2.1,
        eta: 11,
        mapX: 62,
        mapY: 52,
        services: ["Engine overheat fix", "Brake override", "Radiator coolant"]
    },
    {
        id: 4,
        name: "QuickStart Battery Rescuers",
        category: "battery",
        categoryLabel: "🪫 Jumpstart",
        rating: 4.7,
        reviews: 64,
        phone: "+91 98765 00124",
        distance: 1.8,
        eta: 9,
        mapX: 38,
        mapY: 49,
        services: ["12V jump cables", "Battery swapping", "Fuse replacements"]
    },
    {
        id: 5,
        name: "Highway Fuel & Lube Express",
        category: "fuel",
        categoryLabel: "⛽ Fuel Delivery",
        rating: 4.5,
        reviews: 104,
        phone: "+91 98765 00125",
        distance: 3.4,
        eta: 15,
        mapX: 15,
        mapY: 51,
        services: ["5L Petrol", "10L Diesel", "Coolant top-up"]
    }
];

// App state variables
let gpsSynced = false;
let selectedCategory = "all";
let currentSOSRequest = null;
let simulatedUserLocation = { km: 142.4, label: "Bypass Highway NH-44, KM 142.4" };
let dispatchInterval = null;

// DOM Elements
const btnSos = document.getElementById("btn-emergency-sos");
const gpsStatus = document.getElementById("gps-status");
const userPin = document.getElementById("user-pin");
const mechanicPinsContainer = document.getElementById("mechanic-pins-container");
const mechanicsListView = document.getElementById("mechanics-list-view");
const listingTitleCount = document.getElementById("listing-title-count");
const categoryFilterList = document.getElementById("category-filter-list");
const rescueModal = document.getElementById("rescue-modal");
const btnCancelRescue = document.getElementById("btn-cancel-rescue");
const modalSpinner = document.getElementById("modal-spinner");
const modalSuccessIcon = document.getElementById("modal-success-icon");
const modalTitleText = document.getElementById("modal-title-text");
const modalDescriptionText = document.getElementById("modal-description-text");
const modalTrackerPanel = document.getElementById("modal-tracker-panel");
const currentHighwayInfo = document.getElementById("current-highway-info");
const registrationForm = document.getElementById("mechanic-registration-form");
const toastContainer = document.getElementById("toast-notification-wrapper");
const btnRecenter = document.getElementById("btn-recenter");

// Toast Notification Helper
function showToast(message, type = 'info') {
    const toast = document.createElement("div");
    toast.className = `toast ${type}`;
    
    let icon = `
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" class="toast-icon info">
            <circle cx="12" cy="12" r="10"></circle>
            <line x1="12" y1="16" x2="12" y2="12"></line>
            <line x1="12" y1="8" x2="12.01" y2="8"></line>
        </svg>
    `;
    
    if (type === 'success') {
        icon = `
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" class="toast-icon success">
                <polyline points="20 6 9 17 4 12"></polyline>
            </svg>
        `;
    }
    
    toast.innerHTML = `${icon}<span>${message}</span>`;
    toastContainer.appendChild(toast);
    
    setTimeout(() => {
        toast.style.animation = "slide-in 0.3s reverse forwards";
        setTimeout(() => toast.remove(), 300);
    }, 4000);
}

// Format Rating Stars
function getRatingStars(rating) {
    return `★ ${rating.toFixed(1)}`;
}

// Render mechanic pins on the map
function renderMapPins() {
    mechanicPinsContainer.innerHTML = '';
    
    if (!gpsSynced) return;
    
    workshopsDatabase.forEach(shop => {
        // Skip pin if filtered out
        if (selectedCategory !== 'all' && shop.category !== selectedCategory) {
            return;
        }
        
        const pin = document.createElement("div");
        pin.className = "pin-mechanic";
        pin.style.left = `${shop.mapX}%`;
        pin.style.top = `${shop.mapY}%`;
        pin.setAttribute("title", shop.name);
        
        // Define pin icon depending on category
        let categoryEmoji = "🔧";
        if (shop.category === "puncture") categoryEmoji = "🛞";
        if (shop.category === "towing") categoryEmoji = "🛻";
        if (shop.category === "battery") categoryEmoji = "🪫";
        if (shop.category === "fuel") categoryEmoji = "⛽";
        
        pin.innerHTML = `
            <svg class="pin-mechanic-icon" width="28" height="28" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/>
            </svg>
            <div class="pin-label">${categoryEmoji} ${shop.distance}km</div>
        `;
        
        pin.addEventListener("click", () => {
            // Highlight list item or trigger details
            showToast(`Selected: ${shop.name} (${shop.distance} km away)`, 'info');
            const card = document.getElementById(`mech-card-${shop.id}`);
            if (card) {
                card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                card.style.borderColor = 'var(--color-accent)';
                setTimeout(() => {
                    card.style.borderColor = 'var(--border-color)';
                }, 2000);
            }
        });
        
        mechanicPinsContainer.appendChild(pin);
    });
}

// Render dynamic listing cards based on status and filters
function renderWorkshopsList() {
    if (!gpsSynced) {
        listingTitleCount.textContent = "Nearby Workshops (Awaiting GPS SOS...)";
        mechanicsListView.innerHTML = `
            <div style="text-align: center; padding: 40px 20px; color: var(--text-secondary); width: 100%;">
                <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="margin-bottom: 12px; opacity: 0.5;">
                    <circle cx="12" cy="12" r="10"></circle>
                    <line x1="2" y1="12" x2="22" y2="12"></line>
                </svg>
                <p>Click "Trigger GPS SOS" to synchronize your coordinates with highway dispatch units.</p>
            </div>
        `;
        return;
    }
    
    // Filter list
    const filteredShops = workshopsDatabase.filter(shop => {
        return selectedCategory === 'all' || shop.category === selectedCategory;
    });
    
    listingTitleCount.textContent = `Active Emergency Responders (${filteredShops.length} Found)`;
    
    if (filteredShops.length === 0) {
        mechanicsListView.innerHTML = `
            <div style="text-align: center; padding: 40px 20px; color: var(--text-secondary); width: 100%;">
                <p>No active services matching this category within 5km.</p>
            </div>
        `;
        return;
    }
    
    // Sort workshops by distance ascending
    filteredShops.sort((a, b) => a.distance - b.distance);
    
    mechanicsListView.innerHTML = '';
    
    filteredShops.forEach(shop => {
        const card = document.createElement("div");
        card.className = "mechanic-card";
        card.id = `mech-card-${shop.id}`;
        
        // Render service tags
        const serviceTags = shop.services.map(tag => `<span class="service-tag">${tag}</span>`).join('');
        
        card.innerHTML = `
            <div class="mechanic-header">
                <div>
                    <h4 class="mech-name">${shop.name}</h4>
                    <span class="mech-badge">${shop.categoryLabel}</span>
                </div>
                <div class="rating-badge">${getRatingStars(shop.rating)}</div>
            </div>
            
            <div class="mech-meta">
                <div class="meta-item">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <circle cx="12" cy="12" r="10"></circle>
                        <polyline points="12 6 12 12 16 14"></polyline>
                    </svg>
                    <span>ETA: <strong>${shop.eta} mins</strong></span>
                </div>
                <div class="meta-item">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21"></polygon>
                    </svg>
                    <span>Distance: <strong>${shop.distance} km</strong></span>
                </div>
            </div>
            
            <div class="mech-services">
                ${serviceTags}
            </div>
            
            <div class="mech-actions">
                <a href="tel:${shop.phone.replace(/\s+/g, '')}" class="btn-call" onclick="event.stopPropagation();">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>
                    </svg>
                    Call Shop
                </a>
                <button class="btn-request" onclick="triggerRescueRequest(${shop.id})">Request Rescue</button>
            </div>
        `;
        
        mechanicsListView.appendChild(card);
    });
}

// SOS Trigger Actions
function startGPSSync() {
    btnSos.disabled = true;
    btnSos.innerHTML = `<span class="pulse-circle" style="animation: spin 1s linear infinite;"></span>Syncing GPS...`;
    
    // Simulate short network delay
    setTimeout(() => {
        gpsSynced = true;
        btnSos.disabled = false;
        btnSos.innerHTML = `<span class="pulse-circle"></span>Emergency SOS Active`;
        
        // Update GPS badges
        gpsStatus.innerHTML = `
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#10b981" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="20 6 9 17 4 12"></polyline>
            </svg>
            <span style="color:#10b981;">GPS Synced</span>
        `;
        
        currentHighwayInfo.textContent = simulatedUserLocation.label;
        userPin.style.display = 'flex';
        
        showToast("GPS Coordinate Lock: 12.9716° N, 77.5946° E - NH-44 Bypass", "success");
        
        // Render views
        renderMapPins();
        renderWorkshopsList();
    }, 1500);
}

// Request Rescue Simulation Flow
function triggerRescueRequest(workshopId) {
    if (!gpsSynced) {
        showToast("Please sync your GPS location first by clicking the SOS button.", "info");
        return;
    }
    
    const shop = workshopsDatabase.find(s => s.id === workshopId);
    if (!shop) return;
    
    currentSOSRequest = shop;
    
    // Reset Modal layout
    modalSpinner.style.display = 'block';
    modalSuccessIcon.style.display = 'none';
    modalTitleText.textContent = "Broadcasting Emergency SOS";
    modalDescriptionText.textContent = `Connecting to ${shop.name} and transmitting highway bypass crash/puncture coordinates...`;
    modalTrackerPanel.style.display = 'none';
    btnCancelRescue.textContent = "Cancel Emergency Request";
    btnCancelRescue.className = "btn-cancel";
    
    rescueModal.classList.add("active");
    
    // Stage 2: Mechanic Approves Request (2 seconds later)
    setTimeout(() => {
        if (!currentSOSRequest || currentSOSRequest.id !== shop.id) return;
        
        modalSpinner.style.display = 'none';
        modalSuccessIcon.style.display = 'flex';
        modalTitleText.textContent = "Request Accepted!";
        modalDescriptionText.textContent = `A mechanics team has locked onto your bypass highway coordinates. They are packing equipment now.`;
        
        // Show Live tracking data HUD
        modalTrackerPanel.style.display = 'block';
        document.getElementById("dispatch-mechanic-name").textContent = shop.name;
        document.getElementById("dispatch-eta").textContent = `${shop.eta} minutes`;
        document.getElementById("dispatch-distance").textContent = `${shop.distance} km`;
        document.getElementById("dispatch-phone").textContent = shop.phone;
        
        showToast(`${shop.name} accepted your roadside request.`, 'success');
        
        // Stage 3: Live approach countdown
        let localEta = shop.eta;
        let localDistance = shop.distance;
        
        clearInterval(dispatchInterval);
        dispatchInterval = setInterval(() => {
            if (!currentSOSRequest) {
                clearInterval(dispatchInterval);
                return;
            }
            
            // Decrease ETA & distance sequentially
            if (localEta > 1) {
                localEta -= 1;
                localDistance -= (localDistance / localEta);
                
                document.getElementById("dispatch-eta").textContent = `${localEta} minutes`;
                document.getElementById("dispatch-distance").textContent = `${localDistance.toFixed(1)} km`;
                
                // Animate mechanic pin coordinates closer to user (user is at x: 45%)
                const currentPinElement = Array.from(mechanicPinsContainer.children).find(pin => {
                    const labelText = pin.querySelector('.pin-label').textContent;
                    return labelText.includes(shop.distance.toString());
                });
                
                if (currentPinElement) {
                    let currentX = parseFloat(currentPinElement.style.left);
                    let targetX = 45; // User's X coordinate
                    let step = (targetX - currentX) / localEta;
                    currentPinElement.style.left = `${currentX + step}%`;
                }
            } else {
                // Rescue team arrived!
                clearInterval(dispatchInterval);
                modalTitleText.textContent = "Rescue Team Arrived!";
                modalDescriptionText.textContent = `The emergency crew from ${shop.name} is on site at KM 142.4. Look for emergency lights.`;
                document.getElementById("dispatch-eta").textContent = `Arrived`;
                document.getElementById("dispatch-distance").textContent = `0.0 km`;
                btnCancelRescue.textContent = "Finish Rescue & Review";
                btnCancelRescue.className = "btn-register"; // styling change for positive end
                
                showToast("Rescue team has reached your location!", "success");
            }
        }, 8000); // Fast simulation: updates every 8 seconds representing 1 minute
        
    }, 2000);
}

// Category Filter click handler
categoryFilterList.addEventListener("click", (e) => {
    if (!e.target.classList.contains("category-chip")) return;
    
    // Update active filter selection
    document.querySelectorAll(".category-chip").forEach(chip => chip.classList.remove("active"));
    e.target.classList.add("active");
    
    selectedCategory = e.target.getAttribute("data-category");
    
    // Redraw list and pins
    renderMapPins();
    renderWorkshopsList();
    
    if (gpsSynced) {
        showToast(`Filtered services for: ${selectedCategory.toUpperCase()}`, 'info');
    }
});

// Registration Form Handler
registrationForm.addEventListener("submit", (e) => {
    e.preventDefault();
    
    const shopName = document.getElementById("mech-shop-name").value;
    const phone = document.getElementById("mech-phone").value;
    const cat = document.getElementById("mech-service-type").value;
    const km = document.getElementById("mech-km").value;
    const city = document.getElementById("mech-city").value;
    
    // Construct new listing
    let catLabels = {
        puncture: "🛞 Puncture & Tire",
        mechanical: "🔧 Engine Repair",
        battery: "🪫 Jumpstart",
        fuel: "⛽ Fuel Delivery",
        towing: "🛻 Tow Truck"
    };
    
    // Determine random positions on roadmap container (20% to 90% horizontal range)
    const randomX = Math.floor(Math.random() * (90 - 20) + 20);
    // Determine distance relative to NH-44 KM 142.4
    const calcDistance = Math.abs(parseFloat(km) - simulatedUserLocation.km);
    
    const newWorkshop = {
        id: workshopsDatabase.length + 1,
        name: shopName,
        category: cat,
        categoryLabel: catLabels[cat],
        rating: 5.0, // Default perfect rating for new joiners
        reviews: 1,
        phone: phone,
        distance: parseFloat(calcDistance.toFixed(1)) || 0.5,
        eta: Math.max(Math.floor(calcDistance * 5), 5), // dynamic ETA
        mapX: randomX,
        mapY: Math.floor(Math.random() * (54 - 48) + 48), // stay near road level
        services: ["Mobile Highway Dispatch", "Emergency Support"]
    };
    
    // Add to Database
    workshopsDatabase.push(newWorkshop);
    
    showToast(`Successfully registered "${shopName}" as highway responder.`, 'success');
    
    // Reset Form
    registrationForm.reset();
    
    // Update dashboard views if GPS is active
    if (gpsSynced) {
        renderMapPins();
        renderWorkshopsList();
    }
});

// Recenter Map Handler
btnRecenter.addEventListener("click", () => {
    if (!gpsSynced) {
        showToast("GPS not synced. Cannot recenter map.", "info");
        return;
    }
    showToast("Map viewport centered to NH-44 KM 142.4", "info");
    // visual feedback (fake recenter)
    const canvas = document.getElementById("map-canvas");
    canvas.style.transform = "scale(1.02)";
    setTimeout(() => { canvas.style.transform = "scale(1)"; }, 200);
});

// Close / Cancel Rescue Modal
btnCancelRescue.addEventListener("click", () => {
    clearInterval(dispatchInterval);
    currentSOSRequest = null;
    rescueModal.classList.remove("active");
    showToast("Roadside emergency assistance dispatch session closed.", "info");
    
    // Recenter map coordinates state
    renderMapPins();
});

// Attach SOS Trigger Button Click
btnSos.addEventListener("click", startGPSSync);
