// app.js
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET;

if (!JWT_SECRET) {
    console.error("FATAL ERROR: JWT_SECRET is not defined. Set it in your .env file.");
    process.exit(1);
}

// --- Middleware ---
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// --- Database Connection Pool ---
let pool;

async function connectToDB() {
    try {
        pool = mysql.createPool({
            host: process.env.DB_HOST || 'localhost',
            user: process.env.DB_USER || 'root', // Common default, change if needed
            password: process.env.DB_PASSWORD || '', // Common default for local XAMPP/WAMP, change if needed
            database: process.env.DB_NAME || 'vehicle_production_db',
            waitForConnections: true,
            connectionLimit: 10,
            queueLimit: 0,
        });
        await pool.query('SELECT 1');
        console.log('Successfully connected to MySQL database.');
    } catch (error) {
        console.error('Error connecting to MySQL database:', error);
        process.exit(1);
    }
}

// --- JWT Authentication Middleware ---
function authenticateToken(req, res, next) {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (token == null) {
        return res.status(401).json({ message: 'Access denied. No token provided.' });
    }

    jwt.verify(token, JWT_SECRET, (err, decodedPayload) => {
        if (err) {
            console.error('JWT verification error:', err.message);
            return res.status(403).json({ message: 'Invalid or expired token.' });
        }
        if (!decodedPayload || !decodedPayload.user) {
            console.error('JWT payload error: User data missing in token.');
            return res.status(403).json({ message: 'Invalid token payload.' });
        }
        req.user = decodedPayload.user;
        next();
    });
}

// --- Routes ---

app.get('/', (req, res) => {
    res.send('Vehicle Production Backend is running!');
});

// --- Authentication Routes ---
app.post('/api/auth/register', async (req, res) => {
    const { email, password, name } = req.body;
    if (!email || !password || !name) {
        return res.status(400).json({ message: 'Email, password, and name are required.' });
    }
    if (password.length < 6) {
        return res.status(400).json({ message: 'Password must be at least 6 characters long.' });
    }

    try {
        const [existingUsers] = await pool.query('SELECT id FROM users WHERE email = ?', [email.toLowerCase()]);
        if (existingUsers.length > 0) {
            return res.status(409).json({ message: 'Email already exists.' });
        }
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);
        // For registration, we only insert core fields. Others are updated via profile.
        const [result] = await pool.query(
            'INSERT INTO users (email, password_hash, name) VALUES (?, ?, ?)',
            [email.toLowerCase(), hashedPassword, name]
        );
        res.status(201).json({ message: 'User registered successfully', userId: result.insertId });
    } catch (error) {
        console.error('Registration error:', error);
        res.status(500).json({ message: 'Error registering user' });
    }
});

app.post('/api/auth/login', async (req, res) => {
    const { email, password } = req.body;
    if (!email || !password) {
        return res.status(400).json({ message: 'Email and password are required.' });
    }
    try {
        const [rows] = await pool.query(
            `SELECT id, email, password_hash, name, location, phone_number, date_of_birth, bio,
                    job_title, department, employee_id, profile_picture_url, preferred_language, created_at
             FROM users WHERE email = ?`,
            [email.toLowerCase()]
        );
        if (rows.length === 0) {
            return res.status(401).json({ message: 'Invalid email or password.' });
        }
        const user = rows[0];
        const isMatch = await bcrypt.compare(password, user.password_hash);
        if (!isMatch) {
            return res.status(401).json({ message: 'Invalid email or password.' });
        }

        const userForClient = {
            id: user.id,
            email: user.email,
            name: user.name,
            location: user.location,
            phone_number: user.phone_number,
            date_of_birth: user.date_of_birth ? new Date(user.date_of_birth).toISOString().split('T')[0] : null,
            bio: user.bio,
            job_title: user.job_title,
            department: user.department,
            employee_id: user.employee_id,
            profile_picture_url: user.profile_picture_url,
            preferred_language: user.preferred_language,
            created_at: user.created_at
        };

        // Keep JWT payload small for efficiency; only essential identifiers
        const jwtPayload = { user: { id: user.id, email: user.email, name: user.name } };

        jwt.sign(jwtPayload, JWT_SECRET, { expiresIn: '1h' }, (err, token) => {
            if (err) {
                console.error('JWT sign error:', err);
                return res.status(500).json({ message: 'Error generating token.' });
            }
            res.status(200).json({
                message: 'Login successful',
                token: token,
                user: userForClient // Send the full user object to the client
            });
        });
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ message: 'Error logging in' });
    }
});


