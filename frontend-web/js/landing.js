// Página de inicio (landing). Vue 3 + datos reales del backend:
//   GET /api/categorias        -> filtros
//   GET /api/lugares?limite=6  -> tarjetas de lugares (con ?categoria=slug al filtrar)
const { createApp, ref, computed, onMounted } = Vue
const { api, sesion, cerrarSesion: cerrarSesionApi, imagen } = window.CeibaApi

createApp({
  setup() {
    const usuario = ref((sesion.leer() || {}).usuario || null)
    const categorias = ref([])
    const categoriaActiva = ref('')
    const lugares = ref([])
    const destacados = ref([]) // los 3 del hero: salen de la primera carga sin filtro
    const cargando = ref(true)
    const error = ref('')
    const anio = new Date().getFullYear()

    // Modo oscuro / claro (el mismo botón que tiene la app)
    const oscuro = ref(window.CeibaTema.esOscuro())
    window.addEventListener('ceibago-tema', () => (oscuro.value = window.CeibaTema.esOscuro()))
    const cambiarTema = () => window.CeibaTema.alternar()

    const primerNombre = computed(() => (usuario.value ? usuario.value.nombre.split(' ')[0] : ''))

    // Si el usuario cambia de filtro rápido, solo vale la última respuesta
    let ultimaPeticion = 0

    async function cargarLugares() {
      const numero = ++ultimaPeticion
      cargando.value = true
      error.value = ''
      try {
        const filtro = categoriaActiva.value ? '&categoria=' + encodeURIComponent(categoriaActiva.value) : ''
        const datos = await api('/lugares?limite=6' + filtro)
        if (numero !== ultimaPeticion) return
        lugares.value = datos.lugares
        if (!categoriaActiva.value && !destacados.value.length) {
          destacados.value = datos.lugares.slice(0, 3)
        }
      } catch (e) {
        if (numero !== ultimaPeticion) return
        error.value = e.message
      } finally {
        if (numero === ultimaPeticion) cargando.value = false
      }
    }

    async function cargarTodo() {
      // Las categorías no son críticas: si fallan, la página sigue y los lugares muestran el error
      api('/categorias')
        .then((d) => (categorias.value = d.categorias))
        .catch(() => {})
      await cargarLugares()
    }

    function elegirCategoria(slug) {
      categoriaActiva.value = slug
      cargarLugares()
    }

    async function cerrarSesion() {
      usuario.value = null
      await cerrarSesionApi()
    }

    // "Playa Tela" -> "PT"
    const iniciales = (nombre) =>
      nombre.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join('')

    const categoriasTexto = (l) =>
      l.categorias && l.categorias.length ? l.categorias.map((c) => c.nombre).join(', ') : l.tipo === 'empresa' ? 'Negocio local' : 'Destino'

    onMounted(() => {
      cargarTodo()

      // En el celular, cierra el menú al tocar un enlace
      const menu = document.getElementById('menu')
      menu.addEventListener('click', (e) => {
        if (e.target.closest('a.nav-link') && menu.classList.contains('show')) {
          bootstrap.Collapse.getOrCreateInstance(menu).hide()
        }
      })
    })

    return {
      usuario, primerNombre, categorias, categoriaActiva, lugares, destacados,
      cargando, error, anio, oscuro, cambiarTema,
      cargarTodo, elegirCategoria, cerrarSesion, imagen, iniciales, categoriasTexto
    }
  }
}).mount('#app')
