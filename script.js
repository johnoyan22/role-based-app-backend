// GLOBAL VARIABLES & CONFIGURATION
const API_BASE = 'http://localhost:3000';
let currentUser = null;
let editingEmployeeId = null;
let editingAccountId = null;

// In-memory data (departments/employees/requests stay local)
window.db = {
    departments: [
        { id: 1, name: 'Engineering', description: 'Software team' },
        { id: 2, name: 'HR', description: 'Human Resources' }
    ],
    employees: [],
    requests: []
};

// AUTH HELPER - Step 2 from PDF
function getAuthHeader() {
    const token = sessionStorage.getItem('authToken');
    return token ? { Authorization: `Bearer ${token}` } : {};
}

// ROUTING FUNCTIONS
function navigateTo(hash) {
    window.location.hash = hash;
}

function handleRouting() {
    const hash = window.location.hash || '#/';
    const route = hash.substring(2);

    document.querySelectorAll('.page').forEach(page => {
        page.classList.remove('active');
    });

    const protectedRoutes = ['profile', 'employees', 'departments', 'accounts', 'requests'];
    const adminRoutes = ['employees', 'departments', 'accounts'];

    if (protectedRoutes.includes(route) && !currentUser) {
        navigateTo('#/login');
        return;
    }

    if (adminRoutes.includes(route) && currentUser && currentUser.role !== 'admin') {
        navigateTo('#/');
        showToast('Access denied. Admin privileges required.', 'danger');
        return;
    }

    let pageId = route ? `${route}-page` : 'home-page';
    const page = document.getElementById(pageId);

    if (page) {
        page.classList.add('active');
        switch (route) {
            case 'profile':
                renderProfile();
                break;
            case 'employees':
                renderEmployeesList();
                break;
            case 'departments':
                renderDepartmentsList();
                break;
            case 'accounts':
                loadAdminDashboard();
                break;
            case 'requests':
                renderRequestsList();
                break;
        }
    } else {
        document.getElementById('home-page').classList.add('active');
    }
}

// AUTHENTICATION FUNCTIONS
function setAuthState(isAuth, user = null) {
    currentUser = user;
    const body = document.body;

    if (isAuth && user) {
        body.classList.remove('not-authenticated');
        body.classList.add('authenticated');

        const usernameDisplay = document.getElementById('username-display');
        if (usernameDisplay) {
            usernameDisplay.textContent = user.username;
        }

        if (user.role === 'admin') {
            body.classList.add('is-admin');
        } else {
            body.classList.remove('is-admin');
        }
    } else {
        body.classList.remove('authenticated');
        body.classList.add('not-authenticated');
        body.classList.remove('is-admin');
    }
}


// REGISTRATION - calls POST /api/register
document.getElementById('register-form').addEventListener('submit', async function (e) {
    e.preventDefault();

    const firstName = document.getElementById('reg-firstname').value.trim();
    const lastName = document.getElementById('reg-lastname').value.trim();
    const username = firstName + '_' + lastName;
    const password = document.getElementById('reg-password').value;

    if (password.length < 6) {
        showToast('Password must be at least 6 characters!', 'danger');
        return;
    }

    try {
        const response = await fetch(`${API_BASE}/api/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });

        const data = await response.json();

        if (response.ok) {
            sessionStorage.setItem('pending_username', username);
            showToast('Account created! Please verify your email.', 'success');
            navigateTo('#/verify-email');
            document.getElementById('register-form').reset();
        } else {
            showToast('Registration failed: ' + data.error, 'danger');
        }
    } catch (err) {
        showToast('Network error', 'danger');
    }
});


// EMAIL VERIFICATION (simulated - kept for UI)
function showVerifyEmailPage() {
    const display = document.getElementById('verify-email-display');
    if (display) {
        display.textContent = sessionStorage.getItem('pending_username') || 'your account';
    }
}

document.getElementById('simulate-verify-btn').addEventListener('click', function () {
    showToast('Account verified! You can now log in.', 'success');
    navigateTo('#/login');
    setTimeout(() => {
        const alert = document.getElementById('login-success-alert');
        if (alert) alert.classList.remove('d-none');
    }, 100);
});


// LOGIN - calls POST /api/login (PDF Step 1)
document.getElementById('login-form').addEventListener('submit', async function (e) {
    e.preventDefault();

    const username = document.getElementById('login-email').value.trim();
    const password = document.getElementById('login-password').value;

    try {
        const response = await fetch(`${API_BASE}/api/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });

        const data = await response.json();

        if (response.ok) {
            // Save token in sessionStorage (PDF Step 1)
            sessionStorage.setItem('authToken', data.token);
            setAuthState(true, data.user);
            showToast('Login successful!', 'success');
            navigateTo('#/profile');
            document.getElementById('login-form').reset();
        } else {
            showToast('Login failed: ' + data.error, 'danger');
        }
    } catch (err) {
        showToast('Network error', 'danger');
    }
});