// --- User Profile Routes ---
app.get('/api/users/me', authenticateToken, async (req, res) => {
    if (!req.user || !req.user.id) {
        return res.status(401).json({ message: 'Authentication error: User ID not found in token.' });
    }
    try {
        const [users] = await pool.query(
            `SELECT id, email, name, location, phone_number, date_of_birth, bio,
                    job_title, department, employee_id, profile_picture_url, preferred_language, created_at
             FROM users WHERE id = ?`,
            [req.user.id]
        );
        if (users.length === 0) {
            return res.status(404).json({ message: 'User not found.' });
        }
        const userToSend = users[0];
        if (userToSend.date_of_birth) {
            userToSend.date_of_birth = new Date(userToSend.date_of_birth).toISOString().split('T')[0];
        }
        res.status(200).json(userToSend);
    } catch (error) {
        console.error('Error fetching user profile:', error);
        res.status(500).json({ message: 'Failed to fetch user profile.' });
    }
});

app.put('/api/users/me/profile', authenticateToken, async (req, res) => {
    const userId = req.user.id;
    const {
        name, location, phone_number, date_of_birth, bio,
        job_title, department, employee_id, profile_picture_url, preferred_language
    } = req.body;

    // Basic Validation (can be expanded)
    // Note: The COALESCE in SQL query handles undefined fields by keeping old value.
    // Frontend should send null for fields to be cleared.
    if (name !== undefined && typeof name !== 'string') {
         return res.status(400).json({ message: 'Name must be a string if provided.'});
    }
    if (date_of_birth !== undefined && date_of_birth !== null && isNaN(new Date(date_of_birth).getTime())) {
        return res.status(400).json({ message: 'Invalid date format for date of birth. Use YYYY-MM-DD or null.' });
    }
    // Add more type checks for other fields if necessary

    try {
        await pool.query(
            `UPDATE users SET
                name = COALESCE(?, name), location = COALESCE(?, location), phone_number = COALESCE(?, phone_number),
                date_of_birth = COALESCE(?, date_of_birth), bio = COALESCE(?, bio), job_title = COALESCE(?, job_title),
                department = COALESCE(?, department), employee_id = COALESCE(?, employee_id),
                profile_picture_url = COALESCE(?, profile_picture_url), preferred_language = COALESCE(?, preferred_language)
            WHERE id = ?`,
            [
                name, location, phone_number,
                date_of_birth ? new Date(date_of_birth) : null, // Store as proper date or null
                bio, job_title, department, employee_id, profile_picture_url, preferred_language,
                userId
            ]
        );

        const [updatedUsers] = await pool.query(
            `SELECT id, email, name, location, phone_number, date_of_birth, bio,
                    job_title, department, employee_id, profile_picture_url, preferred_language, created_at
             FROM users WHERE id = ?`,
            [userId]
        );

        if (updatedUsers.length === 0) {
            return res.status(404).json({ message: 'User not found after update (should not happen).' });
        }
        const userToSend = updatedUsers[0];
        if (userToSend.date_of_birth) {
            userToSend.date_of_birth = new Date(userToSend.date_of_birth).toISOString().split('T')[0];
        }
        res.status(200).json({
            message: 'Profile updated successfully',
            user: userToSend
        });
    } catch (error) {
        console.error('Error updating user profile:', error);
        res.status(500).json({ message: 'Failed to update profile.' });
    }
});


