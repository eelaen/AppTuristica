// Rutas de notificaciones. La lógica está en controllers/notificaciones.controller.js
const router = require('express').Router()
const notificaciones = require('../controllers/notificaciones.controller')
const { verificarToken } = require('../middlewares/auth')

router.use(verificarToken) // todas necesitan sesión

router.get('/', notificaciones.listar)
router.get('/no-leidas', notificaciones.noLeidas)
router.post('/leer', notificaciones.leer)

module.exports = router