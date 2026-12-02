// Notificaciones de likes: se calculan a partir de la tabla likes.
const pool = require('../config/db')

// ---------------------------------------------------------------
// GET /api/notificaciones/no-leidas   (necesita token)
// Cuántas publicaciones míos recibieron likes nuevos desde la última vez.
// ---------------------------------------------------------------
async function noLeidas(req, res, next) {
  try {
    const [filas] = await pool.query(
      `SELECT COUNT(DISTINCT p.id) AS total
       FROM likes k
       JOIN publicaciones p ON p.id = k.publicacion_id
       WHERE p.usuario_id = ?
         AND k.usuario_id <> ?
         AND k.creado_en > (SELECT notificaciones_vistas_en FROM usuarios WHERE id = ?)`,
      [req.usuario.id, req.usuario.id, req.usuario.id]
    )
    res.json({ total: Number(filas[0].total) })
  } catch (err) {
    next(err)
  }
}

// ---------------------------------------------------------------
// GET /api/notificaciones   (necesita token)
// Una fila por publicación que recibió likes: quién fue el último,
// cuántos son en total y si hay likes nuevos.
// ---------------------------------------------------------------
async function listar(req, res, next) {
  try {
    const yo = req.usuario.id
    const [filas] = await pool.query(
      `SELECT p.id AS publicacion_id, p.imagen,
              COUNT(*) AS total,
              MAX(k.creado_en) AS ultimo_en,
              (MAX(k.creado_en) > (SELECT notificaciones_vistas_en FROM usuarios WHERE id = ?))
                AS nueva,
              (SELECT u2.nombre FROM likes k2
                 JOIN usuarios u2 ON u2.id = k2.usuario_id
                 WHERE k2.publicacion_id = p.id AND k2.usuario_id <> ?
                 ORDER BY k2.creado_en DESC LIMIT 1) AS ultimo_nombre,
              (SELECT COALESCE(
                        (SELECT la.foto_portada FROM lugares la WHERE la.usuario_id = u3.id LIMIT 1),
                        u3.foto_perfil)
                 FROM likes k3
                 JOIN usuarios u3 ON u3.id = k3.usuario_id
                 WHERE k3.publicacion_id = p.id AND k3.usuario_id <> ?
                 ORDER BY k3.creado_en DESC LIMIT 1) AS ultimo_foto
       FROM likes k
       JOIN publicaciones p ON p.id = k.publicacion_id
       WHERE p.usuario_id = ? AND k.usuario_id <> ?
       GROUP BY p.id
       ORDER BY ultimo_en DESC
       LIMIT 50`,
      [yo, yo, yo, yo, yo]
    )

    res.json({
      notificaciones: filas.map((f) => ({
        ...f,
        total: Number(f.total),
        nueva: Boolean(f.nueva)
      }))
    })
  } catch (err) {
    next(err)
  }
}

// ---------------------------------------------------------------
// POST /api/notificaciones/leer   (necesita token)
// Marca todo como leído: guarda la hora actual.
// ---------------------------------------------------------------
async function leer(req, res, next) {
  try {
    await pool.query('UPDATE usuarios SET notificaciones_vistas_en = NOW() WHERE id = ?', [
      req.usuario.id
    ])
    res.json({ total: 0 })
  } catch (err) {
    next(err)
  }
}

module.exports = { noLeidas, listar, leer }