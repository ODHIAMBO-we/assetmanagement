const express = require('express');
const cors = require('cors');
const { Pool } = require('pg');

const app = express();

app.use(cors());
app.use(express.json());

// Database Connection
const pool = new Pool({
    user: 'postgres',
    host: 'localhost',
    database: 'assetdb',
    password: 'Stanley',
    port: 5432
});

// ---------------------------
// 1. LOGIN ROUTE
// ---------------------------
app.post('/login', async (req, res) => {
    try {
        const { username, password } = req.body;
        console.log("Login attempt -> Username: '" + username + "' | Password: '" + password + "'");

        const userResult = await pool.query(
            'SELECT id, username, role FROM users WHERE username = $1 AND password = $2',
            [username, password]
        );

        if (userResult.rows.length === 0) {
            return res.status(401).json({ error: "Invalid username or password" });
        }

        res.json(userResult.rows[0]);
    } catch (err) {
        console.error(err.message);
        res.status(500).json({ error: "Server Error" });
    }
});

// ---------------------------
// 2. GET ASSETS (Smart Route)
// ---------------------------
app.get('/assets', async (req, res) => {
    try {
        const { userId } = req.query;
        
        let query = `
            SELECT assets.*, users.username as assigned_to 
            FROM assets 
            LEFT JOIN users ON assets.user_id = users.id
            ORDER BY assets.id ASC
        `;
        let params = [];

        if (userId) {
            query = `
                SELECT assets.*, users.username as assigned_to 
                FROM assets 
                LEFT JOIN users ON assets.user_id = users.id
                WHERE assets.user_id = $1
                ORDER BY assets.id ASC
            `;
            params = [userId];
        }

        const result = await pool.query(query, params);
        res.json(result.rows);
    } catch (err) {
        console.error(err.message);
        res.status(500).json({ error: "Server Error" });
    }
});

// ---------------------------
// 3. GET STAFF USERS (Dropdown)
// ---------------------------
app.get('/users', async (req, res) => {
    try {
        const result = await pool.query("SELECT id, username FROM users WHERE role = 'User'");
        res.json(result.rows);
    } catch (err) {
        console.error(err.message);
        res.status(500).json({ error: "Server Error" });
    }
});

// ---------------------------
// 4. ADD NEW ASSET (POST)
// ---------------------------
app.post('/assets', async (req, res) => {
    try {
        // NEW: We added 'condition' to the incoming data request
        const { asset_name, category, status, condition } = req.body; 
        
        // NEW: We updated the SQL query to insert the condition
        const newAsset = await pool.query(
            "INSERT INTO assets (asset_name, category, status, condition) VALUES ($1, $2, $3, $4) RETURNING *",
            [asset_name, category, status, condition]
        );
        res.json(newAsset.rows[0]);
    } catch (err) {
        console.error(err.message);
        res.status(500).json({ error: "Server Error" });
    }
});

// ---------------------------
// 5. ASSIGN/REVOKE ASSETS (PUT)
// ---------------------------
app.put('/assets/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { status, user_id } = req.body;
        
        const updateAsset = await pool.query(
            "UPDATE assets SET status = $1, user_id = $2 WHERE id = $3 RETURNING *",
            [status, user_id, id]
        );
        const actionText = status === 'Assigned' ? 'Assigned to staff' : 'Revoked and returned to Admin';
        await pool.query(
            "INSERT INTO asset_history (asset_id, user_id, action) VALUES ($1, $2, $3)",
            [id, user_id, actionText]
        );

        res.json(updateAsset.rows[0]);
    } catch (err) {
        console.error(err.message);
        res.status(500).json({ error: "Server Error" });
    }
});
// ---------------------------
// 6. ADD NEW STAFF (POST)
// ---------------------------
app.post('/users', async (req, res) => {
    try {
        const { username, password } = req.body;
        
        // This inserts the user and automatically assigns them the 'User' role
        const newUser = await pool.query(
            "INSERT INTO users (username, password, role) VALUES ($1, $2, 'User') RETURNING id, username, role",
            [username, password]
        );
        
        res.json(newUser.rows[0]);
    } catch (err) {
        console.error(err.message);
        res.status(500).json({ error: "Server Error - Username might already exist" });
    }
});
// ---------------------------
// 7. UPDATE CONDITION (PUT)
// ---------------------------
app.put('/assets/:id/condition', async (req, res) => {
    try {
        const { id } = req.params;
        const { condition } = req.body;
        
        const updateCondition = await pool.query(
            "UPDATE assets SET condition = $1 WHERE id = $2 RETURNING *",
            [condition, id]
        );
        
        res.json(updateCondition.rows[0]);
    } catch (err) {
        console.error(err.message);
        res.status(500).json({ error: "Server Error" });
    }
});
// ---------------------------
// 8. GET ASSET HISTORY
// ---------------------------
app.get('/assets/:id/history', async (req, res) => {
    try {
        const { id } = req.params;
        
        // We use 'h' for asset_history and 'u' for users to prevent dot-notation typos
        const history = await pool.query(`
            SELECT h.action, h.date, u.username
            FROM asset_history h
            LEFT JOIN users u ON h.user_id = u.id
            WHERE h.asset_id = $1
            ORDER BY h.date DESC
        `, [id]);
        
        res.json(history.rows);
    } catch (err) {
        console.error(err.message);
        res.status(500).json({ error: "Server Error" });
    }
});

// ---------------------------
// START THE SERVER
// ---------------------------
app.listen(5000, () => {
    console.log("Server has started on port 5000");
});