// --- Production Routes (Protected) ---
app.post('/api/production/start', authenticateToken, async (req, res) => {
    const { carType } = req.body;
    const userId = req.user.id;

    if (!carType || !['BJI', 'LJI', 'HJF'].includes(carType.toUpperCase())) {
        return res.status(400).json({ message: 'Valid car type (BJI, LJI, HJF) is required.' });
    }
    const upperCarType = carType.toUpperCase();
    const GLOBAL_COUNTER_NAME = 'global_snv_counter'; // Using the global counter

    let connection;
    try {
        connection = await pool.getConnection();
        await connection.beginTransaction();

        const [anyExistingActiveVehicles] = await connection.query(
            "SELECT snv, car_type, status FROM vehicles WHERE user_id = ? AND (status = 'en_cours' OR status = 'interrompue') LIMIT 1",
            [userId]
        );
        if (anyExistingActiveVehicles.length > 0) {
            await connection.rollback();
            const existingVehicle = anyExistingActiveVehicles[0];
            return res.status(409).json({
                message: `Cannot start a new production. Production for vehicle ${existingVehicle.snv} (Type: ${existingVehicle.car_type}) is currently '${existingVehicle.status}'. Please complete or manage it first.`
            });
        }

        await connection.query("INSERT IGNORE INTO counters (counter_name, current_value) VALUES (?, 0)", [GLOBAL_COUNTER_NAME]);
        await connection.query("UPDATE counters SET current_value = current_value + 1 WHERE counter_name = ?", [GLOBAL_COUNTER_NAME]);
        const [counterRows] = await connection.query("SELECT current_value FROM counters WHERE counter_name = ?", [GLOBAL_COUNTER_NAME]);

        if (counterRows.length === 0) {
            await connection.rollback();
            console.error(`CRITICAL: Counter '${GLOBAL_COUNTER_NAME}' not found after init.`);
            return res.status(500).json({ message: "Server error: SNV generation failed." });
        }
        const globalCounterValue = counterRows[0].current_value;
        const numero = globalCounterValue.toString().padStart(3, '0');
        const snv = `voit_${upperCarType}_${numero}`;
        const dateCreationSNV = new Date();

        const [result] = await connection.query(
            'INSERT INTO vehicles (snv, car_type, status, date_creation_snv, user_id) VALUES (?, ?, ?, ?, ?)',
            [snv, upperCarType, 'en_cours', dateCreationSNV, userId]
        );
        await connection.commit();
        res.status(201).json({
            message: 'Production started successfully.', vehicleId: result.insertId, snv: snv,
            car_type: upperCarType, type_voiture: upperCarType, date_creation_snv: dateCreationSNV, status: 'en_cours'
        });
    } catch (error) {
        if (connection) await connection.rollback();
        console.error('Error starting production:', error);
        if (error.code === 'ER_DUP_ENTRY' && error.message.toLowerCase().includes("for key 'vehicles.snv")) {
             return res.status(409).json({ message: 'SNV collision. Unexpected. Contact support.' });
        }
        res.status(500).json({ message: 'Failed to start production.' });
    } finally {
        if (connection) connection.release();
    }
});

