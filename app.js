const API_URL = 'http://localhost:5000/assets';
let staffUsers = []; 

// --- SECURITY & PERMISSIONS ---
const currentUser = JSON.parse(localStorage.getItem('currentUser'));

if (!currentUser) window.location.href = 'login.html';

document.getElementById('welcomeMessage').innerText = `Welcome, ${currentUser.username} (${currentUser.role})`;

if (currentUser.role === 'User') {
    document.getElementById('assetForm').style.display = 'none';
    if (document.getElementById('staffForm')) document.getElementById('staffForm').style.display = 'none'; 
    document.getElementById('actionHeader').style.display = 'none'; 
} else {
    if (document.getElementById('staffForm')) document.getElementById('staffForm').style.display = 'flex';
}

document.getElementById('logoutBtn').addEventListener('click', () => {
    localStorage.removeItem('currentUser');
    window.location.href = 'login.html';
});
// ------------------------------

// --- FETCH & DISPLAY ASSETS ---
async function fetchAssets() {
    try {
        const url = currentUser.role === 'User' ? `${API_URL}?userId=${currentUser.id}` : API_URL;
        const response = await fetch(url);
        const assets = await response.json();
        
        if (currentUser.role === 'Admin') {
            const userRes = await fetch('http://localhost:5000/users');
            staffUsers = await userRes.json();
        }

        const tableBody = document.getElementById('assetTableBody');
        tableBody.innerHTML = ''; 
        
        assets.forEach(asset => {
            const row = document.createElement('tr');
            
            let assignedToName = asset.assigned_to ? asset.assigned_to : '<span style="color: #94a3b8;">Unassigned</span>';
            
            let actionHTML = '';
            if (currentUser.role === 'Admin') {
                // 1. Assign/Revoke Logic
                if (asset.status === 'Assigned') {
                    actionHTML = `<button onclick="revokeAsset(${asset.id})" style="background-color: #f59e0b; padding: 6px 12px; font-size: 13px; margin: 0;">Revoke</button>`;
                } else {
                    let options = staffUsers.map(u => `<option value="${u.id}">${u.username}</option>`).join('');
                    actionHTML = `
                        <div style="display: flex; gap: 5px;">
                            <select id="assign_select_${asset.id}" style="min-width: 120px; padding: 4px; font-size: 13px; border-radius: 4px; border: 1px solid #ccc;">
                                <option value="">Select Staff...</option>
                                ${options}
                            </select>
                            <button onclick="assignAsset(${asset.id})" style="background-color: #10b981; padding: 6px 12px; font-size: 13px; margin: 0;">Assign</button>
                        </div>
                    `;
                }

                // 2. NEW: Edit Condition Logic
                let currentCond = asset.condition || 'New';
                actionHTML += `
                    <div style="display: flex; gap: 5px; margin-top: 8px; border-top: 1px solid #e2e8f0; padding-top: 8px;">
                        <select id="cond_select_${asset.id}" style="padding: 4px; font-size: 13px; border-radius: 4px; border: 1px solid #ccc;">
                            <option value="New" ${currentCond === 'New' ? 'selected' : ''}>🌟 Brand New</option>
                            <option value="Good" ${currentCond === 'Good' ? 'selected' : ''}>👍 Good</option>
                            <option value="Fair" ${currentCond === 'Fair' ? 'selected' : ''}>⚠️ Fair</option>
                            <option value="Broken" ${currentCond === 'Broken' ? 'selected' : ''}>❌ Broken</option>
                        </select>
                        <button onclick="updateCondition(${asset.id})" style="background-color: #3b82f6; padding: 6px 12px; font-size: 13px; margin: 0;">Update</button>
                    </div>
                `;
            }

            // Format the Condition with Emojis for the Table Column
            let conditionDisplay = asset.condition || 'New';
            if (conditionDisplay === 'New') conditionDisplay = '🌟 Brand New';
            if (conditionDisplay === 'Good') conditionDisplay = '👍 Good';
            if (conditionDisplay === 'Fair') conditionDisplay = '⚠️ Fair';
            if (conditionDisplay === 'Broken') conditionDisplay = '❌ Broken';

         row.innerHTML = `
                <td>${asset.asset_name}</td>
                <td>${asset.category}</td>
                <td><strong>${conditionDisplay}</strong></td>
                <td><span style="background-color: ${asset.status === 'Assigned' ? '#dcfce7' : '#f1f5f9'}; color: ${asset.status === 'Assigned' ? '#166534' : '#475569'}; padding: 4px 8px; border-radius: 4px; font-size: 12px; font-weight: 600;">${asset.status}</span></td>
                <td>${assignedToName}</td>
                <td>
                    <div style="display: flex; gap: 5px; align-items: center;">
                        ${currentUser.role === 'Admin' ? actionHTML : ''}
                        <button onclick="viewHistory(${asset.id}, '${asset.asset_name}')" style="background-color: #64748b; padding: 6px 12px; font-size: 13px; margin: 0;">📜 History</button>
                    </div>
                </td>
            `;
            tableBody.appendChild(row);
        });
    } catch (error) {
        console.error("Error fetching assets:", error);
    }
}

