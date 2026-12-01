const CONFIG = { OWNER: 'Devleak', REPO: 'Receiver', BRANCH: 'main', ROOT_PATH: 'stolen', API_BASE: 'https://api.github.com' };
const AUTH = {
    KEY: 'grapy.session',
    save(e) { localStorage.setItem(AUTH.KEY, JSON.stringify({ email: e, ts: Date.now() })); },
    load() { try { const r = localStorage.getItem(AUTH.KEY); return r ? JSON.parse(r) : null; } catch { return null; } },
    clear() { localStorage.removeItem(AUTH.KEY); }
};
const $ = s => document.querySelector(s);
const loginView = $('#loginView'), dashView = $('#dashView');
const stepEmail = $('#stepEmail'), stepOtp = $('#stepOtp');
const emailInput = $('#emailInput'), otpEmail = $('#otpEmail');
const emailError = $('#emailError'), otpError = $('#otpError');
const deviceList = $('#deviceList'), photoGrid = $('#photoGrid');
const photosTitle = $('#photosTitle'), photoCount = $('#photoCount');
const userEmail = $('#userEmail'), lightbox = $('#lightbox'), lbImg = $('#lbImg');
let pendingEmail = null, devices = [], activeDevice = null;

$('#sendCodeBtn').onclick = () => {
    const email = emailInput.value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { emailError.textContent = 'Enter a valid email'; return; }
    emailError.textContent = ''; pendingEmail = email; otpEmail.textContent = email;
    stepEmail.classList.remove('active'); stepOtp.classList.add('active');
    document.querySelector('.otp-cell').focus();
};
$('#backToEmail').onclick = () => {
    stepOtp.classList.remove('active'); stepEmail.classList.add('active');
    pendingEmail = null; document.querySelectorAll('.otp-cell').forEach(c => c.value = ''); otpError.textContent = '';
};
document.querySelectorAll('.otp-cell').forEach((cell, i, all) => {
    cell.oninput = () => { cell.value = cell.value.replace(/\D/g,'').slice(0,1); if (cell.value && i < all.length-1) all[i+1].focus(); };
    cell.onkeydown = e => { if (e.key === 'Backspace' && !cell.value && i > 0) all[i-1].focus(); };
});
$('#verifyBtn').onclick = () => {
    const code = Array.from(document.querySelectorAll('.otp-cell')).map(c => c.value).join('');
    if (code.length !== 6) { otpError.textContent = 'Enter all 6 digits'; return; }
    AUTH.save(pendingEmail); enterDashboard();
};
function enterLogin() {
    loginView.classList.add('active'); dashView.classList.remove('active');
    stepOtp.classList.remove('active'); stepEmail.classList.add('active');
}
function enterDashboard() {
    const s = AUTH.load(); if (!s) return enterLogin();
    loginView.classList.remove('active'); dashView.classList.add('active');
    userEmail.textContent = s.email; loadDevices();
}
$('#logoutBtn').onclick = () => { AUTH.clear(); devices = []; activeDevice = null; enterLogin(); };

async function fetchContents(path) {
    const url = `${CONFIG.API_BASE}/repos/${CONFIG.OWNER}/${CONFIG.REPO}/contents/${path}?ref=${CONFIG.BRANCH}`;
    const res = await fetch(url, { headers: { Accept: 'application/vnd.github+json' } });
    if (!res.ok) throw new Error(res.status === 404 ? 'Path not found' : res.status === 403 ? 'Rate limit — wait and refresh' : `Error ${res.status}`);
    return res.json();
}
function isImage(n) { return /\.(jpe?g|png|gif|webp|bmp)$/i.test(n); }

async function loadDevices() {
    deviceList.innerHTML = '<p class="muted">Loading devices…</p>';
    photoGrid.innerHTML = '<p class="muted center">Select a device</p>';
    photosTitle.textContent = 'Photos'; photoCount.textContent = ''; activeDevice = null;
    try {
        const entries = await fetchContents(CONFIG.ROOT_PATH);
        const dirs = entries.filter(e => e.type === 'dir');
        const files = entries.filter(e => e.type === 'file' && isImage(e.name));
        devices = [];
        for (const dir of dirs) {
            try {
                const inner = await fetchContents(dir.path);
                const imgs = inner.filter(e => e.type === 'file' && isImage(e.name))
                    .map(e => ({ name: e.name, url: e.download_url }));
                devices.push({ id: dir.name, name: dir.name, files: imgs });
            } catch { devices.push({ id: dir.name, name: dir.name, files: [] }); }
        }
        if (files.length) {
            devices.push({ id: '__flat__', name: 'All Photos', files: files.map(e => ({ name: e.name, url: e.download_url })) });
        }
        deviceList.innerHTML = '';
        devices.forEach(d => {
            const btn = document.createElement('button');
            btn.className = 'device-card'; btn.dataset.id = d.id;
            btn.innerHTML = `<span class="device-name">${d.name}</span><span class="device-count">${d.files.length}</span>`;
            btn.onclick = () => selectDevice(d.id);
            deviceList.appendChild(btn);
        });
        if (devices.length) selectDevice(devices[0].id);
        else deviceList.innerHTML = '<p class="muted">No devices found</p>';
    } catch (e) {
        deviceList.innerHTML = `<p class="muted">${e.message}</p>`;
    }
}
function selectDevice(id) {
    activeDevice = devices.find(d => d.id === id) || null;
    document.querySelectorAll('.device-card').forEach(el => el.classList.toggle('active', el.dataset.id === id));
    if (!activeDevice) return;
    photosTitle.textContent = activeDevice.name;
    photoCount.textContent = `${activeDevice.files.length} photo(s)`;
    if (!activeDevice.files.length) { photoGrid.innerHTML = '<p class="muted center">No photos</p>'; return; }
    photoGrid.innerHTML = '';
    [...activeDevice.files].sort((a,b) => b.name.localeCompare(a.name)).forEach(f => {
        const card = document.createElement('div'); card.className = 'photo-card';
        const img = document.createElement('img'); img.loading = 'lazy'; img.src = f.url;
        img.onerror = () => card.style.display = 'none';
        const lab = document.createElement('div'); lab.className = 'photo-label'; lab.textContent = f.name;
        card.append(img, lab); card.onclick = () => { lbImg.src = f.url; lightbox.classList.add('active'); };
        photoGrid.appendChild(card);
    });
}
$('#lbClose').onclick = () => { lightbox.classList.remove('active'); lbImg.src = ''; };
lightbox.onclick = e => { if (e.target === lightbox) { lightbox.classList.remove('active'); lbImg.src = ''; } };
$('#refreshBtn').onclick = loadDevices;
if (AUTH.load()) enterDashboard(); else enterLogin();
