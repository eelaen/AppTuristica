// Registro:
//   Turista          -> POST /api/auth/registro/usuario  { nombre, email, password }
//   Lugar turístico  -> POST /api/auth/registro/empresa  { nombre_lugar, email, password, descripcion,
//                                                           categorias, direccion, telefono, horario,
//                                                           latitud?, longitud? }   (la ubicación es opcional)
// Las categorías vienen de la base de datos: GET /api/categorias
// Al terminar, inicia sesión sola y manda al feed.
const { createApp, ref, reactive, onMounted, nextTick } = Vue
const { api, iniciarSesion, sesion } = window.CeibaApi

// Si ya hay sesión, no hace falta crear otra cuenta
if (sesion.leer()) window.location.replace('feed.html')

createApp({
  setup() {
    const esEmpresa = ref(false)
    const verClave = ref(false)
    const enviando = ref(false)
    const error = ref('')
    const maxCategorias = 3

    const datos = reactive({
      nombre: '', email: '', password: '',
      descripcion: '', direccion: '', telefono: '', horario: ''
    })
    const errores = reactive({})
    const categorias = ref([])
    const categoriasError = ref(false)
    const elegidas = ref([])

    // ---- Ubicación en el mapa (opcional, solo lugares turísticos) ----
    // Igual que la app: se mueve el mapa hasta que el pin fijo quede sobre el lugar.
    const CENTRO_LA_CEIBA = [15.7597, -86.7822]
    const ubicacion = ref(null) // { lat, lng } o null
    const dialogoMapa = ref(null)
    const elMapa = ref(null)
    const mapaError = ref(false)
    let mapa = null

    async function abrirMapa() {
      mapaError.value = typeof L === 'undefined' // Leaflet no cargó (sin internet)
      dialogoMapa.value.showModal()
      if (mapaError.value) return
      // Se espera a que el diálogo ya tenga tamaño; si no, Leaflet mide un mapa de 0x0
      await nextTick()
      await new Promise((r) => requestAnimationFrame(r))
      if (!mapa) {
        // El zoom va abajo a la derecha para que el texto guía de arriba no lo tape
        mapa = L.map(elMapa.value, { zoomControl: false }).setView(CENTRO_LA_CEIBA, 12)
        L.control.zoom({ position: 'bottomright' }).addTo(mapa)
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'
        }).addTo(mapa)
        mapa.on('click', (e) => mapa.panTo(e.latlng)) // en la computadora: un clic centra ese punto
        if (window.ResizeObserver) new ResizeObserver(() => mapa.invalidateSize()).observe(elMapa.value)
      }
      mapa.invalidateSize()
      if (ubicacion.value) mapa.setView([ubicacion.value.lat, ubicacion.value.lng], 16, { animate: false })
      else mapa.setView(CENTRO_LA_CEIBA, 12, { animate: false })
    }

    function cerrarMapa() {
      dialogoMapa.value.close()
    }

    function confirmarUbicacion() {
      if (!mapa) return
      const centro = mapa.getCenter() // el pin está fijo en el centro del mapa
      ubicacion.value = { lat: Number(centro.lat.toFixed(6)), lng: Number(centro.lng.toFixed(6)) }
      cerrarMapa()
    }

    const camposOpcionales = [
      { clave: 'direccion', etiqueta: 'Dirección o referencia', ayuda: 'Carretera a Yoro, km 12', tipo: 'text', autocomplete: 'street-address' },
      { clave: 'telefono', etiqueta: 'Teléfono de contacto', ayuda: '9999-9999', tipo: 'tel', autocomplete: 'tel' },
      { clave: 'horario', etiqueta: 'Horario', ayuda: '8:00 am a 5:00 pm', tipo: 'text', autocomplete: 'off' }
    ]

    async function cargarCategorias() {
      categoriasError.value = false
      try {
        const d = await api('/categorias')
        categorias.value = d.categorias
      } catch (e) {
        categoriasError.value = true
      }
    }

    function cambiarTipo(valor) {
      esEmpresa.value = valor
      error.value = ''
      Object.keys(errores).forEach((k) => delete errores[k])
    }

    function alternarCategoria(slug) {
      const i = elegidas.value.indexOf(slug)
      if (i >= 0) elegidas.value.splice(i, 1)
      else if (elegidas.value.length < maxCategorias) elegidas.value.push(slug)
      delete errores.categorias
    }

    // Mismas reglas que valida el backend (utils/validar.js)
    function validar() {
      Object.keys(errores).forEach((k) => delete errores[k])
      const d = datos

      if (d.nombre.length < 2 || d.nombre.length > 100) errores.nombre = 'El nombre debe tener entre 2 y 100 caracteres'
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email) || d.email.length > 150) errores.email = 'Correo electrónico no válido'
      if (d.password.length < 8 || d.password.length > 72) errores.password = 'La contraseña debe tener entre 8 y 72 caracteres'
      else if (!/[A-Za-z]/.test(d.password) || !/\d/.test(d.password)) errores.password = 'La contraseña debe incluir letras y números'

      if (esEmpresa.value) {
        if (d.descripcion.length < 10 || d.descripcion.length > 1000) errores.descripcion = 'Describe lo que ofreces (entre 10 y 1000 caracteres)'
        if (elegidas.value.length < 1) errores.categorias = 'Elige al menos una categoría'
        if (d.direccion.length > 255) errores.direccion = 'La dirección es demasiado larga'
        if (d.telefono && !/^[0-9+\-\s()]{7,20}$/.test(d.telefono)) errores.telefono = 'Teléfono no válido'
        if (d.horario.length > 100) errores.horario = 'El horario es demasiado largo'
      }
      return Object.keys(errores).length === 0
    }

    async function enviar() {
      error.value = ''
      if (!validar()) return
      enviando.value = true

      try {
        if (esEmpresa.value) {
          await api('/auth/registro/empresa', {
            metodo: 'POST',
            cuerpo: {
              nombre_lugar: datos.nombre, email: datos.email, password: datos.password,
              descripcion: datos.descripcion, categorias: elegidas.value,
              direccion: datos.direccion, telefono: datos.telefono, horario: datos.horario,
              // Solo si marcó la ubicación (si no, el lugar queda sin pin en el mapa)
              ...(ubicacion.value ? { latitud: ubicacion.value.lat, longitud: ubicacion.value.lng } : {})
            }
          })
        } else {
          await api('/auth/registro/usuario', {
            metodo: 'POST',
            cuerpo: { nombre: datos.nombre, email: datos.email, password: datos.password }
          })
        }
      } catch (e) {
        error.value = e.message
        enviando.value = false
        return
      }

      // La cuenta ya existe: se inicia sesión sola. Si eso fallara, se manda al login.
      try {
        await iniciarSesion(datos.email, datos.password)
        window.location.href = 'feed.html'
      } catch (e) {
        window.location.href = 'login.html'
      }
    }

    onMounted(cargarCategorias)

    return {
      esEmpresa, verClave, enviando, error, maxCategorias, datos, errores,
      categorias, categoriasError, elegidas, camposOpcionales,
      ubicacion, dialogoMapa, elMapa, mapaError, abrirMapa, cerrarMapa, confirmarUbicacion,
      cargarCategorias, cambiarTipo, alternarCategoria, enviar
    }
  }
}).mount('#app')
