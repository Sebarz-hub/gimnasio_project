const mysql = require('mysql2/promise');

const config = {
  host:     process.env.DB_SERVER   || 'localhost',
  port:     parseInt(process.env.DB_PORT) || 3306,
  database: process.env.DB_NAME     || 'gimnasiodb',
  user:     process.env.DB_USER     || 'root',
  password: process.env.DB_PASSWORD || '',
  waitForConnections: true,
  connectionLimit:    10,
  queueLimit:         0,
};

let pool = null;

async function connectDB() {
  if (pool) return pool;
  pool = mysql.createPool(config);
  const conn = await pool.getConnection();
  conn.release();
  console.log('✅ Conectado a MySQL:', process.env.DB_NAME || 'gimnasiodb');
  return pool;
}

async function getPool() {
  if (!pool) await connectDB();
  return pool;
}

async function query(queryStr, inputs = {}) {
  const p      = await getPool();
  const values = Object.values(inputs).map(i =>
    (i && typeof i === 'object' && 'value' in i) ? i.value : i
  );
  const mysqlQuery = queryStr.replace(/@\w+/g, '?');
  const [rows] = await p.execute(mysqlQuery, values);
  return {
    recordset:    Array.isArray(rows) ? rows : [],
    rowsAffected: [rows.affectedRows || 0],
  };
}

async function execSP(spName, inputs = {}, outputs = {}) {
  const p      = await getPool();
  const values = Object.values(inputs).map(i =>
    (i && typeof i === 'object' && 'value' in i) ? i.value : i
  );
  const placeholders = values.map(() => '?').join(', ');
  const [rows] = await p.execute(`CALL ${spName}(${placeholders})`, values);
  const recordset = Array.isArray(rows[0]) ? rows[0] : [];
  return { recordset, output: rows[1] || {} };
}

const