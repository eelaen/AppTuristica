// Comunicación con el backend (Express + MySQL) y manejo de la sesión.
// Lo usan todas las páginas.
;(function () {
  var BASE = window.CEIBAGO.API_URL.replace(/\/$/, '')
  var CLAVE = 'ceibago_sesion'

  // ---------- Sesión guardada en el navegador ----------
  // { token, refreshToken, usuario: { id, nombre, email, rol, foto? } }
  var sesion = {
    leer: function () {
      try {
        return JSON.parse(localStorage.getItem(CLAVE))
      } catch (e) {
        return null
      }
    },
    guardar: function (datos) {
      try {
        localStorage.setItem(CLAVE, JSON.stringify(datos))
      } catch (e) {}
    },
    borrar: function () {
      try {
        localStorage.removeItem(CLAVE)
      } catch (e) {}
    }
  }

  // ---------- Petición simple ----------
  //   api('/lugares')
  //   api('/auth/login', { metodo: 'POST', cuerpo: {...} })      -> JSON
  //   api('/publicaciones', { metodo: 'POST', formulario: fd })   -> subida de fotos
  // Devuelve el JSON, o lanza un Error con un mensaje listo para mostrar.
  async function api(ruta, opciones) {
    var o = opciones || {}
    var config = { method: o.metodo || 'GET', headers: {} }
    if (o.formulario) {
      config.body = o.formulario // el navegador pone el Content-Type solo
    } else if (o.cuerpo !== undefined) {
      config.headers['Content-Type'] = 'application/json'
      config.body = JSON.stringify(o.cuerpo)
    }
    if (o.token) config.headers.Authorization = 'Bearer ' + o.token

    var respuesta
    try {
      respuesta = await fetch(BASE + '/api' + ruta, config)
    } catch (e) {
      throw new Error('No se pudo conectar con el servidor. Revisa que el backend esté encendido.')
    }

    var datos = null
    try {
      datos = await respuesta.json()
    } catch (e) {}

    if (!respuesta.ok) {
      var error = new Error((datos && datos.mensaje) || 'Ocurrió un error, intenta de nuevo')
      error.estado = respuesta.status
      throw error
    }
    return datos
  }

  // ---------- Renovar el token ----------
  // El token de acceso dura poco (15 min). Con el de renovación se pide uno nuevo.
  function vence(token) {
    try {
      var cuerpo = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
      return JSON.parse(atob(cuerpo)).exp * 1000
    } catch (e) {
      return 0
    }
  }

  var renovando = null // si varias peticiones piden renovar a la vez, se hace una sola vez
  function renovarSesion() {
    if (renovando) return renovando
    renovando = (async function () {
      var actual = sesion.leer()
      if (!actual || !actual.refreshToken) return false
      try {
        var d = await api('/auth/renovar', { metodo: 'POST', cuerpo: { refreshToken: actual.refreshToken } })
        sesion.guardar(
          Object.assign({}, actual, {
            token: d.token,
            refreshToken: d.refreshToken,
            usuario: Object.assign({}, actual.usuario, d.usuario)
          })
        )
        return true
      } catch (e) {
        // La sesión ya no sirve (400/401). Si solo falló la conexión, se conserva.
        if (e.estado === 400 || e.estado === 401) sesion.borrar()
        return false
      }
    })().finally(function () {
      renovando = null
    })
    return renovando
  }

  // ---------- Petición con sesión ----------
  // Manda el token si hay sesión (y lo renueva si venció). Sin sesión, funciona como visitante.
  async function apiAuth(ruta, opciones) {
    var o = opciones || {}
    var actual = sesion.leer()
    if (!actual) return api(ruta, o)

    // Se renueva antes de que venza, para que el feed marque bien los "me gusta"
    if (vence(actual.token) - Date.now() < 30000) {
      await renovarSesion()
      actual = sesion.leer()
      if (!actual) return api(ruta, o)
    }

    try {
      return await api(ruta, Object.assign({}, o, { token: actual.token }))
    } catch (e) {
      if (e.estado === 401 && (await renovarSesion())) {
        actual = sesion.leer()
        if (actual) return api(ruta, Object.assign({}, o, { token: actual.token }))
      }
      throw e
    }
  }

  // ---------- Iniciar y cerrar sesión ----------
  async function iniciarSesion(email, password) {
    var d = await api('/auth/login', { metodo: 'POST', cuerpo: { email: email, password: password } })
    sesion.guardar({ token: d.token, refreshToken: d.refreshToken, usuario: d.usuario })
    return d.usuario
  }

  async function cerrarSesion() {
    var actual = sesion.leer()
    sesion.borrar()
    if (actual && actual.refreshToken) {
      try {
        await api('/auth/cerrar-sesion', { metodo: 'POST', cuerpo: { refreshToken: actual.refreshToken } })
      } catch (e) {}
    }
  }

  // ---------- Datos completos de quien tiene la sesión ----------
  // GET /api/auth/perfil. De aquí sale la foto de la burbuja del menú.
  // Devuelve null si no hay sesión o no se pudo consultar.
  async function perfilSesion() {
    if (!sesion.leer()) return null
    try {
      var d = await apiAuth('/auth/perfil')
      var foto = d.usuario.foto_perfil || (d.lugar && d.lugar.foto_portada) || null
      var actual = sesion.leer()
      if (actual) {
        sesion.guardar(
          Object.assign({}, actual, { usuario: Object.assign({}, actual.usuario, { foto: foto }) })
        )
      }
      return { usuario: d.usuario, lugar: d.lugar, foto: foto }
    } catch (e) {
      return null
    }
  }

  // ---------- Pequeñas ayudas ----------
  // Las fotos las guarda el backend como "/uploads/..."
  function imagen(ruta) {
    if (!ruta) return null
    return /^https?:\/\//.test(ruta) ? ruta : BASE + ruta
  }

  // "Playa Tela" -> "PT"
  function iniciales(nombre) {
    return (nombre || '?')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map(function (p) {
        return p[0].toUpperCase()
      })
      .join('')
  }

  // "hace 5 min", "hace 2 h", "hace 3 d" o la fecha
  function tiempo(fecha) {
    var seg = (Date.now() - new Date(fecha).getTime()) / 1000
    if (isNaN(seg)) return ''
    if (seg < 60) return 'ahora'
    if (seg < 3600) return 'hace ' + Math.floor(seg / 60) + ' min'
    if (seg < 86400) return 'hace ' + Math.floor(seg / 3600) + ' h'
    if (seg < 604800) return 'hace ' + Math.floor(seg / 86400) + ' d'
    return new Date(fecha).toLocaleDateString('es-HN', { day: 'numeric', month: 'short', year: 'numeric' })
  }

  // Actualiza datos de la sesión guardada (por ejemplo la foto o el nombre tras editar el perfil)
  function actualizarSesion(parcial) {
    var actual = sesion.leer()
    if (!actual) return
    sesion.guardar(Object.assign({}, actual, { usuario: Object.assign({}, actual.usuario, parcial) }))
  }

  // Aviso corto abajo de la pantalla (reemplaza al SnackBar de la app)
  function aviso(texto) {
    var el = document.createElement('div')
    el.className = 'aviso-flotante'
    el.setAttribute('role', 'status')
    el.textContent = texto
    document.body.appendChild(el)
    setTimeout(function () {
      el.classList.add('saliendo')
      setTimeout(function () {
        el.remove()
      }, 300)
    }, 3200)
  }

  // Solo se permite volver a páginas propias (evita redirecciones raras)
  function destinoSeguro(valor, porDefecto) {
    return /^(feed|perfil|explorar|mi-viaje)\.html(\?[\w=&-]*)?$/.test(valor || '') ? valor : porDefecto
  }

  window.CeibaApi = {
    api: api,
    apiAuth: apiAuth,
    sesion: sesion,
    iniciarSesion: iniciarSesion,
    cerrarSesion: cerrarSesion,
    perfilSesion: perfilSesion,
    imagen: imagen,
    iniciales: iniciales,
    tiempo: tiempo,
    aviso: aviso,
    actualizarSesion: actualizarSesion,
    destinoSeguro: destinoSeguro
  }
})()
