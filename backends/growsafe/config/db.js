const {Sequelize} = require("sequelize");
const mysql = require("mysql2/promise");
require("dotenv").config();

const {DB_NAME, DB_USER, DB_PASSWORD, DB_HOST, DB_PORT} = process.env;

const initializeDatabase = async () => {
    try {
        const connection = await mysql.createConnection({
            host: DB_HOST,
            user: DB_USER,
            password: DB_PASSWORD,
            port: DB_PORT || 3306, // Use 3306 here
        });
        await connection.query(`CREATE DATABASE IF NOT EXISTS \`${DB_NAME}\`;`);
        console.log(`✅ Database '${DB_NAME}' is ready.`);
        await connection.end();
    } catch(err) {
        console.error("❌ Database creation failed:", err);
    }
};

// Initialize database first
initializeDatabase();

const sequelize = new Sequelize(DB_NAME, DB_USER, DB_PASSWORD, {
    host: DB_HOST,
    port: DB_PORT || 3306, // CHANGED: Use 3306 instead of 3307
    dialect: "mysql",
    logging: false,
    retry: {
        max: 3,
        timeout: 60000
    }
});

// Test DB connection
sequelize
 .authenticate()
 .then(() => {
    console.log("✅ Connected to the database successfully!");
 })
 .catch((err) => {
    console.error("❌ Unable to connect to the database:", err);
 });

module.exports = sequelize;