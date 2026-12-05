// Feed principal (inicio). Datos reales del backend:
//   GET    /api/publicaciones?autor=&pagina=&limite=   -> el feed
//   POST   /api/publicaciones/:id/like                 -> me gusta
//   DELETE /api/publicaciones/:id/like                 -> quitar me gusta
// Crear publicación y ver el detalle viven en js/componentes.js
const { createApp, ref, computed, onMounted } = Vue
const C = window.CeibaApi

const POR_PAGINA = 20

const app = createApp({
  setup() {
    const usuario = ref((C.sesion.leer() || {}).usuario || null)
    const foto = computed(() => (usuario.value && usuario.value.foto ? C.imagen(usuario.value.foto) : ''))

    // (texto que se ve, valor que se manda al backend), igual que en la app
    const filtros = [
      { texto: 'Todos', valor: '' },
      { texto: 'Turistas', valor: 'turistas' },
      { texto: 'Empresas', valor: 'empresas' }
    ]
    const autor = ref('')
    const publicaciones = ref([])
    const cargando = ref(true)
    const cargandoMas = ref(false)
    const error = ref(false)
    const hayMas = ref(false)
    const pagina = ref(1)

    const dialogoPublicar = ref(null)
    const dialogoDetalle = ref(null)

    let ultimaPeticion = 0 // si cambias de filtro rápido, solo vale la última respuesta

    function irALogin() {
      window.location.href = 'login.html?volver=feed.html'
    }

    // reiniciar = true: empieza de cero. false: agrega la siguiente página.
    async function cargar(reiniciar) {
      const numero = ++ultimaPeticion
      const siguiente = reiniciar ? 1 : pagina.value + 1
      if (reiniciar) {
        cargando.value = true
        error.value = false
      } else {
        cargandoMas.value = true
      }
      try {
        const filtro = autor.value ? '&autor=' + autor.value : ''
        const d = await C.apiAuth('/publicaciones?pagina=' + siguiente + '&limite=' + POR_PAGINA + filtro)
        if (numero !== ultimaPeticion) return
        publicaciones.value = reiniciar ? d.publicaciones : publicaciones.value.concat(d.publicaciones)
        pagina.value = siguiente
        hayMas.value = d.publicaciones.length === POR_PAGINA
      } catch (e) {
        if (numero !== ultimaPeticion) return
        if (reiniciar) error.value = true
        else C.aviso(e.message)
      } finally {
        if (numero === ultimaPeticion) {
          cargando.value = false
          cargandoMas.value = false
          // Si la sesión ya no se pudo renovar, la web lo nota aquí
          if (usuario.value && !C.sesion.leer()) usuario.value = null
        }
      }
    }

    function elegirAutor(valor) {
      if (autor.value === valor) return
      autor.value = valor
      cargar(true)
    }

    // Me gusta (la lógica está en js/componentes.js, igual que en el perfil)
    function alternarLike(p) {
      return window.alternarLike(p, usuario.value)
    }

    function abrirPublicar() {
      if (!usuario.value) return irALogin()
      dialogoPublicar.value.abrir()
    }

    function abrirDetalle(p) {
      dialogoDetalle.value.abrir(p)
    }

    function alPublicar() {
      C.aviso('Publicación creada')
      window.scrollTo({ top: 0, behavior: 'smooth' })
      cargar(true)
    }

    function alEliminar(id) {
      publicaciones.value = publicaciones.value.filter((p) => p.id !== id)
      C.aviso('Publicación eliminada')
    }

    onMounted(() => {
      cargar(true)
      // La foto de la burbuja sale de /api/auth/perfil
      C.perfilSesion().then(() => {
        usuario.value = (C.sesion.leer() || {}).usuario || null
      })
    })

    return {
      usuario, foto, filtros, autor, publicaciones, cargando, cargandoMas, error, hayMas,
      dialogoPublicar, dialogoDetalle,
      cargar, elegirAutor, alternarLike, abrirPublicar, abrirDetalle, alPublicar, alEliminar
    }
  }
})

window.registrarComponentes(app)
app.mount('#app')
