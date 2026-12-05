// Mi viaje: los lugares que guardaste. Datos del backend:
//   GET    /api/guardados         -> la lista (el más reciente primero)
//   DELETE /api/guardados/:id     -> quitar un lugar
// Se guarda desde el perfil / detalle de cada lugar (botón "Guardar").
const { createApp, ref, computed, onMounted } = Vue
const C = window.CeibaApi

const app = createApp({
  setup() {
    const usuario = ref((C.sesion.leer() || {}).usuario || null)
    const foto = computed(() => (usuario.value && usuario.value.foto ? C.imagen(usuario.value.foto) : ''))
    const lugares = ref([])
    const cargando = ref(!!usuario.value)
    const error = ref(false)
    const dialogoPublicar = ref(null)

    async function cargar() {
      if (!usuario.value) return
      cargando.value = true
      error.value = false
      try {
        const d = await C.apiAuth('/guardados?limite=50')
        lugares.value = d.lugares
      } catch (e) {
        if (e.estado === 401) {
          usuario.value = null // la sesión ya no sirve: se pide iniciar sesión
        } else {
          error.value = true
        }
      } finally {
        cargando.value = false
      }
    }

    // "Empresa · Playas, Naturaleza"
    const detalle = (l) =>
      [l.tipo === 'empresa' ? 'Empresa' : 'Destino']
        .concat((l.categorias || []).map((c) => c.nombre || c.slug))
        .join(' · ')

    // Se quita al instante; si el servidor falla, vuelve a su lugar
    async function quitar(l) {
      const posicion = lugares.value.indexOf(l)
      lugares.value = lugares.value.filter((x) => x.id !== l.id)
      try {
        await C.apiAuth('/guardados/' + l.id, { metodo: 'DELETE' })
      } catch (e) {
        lugares.value.splice(posicion, 0, l)
        C.aviso('No se pudo quitar de Mi viaje')
      }
    }

    function abrirPublicar() {
      if (!usuario.value) return window.irALogin()
      dialogoPublicar.value.abrir()
    }
    function alPublicar() {
      C.aviso('Publicación creada')
    }

    onMounted(() => {
      cargar()
      C.perfilSesion().then(() => {
        usuario.value = (C.sesion.leer() || {}).usuario || null
      })
    })

    return { usuario, foto, lugares, cargando, error, dialogoPublicar, cargar, quitar, detalle, abrirPublicar, alPublicar, imagen: C.imagen }
  }
})

window.registrarComponentes(app)
app.mount('#app')