app.post('/api/production/scan', authenticateToken, async (req, res) => {
    const { snv, qrCodeData } = req.body;
    const userId = req.user.id;

    if (!snv || !qrCodeData) {
        return res.status(400).json({ message: 'SNV and QR code data are required.' });
    }
    const qrCodeFormatRegex = /^[A-C][XYZ]RT\d{6}$/i;
    const upperQrCodeData = qrCodeData.toUpperCase();
    if (!qrCodeFormatRegex.test(upperQrCodeData)) {
        return res.status(400).json({ success: false, message: `Format du QR code invalide. Reçu: ${qrCodeData}.` });
    }

    let connection;
    try {
        connection = await pool.getConnection();
        await connection.beginTransaction();
        const [vehicles] = await connection.query(
            'SELECT id, car_type, status FROM vehicles WHERE snv = ? AND user_id = ? FOR UPDATE',
            [snv, userId]
        );
        if (vehicles.length === 0) {
            await connection.rollback();
            return res.status(404).json({ success: false, message: 'Véhicule non trouvé ou non autorisé.' });
        }
        const vehicle = vehicles[0];
        if (vehicle.status !== 'en_cours') {
            await connection.rollback();
            return res.status(400).json({ success: false, message: `Production pour ${snv} n'est pas en cours.` });
        }

        const intendedSlotChar = upperQrCodeData.charAt(0);
        const typeCompatibilityChar = upperQrCodeData.charAt(1);
        let typeMatch = false;
        if (vehicle.car_type === 'BJI' && typeCompatibilityChar === 'X') typeMatch = true;
        else if (vehicle.car_type === 'LJI' && typeCompatibilityChar === 'Y') typeMatch = true;
        else if (vehicle.car_type === 'HJF' && typeCompatibilityChar === 'Z') typeMatch = true;

        if (!typeMatch) {
            await connection.rollback();
            return res.status(400).json({ success: false, message: `Incompatibilité: Pièce (QR: ${upperQrCodeData}) non pour type ${vehicle.car_type}.` });
        }

        let slotIdentifier = ''; let slotFilledNumeric;
        if (intendedSlotChar === 'A') { slotIdentifier = 'SNP_1'; slotFilledNumeric = 1; }
        else if (intendedSlotChar === 'B') { slotIdentifier = 'SNP_2'; slotFilledNumeric = 2; }
        else if (intendedSlotChar === 'C') { slotIdentifier = 'SNP_3'; slotFilledNumeric = 3; }
        else {
            await connection.rollback();
            return res.status(400).json({ success: false, message: `Code QR invalide (position A,B,C erronée).`});
        }

        const now = new Date();
        const timestamp = `${now.getFullYear()}${(now.getMonth() + 1).toString().padStart(2, '0')}${now.getDate().toString().padStart(2, '0')}_${now.getHours().toString().padStart(2, '0')}${now.getMinutes().toString().padStart(2, '0')}${now.getSeconds().toString().padStart(2, '0')}`;
        const generatedSNP = `${upperQrCodeData}_${timestamp}`;

        try {
            await connection.query(
                'INSERT INTO scanned_parts (snp_value, vehicle_id, slot_identifier, original_qr_base, scanned_at) VALUES (?, ?, ?, ?, ?)',
                [generatedSNP, vehicle.id, slotIdentifier, upperQrCodeData, now]
            );
        } catch (insertError) {
            await connection.rollback();
            if (insertError.code === 'ER_DUP_ENTRY') {
            // Check existing unique constraints first
                if (insertError.message.toLowerCase().includes("for key 'scanned_parts.snp_value'")) { // Your key name for snp_value_UNIQUE
                    return res.status(409).json({ success: false, message: `Pièce (SNP: ${generatedSNP}) déjà utilisée dans le système (SNP Collision).` });
            }   else if (insertError.message.toLowerCase().includes("for key 'scanned_parts.uq_vehicle_slot'")) { // Your key name for uq_vehicle_slot
                return res.status(409).json({ success: false, message: `Position ${slotIdentifier} (via QR: ${upperQrCodeData}) déjà occupée pour le véhicule ${snv}.` });
            }
            // ***** ADD/VERIFY THIS NEW CHECK *****
            else if (insertError.message.toLowerCase().includes("for key 'scanned_parts.uq_original_qr_base'")) { // Check your actual key name from DB if it's different after ALTER TABLE
                return res.status(409).json({ success: false, message: `Ce code QR de pièce (${upperQrCodeData}) a déjà été scanné et enregistré une fois dans le système.` });
            }
            // Fallback for other ER_DUP_ENTRY if necessary
            console.error('Unhandled ER_DUP_ENTRY:', insertError.message);
            return res.status(409).json({ success: false, message: 'Cette pièce ou cette position est déjà utilisée.' });

        }
            console.error('Scan piece insert error:', insertError);
            return res.status(500).json({ success: false, message: 'Erreur lors de l\'affectation de la pièce.' });
        }

        const [partsCountResult] = await connection.query('SELECT COUNT(*) as count FROM scanned_parts WHERE vehicle_id = ?', [vehicle.id]);
        const partsCount = partsCountResult[0].count;
        let vehicleCompleted = false;
        if (partsCount >= 3) {
            await connection.query('UPDATE vehicles SET status = ?, date_completion_snv = ? WHERE id = ?', ['completee', new Date(), vehicle.id]);
            vehicleCompleted = true;
        }
        await connection.commit();
        res.status(200).json({
            success: true, message: `Pièce pour position ${intendedSlotChar} affectée!`,
            snp: generatedSNP, slot_filled: slotFilledNumeric, vehicle_completed: vehicleCompleted
        });
    } catch (error) {
        if (connection) await connection.rollback();
        console.error('Error scanning piece:', error);
        res.status(500).json({ success: false, message: 'Erreur serveur lors du scan.' });
    } finally {
        if (connection) connection.release();
    }
});

