
require('dotenv').config();

const mysql = require('mysql2/promise');

async function testConnection() {
    let connection;

    try {
        connection = await mysql.createConnection({
            host: process.env.MYSQL_HOST,
            port: Number(process.env.MYSQL_PORT || 3306),
            user: process.env.MYSQL_USER,
            password: process.env.MYSQL_PASSWORD,
            database: process.env.MYSQL_DATABASE
        });

        console.log('Conexión a MySQL establecida.');

        const [movies] = await connection.query(
            'SELECT COUNT(*) AS total FROM movies'
        );

        const [admins] = await connection.query(
            'SELECT COUNT(*) AS total FROM admins'
        );

        console.log('Películas en MySQL:', movies[0].total);
        console.log('Administradores en MySQL:', admins[0].total);

    } catch (error) {
        console.error('Error de conexión:', error.message);
    } finally {
        if (connection) {
            await connection.end();
        }
    }
}

testConnection();
