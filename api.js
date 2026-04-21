/**
 * api.js — Drop this file into your frontend folder alongside script.js
 * It provides all the fetch() calls your HTML frontend needs to talk to the backend.
 *
 * SETUP:
 *   1. Add <script src="api.js"></script> BEFORE <script src="script.js"></script> in index.html
 *   2. Make sure your backend is running on the API_BASE URL below
 */

// ══════════════════════════════════════════════════════════
//  CONFIG
// ══════════════════════════════════════════════════════════
const API_BASE = 'http://localhost:5000/api';  // ← change to your deployed URL in production

// ══════════════════════════════════════════════════════════
//  TOKEN HELPERS (localStorage)
// ══════════════════════════════════════════════════════════
const Auth = {
  getToken:   ()        => localStorage.getItem('uniclubs_token'),
  setToken:   (token)   => localStorage.setItem('uniclubs_token', token),
  removeToken: ()       => localStorage.removeItem('uniclubs_token'),
  getUser:    ()        => JSON.parse(localStorage.getItem('uniclubs_user') || 'null'),
  setUser:    (user)    => localStorage.setItem('uniclubs_user', JSON.stringify(user)),
  removeUser: ()        => localStorage.removeItem('uniclubs_user'),
  isLoggedIn: ()        => !!localStorage.getItem('uniclubs_token'),
  isAdmin:    ()        => Auth.getUser()?.role === 'admin',
  logout() {
    Auth.removeToken();
    Auth.removeUser();
    updateUIForAuthState();   // refresh UI
  },
};

// ══════════════════════════════════════════════════════════
//  FETCH WRAPPER (attaches JWT automatically)
// ══════════════════════════════════════════════════════════
async function apiFetch(endpoint, options = {}) {
  const token = Auth.getToken();

  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers,
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || `HTTP ${response.status}`);
  }

  return data;
}

// ══════════════════════════════════════════════════════════
//  AUTH API
// ══════════════════════════════════════════════════════════
const AuthAPI = {

  // Register a new user
  async register(name, email, password, studentId, phone, yearOfStudy) {
    const data = await apiFetch('/auth/register', {
      method: 'POST',
      body:   JSON.stringify({ name, email, password, studentId, phone, yearOfStudy }),
    });
    Auth.setToken(data.token);
    Auth.setUser(data.user);
    return data;
  },

  // Login
  async login(email, password) {
    const data = await apiFetch('/auth/login', {
      method: 'POST',
      body:   JSON.stringify({ email, password }),
    });
    Auth.setToken(data.token);
    Auth.setUser(data.user);
    return data;
  },

  // Get logged-in user profile
  async getMe() {
    return apiFetch('/auth/me');
  },

  // Update profile
  async updateMe(updates) {
    return apiFetch('/auth/me', {
      method: 'PUT',
      body:   JSON.stringify(updates),
    });
  },
};

// ══════════════════════════════════════════════════════════
//  CLUBS API
// ══════════════════════════════════════════════════════════
const ClubsAPI = {

  // Get all clubs (public)
  async getAll(category, search) {
    const params = new URLSearchParams();
    if (category && category !== 'all') params.set('category', category);
    if (search) params.set('search', search);
    const qs = params.toString() ? `?${params.toString()}` : '';
    return apiFetch(`/clubs${qs}`);
  },

  // Get single club
  async getOne(id) {
    return apiFetch(`/clubs/${id}`);
  },

  // Join a club (authenticated)
  async join(clubId) {
    return apiFetch(`/clubs/${clubId}/join`, { method: 'POST' });
  },

  // Leave a club (authenticated)
  async leave(clubId) {
    return apiFetch(`/clubs/${clubId}/leave`, { method: 'DELETE' });
  },

  // Full registration form submit (authenticated)
  async register(clubId, studentId, yearOfStudy, phone, reason) {
    return apiFetch(`/clubs/${clubId}/register`, {
      method: 'POST',
      body:   JSON.stringify({ studentId, yearOfStudy, phone, reason }),
    });
  },

  // ── Admin only ───────────────────────────────────────

  // Create a club (admin)
  async create(clubData) {
    return apiFetch('/clubs', {
      method: 'POST',
      body:   JSON.stringify(clubData),
    });
  },

  // Update a club (admin)
  async update(id, clubData) {
    return apiFetch(`/clubs/${id}`, {
      method: 'PUT',
      body:   JSON.stringify(clubData),
    });
  },

  // Delete a club (admin)
  async delete(id) {
    return apiFetch(`/clubs/${id}`, { method: 'DELETE' });
  },
};

