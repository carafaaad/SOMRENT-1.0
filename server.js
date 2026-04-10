const express = require('express');
const mysql = require('mysql2/promise');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const bcrypt = require('bcryptjs');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(express.static(path.join(__dirname)));

const dbConfig = {
    host: 'localhost',
    user: 'root',
    password: 'baki',
    database: 'somrent_db',
    port: 3307
};

const pool = mysql.createPool(dbConfig);

async function testConnection() {
    try {
        const conn = await pool.getConnection();
        console.log('✅ MySQL Connected!');
        conn.release();
        return true;
    } catch (err) {
        console.error('❌ DB Error:', err.message);
        return false;
    }
}

const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        if (file.mimetype.startsWith('image')) cb(null, true);
        else cb(new Error('Only images allowed!'));
    }
});

const sessions = {};

function auth(req, res, next) {
    const token = req.headers.authorization ? req.headers.authorization.replace('Bearer ', '') : null;
    if (!token || !sessions[token]) return res.status(401).json({ success: false, message: 'Unauthorized' });
    req.user = sessions[token];
    next();
}

app.post('/api/auth/register', async (req, res) => {
    try {
        const { name, email, password, role } = req.body;
        if (!name || !email || !password || !role) return res.status(400).json({ success: false, message: 'All fields required' });
        const hashedPassword = await bcrypt.hash(password, 10);
        const conn = await pool.getConnection();
        if (role === 'customer') {
            const id = 'u' + Date.now();
            await conn.query('INSERT INTO customers (id, name, email, password) VALUES (?, ?, ?, ?)', [id, name, email, hashedPassword]);
            const token = uuidv4();
            sessions[token] = { id, name, email, role: 'customer' };
            conn.release();
            return res.json({ success: true, data: { id, name, email, role: 'customer' }, token });
        }
        if (role === 'company') {
            const id = 'c' + Date.now();
            await conn.query('INSERT INTO companies (id, name, email, password) VALUES (?, ?, ?, ?)', [id, name, email, hashedPassword]);
            const token = uuidv4();
            sessions[token] = { id, name, email, role: 'company' };
            conn.release();
            return res.json({ success: true, data: { id, name, email, role: 'company' }, token });
        }
    } catch (err) {
        res.status(500).json({ success: false, message: err.code === 'ER_DUP_ENTRY' ? 'Email exists' : 'Error' });
    }
});

app.post('/api/auth/login', async (req, res) => {
    try {
        const { email, password, role } = req.body;
        const conn = await pool.getConnection();
        const query = role === 'customer' ? 'SELECT * FROM customers WHERE email = ?' : 'SELECT * FROM companies WHERE email = ?';
        const [result] = await conn.execute(query, [email]);
        conn.release();
        const user = result[0];
        if (!user || !(await bcrypt.compare(password, user.password))) return res.status(401).json({ success: false, message: 'Invalid credentials' });
        const token = uuidv4();
        sessions[token] = { id: user.id, name: user.name, email: user.email, role };
        res.json({ success: true, data: { id: user.id, name: user.name, email: user.email, role }, token });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Login failed' });
    }
});

app.get('/api/cars', async (req, res) => {
    try {
        const { category } = req.query;
        let sql = 'SELECT c.*, co.name as company_name FROM cars c LEFT JOIN companies co ON c.company_id = co.id';
        const params = [];
        if (category && category !== 'all') { sql += ' WHERE c.category = ?'; params.push(category); }
        sql += ' ORDER BY c.created_at DESC';
        const [cars] = await pool.execute(sql, params);
        res.json({ success: true, data: cars.map(car => ({ ...car, custom_image: car.custom_image ? 'data:' + car.image_mime_type + ';base64,' + car.custom_image.toString('base64') : null })) });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Error' });
    }
});

app.post('/api/cars', auth, upload.single('image'), async (req, res) => {
    try {
        if (req.user.role !== 'company') return res.status(403).json({ success: false, message: 'Companies only!' });
        const { name, category, price, year, seats, transmission, fuel, hp } = req.body;
        if (!name || !category || !price || !year) return res.status(400).json({ success: false, message: 'Missing fields' });
        const conn = await pool.getConnection();
        await conn.query('INSERT INTO cars (name, category, price, year, seats, transmission, fuel, hp, custom_image, image_mime_type, company_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', [name, category, parseFloat(price), parseInt(year), parseInt(seats)||5, transmission||'Auto', fuel||'Gasoline', parseInt(hp)||300, req.file?req.file.buffer:null, req.file?req.file.mimetype:null, req.user.id]);
        conn.release();
        res.status(201).json({ success: true, message: 'Car added!' });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Error' });
    }
});

app.get('/api/my-cars', auth, async (req, res) => {
    try {
        const [cars] = await pool.execute('SELECT * FROM cars WHERE company_id = ?', [req.user.id]);
        res.json({ success: true, data: cars });
    } catch (err) {
        res.status(500).json({ success: false });
    }
});

app.put('/api/cars/:id/availability', auth, async (req, res) => {
    try { await pool.execute('UPDATE cars SET available = ? WHERE id = ? AND company_id = ?', [req.body.available, req.params.id, req.user.id]); res.json({ success: true }); } catch (err) { res.status(500).json({ success: false }); }
});