app.get('/api/production/history', authenticateToken, async (req, res) => {
    const userId = req.user.id;
    try {
        const [vehicles] = await pool.query(
            `SELECT v.id, v.snv, v.car_type, v.status, v.date_creation_snv, v.date_completion_snv,
                (SELECT sp.snp_value FROM scanned_parts sp WHERE sp.vehicle_id = v.id AND sp.slot_identifier = 'SNP_1' LIMIT 1) as snp_1,
                (SELECT sp.snp_value FROM scanned_parts sp WHERE sp.vehicle_id = v.id AND sp.slot_identifier = 'SNP_2' LIMIT 1) as snp_2,
                (SELECT sp.snp_value FROM scanned_parts sp WHERE sp.vehicle_id = v.id AND sp.slot_identifier = 'SNP_3' LIMIT 1) as snp_3
             FROM vehicles v WHERE v.user_id = ? ORDER BY v.date_creation_snv DESC`,
            [userId]
        );
        const history = vehicles.map(v => ({ ...v, type_voiture: v.car_type }));
        res.status(200).json(history);
    } catch (error) {
        console.error('Error fetching production history:', error);
        res.status(500).json({ message: 'Failed to fetch production history.' });
    }
});

app.post('/api/production/interrupt', authenticateToken, async (req, res) => {
    const { snv } = req.body;
    const userId = req.user.id;
    if (!snv) return res.status(400).json({ message: 'SNV is required.' });

    let connection;
    try {
        connection = await pool.getConnection();
        await connection.beginTransaction();
        const [vehicles] = await connection.query('SELECT id, status FROM vehicles WHERE snv = ? AND user_id = ? FOR UPDATE', [snv, userId]);
        if (vehicles.length === 0) {
            await connection.rollback(); return res.status(404).json({ success: false, message: 'Véhicule non trouvé.' });
        }
        const vehicle = vehicles[0];
        if (vehicle.status !== 'en_cours') {
            await connection.rollback(); return res.status(400).json({ success: false, message: `Production ${snv} pas 'en_cours'.` });
        }
        await connection.query('UPDATE vehicles SET status = ? WHERE id = ?', ['interrompue', vehicle.id]);
        await connection.commit();
        res.status(200).json({ success: true, message: `Production ${snv} interrompue.` });
    } catch (error) {
        if (connection) await connection.rollback();
        console.error('Error interrupting production:', error);
        res.status(500).json({ success: false, message: 'Erreur serveur interruption.' });
    } finally {
        if (connection) connection.release();
    }
});