// ══════════════════════════════════════════════════════════
//  LOAD CLUBS FROM BACKEND (replaces static HTML cards)
// ══════════════════════════════════════════════════════════
async function loadClubsFromBackend() {
  try {
    const { clubs } = await ClubsAPI.getAll();
    renderClubCards(clubs);
  } catch (err) {
    console.error('Failed to load clubs from backend:', err.message);
    // Falls back to whatever static cards are already in the HTML
  }
}

function renderClubCards(clubs) {
  const grid = document.getElementById('clubs-grid');
  if (!grid || !clubs?.length) return;

  grid.innerHTML = clubs.map(club => `
    <div class="club-card" data-category="${club.category}" data-id="${club._id}">
      <div class="card-top" style="${club.gradientStyle ? `background:${club.gradientStyle}` : ''}">
        <span class="card-emoji">${club.emoji || '🎓'}</span>
        <span class="card-cat-badge">${capitalize(club.category)}</span>
      </div>
      <div class="card-body">
        <h3 class="card-title">${escapeHtml(club.name)}</h3>
        <p class="card-desc">${escapeHtml(club.description)}</p>
        <div class="card-meta">
          <div class="meta-item">
            <svg viewBox="0 0 16 16" fill="none" width="13" height="13">
              <path d="M8 1a5 5 0 110 10A5 5 0 018 1zM2 14a6 6 0 0112 0" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
            </svg>
            <span class="member-count" data-id="${club._id}">${club.memberCount} members</span>
          </div>
          <div class="meta-item">
            <svg viewBox="0 0 16 16" fill="none" width="13" height="13">
              <rect x="2" y="3" width="12" height="11" rx="1.5" stroke="currentColor" stroke-width="1.4"/>
              <path d="M5 1v4M11 1v4M2 7h12" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>
            </svg>
            <span>${escapeHtml(club.meetingSchedule || 'TBD')}</span>
          </div>
        </div>
        <div class="card-footer">
          <div class="progress-wrap">
            <div class="progress-bar">
              <div class="progress-fill" style="width:${club.capacityPercent || 0}%"></div>
            </div>
            <span class="progress-label ${club.isAlmostFull ? 'almost-full' : ''}">
              ${club.isAlmostFull ? `${club.capacityPercent}% — Almost Full!` : `${club.capacityPercent || 0}% capacity`}
            </span>
          </div>
          <button class="join-btn" data-id="${club._id}" data-name="${escapeHtml(club.name)}" onclick="handleJoinBackend(this)">
            <span>Join Club</span>
            <svg viewBox="0 0 16 16" fill="none" width="13" height="13">
              <path d="M3 8h10M9 4l4 4-4 4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
          </button>
          ${Auth.isAdmin() ? `
            <button class="btn-admin-delete" onclick="adminDeleteClub('${club._id}', this)">🗑 Delete Club</button>
          ` : ''}
        </div>
      </div>
    </div>
  `).join('');

  // Also update the results label
  const label = document.getElementById('results-label');
  if (label) label.textContent = `Showing ${clubs.length} club${clubs.length !== 1 ? 's' : ''}`;
}

