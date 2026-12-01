
require('dotenv').config();

const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
const readline = require('readline');

const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

rl.question('Nueva contraseña para admin: ', async (password) => {
    if (password.length < 8) {
        console.log('Usa al menos 8 caracteres.');
        rl.close();
        return;
    }

    const hash = bcrypt.hashSync(password, 12);

    const db = await mysql.createConnection({
        host: process.env.MYSQL_HOST || 'localhost',
        port: Number(process.env.MYSQL_PORT || 3306),
        user: process.env.MYSQL_USER,
        password: process.env.MYSQL_PASSWORD,
        database: process.env.MYSQL_DATABASE || 'cinelibre'
    });

    await db.execute(
        'UPDATE admins SET password_hash = ? WHERE id = 1',
        [hash]
    );

    console.log('Contraseña del administrador actualizada.');

    await db.end();
    rl.close();
});