// LOGOUT - clears sessionStorage
document.getElementById('logout-btn').addEventListener('click', function (e) {
    e.preventDefault();
    sessionStorage.removeItem('authToken');
    setAuthState(false);
    showToast('Logged out successfully!', 'success');
    navigateTo('#/');
});


// PROFILE PAGE - calls GET /api/profile
function renderProfile() {
    const container = document.getElementById('profile-content');
    if (!currentUser) return;

    container.innerHTML = `
        <div class="mb-3">
            <strong>Username:</strong> ${currentUser.username}
        </div>
        <div class="mb-3">
            <strong>Role:</strong>
            <span class="badge bg-${currentUser.role === 'admin' ? 'danger' : 'primary'}">
                ${currentUser.role}
            </span>
        </div>
        <button class="btn btn-primary" onclick="alert('Edit profile coming soon!')">Edit Profile</button>
    `;
}


// ADMIN DASHBOARD - calls GET /api/admin/dashboard (PDF Step 2)
async function loadAdminDashboard() {
    const container = document.getElementById('accounts-list');
    if (!container) return;

    try {
        const res = await fetch(`${API_BASE}/api/admin/dashboard`, {
            headers: getAuthHeader()
        });

        if (res.ok) {
            const data = await res.json();
            container.innerHTML = `
                <div class="alert alert-success">
                    <strong>${data.message}</strong><br>
                    <small>${data.data}</small>
                </div>
                <p class="text-muted mt-3">
                    You are logged in as <strong>${currentUser.username}</strong>
                    with role <span class="badge bg-danger">${currentUser.role}</span>.
                </p>
            `;
        } else {
            const err = await res.json();
            container.innerHTML = `<div class="alert alert-danger">Access denied: ${err.error}</div>`;
        }
    } catch (err) {
        container.innerHTML = `<div class="alert alert-warning">Network error</div>`;
    }
}


// EMPLOYEES PAGE
function renderEmployeesList() {
    const container = document.getElementById('employees-list');
    const employees = window.db.employees;

    if (employees.length === 0) {
        container.innerHTML = `<div class="alert alert-info">No employees yet.</div>`;
        return;
    }

    let html = `
        <table class="table table-striped">
            <thead>
                <tr>
                    <th>ID</th>
                    <th>Name</th>
                    <th>Position</th>
                    <th>Dept</th>
                    <th class="table-actions">Actions</th>
                </tr>
            </thead>
            <tbody>
    `;

    employees.forEach(emp => {
        const dept = window.db.departments.find(d => d.id === emp.departmentId);
        html += `
            <tr>
                <td>${emp.employeeId}</td>
                <td>${emp.name}</td>
                <td>${emp.position}</td>
                <td>${dept ? dept.name : 'N/A'}</td>
                <td class="table-actions">
                    <button class="btn btn-sm btn-primary" onclick="editEmployee(${emp.id})">Edit</button>
                    <button class="btn btn-sm btn-danger" onclick="deleteEmployee(${emp.id})">Delete</button>
                </td>
            </tr>
        `;
    });

    html += `</tbody></table>`;
    container.innerHTML = html;
}

function populateDepartmentDropdown() {
    const select = document.getElementById('emp-department');
    select.innerHTML = '<option value="">Select Department</option>';
    window.db.departments.forEach(dept => {
        const option = document.createElement('option');
        option.value = dept.id;
        option.textContent = dept.name;
        select.appendChild(option);
    });
}

document.getElementById('add-employee-btn').addEventListener('click', function () {
    editingEmployeeId = null;
    document.getElementById('employee-form').reset();
    document.getElementById('employee-form-container').classList.remove('d-none');
    populateDepartmentDropdown();
});

document.getElementById('cancel-employee-btn').addEventListener('click', function () {
    document.getElementById('employee-form-container').classList.add('d-none');
    editingEmployeeId = null;
});