// ══════════════════════════════════════════════════════════
//  JOIN / LEAVE (wired to backend)
// ══════════════════════════════════════════════════════════
async function handleJoinBackend(btn) {
  const id      = btn.dataset.id;
  const name    = btn.dataset.name;
  const isJoined = btn.classList.contains('joined');

  if (!Auth.isLoggedIn()) {
    // Not logged in — open auth modal
    openAuthModal('login');
    showToast('Login Required', 'Please log in to join a club.', '🔒');
    return;
  }

  try {
    if (isJoined) {
      await ClubsAPI.leave(id);
      btn.innerHTML = `<span>Join Club</span>
        <svg viewBox="0 0 16 16" fill="none" width="13" height="13">
          <path d="M3 8h10M9 4l4 4-4 4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>`;
      btn.classList.remove('joined');
      updateMemberCount(id, -1);
      showToast('Left Club', `You have left ${name}.`, '👋');
    } else {
      await ClubsAPI.join(id);
      btn.innerHTML = `<span>✓ Joined!</span>`;
      btn.classList.add('joined');
      updateMemberCount(id, +1);
      openRegisterModal(name);        // Opens the existing HTML modal for full form
      showToast('Joined Successfully!', `Welcome to ${name}!`, '🎉');
    }
  } catch (err) {
    showToast('Error', err.message, '❌');
  }
}

// ══════════════════════════════════════════════════════════
//  FORM SUBMIT — wires the existing HTML form to backend
// ══════════════════════════════════════════════════════════

// Override the existing submitForm from script.js
async function submitForm(e) {
  e.preventDefault();

  const name        = document.getElementById('f-name')?.value.trim();
  const studentId   = document.getElementById('f-id')?.value.trim();
  const email       = document.getElementById('f-email')?.value.trim();
  const phone       = document.getElementById('f-phone')?.value.trim();
  const clubName    = document.getElementById('f-club')?.value;
  const year        = document.getElementById('f-year')?.value;
  const reason      = document.getElementById('f-reason')?.value.trim();

  if (!name || !studentId || !email || !clubName || !year) {
    showToast('Validation Error', 'Please fill in all required fields.', '⚠️');
    return;
  }

  try {
    // If the user isn't logged in yet, register them automatically
    if (!Auth.isLoggedIn()) {
      const password = `${studentId}@UniClubs`;    // Temporary password based on student ID
      await AuthAPI.register(name, email, password, studentId, phone, year);
      showToast('Account Created', `Account created with password: ${password} — please change it.`, '🔑');
    }

    // Find the club ID by name
    const { clubs } = await ClubsAPI.getAll();
    const club = clubs.find(c => c.name === clubName);

    if (club) {
      await ClubsAPI.register(club._id, studentId, year, phone, reason);
    }

    closeModal();
    document.getElementById('register-form')?.reset();
    showToast('Registration Complete! 🎓', `${name} is now registered for ${clubName}.`, '✅');

    updateUIForAuthState();

  } catch (err) {
    showToast('Registration Failed', err.message, '❌');
  }
}

// ══════════════════════════════════════════════════════════
//  ADMIN: Delete club from the UI
// ══════════════════════════════════════════════════════════
async function adminDeleteClub(clubId, btn) {
  if (!confirm('Are you sure you want to delete this club? This cannot be undone.')) return;

  try {
    await ClubsAPI.delete(clubId);
    btn.closest('.club-card').remove();
    showToast('Club Deleted', 'The club has been removed.', '🗑️');
  } catch (err) {
    showToast('Error', err.message, '❌');
  }
}

