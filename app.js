const CONFIG = {
    OWNER: 'Devleak',
    REPO: 'Receiver',
    BRANCH: 'main',
    ROOT_PATH: 'stolen',
    API_BASE: 'https://api.github.com',
};

const AUTH = {
    KEY: 'grapy.session',
    save(email) {
        localStorage.setItem(AUTH.KEY, JSON.stringify({ email, ts: Date.now() }));
    },
    load() {
        try {
            const raw = localStorage.getItem(AUTH.KEY);
            return raw ? JSON.parse(raw) : null;
        } catch { return null; }
    },
    clear() { localStorage.removeItem(AUTH.KEY); },
};

const $ = (sel) => document.querySelector(sel);
const loginView = $('#loginView');
const dashView = $('#dashView');
const stepEmail = $('#stepEmail');
const stepOtp = $('#stepOtp');
const emailInput = $('#emailInput');
const otpEmail = $('#otpEmail');
const emailError = $('#emailError');
const otpError = $('#otpError');
const deviceList = $('#deviceList');
const photoGrid = $('#photoGrid');
const photosTitle = $('#photosTitle');
const photoCount = $('#photoCount');
const userEmail = $('#userEmail');
const lightbox = $('#lightbox');
const lbImg = $('#lbImg');

let pendingEmail = null;
let devices = [];
let activeDevice = null;

$('#sendCodeBtn').addEventListener('click', () => {
    const email = emailInput.value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
        emailError.textContent = 'enter a valid email';
        return;
    }
    emailError.textContent = '';
    pendingEmail = email;
    otpEmail.textContent = email;
    stepEmail.classList.remove('active');
    stepOtp.classList.add('active');
    document.querySelector('.otp-cell').focus();
});

$('#backToEmail').addEventListener('click', () => {
    stepOtp.classList.remove('active');
    stepEmail.classList.add('active');
    pendingEmail = null;
    document.querySelectorAll('.otp-cell').forEach(c => c.value = '');
    otpError.textContent = '';
});

document.querySelectorAll('.otp-cell').forEach((cell, i, all) => {
    cell.addEventListener('input', () => {
        cell.value = cell.value.replace(/\D/g, '').slice(0, 1);
        if (cell.value && i < all.length - 1) all[i + 1].focus();
    });
    cell.addEventListener('keydown', (e) => {
        if (e.key === 'Backspace' && !cell.value && i > 0) all[i - 1].focus();
    });
    cell.addEventListener('paste', (e) => {
        e.preventDefault();
        const pasted = (e.clipboardData.getData('text') || '').replace(/\D/g, '').slice(0, 6);
        pasted.split('').forEach((ch, idx) => { if (all[idx]) all[idx].value = ch; });
        const nextEmpty = Array.from(all).findIndex(c => !c.value);
        if (nextEmpty >= 0) all[nextEmpty].focus();
        else all[all.length - 1].focus();
    });
});

$('#verifyBtn').addEventListener('click', () => {
    const code = Array.from(document.querySelectorAll('.otp-cell')).map(c => c.value).join('');
    if (code.length !== 6) {
        otpError.textContent = 'enter all 6 digits';
        return;
    }
    // Fake OTP: any 6 digits pass
    AUTH.save(pendingEmail);
    enterDashboard();
});

function enterLogin() {
    loginView.classList.add('active');
    dashView.classList.remove('active');
    stepOtp.classList.remove('active');
    stepEmail.classList.add('active');
    emailInput.value = '';
    document.querySelectorAll('.otp-cell').forEach(c => c.value = '');
    emailError.textContent = '';
    otpError.textContent = '';
}

function enterDashboard() {
    const session = AUTH.load();
    if (!session) return enterLogin();
    loginView.classList.remove('active');
    dashView.classList.add('active');
    userEmail.textContent = session.email;
    loadDevices();
}

$('#logoutBtn').addEventListener('click', () => {
    AUTH.clear();
    pendingEmail = null;
    devices = [];
    activeDevice = null;
    enterLogin();
});

async function fetchContents(path) {
    const url = `${CONFIG.API_BASE}/repos/${CONFIG.OWNER}/${CONFIG.REPO}/contents/${path}?ref=${CONFIG.BRANCH}`;
    const res = await fetch(url, { headers: { 'Accept': 'application/vnd.github+json' } });
    if (!res.ok) {
        const msg = res.status === 404
            ? `path not found: ${CONFIG.OWNER}/${CONFIG.REPO}/${path}`
            : res.status === 403
                ? 'github rate limit — wait and refresh'
                : `github error ${res.status}`;
        throw new Error(msg);
    }
    return res.json();
}