app.post('/api/production/resume', authenticateToken, async (req, res) => {
    const { carType } = req.body;
    const userId = req.user.id;
    if (!carType || !['BJI', 'LJI', 'HJF'].includes(carType.toUpperCase())) {
        return res.status(400).json({ message: 'Valid car type required.' });
    }

    let connection;
    try {
        connection = await pool.getConnection();
        await connection.beginTransaction();
        const [vehiclesToResume] = await connection.query(
            `SELECT v.id, v.snv, v.car_type, v.status, v.date_creation_snv, v.date_completion_snv,
                (SELECT sp.snp_value FROM scanned_parts sp WHERE sp.vehicle_id = v.id AND sp.slot_identifier = 'SNP_1' LIMIT 1) as snp_1,
                (SELECT sp.snp_value FROM scanned_parts sp WHERE sp.vehicle_id = v.id AND sp.slot_identifier = 'SNP_2' LIMIT 1) as snp_2,
                (SELECT sp.snp_value FROM scanned_parts sp WHERE sp.vehicle_id = v.id AND sp.slot_identifier = 'SNP_3' LIMIT 1) as snp_3
            FROM vehicles v WHERE v.car_type = ? AND v.user_id = ? AND v.status = 'interrompue'
            ORDER BY v.updated_at DESC LIMIT 1 FOR UPDATE`,
            [carType.toUpperCase(), userId]
        );

        if (vehiclesToResume.length === 0) {
            await connection.rollback();
            return res.status(404).json({ vehicle: null, message: `Aucune production ${carType.toUpperCase()} interrompue à reprendre.` });
        }
        const vehicleToResume = vehiclesToResume[0];
        await connection.query('UPDATE vehicles SET status = ? WHERE id = ?', ['en_cours', vehicleToResume.id]);
        await connection.commit();
        const resumedVehicleData = { ...vehicleToResume, status: 'en_cours', type_voiture: vehicleToResume.car_type };
        delete resumedVehicleData.car_type;
        res.status(200).json({ vehicle: resumedVehicleData, message: `Production ${vehicleToResume.snv} reprise.` });
    } catch (error) {
        if (connection) await connection.rollback();
        console.error('Error resuming production:', error);
        res.status(500).json({ success: false, message: 'Erreur serveur reprise.' });
    } finally {
        if (connection) connection.release();
    }
});

app.post('/api/production/delete-piece', authenticateToken, async (req, res) => {
    const { snv, slotIdentifier } = req.body;
    const userId = req.user.id;

    if (!snv || !slotIdentifier || !['SNP_1', 'SNP_2', 'SNP_3'].includes(slotIdentifier.toUpperCase())) {
        return res.status(400).json({ success: false, message: 'SNV and valid slotIdentifier required.' });
    }
    const upperSlotIdentifier = slotIdentifier.toUpperCase();
    let connection;
    try {
        connection = await pool.getConnection();
        await connection.beginTransaction();
        const [vehicles] = await connection.query('SELECT id, status FROM vehicles WHERE snv = ? AND user_id = ? FOR UPDATE', [snv, userId]);
        if (vehicles.length === 0) {
            await connection.rollback(); return res.status(404).json({ success: false, message: 'Véhicule non trouvé.' });
        }
        const vehicle = vehicles[0];
        let newStatus = vehicle.status;
        if (vehicle.status === 'completee') {
            await connection.query('UPDATE vehicles SET status = ?, date_completion_snv = NULL WHERE id = ?', ['en_cours', vehicle.id]);
            newStatus = 'en_cours';
        } else if (vehicle.status !== 'en_cours' && vehicle.status !== 'interrompue') {
            await connection.rollback(); return res.status(400).json({ success: false, message: `Impossible de supprimer. Statut: ${vehicle.status}.` });
        }
        await connection.query('DELETE FROM scanned_parts WHERE vehicle_id = ? AND slot_identifier = ?', [vehicle.id, upperSlotIdentifier]);
        await connection.commit();
        res.status(200).json({
            success: true, message: `Pièce ${upperSlotIdentifier} supprimée pour ${snv}.`, vehicleStatus: newStatus
        });
    } catch (error) {
        if (connection) await connection.rollback();
        console.error('Error deleting scanned piece:', error);
        res.status(500).json({ success: false, message: 'Erreur serveur suppression pièce.' });
    } finally {
        if (connection) connection.release();
    }
});


// --- Start Server ---
async function startServer() {
    await connectToDB();
    app.listen(PORT, () => {
        console.log(`Backend server is listening on http://localhost:${PORT}`);
    });
}

startServer();