// ══════════════════════════════════════════════════════════
//  AUTH MODAL (login / register panel)
// ══════════════════════════════════════════════════════════
function openAuthModal(tab = 'login') {
  // Create modal if it doesn't exist
  let authModal = document.getElementById('auth-modal');
  if (!authModal) {
    authModal = document.createElement('div');
    authModal.id        = 'auth-modal';
    authModal.className = 'modal open';
    authModal.style.maxWidth = '420px';
    document.body.appendChild(authModal);

    const backdrop = document.getElementById('modal-backdrop');
    if (backdrop) backdrop.classList.add('open');
  }

  authModal.innerHTML = `
    <div class="modal-header">
      <div>
        <h2 class="modal-title">${tab === 'login' ? 'Log In' : 'Create Account'}</h2>
        <p class="modal-sub">UniClubs Student Portal</p>
      </div>
      <button class="modal-close-btn" onclick="this.closest('#auth-modal').remove(); document.getElementById('modal-backdrop')?.classList.remove('open')">✕</button>
    </div>

    ${tab === 'login' ? `
      <div style="display:flex;flex-direction:column;gap:1rem">
        <div class="mf-group">
          <label>Email</label>
          <input type="email" id="auth-email" placeholder="you@university.ac.ug"/>
        </div>
        <div class="mf-group">
          <label>Password</label>
          <input type="password" id="auth-password" placeholder="••••••••"/>
        </div>
        <button class="btn-submit" onclick="handleLogin()">Log In →</button>
        <p style="text-align:center;font-size:.82rem;color:var(--gray-500)">
          Don't have an account? <a href="#" onclick="openAuthModal('register')" style="color:var(--primary);font-weight:600">Register</a>
        </p>
      </div>
    ` : `
      <div style="display:flex;flex-direction:column;gap:1rem">
        <div class="mf-group">
          <label>Full Name</label>
          <input type="text" id="auth-name" placeholder="e.g. Shanelle Kemuma"/>
        </div>
        <div class="mf-group">
          <label>Email</label>
          <input type="email" id="auth-email" placeholder="you@university.ac.ug"/>
        </div>
        <div class="mf-group">
          <label>Password</label>
          <input type="password" id="auth-password" placeholder="Min 6 characters"/>
        </div>
        <button class="btn-submit" onclick="handleRegister()">Create Account →</button>
        <p style="text-align:center;font-size:.82rem;color:var(--gray-500)">
          Already have an account? <a href="#" onclick="openAuthModal('login')" style="color:var(--primary);font-weight:600">Log In</a>
        </p>
      </div>
    `}
  `;

  authModal.classList.add('open');
  document.body.style.overflow = 'hidden';
}

async function handleLogin() {
  const email    = document.getElementById('auth-email')?.value.trim();
  const password = document.getElementById('auth-password')?.value;

  if (!email || !password) {
    showToast('Error', 'Please enter email and password.', '⚠️');
    return;
  }

  try {
    const data = await AuthAPI.login(email, password);
    document.getElementById('auth-modal')?.remove();
    document.getElementById('modal-backdrop')?.classList.remove('open');
    document.body.style.overflow = '';
    showToast('Logged In!', `Welcome back, ${data.user.name}!`, '👋');
    updateUIForAuthState();
  } catch (err) {
    showToast('Login Failed', err.message, '❌');
  }
}

async function handleRegister() {
  const name     = document.getElementById('auth-name')?.value.trim();
  const email    = document.getElementById('auth-email')?.value.trim();
  const password = document.getElementById('auth-password')?.value;

  if (!name || !email || !password) {
    showToast('Error', 'Please fill in all fields.', '⚠️');
    return;
  }

  try {
    const data = await AuthAPI.register(name, email, password);
    document.getElementById('auth-modal')?.remove();
    document.getElementById('modal-backdrop')?.classList.remove('open');
    document.body.style.overflow = '';
    showToast('Account Created!', `Welcome to UniClubs, ${data.user.name}!`, '🎉');
    updateUIForAuthState();
  } catch (err) {
    showToast('Registration Failed', err.message, '❌');
  }
}

// ══════════════════════════════════════════════════════════
//  UI STATE — show/hide elements based on login/admin status
// ══════════════════════════════════════════════════════════
function updateUIForAuthState() {
  const user      = Auth.getUser();
  const isAdmin   = Auth.isAdmin();
  const isLoggedIn = Auth.isLoggedIn();

  // Update nav Register button ↔ Logout button
  const btnNav = document.querySelector('.btn-nav');
  if (btnNav) {
    if (isLoggedIn) {
      btnNav.textContent = `${user?.name?.split(' ')[0] || 'Profile'} ↓`;
      btnNav.onclick     = () => Auth.logout();
      btnNav.title       = 'Click to log out';
    } else {
      btnNav.textContent = 'Register';
      btnNav.onclick     = () => openRegisterModal();
    }
  }

  // Show admin add-club button if admin
  const existingAdminBtn = document.getElementById('admin-add-club-btn');
  if (isAdmin && !existingAdminBtn) {
    const filterSection = document.querySelector('.filter-section .filter-inner');
    if (filterSection) {
      const btn = document.createElement('button');
      btn.id        = 'admin-add-club-btn';
      btn.className = 'btn-primary';
      btn.textContent = '+ Add Club';
      btn.onclick     = () => openAdminAddClubModal();
      btn.style.marginTop = '.5rem';
      filterSection.appendChild(btn);
    }
  } else if (!isAdmin && existingAdminBtn) {
    existingAdminBtn.remove();
  }

  // Re-render cards to show/hide delete buttons
  loadClubsFromBackend();
}

