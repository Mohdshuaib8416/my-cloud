
/* =========================================================
   MYCLOUD — FRONTEND DEMO
   All data is local mock data. No real cloud API is called.
========================================================= */

const instances = [
    { id: "i-0a31f9c2", name: "production-api", os: "Ubuntu 24.04", type: "General purpose", cpu: 2, ram: 4, storage: 80, used: 48, region: "Mumbai", status: "running", created: "Nov 18, 2026", usageCpu: 38, usageRam: 64 },
    { id: "i-0b72d1e5", name: "web-server-01", os: "Amazon Linux 2023", type: "Compute optimized", cpu: 4, ram: 8, storage: 120, used: 76, region: "Singapore", status: "running", created: "Nov 16, 2026", usageCpu: 72, usageRam: 81 },
    { id: "i-0c83a4f6", name: "database-primary", os: "Ubuntu 24.04", type: "Memory optimized", cpu: 4, ram: 16, storage: 80, used: 42, region: "Mumbai", status: "running", created: "Nov 12, 2026", usageCpu: 29, usageRam: 58 },
    { id: "i-0d94b5a7", name: "testing-environment", os: "Debian 12", type: "General purpose", cpu: 2, ram: 4, storage: 40, used: 14, region: "Frankfurt", status: "stopped", created: "Nov 09, 2026", usageCpu: 0, usageRam: 0 }
];

let resourceChart = null;
let healthChart = null;
let monitorChart = null;

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, char => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
    })[char]);
}

function formatNumber(value) {
    return String(value).padStart(2, "0");
}

function notify(message, type = "success") {
    const toast = document.createElement("div");
    toast.className = `toast ${type === "error" ? "error" : ""}`;
    toast.textContent = message;
    $("#toastContainer").appendChild(toast);
    setTimeout(() => toast.remove(), 3300);
}

function getRunning() {
    return instances.filter(instance => instance.status === "running");
}

function getTotalStorage() {
    return instances.reduce((sum, instance) => sum + instance.storage, 0);
}

function getUsedStorage() {
    return instances.reduce((sum, instance) => sum + instance.used, 0);
}

function getAverage(field) {
    const running = getRunning();
    if (!running.length) return 0;
    return Math.round(running.reduce((sum, item) => sum + item[field], 0) / running.length);
}

function getAverageCPU() {
    return getAverage("usageCpu");
}

function getAverageRAM() {
    return getAverage("usageRam");
}

function osLetter(os) {
    if (os.toLowerCase().includes("windows")) return "W";
    if (os.toLowerCase().includes("amazon")) return "A";
    if (os.toLowerCase().includes("debian")) return "D";
    return "U";
}

function regionShort(region) {
    if (region.includes("Mumbai")) return "ap-south-1";
    if (region.includes("Singapore")) return "ap-southeast-1";
    if (region.includes("Virginia")) return "us-east-1";
    if (region.includes("Frankfurt")) return "eu-central-1";
    return region;
}

/* NAVIGATION */

function showPage(pageName) {
    const validPages = ["dashboard", "instances", "monitoring", "storage", "network", "settings"];
    if (!validPages.includes(pageName)) return;

    $$(".page").forEach(page => page.classList.remove("active"));
    $(`#page-${pageName}`).classList.add("active");

    $$(".nav-link").forEach(link => {
        link.classList.toggle("active", link.dataset.page === pageName);
    });

    const labels = {
        dashboard: "Overview",
        instances: "Instances",
        monitoring: "Monitoring",
        storage: "Storage",
        network: "Networking",
        settings: "Settings"
    };

    $("#breadcrumbPage").textContent = labels[pageName];
    $("#sidebar").classList.remove("open");

    if (pageName === "monitoring") {
        updateMonitoringPage();
        setTimeout(() => {
            if (monitorChart) monitorChart.resize();
        }, 80);
    }

    if (pageName === "storage") renderStorage();
    if (pageName === "network") $("#networkInstances").textContent = formatNumber(getRunning().length);
}