// --- BUTTON ACTIONS ---
window.assignAsset = async function(assetId) {
    const selectBox = document.getElementById(`assign_select_${assetId}`);
    const userId = selectBox.value;
    if (!userId) { alert("Please select a staff member!"); return; }

    try {
        await fetch(`${API_URL}/${assetId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: 'Assigned', user_id: userId })
        });
        fetchAssets(); 
    } catch (error) { console.error("Error assigning asset:", error); }
};

window.revokeAsset = async function(assetId) {
    try {
        await fetch(`${API_URL}/${assetId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status: 'Unassigned', user_id: null }) 
        });
        fetchAssets(); 
    } catch (error) { console.error("Error revoking asset:", error); }
};

// NEW: Update Condition Action
window.updateCondition = async function(assetId) {
    const selectBox = document.getElementById(`cond_select_${assetId}`);
    const newCondition = selectBox.value;

    try {
        await fetch(`${API_URL}/${assetId}/condition`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ condition: newCondition })
        });
        fetchAssets(); // Refresh table instantly
    } catch (error) { console.error("Error updating condition:", error); }
};
// NEW: Fetch and Display Asset History
window.viewHistory = async function(assetId, assetName) {
    try {
        const response = await fetch(`${API_URL}/${assetId}/history`);
        const historyData = await response.json();
        
        const list = document.getElementById('historyList');
        document.getElementById('modalTitle').innerText = `📜 History: ${assetName}`;
        list.innerHTML = ''; // Clear old data

        if (historyData.length === 0) {
            list.innerHTML = '<li style="color: #64748b; padding: 10px 0;">No history recorded yet. Assign this asset to someone to start tracking!</li>';
        } else {
            historyData.forEach(item => {
                // Format the timestamp to be readable
                const dateObj = new Date(item.date);
                const readableDate = dateObj.toLocaleDateString() + ' at ' + dateObj.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
                
                const userText = item.username ? `(User: <strong>${item.username}</strong>)` : '';
                
                list.innerHTML += `
                    <li style="padding: 10px 0; border-bottom: 1px solid #f1f5f9; font-size: 14px;">
                        <span style="color: #94a3b8; font-size: 12px; display: block; margin-bottom: 3px;">📅 ${readableDate}</span>
                        <span style="color: #334155;">${item.action} ${userText}</span>
                    </li>
                `;
            });
        }
        
        // Pop open the modal
        document.getElementById('historyModal').showModal();
        
    } catch (error) {
        console.error("Error fetching history:", error);
    }
};
// --- ADMIN FORMS ---
if (currentUser.role === 'Admin') {
    // 1. Submit New Asset
    if (document.getElementById('assetForm')) {
        document.getElementById('assetForm').addEventListener('submit', async (e) => {
            e.preventDefault(); 
            const newAsset = {
                asset_name: document.getElementById('asset_name').value,
                category: document.getElementById('category').value,
                condition: document.getElementById('condition') ? document.getElementById('condition').value : 'New',
                status: 'Unassigned' 
            };
            try {
                await fetch(API_URL, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(newAsset)
                });
                document.getElementById('asset_name').value = '';
                document.getElementById('category').value = '';
                if (document.getElementById('condition')) document.getElementById('condition').value = 'New';
                fetchAssets(); 
            } catch (error) { console.error("Error saving asset:", error); }
        });
    }

    // 2. Submit New Staff Member
    if (document.getElementById('staffForm')) {
        document.getElementById('staffForm').addEventListener('submit', async (e) => {
            e.preventDefault();
            const newUser = {
                username: document.getElementById('staff_username').value,
                password: document.getElementById('staff_password').value
            };
            try {
                const response = await fetch('http://localhost:5000/users', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(newUser)
                });
                if (response.ok) {
                    document.getElementById('staff_username').value = '';
                    document.getElementById('staff_password').value = '';
                    alert("New staff member successfully created!");
                    fetchAssets();
                } else {
                    alert("Error: That username might already exist in the database.");
                }
            } catch (error) { console.error("Error creating user:", error); }
        });
    }
}

fetchAssets();