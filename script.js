// ================================================
// AUTONOMOUS AGRICULTURAL DRONE SYSTEM - SCRIPT.JS
// Full Interactive Version with Custom Map Drawing
// ================================================

let currentPage = 'landing';
let map = null;
let coverageChart = null;
let batteryChart = null;
let isConnected = false;
let currentMissionProgress = 0;
let isMissionRunning = false;

// Map Drawing Variables
let drawnPoints = [];
let boundaryPolygon = null;
let tempMarkers = [];
let userMarker = null;

// Navigation
function navigateTo(page) {
    document.querySelectorAll('.page').forEach(p => p.classList.add('hidden'));
    
    if (['dashboard', 'connect', 'mission', 'control', 'modes', 'monitor', 'history', 'settings'].includes(page)) {
        document.getElementById('dashboardPage').classList.remove('hidden');
        showPageContent(page);
    } else {
        document.getElementById(page + 'Page').classList.remove('hidden');
    }
    currentPage = page;
}

function showPageContent(page) {
    document.querySelectorAll('.dashboard-content').forEach(content => content.classList.add('hidden'));
    
    if (page === 'dashboard') {
        document.getElementById('dashboardContent').classList.remove('hidden');
    } else if (page === 'connect') {
        document.getElementById('connectContent').classList.remove('hidden');
    } else if (page === 'mission') {
        document.getElementById('missionContent').classList.remove('hidden');
        setTimeout(initMap, 300); // Small delay for DOM render
    } else if (page === 'control') {
        document.getElementById('controlContent').classList.remove('hidden');
    } else if (page === 'modes') {
        document.getElementById('modesContent').classList.remove('hidden');
    } else if (page === 'monitor') {
        document.getElementById('monitorContent').classList.remove('hidden');
        startLiveTelemetry();
    } else if (page === 'history') {
        document.getElementById('historyContent').classList.remove('hidden');
        renderMissionHistory();
    } else if (page === 'settings') {
        document.getElementById('settingsContent').classList.remove('hidden');
    }
}

function showDashboard() {
    navigateTo('dashboard');
}

// Sidebar Toggle
function toggleSidebar() {
    document.getElementById('sidebar').classList.toggle('open');
}

// ==================== MAP FUNCTIONS ====================

function initMap() {
    if (map) return;

    map = L.map('mapContainer', {
        center: [20.5937, 78.9629],
        zoom: 15
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors'
    }).addTo(map);

    // Get user location
    if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
            (pos) => {
                const lat = pos.coords.latitude;
                const lng = pos.coords.longitude;
                map.setView([lat, lng], 17);
                
                userMarker = L.marker([lat, lng]).addTo(map)
                    .bindPopup("<b>You are here</b>").openPopup();
            },
            () => showNotification("Using default location", "info")
        );
    }

    // Click to add boundary points
    map.on('click', function(e) {
        addPoint(e.latlng);
    });
}

function addPoint(latlng) {
    drawnPoints.push(latlng);

    const marker = L.marker(latlng, {
        icon: L.divIcon({
            className: 'custom-point',
            html: `<div style="background:#00ff9d;color:#000;width:22px;height:22px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:bold;font-size:12px;">${drawnPoints.length}</div>`,
            iconSize: [22, 22]
        })
    }).addTo(map);

    tempMarkers.push(marker);
    updateTempPolygon();

    showNotification(`Point ${drawnPoints.length} added`, "success");
}

function updateTempPolygon() {
    if (boundaryPolygon) map.removeLayer(boundaryPolygon);
    if (drawnPoints.length > 2) {
        boundaryPolygon = L.polygon(drawnPoints, {
            color: '#00ff9d',
            weight: 4,
            fillColor: '#00ff9d',
            fillOpacity: 0.18
        }).addTo(map);
    }
}