$$(".nav-link").forEach(button => {
    button.addEventListener("click", () => showPage(button.dataset.page));
});

$$("[data-goto]").forEach(button => {
    button.addEventListener("click", () => showPage(button.dataset.goto));
});

$(".auth-brand").addEventListener("click", event => {
    event.preventDefault();
});

$(".console-brand").addEventListener("click", event => {
    event.preventDefault();
    showPage("dashboard");
});

$("#mobileMenu").addEventListener("click", () => {
    $("#sidebar").classList.toggle("open");
});

document.addEventListener("click", event => {
    if (window.innerWidth <= 760 &&
        $("#sidebar").classList.contains("open") &&
        !$("#sidebar").contains(event.target) &&
        !$("#mobileMenu").contains(event.target)) {
        $("#sidebar").classList.remove("open");
    }
});

/* INSTANCE TABLES */

function instanceRow(instance, compact = false) {
    const statusClass = instance.status === "running" ? "status-running" : "status-stopped";
    const action = instance.status === "running" ? "Stop" : "Start";

    if (compact) {
        return `
      <tr>
        <td>
          <div class="instance-cell">
            <span class="os-icon">${osLetter(instance.os)}</span>
            <span><span class="instance-name">${escapeHTML(instance.name)}</span>
            <small class="instance-id">${escapeHTML(instance.id)}</small></span>
          </div>
        </td>
        <td><span class="status-pill ${statusClass}">${instance.status}</span></td>
        <td>${escapeHTML(instance.type)}</td>
        <td>${escapeHTML(instance.region)}</td>
        <td>${instance.status === "running" ? instance.usageCpu + "%" : "—"}</td>
        <td><button class="table-action" data-action="details" data-id="${instance.id}">Details</button></td>
      </tr>`;
    }

    return `
    <tr>
      <td>
        <div class="instance-cell">
          <span class="os-icon">${osLetter(instance.os)}</span>
          <span><span class="instance-name">${escapeHTML(instance.name)}</span>
          <small class="instance-id">${escapeHTML(instance.id)}</small></span>
        </div>
      </td>
      <td><span class="status-pill ${statusClass}">${instance.status}</span></td>
      <td>${escapeHTML(instance.type)}</td>
      <td>${instance.cpu} vCPU / ${instance.ram} GB</td>
      <td>${escapeHTML(regionShort(instance.region))}</td>
      <td>${escapeHTML(instance.created)}</td>
      <td>
        <button class="table-action" data-action="toggle" data-id="${instance.id}">${action}</button>
        <button class="table-action" data-action="delete" data-id="${instance.id}">Delete</button>
      </td>
    </tr>`;
}

function renderRecentInstances() {
    const recent = [...instances].slice(-4).reverse();
    $("#recentInstancesBody").innerHTML = recent.length
        ? recent.map(instance => instanceRow(instance, true)).join("")
        : `<tr><td colspan="6" class="empty-state">No instances yet. Create your first instance to get started.</td></tr>`;
}

function renderInstancesTable() {
    const query = $("#instanceSearch").value.trim().toLowerCase();
    const status = $("#statusFilter").value;
    const type = $("#typeFilter").value;

    const filtered = instances.filter(instance => {
        const matchesQuery = instance.name.toLowerCase().includes(query) ||
            instance.id.toLowerCase().includes(query);
        const matchesStatus = status === "all" || instance.status === status;
        const matchesType = type === "all" || instance.type === type;
        return matchesQuery && matchesStatus && matchesType;
    });

    $("#instancesTableBody").innerHTML = filtered.length
        ? filtered.map(instance => instanceRow(instance)).join("")
        : `<tr><td colspan="7" class="empty-state">No matching instances found.</td></tr>`;

    $("#tableResultCount").textContent = `Showing ${filtered.length} of ${instances.length} instances`;
}