// ══════════════════════════════════════════════════════════
//  ADMIN: Add Club Modal
// ══════════════════════════════════════════════════════════
function openAdminAddClubModal() {
  let modal = document.getElementById('admin-club-modal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id        = 'admin-club-modal';
    modal.className = 'modal open';
    modal.style.maxWidth = '540px';
    document.body.appendChild(modal);
  }

  modal.innerHTML = `
    <div class="modal-header">
      <div>
        <h2 class="modal-title">Add New Club</h2>
        <p class="modal-sub">Admin — this club will appear for all students</p>
      </div>
      <button class="modal-close-btn" onclick="document.getElementById('admin-club-modal').remove()">✕</button>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:1rem">
      <div class="mf-group mf-full"><label>Club Name *</label><input id="ac-name" placeholder="e.g. Music Club"/></div>
      <div class="mf-group mf-full"><label>Description *</label><textarea id="ac-desc" rows="3" placeholder="What does this club do?"></textarea></div>
      <div class="mf-group">
        <label>Category *</label>
        <select id="ac-cat">
          <option value="">— choose —</option>
          <option value="technology">Technology</option>
          <option value="sports">Sports</option>
          <option value="arts">Arts</option>
          <option value="business">Business</option>
          <option value="environment">Environment</option>
          <option value="leadership">Leadership</option>
          <option value="media">Media</option>
        </select>
      </div>
      <div class="mf-group"><label>Emoji</label><input id="ac-emoji" placeholder="🎸" maxlength="4"/></div>
      <div class="mf-group"><label>Meeting Schedule</label><input id="ac-schedule" placeholder="e.g. Every Friday"/></div>
      <div class="mf-group"><label>Capacity</label><input id="ac-capacity" type="number" placeholder="300"/></div>
      <div class="mf-group mf-full"><label>Gradient CSS (optional)</label><input id="ac-gradient" placeholder="linear-gradient(135deg,#6C63FF,#4ECDC4)"/></div>
      <button class="btn-submit" style="grid-column:1/-1" onclick="adminCreateClub()">Create Club →</button>
    </div>
  `;

  modal.classList.add('open');
  document.getElementById('modal-backdrop')?.classList.add('open');
  document.body.style.overflow = 'hidden';
}

async function adminCreateClub() {
  const name            = document.getElementById('ac-name')?.value.trim();
  const description     = document.getElementById('ac-desc')?.value.trim();
  const category        = document.getElementById('ac-cat')?.value;
  const emoji           = document.getElementById('ac-emoji')?.value.trim();
  const meetingSchedule = document.getElementById('ac-schedule')?.value.trim();
  const capacity        = parseInt(document.getElementById('ac-capacity')?.value) || 300;
  const gradientStyle   = document.getElementById('ac-gradient')?.value.trim();

  if (!name || !description || !category) {
    showToast('Error', 'Name, description, and category are required.', '⚠️');
    return;
  }

  try {
    await ClubsAPI.create({ name, description, category, emoji, meetingSchedule, capacity, gradientStyle });
    document.getElementById('admin-club-modal')?.remove();
    document.getElementById('modal-backdrop')?.classList.remove('open');
    document.body.style.overflow = '';
    showToast('Club Created!', `"${name}" has been added.`, '✅');
    loadClubsFromBackend();
  } catch (err) {
    showToast('Error', err.message, '❌');
  }
}

// ══════════════════════════════════════════════════════════
//  UTILS
// ══════════════════════════════════════════════════════════
function capitalize(str) {
  return str ? str.charAt(0).toUpperCase() + str.slice(1) : '';
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

// ══════════════════════════════════════════════════════════
//  INIT — runs on page load
// ══════════════════════════════════════════════════════════
document.addEventListener('DOMContentLoaded', () => {
  loadClubsFromBackend();   // Fetch clubs from API
  updateUIForAuthState();   // Sync nav buttons to login state
});