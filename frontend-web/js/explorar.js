// Explorar. Dos modos, igual que en la app:
//  - Normal: categorías, mapa con todos los lugares y "Destinos recomendados".
//  - Búsqueda (cuando se escribe algo): solo "Resultados" (o "Sin resultados").
// Datos del backend:
//   GET /api/categorias
//   GET /api/lugares?limite=50&categoria=slug      (modo normal)
//   GET /api/lugares?limite=50&q=texto             (búsqueda)
// El mapa es Leaflet + OpenStreetMap.
const { createApp, ref, computed, watch, nextTick, onMounted } = Vue
const C = window.CeibaApi

const CENTRO_LA_CEIBA = [15.7597, -86.7822]
const ESPERA_BUSQUEDA = 450 // ms después de dejar de escribir

const app = createApp({
  setup() {
    const usuario = ref((C.sesion.leer() || {}).usuario || null)
    const foto = computed(() => (usuario.value && usuario.value.foto ? C.imagen(usuario.value.foto) : ''))

    // ---- Modo normal ----
    const categorias = ref([])
    const categoriaSlug = ref('')
    const lugares = ref([]) // todos los lugares (para el mapa)
    const recomendados = ref([]) // solo destinos, los mejor calificados primero
    const cargando = ref(true)
    const error = ref(false)

    // ---- Modo búsqueda ----
    const texto = ref('')
    const resultados = ref([])
    const buscandoCargando = ref(false)
    const errorBusqueda = ref(false)

    const seleccionadoId = ref(null)
    const mapaError = ref(false)
    const elMapa = ref(null)
    const dialogoPublicar = ref(null)

    const buscando = computed(() => texto.value.trim() !== '')
    // Lo que se ve en la LISTA: resultados de la búsqueda o destinos recomendados.
    // El MAPA siempre muestra todos los lugares (o los resultados cuando se busca).
    const enLista = computed(() => (buscando.value ? resultados.value : recomendados.value))
    const visibles = computed(() => (buscando.value ? resultados.value : lugares.value))
    const enCarga = computed(() => (buscando.value ? buscandoCargando.value : cargando.value))
    const enError = computed(() => (buscando.value ? errorBusqueda.value : error.value))
    const seleccionado = computed(() => visibles.value.find((l) => l.id === seleccionadoId.value) || null)

    // ---------- Textos de cada lugar ----------
    const tieneUbicacion = (l) => l.latitud != null && l.longitud != null
    const nota = (l) => Number(l.promedio).toFixed(1) + ' (' + l.total_resenas + ')'
    function detalle(l) {
      const partes = []
      if (buscando.value) partes.push(l.tipo === 'empresa' ? 'Empresa' : 'Destino')
      for (const c of l.categorias || []) partes.push(c.nombre || c.slug)
      if (partes.length === (buscando.value ? 1 : 0) && l.direccion) partes.push(l.direccion)
      return partes.join(' · ')
    }

    // ---------- Carga de datos ----------
    let peticion = 0
    async function cargarLugares() {
      const numero = ++peticion
      cargando.value = true
      error.value = false
      try {
        const filtro = categoriaSlug.value ? '&categoria=' + encodeURIComponent(categoriaSlug.value) : ''
        const [todos, mejores] = await Promise.all([
          C.api('/lugares?limite=50' + filtro),
          C.api('/lugares?limite=10&tipo=destino&orden=recomendados' + filtro)
        ])
        if (numero !== peticion) return
        lugares.value = todos.lugares
        recomendados.value = mejores.lugares
      } catch (e) {
        if (numero !== peticion) return
        error.value = true
      } finally {
        if (numero === peticion) cargando.value = false
      }
    }

    function cargarTodo() {
      // Las categorías no son críticas: si fallan, igual se ven los lugares
      C.api('/categorias').then((d) => (categorias.value = d.categorias)).catch(() => {})
      return cargarLugares()
    }

    function elegirCategoria(slug) {
      if (slug === categoriaSlug.value) return
      categoriaSlug.value = slug
      cargarLugares()
    }

    let peticionBusqueda = 0
    async function buscar() {
      const consulta = texto.value.trim()
      if (!consulta) return
      const numero = ++peticionBusqueda
      buscandoCargando.value = true
      errorBusqueda.value = false
      try {
        const d = await C.api('/lugares?limite=50&q=' + encodeURIComponent(consulta))
        if (numero !== peticionBusqueda || texto.value.trim() !== consulta) return // ya escribió otra cosa
        resultados.value = d.lugares
        buscandoCargando.value = false
      } catch (e) {
        if (numero !== peticionBusqueda || texto.value.trim() !== consulta) return
        errorBusqueda.value = true
        buscandoCargando.value = false
      }
    }

    // Cada letra: cambia de modo al instante y busca cuando deja de escribir
    let espera = null
    watch(texto, () => {
      clearTimeout(espera)
      seleccionadoId.value = null
      if (buscando.value) {
        buscandoCargando.value = true
        errorBusqueda.value = false
        espera = setTimeout(buscar, ESPERA_BUSQUEDA)
      } else {
        peticionBusqueda++
        resultados.value = []
        buscandoCargando.value = false
        errorBusqueda.value = false
      }
    })

    function limpiarBusqueda() {
      texto.value = ''
    }

    // ---------- Mapa ----------
    let mapa = null
    let capa = null

    function iniciarMapa() {
      if (typeof L === 'undefined') {
        mapaError.value = true
        return
      }
      mapa = L.map(elMapa.value, { scrollWheelZoom: true }).setView(CENTRO_LA_CEIBA, 11)
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'
      }).addTo(mapa)
      capa = L.layerGroup().addTo(mapa)
      mapa.on('click', () => {
        seleccionadoId.value = null
        pintar(false)
      })
      pintar(true)
    }

    const icono = (activo) =>
      L.divIcon({
        className: 'pin' + (activo ? ' activo' : ''),
        html: '<i class="bi bi-geo-alt-fill"></i>',
        iconSize: [48, 48],
        iconAnchor: [24, 44]
      })

    // Dibuja los marcadores de los lugares que se están mostrando
    function pintar(ajustar) {
      if (!mapa) return
      capa.clearLayers()
      for (const l of visibles.value) {
        if (!tieneUbicacion(l)) continue
        L.marker([l.latitud, l.longitud], { icon: icono(l.id === seleccionadoId.value), title: l.nombre, alt: l.nombre })
          .on('click', () => seleccionar(l, false))
          .addTo(capa)
      }
      if (ajustar) ajustarMapa()
    }

    // Encuadra el mapa para que se vean todos los lugares con ubicación
    function ajustarMapa() {
      if (!mapa) return
      const puntos = visibles.value.filter(tieneUbicacion).map((l) => [l.latitud, l.longitud])
      if (!puntos.length) mapa.setView(CENTRO_LA_CEIBA, 11)
      else if (puntos.length === 1) mapa.setView(puntos[0], 13)
      else mapa.fitBounds(puntos, { padding: [40, 40], maxZoom: 14 })
    }

    // Marca un lugar (tarjeta sobre el mapa) y centra el mapa en él
    function seleccionar(l, desdeLista) {
      seleccionadoId.value = l.id
      pintar(false)
      const enCelular = window.matchMedia('(max-width: 991.98px)').matches
      if (mapa && tieneUbicacion(l)) {
        // En el celular la tarjeta del lugar tapa la parte baja del mapa: se corre el centro
        // para que el pin quede arriba, a la vista.
        const punto = mapa.project([l.latitud, l.longitud], 14).add([0, enCelular ? 70 : 0])
        mapa.setView(mapa.unproject(punto, 14), 14, { animate: true })
      }
      // En el celular el mapa queda arriba: se sube para que se vea
      if (desdeLista && enCelular && elMapa.value) {
        elMapa.value.scrollIntoView({ behavior: 'smooth', block: 'center' })
      }
    }

    // Cuando cambian los lugares mostrados, se vuelve a dibujar y encuadrar
    watch(visibles, () => {
      if (seleccionadoId.value && !seleccionado.value) seleccionadoId.value = null
      pintar(true)
    })
    // En el celular el mapa se esconde al buscar: al volver hay que recalcular su tamaño
    watch(buscando, async () => {
      await nextTick()
      if (mapa) {
        mapa.invalidateSize()
        ajustarMapa()
      }
    })

    // ---------- Otras acciones ----------
    function abrirPublicar() {
      if (!usuario.value) {
        window.location.href = 'login.html?volver=explorar.html'
        return
      }
      dialogoPublicar.value.abrir()
    }
    function alPublicar() {
      C.aviso('Publicación creada')
    }

    onMounted(() => {
      // Vue muestra la página (quita v-cloak) justo DESPUÉS de este momento. Si el mapa se crea ahora,
      // Leaflet mide un contenedor oculto de 0x0 y coloca mal todo. Por eso se espera al siguiente cuadro.
      requestAnimationFrame(() => {
        iniciarMapa()
        // Si el contenedor cambia de tamaño (girar el celular, cargar fuentes, mostrar/ocultar), se reajusta
        if (mapa && window.ResizeObserver) new ResizeObserver(() => mapa.invalidateSize()).observe(elMapa.value)
      })
      cargarTodo()
      C.perfilSesion().then(() => {
        usuario.value = (C.sesion.leer() || {}).usuario || null
      })
    })

    return {
      usuario, foto, categorias, categoriaSlug, texto, buscando, visibles, enLista, enCarga, enError, seleccionado, seleccionadoId,
      mapaError, elMapa, dialogoPublicar,
      imagen: C.imagen, tieneUbicacion, nota, detalle,
      cargarLugares, buscar, elegirCategoria, limpiarBusqueda, seleccionar, pintar, abrirPublicar, alPublicar
    }
  }
})

window.registrarComponentes(app)
app.mount('#app')