function renderInstanceCounts() {
    const running = getRunning().length;
    const stopped = instances.length - running;

    $("#navInstanceCount").textContent = instances.length;
    $("#instanceRunningCount").textContent = running;
    $("#instanceStoppedCount").textContent = stopped;
    $("#instanceTotalCount").textContent = instances.length;
    $("#healthRunning").textContent = running;
    $("#healthStopped").textContent = stopped;
    $("#healthTotal").textContent = formatNumber(instances.length);
    $("#totalInstances").textContent = formatNumber(instances.length);
    $("#runningSummary").textContent = `${running} running`;
    $("#networkInstances").textContent = formatNumber(running);
}

function renderAllTables() {
    renderRecentInstances();
    renderInstancesTable();
    renderInstanceCounts();
}

/* DASHBOARD METRICS */

function updateDashboardMetrics() {
    const cpu = getAverageCPU();
    const memory = getAverageRAM();
    const storage = getTotalStorage();
    const used = getUsedStorage();

    $("#cpuValue").textContent = cpu;
    $("#memoryValue").textContent = memory;
    $("#storageValue").textContent = storage;
    $("#storageFoot").textContent = `${used} GB used`;

    $("#cpuProgress").style.width = `${Math.min(cpu, 100)}%`;
    $("#memoryProgress").style.width = `${Math.min(memory, 100)}%`;
    $("#storageProgress").style.width = `${storage ? Math.min((used / storage) * 100, 100) : 0}%`;

    $("#monitorCpu").textContent = cpu;
    $("#monitorMemory").textContent = memory;
}

/* CHARTS */

function chartLabels(range) {
    if (range === "7") return ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    if (range === "30") return ["1", "5", "10", "15", "20", "25", "30"];
    return ["00:00", "04:00", "08:00", "12:00", "16:00", "20:00", "Now"];
}

function chartSeries(range, base, spread) {
    const count = 7;
    return Array.from({ length: count }, (_, index) => {
        const variation = Math.sin(index * 1.5) * spread + (Math.random() * 8 - 4);
        return Math.max(5, Math.min(95, Math.round(base + variation)));
    });
}

function chartOptions() {
    return {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { intersect: false, mode: "index" },
        plugins: {
            legend: { display: false },
            tooltip: {
                backgroundColor: "#1b2638",
                titleColor: "#f2f3f3",
                bodyColor: "#d5dbdb",
                borderColor: "#c5d0dc",
                borderWidth: 1,
                padding: 10,
                displayColors: true
            }
        },
        scales: {
            x: {
                grid: { display: false },
                border: { display: false },
                ticks: { color: "#5f6b7a", font: { size: 9 } }
            },
            y: {
                min: 0,
                max: 100,
                border: { display: false, dash: [3, 4] },
                grid: { color: "#eaeded" },
                ticks: {
                    color: "#5f6b7a",
                    font: { size: 9 },
                    callback: value => `${value}%`,
                    stepSize: 25
                }
            }
        }
    };
}

function lineDataset(label, data, color, fillColor) {
    return {
        label,
        data,
        borderColor: color,
        backgroundColor: fillColor,
        fill: true,
        tension: 0.4,
        borderWidth: 2,
        pointRadius: 0,
        pointHoverRadius: 4
    };
}

function createLineChart(canvasId, range) {
    const canvas = document.getElementById(canvasId);
    if (!canvas || typeof Chart === "undefined") return null;

    const options = chartOptions();
    const labels = chartLabels(range);
    const cpu = chartSeries(range, getAverageCPU() || 35, 12);
    const memory = chartSeries(range, getAverageRAM() || 55, 9);

    return new Chart(canvas, {
        type: "line",
        data: {
            labels,
            datasets: [
                lineDataset("CPU", cpu, "#0972d3", "rgba(9,114,211,.10)"),
                lineDataset("Memory", memory, "#00a1c9", "rgba(0,161,201,.08)")
            ]
        },
        options
    });
}