document.getElementById('employee-form').addEventListener('submit', function (e) {
    e.preventDefault();

    const empId = document.getElementById('emp-id').value.trim();
    const name = document.getElementById('emp-email').value.trim();
    const position = document.getElementById('emp-position').value.trim();
    const departmentId = parseInt(document.getElementById('emp-department').value);
    const hireDate = document.getElementById('emp-hiredate').value;

    if (editingEmployeeId) {
        const employee = window.db.employees.find(e => e.id === editingEmployeeId);
        if (employee) {
            employee.employeeId = empId;
            employee.name = name;
            employee.position = position;
            employee.departmentId = departmentId;
            employee.hireDate = hireDate;
            showToast('Employee updated!', 'success');
        }
    } else {
        const newEmployee = {
            id: window.db.employees.length + 1,
            employeeId: empId,
            name,
            position,
            departmentId,
            hireDate
        };
        window.db.employees.push(newEmployee);
        showToast('Employee added!', 'success');
    }

    renderEmployeesList();
    document.getElementById('employee-form-container').classList.add('d-none');
    editingEmployeeId = null;
    document.getElementById('employee-form').reset();
});

window.editEmployee = function (id) {
    editingEmployeeId = id;
    const employee = window.db.employees.find(e => e.id === id);
    if (!employee) return;

    document.getElementById('emp-id').value = employee.employeeId;
    document.getElementById('emp-email').value = employee.name;
    document.getElementById('emp-position').value = employee.position;
    document.getElementById('emp-hiredate').value = employee.hireDate;

    populateDepartmentDropdown();
    document.getElementById('emp-department').value = employee.departmentId;
    document.getElementById('employee-form-container').classList.remove('d-none');
};

window.deleteEmployee = function (id) {
    if (confirm('Are you sure you want to delete this employee?')) {
        window.db.employees = window.db.employees.filter(e => e.id !== id);
        renderEmployeesList();
        showToast('Employee deleted!', 'success');
    }
};


// DEPARTMENTS PAGE
function renderDepartmentsList() {
    const container = document.getElementById('departments-list');
    const departments = window.db.departments;

    if (departments.length === 0) {
        container.innerHTML = `<div class="alert alert-info">No departments.</div>`;
        return;
    }

    let html = `
        <table class="table table-striped">
            <thead>
                <tr>
                    <th>Name</th>
                    <th>Description</th>
                    <th class="table-actions">Actions</th>
                </tr>
            </thead>
            <tbody>
    `;

    departments.forEach(dept => {
        html += `
            <tr>
                <td>${dept.name}</td>
                <td>${dept.description}</td>
                <td class="table-actions">
                    <button class="btn btn-sm btn-primary" onclick="alert('Edit: ${dept.name}')">Edit</button>
                    <button class="btn btn-sm btn-danger" onclick="alert('Delete: ${dept.name}')">Delete</button>
                </td>
            </tr>
        `;
    });

    html += `</tbody></table>`;
    container.innerHTML = html;
}

document.getElementById('add-department-btn').addEventListener('click', function () {
    alert('Add Department - Not fully implemented in this prototype');
});


// ACCOUNTS PAGE - register via API
document.getElementById('add-account-btn').addEventListener('click', function () {
    editingAccountId = null;
    document.getElementById('account-form').reset();
    document.getElementById('account-form-container').classList.remove('d-none');
});

document.getElementById('cancel-account-btn').addEventListener('click', function () {
    document.getElementById('account-form-container').classList.add('d-none');
    editingAccountId = null;
});