function finishBoundary() {
    if (drawnPoints.length < 3) {
        showNotification("At least 3 points required!", "warning");
        return;
    }

    if (boundaryPolygon) map.removeLayer(boundaryPolygon);

    boundaryPolygon = L.polygon(drawnPoints, {
        color: '#00ff9d',
        weight: 5,
        fillColor: '#00ff9d',
        fillOpacity: 0.25
    }).addTo(map);

    const areaSqM = calculatePolygonArea(drawnPoints);
    const areaHa = (areaSqM / 10000).toFixed(2);

    document.getElementById('areaToCover').textContent = `${areaHa} Ha`;
    document.getElementById('estFlightTime').textContent = `${Math.round(areaHa * 15)} min`;
    document.getElementById('sprayRequired').textContent = `${(areaHa * 18).toFixed(1)} L`;

    showNotification(`✅ Boundary Created! Area: ${areaHa} Hectares`, "success");
}

function calculatePolygonArea(points) {
    let area = 0;
    for (let i = 0; i < points.length; i++) {
        const j = (i + 1) % points.length;
        area += points[i].lat * points[j].lng;
        area -= points[j].lat * points[i].lng;
    }
    return Math.abs(area) * 111319.5 * 111319.5 * 0.5;
}

function clearBoundary() {
    drawnPoints = [];
    tempMarkers.forEach(m => map.removeLayer(m));
    tempMarkers = [];
    if (boundaryPolygon) {
        map.removeLayer(boundaryPolygon);
        boundaryPolygon = null;
    }
    document.getElementById('areaToCover').textContent = '-- Ha';
    document.getElementById('estFlightTime').textContent = '-- min';
    document.getElementById('sprayRequired').textContent = '-- L';
    showNotification("Boundary cleared", "info");
}

// ==================== OTHER FUNCTIONS ====================

// Login, Register, Connect
document.getElementById('loginForm').addEventListener('submit', e => {
    e.preventDefault();
    showLoading();
    setTimeout(() => {
        hideLoading();
        navigateTo('dashboard');
        showNotification('Welcome back, Pilot!', 'success');
    }, 1000);
});

document.getElementById('registerForm').addEventListener('submit', e => {
    e.preventDefault();
    showLoading();
    setTimeout(() => {
        hideLoading();
        showNotification('Account created successfully!', 'success');
        navigateTo('login');
    }, 1000);
});

document.getElementById('droneConnectForm').addEventListener('submit', e => {
    e.preventDefault();
    showLoading();
    setTimeout(() => {
        isConnected = true;
        hideLoading();
        document.querySelector('.status-badge').classList.remove('disconnected');
        document.querySelector('.status-badge').classList.add('connected');
        document.querySelector('.status-badge').textContent = 'Connected';
        showNotification('Drone connected successfully!', 'success');
    }, 1500);
});