function initCharts() {
    if (typeof Chart === "undefined") {
        notify("Charts need an internet connection to load.", "error");
        return;
    }

    resourceChart = createLineChart("resourceChart", "24");

    const healthCanvas = $("#healthChart");
    if (healthCanvas) {
        healthChart = new Chart(healthCanvas, {
            type: "doughnut",
            data: {
                labels: ["Running", "Stopped"],
                datasets: [{
                    data: [getRunning().length, instances.length - getRunning().length],
                    backgroundColor: ["#1d8102", "#d5dbdb"],
                    borderWidth: 0,
                    hoverOffset: 4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: "78%",
                plugins: { legend: { display: false }, tooltip: { enabled: true } }
            }
        });
    }
}

function refreshCharts() {
    if (resourceChart) {
        const range = $("#resourceRange").value;
        const labels = chartLabels(range);
        resourceChart.data.labels = labels;
        resourceChart.data.datasets[0].data = chartSeries(range, getAverageCPU() || 35, 12);
        resourceChart.data.datasets[1].data = chartSeries(range, getAverageRAM() || 55, 9);
        resourceChart.update();
    }

    if (healthChart) {
        healthChart.data.datasets[0].data = [
            getRunning().length,
            instances.length - getRunning().length
        ];
        healthChart.update();
    }

    if (monitorChart) {
        const range = $("#monitorRange").value;
        monitorChart.data.labels = chartLabels(range);
        monitorChart.data.datasets[0].data = chartSeries(range, getAverageCPU() || 35, 12);
        monitorChart.data.datasets[1].data = chartSeries(range, getAverageRAM() || 55, 9);
        monitorChart.update();
    }
}

/* MONITORING */

function updateMonitoringPage() {
    $("#monitorCpu").textContent = getAverageCPU();
    $("#monitorMemory").textContent = getAverageRAM();

    const running = getRunning();
    $("#performanceGrid").innerHTML = running.length
        ? running.map(instance => `
      <article class="performance-card">
        <div class="performance-card-head">
          <div><strong>${escapeHTML(instance.name)}</strong><small>${escapeHTML(instance.id)}</small></div>
          <span class="status-pill status-running">Running</span>
        </div>
        <div class="metric-line">
          <div class="metric-label"><span>CPU utilization</span><strong>${instance.usageCpu}%</strong></div>
          <div class="progress-track"><span class="progress-fill blue-fill" style="width:${instance.usageCpu}%"></span></div>
        </div>
        <div class="metric-line">
          <div class="metric-label"><span>Memory utilization</span><strong>${instance.usageRam}%</strong></div>
          <div class="progress-track"><span class="progress-fill cyan-fill" style="width:${instance.usageRam}%"></span></div>
        </div>
      </article>`).join("")
        : `<article class="performance-card">No running instances to monitor.</article>`;

    if (!monitorChart && typeof Chart !== "undefined") {
        monitorChart = createLineChart("monitorChart", $("#monitorRange").value);
    }
}

/* STORAGE */

function renderStorage() {
    $("#volumeCount").textContent = formatNumber(instances.length);

    $("#storageList").innerHTML = instances.length
        ? instances.map(instance => {
            const percent = instance.storage ? Math.round(instance.used / instance.storage * 100) : 0;
            return `
        <div class="storage-item">
          <div class="storage-item-head">
            <strong>${escapeHTML(instance.name)}</strong>
            <span>${instance.used} GB used / ${instance.storage} GB allocated</span>
          </div>
          <div class="progress-track"><span class="progress-fill orange-fill" style="width:${percent}%"></span></div>
        </div>`;
        }).join("")
        : `<p class="muted">No storage volumes available.</p>`;
}

/* CREATE INSTANCE MODAL */

function openModal() {
    $("#createModal").classList.add("open");
    $("#createModal").setAttribute("aria-hidden", "false");
    setTimeout(() => $("#instanceName").focus(), 100);
}

function closeModal() {
    $("#createModal").classList.remove("open");
    $("#createModal").setAttribute("aria-hidden", "true");
}

$("#openCreateButton").addEventListener("click", openModal);
$("#instancesCreateButton").addEventListener("click", openModal);
$("#closeCreateButton").addEventListener("click", closeModal);
$("#cancelCreateButton").addEventListener("click", closeModal);

$("#createModal").addEventListener("click", event => {
    if (event.target === $("#createModal")) closeModal();
});

document.addEventListener("keydown", event => {
    if (event.key === "Escape") closeModal();
});

$("#createInstanceForm").addEventListener("submit", event => {
    event.preventDefault();

    const name = $("#instanceName").value.trim();
    const storage = Number($("#instanceStorage").value);
    const cpu = Number($("#instanceCPU").value);
    const ram = Number($("#instanceRAM").value);

    if (!/^[a-zA-Z0-9][a-zA-Z0-9-]{1,31}$/.test(name)) {
        notify("Use 2–32 characters: letters, numbers, and hyphens.", "error");
        $("#instanceName").focus();
        return;
    }

    if (instances.some(instance => instance.name.toLowerCase() === name.toLowerCase())) {
        notify("An instance with that name already exists.", "error");
        $("#instanceName").focus();
        return;
    }

    if (!Number.isFinite(storage) || storage < 20 || storage > 1000) {
        notify("Storage must be between 20 GB and 1000 GB.", "error");
        return;
    }

    const region = $("#instanceRegion").value;
    const regionName = region.includes("Mumbai") ? "Mumbai"
        : region.includes("Singapore") ? "Singapore"
            : region.includes("Virginia") ? "N. Virginia" : "Frankfurt";

    const newInstance = {
        id: `i-${Math.random().toString(16).slice(2, 10)}`,
        name,
        os: $("#instanceOS").value,
        type: $("#instanceType").value,
        cpu,
        ram,
        storage,
        used: 0,
        region: regionName,
        status: "running",
        created: new Date().toLocaleDateString("en-US", { month: "short", day: "2-digit", year: "numeric" }),
        usageCpu: Math.floor(Math.random() * 25) + 10,
        usageRam: Math.floor(Math.random() * 30) + 25
    };

    instances.unshift(newInstance);
    closeModal();
    $("#createInstanceForm").reset();

    refreshApplication();
    showPage("instances");
    notify(`${name} was added to your demo instances.`);
});

/* INSTANCE ACTIONS */

document.addEventListener("click", event => {
    const button = event.target.closest("[data-action]");
    if (!button) return;

    const instance = instances.find(item => item.id === button.dataset.id);
    if (!instance) return;

    const action = button.dataset.action;

    if (action === "toggle") {
        instance.status = instance.status === "running" ? "stopped" : "running";

        if (instance.status === "stopped") {
            instance.usageCpu = 0;
            instance.usageRam = 0;
        } else {
            instance.usageCpu = Math.floor(Math.random() * 35) + 15;
            instance.usageRam = Math.floor(Math.random() * 35) + 35;
        }

        refreshApplication();
        notify(`${instance.name} is now ${instance.status}.`);
    }

    if (action === "delete") {
        const confirmed = window.confirm(`Delete ${instance.name} from this demo dashboard?`);
        if (!confirmed) return;

        const index = instances.findIndex(item => item.id === instance.id);
        instances.splice(index, 1);
        refreshApplication();
        notify(`${instance.name} was deleted from the demo.`);
    }

    if (action === "details") {
        notify(`${instance.name} · ${instance.cpu} vCPU · ${instance.ram} GB RAM · ${instance.status}`);
    }
});

/* SEARCH AND FILTERS */

$("#instanceSearch").addEventListener("input", renderInstancesTable);
$("#statusFilter").addEventListener("change", renderInstancesTable);
$("#typeFilter").addEventListener("change", renderInstancesTable);

$("#resourceRange").addEventListener("change", refreshCharts);
$("#monitorRange").addEventListener("change", refreshCharts);

/* REFRESH */

function refreshApplication() {
    renderAllTables();
    updateDashboardMetrics();
    refreshCharts();
    updateMonitoringPage();
    renderStorage();
}

$("#refreshButton").addEventListener("click", () => {
    refreshApplication();
    notify("Dashboard data refreshed.");
});

$("#monitorRefresh").addEventListener("click", () => {
    refreshApplication();
    notify("Monitoring metrics refreshed.");
});

/* SETTINGS AND SMALL ACTIONS */

$("#saveSettings").addEventListener("click", () => {
    const name = $("#workspaceName").value.trim();
    if (!name) {
        notify("Workspace name cannot be empty.", "error");
        return;
    }
    $(".workspace-copy strong").textContent = name;
    notify("Workspace settings saved for this demo session.");
});

$("#notificationButton").addEventListener("click", () => {
    notify("You're all caught up. No new notifications.");
});

$("#helpLink").addEventListener("click", event => {
    event.preventDefault();
    notify("Documentation will be available in a future version.");
});

$("#storageInfoButton").addEventListener("click", () => {
    notify("Storage information is currently based on mock instance data.");
});

/* DEMO ACCESS */

const DEMO_ACCOUNTS_KEY = "mycloud.demoAccounts.v1";
const PASSWORD_HASH_ITERATIONS = 210000;

function setAuthMode(mode) {
    const signingUp = mode === "signup";
    $("#signInForm").hidden = signingUp;
    $("#signUpForm").hidden = !signingUp;
    $("#authTitle").textContent = signingUp ? "Create your account" : "Welcome back";
    $("#authSubtitle").textContent = signingUp
        ? "Get started with your MyCloud workspace."
        : "Sign in to continue to your workspace.";

    $$("[data-auth-mode]").forEach(button => {
        button.classList.toggle("active", button.dataset.authMode === mode);
    });
}

function showAuthFeedback(message, state = "") {
    const feedback = $("#authFeedback");
    feedback.textContent = message;
    feedback.classList.toggle("is-error", state === "error");
    feedback.classList.toggle("is-success", state === "success");
}

function readDemoAccounts() {
    const storedAccounts = localStorage.getItem(DEMO_ACCOUNTS_KEY);
    if (!storedAccounts) return [];

    const accounts = JSON.parse(storedAccounts);
    const validAccounts = Array.isArray(accounts) && accounts.every(account =>
        account &&
        typeof account.name === "string" &&
        typeof account.email === "string" &&
        /^[a-f0-9]{32}$/i.test(account.salt) &&
        /^[a-f0-9]{64}$/i.test(account.passwordHash)
    );

    if (!validAccounts) {
        throw new Error("Stored demo account data is invalid.");
    }

    return accounts;
}

function bytesToHex(bytes) {
    return Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
}

async function hashDemoPassword(password, saltHex) {
    if (!globalThis.crypto || !globalThis.crypto.subtle) {
        throw new Error("Secure password hashing is not available in this browser.");
    }

    const salt = Uint8Array.from(
        saltHex.match(/.{2}/g),
        byte => Number.parseInt(byte, 16)
    );
    const keyMaterial = await crypto.subtle.importKey(
        "raw",
        new TextEncoder().encode(password),
        "PBKDF2",
        false,
        ["deriveBits"]
    );
    const hash = await crypto.subtle.deriveBits({
        name: "PBKDF2",
        salt,
        iterations: PASSWORD_HASH_ITERATIONS,
        hash: "SHA-256"
    }, keyMaterial, 256);

    return bytesToHex(new Uint8Array(hash));
}

function getAccountInitials(name) {
    return name.trim().split(/\s+/).slice(0, 2).map(part => part[0].toUpperCase()).join("");
}

function setAuthFormBusy(form, busy) {
    form.querySelector('button[type="submit"]').disabled = busy;
    form.setAttribute("aria-busy", String(busy));
}

function openDemoWorkspace(account) {
    $("#profileName").textContent = account.name;
    $("#profileAvatar").textContent = getAccountInitials(account.name);
    $("#topAvatar").textContent = getAccountInitials(account.name);
    $("#welcomeTitle").textContent = `Good to see you, ${account.name}.`;
    $("#authScreen").hidden = true;
    $(".app-shell").hidden = false;
    $("#signInForm input[name='password']").value = "";
    $("#signUpForm input[name='password']").value = "";

    requestAnimationFrame(() => {
        [resourceChart, healthChart, monitorChart].forEach(chart => {
            if (chart) chart.resize();
        });
    });
}

$$("[data-auth-mode]").forEach(button => {
    button.addEventListener("click", () => {
        const signingUp = button.dataset.authMode === "signup";
        showAuthFeedback(signingUp
            ? "Already registered on this browser? Return to sign in."
            : "Use the same email and password you registered with in this browser.");
        setAuthMode(button.dataset.authMode);
    });
});

$("#signUpForm").addEventListener("submit", async event => {
    event.preventDefault();
    const form = event.currentTarget;
    setAuthFormBusy(form, true);

    const name = $("#signUpForm input[name='name']").value.trim();
    const email = $("#signUpForm input[name='email']").value.trim().toLowerCase();
    const password = $("#signUpForm input[name='password']").value;

    try {
        if (!name) {
            showAuthFeedback("Enter your full name.", "error");
            $("#signUpForm input[name='name']").focus();
            return;
        }

        if (!globalThis.crypto || !globalThis.crypto.subtle) {
            showAuthFeedback("Secure password hashing is not available in this browser.", "error");
            return;
        }

        const accounts = readDemoAccounts();
        if (accounts.some(account => account.email === email)) {
            showAuthFeedback("An account with this email already exists. Sign in with that account instead.", "error");
            return;
        }

        const salt = crypto.getRandomValues(new Uint8Array(16));
        const saltHex = bytesToHex(salt);
        const passwordHash = await hashDemoPassword(password, saltHex);
        accounts.push({ name, email, salt: saltHex, passwordHash });
        localStorage.setItem(DEMO_ACCOUNTS_KEY, JSON.stringify(accounts));

        $("#signInForm input[name='email']").value = email;
        $("#signInForm input[name='password']").value = "";
        $("#signUpForm input[name='password']").value = "";
        setAuthMode("signin");
        showAuthFeedback("Account created. Sign in with the same email and password.", "success");
        $("#signInForm input[name='password']").focus();
    } catch (error) {
        console.error("Unable to create the local demo account.", error);
        showAuthFeedback("The account could not be saved in this browser. Check browser storage and try again.", "error");
    } finally {
        setAuthFormBusy(form, false);
    }
});

$("#signInForm").addEventListener("submit", async event => {
    event.preventDefault();
    const form = event.currentTarget;
    setAuthFormBusy(form, true);

    const email = $("#signInForm input[name='email']").value.trim().toLowerCase();
    const password = $("#signInForm input[name='password']").value;

    try {
        if (!globalThis.crypto || !globalThis.crypto.subtle) {
            showAuthFeedback("Secure password hashing is not available in this browser.", "error");
            return;
        }

        const account = readDemoAccounts().find(item => item.email === email);
        if (!account) {
            showAuthFeedback("No account matches this email. Create an account first.", "error");
            return;
        }

        const passwordHash = await hashDemoPassword(password, account.salt);
        if (passwordHash !== account.passwordHash) {
            showAuthFeedback("That email and password do not match. Try again.", "error");
            return;
        }

        showAuthFeedback("");
        openDemoWorkspace(account);
    } catch (error) {
        console.error("Unable to verify the local demo account.", error);
        showAuthFeedback("This browser could not verify the account. Check browser storage and try again.", "error");
    } finally {
        setAuthFormBusy(form, false);
    }
});

/* INITIAL LOAD */

document.addEventListener("DOMContentLoaded", () => {
    renderAllTables();
    updateDashboardMetrics();
    initCharts();
    updateMonitoringPage();
    renderStorage();
});