document.getElementById('account-form').addEventListener('submit', async function (e) {
    e.preventDefault();

    const firstName = document.getElementById('acc-firstname').value.trim();
    const lastName = document.getElementById('acc-lastname').value.trim();
    const username = firstName + '_' + lastName;
    const password = document.getElementById('acc-password').value;
    const role = document.getElementById('acc-role').value.toLowerCase();

    if (password.length < 6) {
        showToast('Password must be at least 6 characters!', 'danger');
        return;
    }

    try {
        const response = await fetch(`${API_BASE}/api/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password, role })
        });

        const data = await response.json();

        if (response.ok) {
            showToast(`Account "${username}" created with role "${role}"!`, 'success');
            document.getElementById('account-form-container').classList.add('d-none');
            document.getElementById('account-form').reset();
        } else {
            showToast('Error: ' + data.error, 'danger');
        }
    } catch (err) {
        showToast('Network error', 'danger');
    }
});

// REQUESTS PAGE
function renderRequestsList() {
    const container = document.getElementById('requests-list');
    if (!currentUser) return;

    const userRequests = window.db.requests.filter(req => req.username === currentUser.username);

    if (userRequests.length === 0) {
        container.innerHTML = `
            <div class="alert alert-info">
                You have no requests yet.
                <button class="btn btn-sm btn-primary ms-2"
                    data-bs-toggle="modal" data-bs-target="#requestModal">Create One</button>
            </div>
        `;
        return;
    }

    let html = `
        <table class="table table-striped">
            <thead>
                <tr>
                    <th>Date</th>
                    <th>Type</th>
                    <th>Items</th>
                    <th>Status</th>
                </tr>
            </thead>
            <tbody>
    `;

    userRequests.forEach(req => {
        const itemsList = req.items.map(item => `${item.name} (${item.qty})`).join(', ');
        const statusClass = req.status === 'Approved' ? 'success' :
                            req.status === 'Rejected' ? 'danger' : 'warning';
        html += `
            <tr>
                <td>${req.date}</td>
                <td>${req.type}</td>
                <td>${itemsList}</td>
                <td><span class="badge bg-${statusClass}">${req.status}</span></td>
            </tr>
        `;
    });

    html += `</tbody></table>`;
    container.innerHTML = html;
}

document.getElementById('new-request-btn').addEventListener('click', function () {
    const modal = new bootstrap.Modal(document.getElementById('requestModal'));
    modal.show();
    document.getElementById('request-form').reset();
    const itemsContainer = document.getElementById('request-items');
    itemsContainer.innerHTML = `
        <div class="input-group mb-2">
            <input type="text" class="form-control item-name" placeholder="Item name" required>
            <input type="number" class="form-control item-qty" placeholder="Qty" value="1" min="1" required>
            <button type="button" class="btn btn-danger remove-item" disabled>x</button>
        </div>
    `;
});

document.getElementById('add-item-btn').addEventListener('click', function () {
    const container = document.getElementById('request-items');
    const newItem = document.createElement('div');
    newItem.className = 'input-group mb-2';
    newItem.innerHTML = `
        <input type="text" class="form-control item-name" placeholder="Item name" required>
        <input type="number" class="form-control item-qty" placeholder="Qty" value="1" min="1" required>
        <button type="button" class="btn btn-danger remove-item">x</button>
    `;
    container.appendChild(newItem);
    newItem.querySelector('.remove-item').addEventListener('click', function () {
        newItem.remove();
    });
});

document.getElementById('request-form').addEventListener('submit', function (e) {
    e.preventDefault();

    const type = document.getElementById('req-type').value;
    const itemInputs = document.querySelectorAll('#request-items .input-group');
    const items = [];

    itemInputs.forEach(input => {
        const name = input.querySelector('.item-name').value.trim();
        const qty = parseInt(input.querySelector('.item-qty').value);
        if (name && qty > 0) items.push({ name, qty });
    });

    if (items.length === 0) {
        showToast('Please add at least one item!', 'danger');
        return;
    }

    const newRequest = {
        id: window.db.requests.length + 1,
        type,
        items,
        status: 'Pending',
        date: new Date().toISOString().split('T')[0],
        username: currentUser.username
    };

    window.db.requests.push(newRequest);
    showToast('Request submitted!', 'success');

    const modal = bootstrap.Modal.getInstance(document.getElementById('requestModal'));
    modal.hide();
    renderRequestsList();
});

// TOAST NOTIFICATIONS
function showToast(message, type = 'info') {
    let container = document.querySelector('.toast-container');
    if (!container) {
        container = document.createElement('div');
        container.className = 'toast-container';
        document.body.appendChild(container);
    }

    const toast = document.createElement('div');
    toast.className = `alert alert-${type} alert-dismissible fade show`;
    toast.role = 'alert';
    toast.innerHTML = `
        ${message}
        <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
    `;

    container.appendChild(toast);
    setTimeout(() => { toast.remove(); }, 3000);
}

// INITIALIZATION - Step 3 from PDF
// On page load, check if sessionStorage.authToken exists
// Decode token (or call /api/profile) to get user role
function init() {
    const token = sessionStorage.getItem('authToken');

    if (token) {
        // Call /api/profile to restore session and get role
        fetch(`${API_BASE}/api/profile`, {
            headers: getAuthHeader()
        })
        .then(res => res.json())
        .then(data => {
            if (data.user) {
                setAuthState(true, data.user);
            } else {
                sessionStorage.removeItem('authToken');
                setAuthState(false);
            }
        })
        .catch(() => {
            sessionStorage.removeItem('authToken');
            setAuthState(false);
        })
        .finally(() => {
            if (!window.location.hash) window.location.hash = '#/';
            handleRouting();
            window.addEventListener('hashchange', handleRouting);
        });
    } else {
        setAuthState(false);
        if (!window.location.hash) window.location.hash = '#/';
        handleRouting();
        window.addEventListener('hashchange', handleRouting);
    }

    if (window.location.hash === '#/verify-email') {
        showVerifyEmailPage();
    }
}

// Start the app when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}