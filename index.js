import express, { json } from 'express';
import cors from 'cors';
import mysql from 'mysql2/promise';
import dotenv from 'dotenv/config';
const app = express();

app.use(cors("*"));
app.use(json());

//conectar a la base de datos MySQL
const pool = mysql.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    port: process.env.DB_PORT
});

app.post('/api/leads', (req, res) => {
    const { nombre, celular } = req.body;

    // Capturamos fecha y hora en el servidor para mayor precisión
    const ahora = new Date();
    const logEntry = {
        nombre,
        celular,
        fecha: ahora.toISOString().split('T')[0],
        hora: ahora.toLocaleTimeString('es-CO')
    };
    //guardar en base de datos MySQL
    try {
        pool.getConnection()
            .then(connection => {
                const query = 'INSERT INTO leads (nombre, celular, fecha, hora) VALUES (?, ?, ?, ?)';
                const values = [logEntry.nombre, logEntry.celular, logEntry.fecha, logEntry.hora];
                connection.query(query, values)
                    .then(() => {
                        res.status(200).json({ message: 'Lead guardado exitosamente' });
                    })
                    .catch(error => {
                        console.error('Error al guardar el lead:', error);
                        res.status(500).json({ message: 'Error al guardar el lead' });
                    })
                    .finally(() => {
                        connection.release();
                    });
            }
            )
    } catch (error) {
        console.error('Error inesperado al procesar la solicitud:', error);
        res.status(500).json({ message: 'Error inesperado al procesar la solicitud' });
    }
});

// Ruta para consultar los leads guardados por rango de fechas y que se pueda descargar en un csv
app.get('/api/leads/:fechainicio/:fechafin', (req, res) => {
    const { fechainicio, fechafin } = req.params;
    try {
        pool.getConnection()
            .then(connection => {
                const query = 'SELECT * FROM leads WHERE fecha BETWEEN ? AND ? ORDER BY fecha DESC, hora DESC';
                const values = [fechainicio, fechafin];

                connection.query(query, values)
                    .then(results => {
                        // res.status(200).json({ leads: results[0] });
                        //descargar en csv
                        const csvHeaders = 'Nombre;Celular;Fecha;Hora\n';
                        const csvRows = results[0].map(lead => `${lead.nombre};${lead.celular};${lead.fecha};${lead.hora}`).join('\n');
                        const csvData = csvHeaders + csvRows;
                        res.setHeader('Content-Type', 'text/csv');
                        res.setHeader('Content-Disposition', `attachment; filename="leads_${fechainicio}_to_${fechafin}.csv"`);
                        res.send(csvData);

                    })
                    .catch(error => {
                        console.error('Error al consultar leads:', error);
                        res.status(500).json({ message: 'Error al consultar leads' });
                    })
                    .finally(() => {
                        connection.release();
                    });
            })
    } catch (error) {
        console.error('Error inesperado al procesar la solicitud:', error);
        res.status(500).json({ message: 'Error inesperado al procesar la solicitud' });
    }
});

app.listen(process.env.PORT, () => {
    console.log('==========================================');
    console.log(`Servidor escuchando en ${process.env.HOST}:${process.env.PORT}`);
    try {
        pool.getConnection()
            .then(connection => {
                console.log('✅ Conexión a la base de datos exitosa');
                console.log('==========================================');
                connection.release();
            })
    } catch (error) {
        console.error('❌ Error inesperado al iniciar el servidor:', error.message);
        console.error('==========================================');
        // process.exit(1); // Salimos del proceso con error
    }
});