// Charts
function initCharts() {
    // Coverage Chart
    const covCtx = document.getElementById('coverageChart');
    if (covCtx) new Chart(covCtx, {
        type: 'line',
        data: { labels: ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'], datasets: [{ label: 'Ha Covered', data: [45,62,38,71,55,68,82], borderColor: '#00ff88', tension: 0.4 }] },
        options: { responsive: true, plugins: { legend: { display: false }}}
    });

    // Battery Chart
    const batCtx = document.getElementById('batteryChart');
    if (batCtx) new Chart(batCtx, {
        type: 'bar',
        data: { labels: ['Mon','Tue','Wed','Thu','Fri'], datasets: [{ label: 'Battery %', data: [92,85,78,88,95], backgroundColor: '#00d9ff' }] },
        options: { responsive: true, plugins: { legend: { display: false }}}
    });
}

// Live Telemetry
let telemetryInterval;
function startLiveTelemetry() {
    if (telemetryInterval) clearInterval(telemetryInterval);
    telemetryInterval = setInterval(() => {
        if (document.getElementById('monitorContent').classList.contains('hidden')) return;
        
        document.getElementById('telemAltitude').textContent = (12 + Math.random()*30).toFixed(1) + ' m';
        document.getElementById('telemSpeed').textContent = (15 + Math.random()*35).toFixed(0) + ' km/h';
        document.getElementById('telemBattery').textContent = Math.floor(65 + Math.random()*30) + '%';
    }, 2000);
}

// Mission Controls
function startMission() {
    if (!isConnected) return showNotification('Connect drone first!', 'warning');
    isMissionRunning = true;
    currentMissionProgress = 0;
    showNotification('Mission Started!', 'success');

    const interval = setInterval(() => {
        currentMissionProgress += 5 + Math.random() * 10;
        if (currentMissionProgress >= 100) {
            currentMissionProgress = 100;
            clearInterval(interval);
            showNotification('Mission Completed!', 'success');
        }
        document.getElementById('missionProgress').style.width = currentMissionProgress + '%';
        document.getElementById('progressPercent').textContent = Math.floor(currentMissionProgress) + '%';
    }, 300);
}

function pauseMission() { showNotification('Mission Paused', 'warning'); }
function returnHome() { showNotification('Returning to Home Base...', 'info'); }

// Telescopic Control
function updateHeight(val) {
    document.getElementById('heightDisplay').textContent = val + ' cm';
    document.getElementById('actuatorRod').style.height = (val / 3) + 'px';
}
function updateIntensity(val) {
    document.getElementById('intensityDisplay').textContent = val + '%';
}

// Crop Recommendations
const cropRecommendations = { /* ... same as before ... */ };
function updateCropRecommendations() { /* ... same as before ... */ }

// Mission History
function renderMissionHistory() { /* ... same as before ... */ }
function viewMissionReport(id) { showNotification(`Report ${id} downloaded`, 'success'); }
function filterMissions() { /* ... same as before ... */ }

// Utility
function showNotification(message, type = 'info') {
    const modal = document.getElementById('modal');
    document.getElementById('modalTitle').textContent = type.toUpperCase();
    document.getElementById('modalMessage').textContent = message;
    modal.classList.remove('hidden');
    setTimeout(closeModal, 2500);
}

function closeModal() {
    document.getElementById('modal').classList.add('hidden');
}

function showLoading() { document.getElementById('loadingSpinner').classList.remove('hidden'); }
function hideLoading() { document.getElementById('loadingSpinner').classList.add('hidden'); }

function logoutUser() {
    if (confirm('Logout?')) navigateTo('landing');
}

function emergencyStop() {
    if (confirm('EMERGENCY STOP?')) showNotification('Emergency Stop Activated!', 'danger');
}

function activateMode(mode) {
    showNotification(`${mode.toUpperCase()} Mode Activated`, 'success');
}

// Global Exposure
window.navigateTo = navigateTo;
window.showDashboard = showDashboard;
window.toggleSidebar = toggleSidebar;
window.finishBoundary = finishBoundary;
window.clearBoundary = clearBoundary;
window.startMission = startMission;
window.pauseMission = pauseMission;
window.returnHome = returnHome;
window.updateHeight = updateHeight;
window.updateIntensity = updateIntensity;
window.updateCropRecommendations = updateCropRecommendations;
window.activateMode = activateMode;
window.emergencyStop = emergencyStop;
window.logoutUser = logoutUser;
window.closeModal = closeModal;
window.filterMissions = filterMissions;
window.viewMissionReport = viewMissionReport;

// Initialize
function initializeApp() {
    navigateTo('landing');
    setTimeout(initCharts, 800);
    createStars();
    console.log('%c🚁 AgroBot System Ready', 'color:#00ff9d;font-size:16px;font-weight:bold');
}

function createStars() {
    const container = document.querySelector('.stars');
    if (!container) return;
    for (let i = 0; i < 100; i++) {
        const star = document.createElement('div');
        star.style.cssText = `position:absolute;width:2px;height:2px;background:white;border-radius:50%;left:${Math.random()*100}%;top:${Math.random()*100}%;opacity:${Math.random()*0.8+0.2};animation:twinkle ${2+Math.random()*4}s infinite;`;
        container.appendChild(star);
    }
}

window.onload = initializeApp;
