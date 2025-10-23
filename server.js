import 'dotenv/config';
import express from "express";
import cors from "cors";
import pkg from "pg";
const { Pool } = pkg;

const app = express();
app.use(cors());
app.use(express.json());

// Conexión a Neon
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

// Salud
app.get("/", (req, res) => res.send({ ok: true }));

// LISTAR / BUSCAR
app.get("/contacts", async (req, res) => {
  try {
    const q = (req.query.q || "").toString().trim();
    const sql = q
      ? `SELECT * FROM contacts
         WHERE LOWER(nombre) LIKE LOWER($1)
            OR LOWER(telefono) LIKE LOWER($1)
            OR LOWER(COALESCE(email,'')) LIKE LOWER($1)
            OR LOWER(COALESCE(notas,'')) LIKE LOWER($1)
         ORDER BY nombre ASC`
      : `SELECT * FROM contacts ORDER BY nombre ASC`;
    const params = q ? [`%${q}%`] : [];
    const { rows } = await pool.query(sql, params);
    res.json(rows);
  } catch (err) {
    console.error("GET /contacts", err);
    res.status(500).send("Error al obtener contactos");
  }
});

// CREAR
app.post("/contacts", async (req, res) => {
  try {
    const { nombre, telefono, email, notas } = req.body;
    if (!nombre || !telefono) return res.status(400).json({ error: "nombre y telefono son obligatorios" });
    const { rows } = await pool.query(
      `INSERT INTO contacts (id, nombre, telefono, email, notas, creado_en)
       VALUES (gen_random_uuid(), $1, $2, $3, $4, NOW())
       RETURNING *`,
      [nombre, telefono, email ?? null, notas ?? null]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    console.error("POST /contacts", err);
    res.status(500).send("Error al crear contacto");
  }
});

// ACTUALIZAR
app.put("/contacts/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { nombre, telefono, email, notas } = req.body;
    const { rows } = await pool.query(
      `UPDATE contacts
       SET nombre=$1, telefono=$2, email=$3, notas=$4
       WHERE id=$5 RETURNING *`,
      [nombre, telefono, email ?? null, notas ?? null, id]
    );
    if (!rows[0]) return res.sendStatus(404);
    res.json(rows[0]);
  } catch (err) {
    console.error("PUT /contacts/:id", err);
    res.status(500).send("Error al actualizar contacto");
  }
});

// BORRAR
app.delete("/contacts/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { rowCount } = await pool.query(`DELETE FROM contacts WHERE id=$1`, [id]);
    return rowCount ? res.sendStatus(204) : res.sendStatus(404);
  } catch (err) {
    console.error("DELETE /contacts/:id", err);
    res.status(500).send("Error al borrar contacto");
  }
});

// 👇 Importante para Render: escuchar en el puerto que te pasa la plataforma
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`API lista en http://localhost:${PORT}`));
