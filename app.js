
import express from 'express';
import cors from 'cors';
import axios from 'axios';
import mysql from 'mysql2/promise';
import dotenv from 'dotenv';

dotenv.config();

const app = express();
app.use(express.json());
app.use(cors());


const db = await mysql.createConnection({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
});

console.log('✅ Conectado a MySQL');

const OMDB_API_KEY = process.env.OMDB_API_KEY;


app.get('/movies/:title', async (req, res) => {
  const title = req.params.title;

  try {
    const [rows] = await db.query('SELECT * FROM movies WHERE LOWER(title) = LOWER(?)', [title]);

    if (rows.length > 0) {
      return res.json({ source: 'local-db', movie: rows[0] });
    }

    const response = await axios.get(`http://www.omdbapi.com/?apikey=${OMDB_API_KEY}&t=${encodeURIComponent(title)}`);

    if (response.data.Response === 'False') {
      return res.status(404).json({ message: 'Película no encontrada' });
    }

    const movieData = {
      title: response.data.Title,
      year: response.data.Year,
      genre: response.data.Genre,
      director: response.data.Director,
      poster: response.data.Poster
    };

    await db.query(
      'INSERT INTO movies (title, year, genre, director, poster) VALUES (?, ?, ?, ?, ?)',
      [movieData.title, movieData.year, movieData.genre, movieData.director, movieData.poster]
    );

    res.json({ source: 'omdb-api', movie: movieData });

  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Error interno del servidor' });
  }
});


app.post('/movies', async (req, res) => {
  const { title, year, genre, director, poster } = req.body;

  try {
    await db.query(
      'INSERT INTO movies (title, year, genre, director, poster) VALUES (?, ?, ?, ?, ?)',
      [title, year, genre, director, poster]
    );
    res.status(201).json({ message: 'Película agregada correctamente' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Error al agregar la película' });
  }
});


app.put('/movies/:id', async (req, res) => {
  const id = req.params.id;
  const { title, year, genre, director, poster } = req.body;

  try {
    const [result] = await db.query(
      'UPDATE movies SET title=?, year=?, genre=?, director=?, poster=? WHERE id=?',
      [title, year, genre, director, poster, id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Película no encontrada' });
    }

    res.json({ message: 'Película actualizada correctamente' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Error al actualizar la película' });
  }
});

app.delete('/movies/:id', async (req, res) => {
  const id = req.params.id;

  try {
    const [result] = await db.query('DELETE FROM movies WHERE id=?', [id]);

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Película no encontrada' });
    }

    res.json({ message: 'Película eliminada correctamente' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Error al eliminar la película' });
  }
});

app.listen(3000, () => console.log('🚀 Servidor ejecutándose en http://localhost:3000'));