function rawUrl(path) {
    return `https://raw.githubusercontent.com/${CONFIG.OWNER}/${CONFIG.REPO}/${CONFIG.BRANCH}/${path}`;
}

function isImage(name) {
    return /\.(jpe?g|png|gif|webp|bmp)$/i.test(name);
}

async function loadDevices() {
    deviceList.innerHTML = '<p class="muted"><span class="loader"></span>loading devices…</p>';
    photoGrid.innerHTML = '<p class="muted center">select a device to load photos</p>';
    photosTitle.textContent = 'PHOTOS';
    photoCount.textContent = '';
    activeDevice = null;

    try {
        const entries = await fetchContents(CONFIG.ROOT_PATH);
        const dirs = entries.filter(e => e.type === 'dir');
        const files = entries.filter(e => e.type === 'file' && isImage(e.name));
        devices = [];

        if (dirs.length > 0) {
            for (const dir of dirs) {
                const inner = await fetchContents(dir.path);
                const imgs = inner
                    .filter(e => e.type === 'file' && isImage(e.name))
                    .map(e => ({ name: e.name, url: e.download_url || rawUrl(e.path) }));
                devices.push({ id: dir.name, name: dir.name, files: imgs });
            }
        }
        if (files.length > 0) {
            devices.push({
                id: '__all__',
                name: 'All Photos',
                files: files.map(e => ({ name: e.name, url: e.download_url || rawUrl(e.path) })),
            });
        }

        renderDeviceList();
        if (devices.length > 0) selectDevice(devices[0].id);
        else deviceList.innerHTML = '<p class="muted">no devices found</p>';
    } catch (err) {
        console.error(err);
        deviceList.innerHTML = `<p class="muted">${escapeHtml(err.message)}</p>`;
    }
}

function renderDeviceList() {
    if (devices.length === 0) {
        deviceList.innerHTML = '<p class="muted">no devices</p>';
        return;
    }
    deviceList.innerHTML = '';
    devices.forEach(d => {
        const btn = document.createElement('button');
        btn.className = 'device-card';
        btn.dataset.id = d.id;
        btn.innerHTML = `<span class="device-name">${escapeHtml(d.name)}</span><span class="device-count">${d.files.length}</span>`;
        btn.addEventListener('click', () => selectDevice(d.id));
        deviceList.appendChild(btn);
    });
}

function selectDevice(id) {
    activeDevice = devices.find(d => d.id === id) || null;
    document.querySelectorAll('.device-card').forEach(el => {
        el.classList.toggle('active', el.dataset.id === id);
    });
    renderPhotos();
}

function renderPhotos() {
    if (!activeDevice) {
        photoGrid.innerHTML = '<p class="muted center">select a device</p>';
        photosTitle.textContent = 'PHOTOS';
        photoCount.textContent = '';
        return;
    }
    photosTitle.textContent = `PHOTOS · ${activeDevice.name}`;
    photoCount.textContent = `${activeDevice.files.length} file${activeDevice.files.length === 1 ? '' : 's'}`;
    if (activeDevice.files.length === 0) {
        photoGrid.innerHTML = '<p class="muted center">no photos in this device</p>';
        return;
    }
    photoGrid.innerHTML = '';
    const sorted = [...activeDevice.files].sort((a, b) => b.name.localeCompare(a.name));
    sorted.forEach(f => {
        const card = document.createElement('div');
        card.className = 'photo-card';
        const img = document.createElement('img');
        img.loading = 'lazy';
        img.src = f.url;
        img.alt = f.name;
        img.addEventListener('error', () => { card.style.display = 'none'; });
        const label = document.createElement('div');
        label.className = 'photo-label';
        label.textContent = f.name;
        card.appendChild(img);
        card.appendChild(label);
        card.addEventListener('click', () => openLightbox(f.url));
        photoGrid.appendChild(card);
    });
}

function openLightbox(url) {
    lbImg.src = url;
    lightbox.classList.add('active');
}
function closeLightbox() {
    lightbox.classList.remove('active');
    lbImg.src = '';
}
$('#lbClose').addEventListener('click', closeLightbox);
lightbox.addEventListener('click', (e) => { if (e.target === lightbox) closeLightbox(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeLightbox(); });
$('#refreshBtn').addEventListener('click', loadDevices);

function escapeHtml(str) {
    return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

(function boot() {
    if (AUTH.load()) enterDashboard();
    else enterLogin();
})();
