// Perfil. Una sola página para varios casos:
//   perfil.html          -> MI perfil (turista: /usuarios/:id, lugar turístico: /lugares/mio). Pide sesión.
//   perfil?u=5           -> perfil público de un turista
//   perfil?l=3           -> un lugar: si es EMPRESA se ve su perfil; si es DESTINO, su detalle
//                           (igual que la app: empresa -> perfil, destino -> detalle)
// Datos del backend:
//   GET /api/usuarios/:id            GET /api/lugares/:id   GET /api/lugares/mio
//   GET /api/publicaciones?usuario_id=  /  ?lugar_id=&autor=empresas|turistas
//   GET/POST/DELETE /api/guardados/:id     (Guardar en Mi viaje)
//   GET/POST /api/lugares/:id/resenas      (reseñas)
//   PUT /api/usuarios/me   PUT /api/lugares/mio   (editar perfil)
const { createApp, ref, computed, onMounted } = Vue
const C = window.CeibaApi

const app = createApp({
  setup() {
    const usuario = ref((C.sesion.leer() || {}).usuario || null)
    const fotoSesion = computed(() => (usuario.value && usuario.value.foto ? C.imagen(usuario.value.foto) : ''))

    // ---- ¿De quién es este perfil? ----
    const params = new URLSearchParams(location.search)
    const idUsuario = parseInt(params.get('u'), 10) || null
    const idLugar = parseInt(params.get('l'), 10) || null

    let objetivo
    if (idLugar) objetivo = { tipo: 'lugar', id: idLugar }
    else if (idUsuario) objetivo = { tipo: 'usuario', id: idUsuario }
    else if (!usuario.value) {
      // MI perfil necesita sesión
      window.location.replace('login.html?volver=perfil.html')
    } else if (usuario.value.rol === 'empresa') objetivo = { tipo: 'lugar', mio: true }
    else objetivo = { tipo: 'usuario', id: usuario.value.id }

    const modo = objetivo ? objetivo.tipo : 'usuario'
    const cargando = ref(true)
    const error = ref('')
    const perfil = ref(null) // turista
    const lugar = ref(null) // lugar turístico
    const fotos = ref([]) // turista
    const propias = ref([]) // empresa: las que publicó el lugar
    const etiquetadas = ref([]) // empresa: donde lo etiquetaron
    const visitantes = ref([]) // destino: fotos de visitantes
    const pestana = ref(0)
    const fotoRota = ref(false)
    const guardado = ref(false)
    const guardando = ref(false)

    const dialogoPublicar = ref(null)
    const dialogoDetalle = ref(null)
    const dialogoResenas = ref(null)
    const dialogoResena = ref(null)
    const dialogoEditarPerfil = ref(null)
    const dialogoEditarLugar = ref(null)

    async function cargar() {
      if (!objetivo) return
      cargando.value = true
      error.value = ''
      fotoRota.value = false
      try {
        if (objetivo.tipo === 'usuario') {
          const [u, p] = await Promise.all([
            C.api('/usuarios/' + objetivo.id),
            C.apiAuth('/publicaciones?usuario_id=' + objetivo.id + '&limite=30')
          ])
          perfil.value = u.usuario
          fotos.value = p.publicaciones
          document.title = u.usuario.nombre + ' | CeibaGo'
        } else {
          const d = objetivo.mio ? await C.apiAuth('/lugares/mio') : await C.api('/lugares/' + objetivo.id)
          lugar.value = d.lugar
          document.title = d.lugar.nombre + ' | CeibaGo'
          if (d.lugar.tipo === 'empresa') {
            const [a, b] = await Promise.all([
              C.apiAuth('/publicaciones?lugar_id=' + d.lugar.id + '&autor=empresas&limite=30'),
              C.apiAuth('/publicaciones?lugar_id=' + d.lugar.id + '&autor=turistas&limite=30')
            ])
            propias.value = a.publicaciones
            etiquetadas.value = b.publicaciones
          } else {
            const v = await C.apiAuth('/publicaciones?lugar_id=' + d.lugar.id + '&limite=30')
            visitantes.value = v.publicaciones
          }
          cargarGuardado()
        }
      } catch (e) {
        if (e.estado === 401 && objetivo.mio) {
          window.location.replace('login.html?volver=perfil.html')
          return
        }
        error.value =
          e.estado === 404
            ? 'No encontramos este perfil.'
            : modo === 'lugar'
              ? 'No se pudo cargar este lugar. Revisa que el backend esté encendido.'
              : 'No se pudo cargar este perfil. Revisa que el backend esté encendido.'
      } finally {
        cargando.value = false
      }
    }

    // ¿Ya lo guardé en Mi viaje? (solo si hay sesión y el lugar no es mío)
    async function cargarGuardado() {
      guardado.value = false
      if (!usuario.value || dueno.value) return
      try {
        const d = await C.apiAuth('/guardados/' + lugar.value.id)
        guardado.value = d.guardado === true
      } catch (e) {
        guardado.value = false
      }
    }

    // ---- ¿Es mío? ----
    const dueno = computed(() => {
      if (!usuario.value) return false
      if (modo === 'usuario') return !!perfil.value && perfil.value.id === usuario.value.id
      return !!lugar.value && lugar.value.usuario_id === usuario.value.id
    })
    const esDestino = computed(() => modo === 'lugar' && !!lugar.value && lugar.value.tipo !== 'empresa')

    // ---- Datos que usa la plantilla ----
    const nombre = computed(() => (modo === 'usuario' ? perfil.value : lugar.value).nombre)
    const verificado = computed(() => modo === 'lugar' && !!lugar.value.verificado)
    const fotoPerfil = computed(() => (modo === 'usuario' ? perfil.value.foto_perfil : lugar.value.foto_portada))
    const descripcion = computed(() => (modo === 'usuario' ? perfil.value.biografia : lugar.value.descripcion))
    const rolTexto = computed(() => {
      if (modo === 'usuario') return perfil.value.rol === 'empresa' ? 'Lugar turístico' : 'Turista'
      return lugar.value.tipo === 'empresa' ? 'Lugar turístico' : 'Destino'
    })
    // Portada de un destino: su foto o, si no tiene, la primera de los visitantes
    const portada = computed(() => {
      if (!lugar.value) return null
      return lugar.value.foto_portada || (visitantes.value[0] ? visitantes.value[0].imagen : null)
    })

    const numeros = computed(() => {
      if (modo === 'usuario') {
        const p = perfil.value
        const lista = [
          { valor: p.total_publicaciones, etiqueta: 'Publicaciones' },
          { valor: p.total_likes, etiqueta: 'Me gusta' }
        ]
        // "Lugares" son los guardados en Mi viaje: solo los ve su dueño (igual que la app)
        if (dueno.value) lista.push({ valor: p.total_lugares, etiqueta: 'Lugares' })
        return lista
      }
      const l = lugar.value
      return [
        { valor: l.total_likes, etiqueta: 'Me gusta' },
        { valor: l.total_publicaciones, etiqueta: 'Publicaciones' },
        {
          valor: l.promedio != null ? Number(l.promedio).toFixed(1) : '–',
          etiqueta: 'Reseñas (' + l.total_resenas + ')',
          estrella: l.promedio != null,
          accion: true // al tocarlo se abren las reseñas
        }
      ]
    })

    const chips = computed(() => {
      const l = lugar.value
      const lista = []
      if (l.horario) lista.push({ icono: 'bi-clock', texto: l.horario })
      for (const c of l.categorias || []) lista.push({ texto: c.nombre || c.slug })
      return lista
    })

    const enlaceMapa = computed(() => {
      const l = lugar.value
      return l && l.latitud != null && l.longitud != null
        ? 'https://www.google.com/maps/search/?api=1&query=' + l.latitud + ',' + l.longitud
        : ''
    })
    const enlaceTelefono = computed(() => 'tel:' + ((lugar.value && lugar.value.telefono) || '').replace(/[^0-9+]/g, ''))

    // ---- Fotografías ----
    const lista = computed(() => {
      if (esDestino.value) return visitantes.value
      if (modo === 'usuario') return fotos.value
      return pestana.value === 0 ? propias.value : etiquetadas.value
    })
    const textoVacio = computed(() => {
      if (modo === 'usuario') {
        return dueno.value
          ? 'Aún no has publicado fotos.\nToca Crear y comparte tu primer viaje.'
          : 'Aún no ha publicado fotos.'
      }
      return pestana.value === 0 ? 'Aún no ha publicado fotos.' : 'Nadie ha etiquetado este lugar todavía.'
    })

    // ---- Acciones ----
    function alternarLike(p) {
      return window.alternarLike(p, usuario.value)
    }
    function abrirDetalle(p) {
      dialogoDetalle.value.abrir(p)
    }
    function abrirPublicar() {
      if (!usuario.value) return window.irALogin()
      dialogoPublicar.value.abrir()
    }
    function alPublicar() {
      C.aviso('Publicación creada')
      cargar()
    }
    function alEliminar() {
      C.aviso('Publicación eliminada')
      cargar()
    }

    function verResenas() {
      dialogoResenas.value.abrir(lugar.value.id, lugar.value.nombre)
    }
    function dejarResena() {
      if (!usuario.value) return window.irALogin()
      if (usuario.value.rol === 'empresa') return C.aviso('Solo los turistas pueden dejar reseñas')
      dialogoResena.value.abrir(lugar.value.id)
    }
    function alResenaEnviada() {
      C.aviso('¡Gracias por tu reseña!')
      cargar() // recarga para actualizar promedio y total
    }

    async function alternarGuardado() {
      if (!usuario.value) {
        C.aviso('Inicia sesión para guardar lugares en tu viaje')
        return setTimeout(window.irALogin, 1300)
      }
      if (guardando.value) return
      guardando.value = true
      try {
        await C.apiAuth('/guardados/' + lugar.value.id, { metodo: guardado.value ? 'DELETE' : 'POST' })
        guardado.value = !guardado.value
        C.aviso(guardado.value ? 'Guardado en Mi viaje' : 'Quitado de Mi viaje')
      } catch (e) {
        if (e.estado === 401) return window.irALogin()
        C.aviso('No se pudo guardar')
      } finally {
        guardando.value = false
      }
    }

    function editarPerfil() {
      if (modo === 'usuario') dialogoEditarPerfil.value.abrir(perfil.value)
      else dialogoEditarLugar.value.abrir(lugar.value)
    }
    function alEditado() {
      C.aviso('Perfil actualizado')
      usuario.value = (C.sesion.leer() || {}).usuario || null // nombre y foto nuevos en la barra
      cargar()
    }

    async function salir() {
      await C.cerrarSesion()
      window.location.href = 'feed.html'
    }

    onMounted(() => {
      cargar()
      // La foto de la burbuja sale de /api/auth/perfil
      C.perfilSesion().then(() => {
        usuario.value = (C.sesion.leer() || {}).usuario || null
      })
    })

    return {
      usuario, fotoSesion, modo, cargando, error, lugar, pestana, fotoRota, dueno, esDestino, guardado, guardando,
      nombre, verificado, fotoPerfil, descripcion, rolTexto, portada, numeros, chips,
      enlaceMapa, enlaceTelefono, lista, textoVacio,
      dialogoPublicar, dialogoDetalle, dialogoResenas, dialogoResena, dialogoEditarPerfil, dialogoEditarLugar,
      cargar, alternarLike, abrirDetalle, abrirPublicar, alPublicar, alEliminar, verResenas, dejarResena,
      alResenaEnviada, alternarGuardado, editarPerfil, alEditado, salir, imagen: C.imagen
    }
  }
})

window.registrarComponentes(app)
app.mount('#app')