app.delete('/api/cars/:id', auth, async (req, res) => {
    try { await pool.execute('DELETE FROM cars WHERE id = ? AND company_id = ?', [req.params.id, req.user.id]); res.json({ success: true }); } catch (err) { res.status(500).json({ success: false }); }
});

app.post('/api/bookings', auth, async (req, res) => {
    try {
        if (req.user.role !== 'customer') return res.status(403).json({ success: false, message: 'Customers only!' });
        const { carId, pickupDate, returnDate } = req.body;
        const [cars] = await pool.execute('SELECT price, company_id FROM cars WHERE id = ? AND available = TRUE', [carId]);
        if (!cars.length) return res.status(404).json({ success: false, message: 'Car unavailable' });
        const days = Math.ceil((new Date(returnDate) - new Date(pickupDate)) / (1000*60*60*24));
        const total = cars[0].price * days;
        const bookingId = 'b' + Date.now();
        const conn = await pool.getConnection();
        await conn.query('INSERT INTO bookings (id, customer_id, car_id, company_id, pickup_date, return_date, status, total) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', [bookingId, req.user.id, carId, cars[0].company_id, pickupDate, returnDate, total]);
        conn.release();
        res.status(201).json({ success: true, data: { id: bookingId, total } });
    } catch (err) {
        res.status(500).json({ success: false });
    }
});

app.get('/api/my-bookings', auth, async (req, res) => {
    try { const [bookings] = await pool.execute('SELECT b.*, c.name as car_name, co.name as company_name FROM bookings b LEFT JOIN cars c ON b.car_id=c.id LEFT JOIN companies co ON b.company_id=co.id WHERE b.customer_id=? ORDER BY b.created_at DESC', [req.user.id]); res.json({ success: true, data: bookings }); } catch (err) { res.status(500).json({ success: false }); }
});

app.get('/api/company-bookings', auth, async (req, res) => {
    try { const [bookings] = await pool.execute('SELECT b.*, cu.name as customer_name, c.name as car_name FROM bookings b LEFT JOIN customers cu ON b.customer_id=cu.id LEFT JOIN cars c ON b.car_id=c.id WHERE b.company_id=? ORDER BY b.created_at DESC', [req.user.id]); res.json({ success: true, data: bookings }); } catch (err) { res.status(500).json({ success: false }); }
});

app.post('/api/favorites/:carId', auth, async (req, res) => {
    try {
        const conn = await pool.getConnection();
        const [existing] = await conn.query('SELECT * FROM favorites WHERE customer_id=? AND car_id=?', [req.user.id, req.params.carId]);
        if (existing.length > 0) { await conn.query('DELETE FROM favorites WHERE customer_id=? AND car_id=?', [req.user.id, req.params.carId]); conn.release(); return res.json({ success: true, action: 'removed' }); }
        await conn.query('INSERT INTO favorites (customer_id, car_id) VALUES (?, ?)', [req.user.id, req.params.carId]);
        conn.release();
        res.json({ success: true, action: 'added' });
    } catch (err) { res.status(500).json({ success: false }); }
});

app.get('/api/favorites', auth, async (req, res) => {
    try { const [favs] = await pool.execute('SELECT f.*, c.*, co.name as company_name FROM favorites f JOIN cars c ON f.car_id=c.id JOIN companies co ON c.company_id=co.id WHERE f.customer_id=?', [req.user.id]); res.json({ success: true, data: favs }); } catch (err) { res.status(500).json({ success: false }); }
});

app.get('/api/dashboard/company', auth, async (req, res) => {
    try { const [stats] = await pool.execute("SELECT COUNT(DISTINCT c.id) as vehicles, SUM(CASE WHEN c.available THEN 1 ELSE 0 END) as available_vehicles, COUNT(DISTINCT b.id) as total_bookings, COALESCE(SUM(b.total),0) as revenue FROM companies co LEFT JOIN cars c ON co.id=c.company_id LEFT JOIN bookings b ON co.id=b.company_id WHERE co.id=?", [req.user.id]); res.json({ success: true, data: stats[0] }); } catch (err) { res.status(500).json({ success: false }); }
});

app.get('/api/dashboard/customer', auth, async (req, res) => {
    try { const [stats] = await pool.execute("SELECT COUNT(CASE WHEN status='upcoming' THEN 1 END) as upcoming, COUNT(CASE WHEN status='completed' THEN 1 END) as completed, COALESCE(SUM(CASE WHEN status='completed' THEN total ELSE 0 END),0) as total_spent FROM bookings WHERE customer_id=?", [req.user.id]); res.json({ success: true, data: stats[0] }); } catch (err) { res.status(500).json({ success: false }); }
});

app.get('/', (req, res) => { res.sendFile(path.join(__dirname, 'index.html')); });

app.listen(PORT, () => {
    console.log('');
    console.log('╔═══════════════════════════════╗');
    console.log('║   🚗 SOMRENT Server Ready     ║');
    console.log('║   http://localhost:' + PORT + '       ║');
    console.log('╚═══════════════════════════════╝');
    console.log('');
    testConnection();
});