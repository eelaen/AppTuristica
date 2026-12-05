// Piezas de pantalla que comparten el feed, Explorar, Mi viaje y el perfil.
// Cada una "no sabe" de qué página viene: recibe datos y avisa qué pasó (emit).
;(function () {
  var C = window.CeibaApi

  var TIPOS = ['image/jpeg', 'image/png', 'image/webp']
  var MAX_BYTES = 5 * 1024 * 1024

  // Para volver a esta misma página después de iniciar sesión
  function paginaActual() {
    return encodeURIComponent(location.pathname.split('/').pop() + location.search)
  }
  function irALogin() {
    window.location.href = 'login.html?volver=' + paginaActual()
  }

  // ===================================================================
  // Elegir y revisar una foto (la usan Publicar, Editar perfil y Editar lugar).
  // Revisa lo mismo que la app: JPG/PNG/WEBP y máximo 5 MB.
  // ===================================================================
  var FotoMixin = {
    data: function () {
      return { archivo: null, vistaPrevia: '', errorFoto: '', arrastrando: false }
    },
    methods: {
      liberarFoto: function () {
        if (this.vistaPrevia) URL.revokeObjectURL(this.vistaPrevia)
        this.archivo = null
        this.vistaPrevia = ''
        this.errorFoto = ''
      },
      tomarArchivo: function (f) {
        this.errorFoto = ''
        if (!f) return
        if (TIPOS.indexOf(f.type) === -1) {
          this.errorFoto = 'Elige una imagen JPG, PNG o WEBP'
          return
        }
        if (f.size > MAX_BYTES) {
          this.errorFoto = 'La imagen supera los 5 MB'
          return
        }
        if (this.vistaPrevia) URL.revokeObjectURL(this.vistaPrevia)
        this.archivo = f
        this.vistaPrevia = URL.createObjectURL(f)
      },
      elegir: function (e) {
        this.tomarArchivo(e.target.files[0])
        e.target.value = ''
      },
      soltar: function (e) {
        this.arrastrando = false
        this.tomarArchivo(e.dataTransfer.files[0])
      }
    }
  }

  // ===================================================================
  // Avatar: la foto, o la silueta gris de la app cuando no hay foto
  // ===================================================================
  var AvatarPerfil = {
    props: { foto: String, src: String, tamano: { type: Number, default: 44 } },
    data: function () {
      return { rota: false }
    },
    computed: {
      url: function () {
        return this.src || C.imagen(this.foto) || ''
      }
    },
    watch: {
      url: function () {
        this.rota = false
      }
    },
    template: `
      <span class="avatar" :style="tamano ? { '--t': tamano + 'px' } : null">
        <img v-if="url && !rota" :src="url" alt="" @error="rota = true">
        <span v-else class="avatar-silueta" aria-hidden="true"></span>
      </span>`
  }

  // ===================================================================
  // Barra superior. En TODAS las páginas es igual: ocupa todo el ancho y se queda
  // fija arriba. En el celular los accesos pasan a una barra inferior (como la app).
  // ===================================================================
  var BarraApp = {
    props: { usuario: Object, foto: String, activa: String },
    emits: ['crear'],
    data: function () {
      return { oscuro: window.CeibaTema.esOscuro() }
    },
    mounted: function () {
      document.body.classList.add('con-tabs')
      var self = this
      this._alCambiarTema = function () {
        self.oscuro = window.CeibaTema.esOscuro()
      }
      window.addEventListener('ceibago-tema', this._alCambiarTema)
    },
    beforeUnmount: function () {
      window.removeEventListener('ceibago-tema', this._alCambiarTema)
    },
    computed: {
      volver: function () {
        return paginaActual()
      }
    },
    methods: {
      irALogin: irALogin,
      cambiarTema: function () {
        window.CeibaTema.alternar()
      }
    },
    template: `
        <header class="app-barra">
          <div class="app-barra-fila">
            <a class="app-marca" href="feed.html" aria-label="CeibaGo, ir al inicio">CEIBAGO</a>

            <nav class="app-nav d-none d-md-flex" aria-label="Secciones">
              <a class="app-enlace" :class="{ activo: activa === 'inicio' }" href="feed.html"
                 :aria-current="activa === 'inicio' ? 'page' : null">Inicio</a>
              <a class="app-enlace" :class="{ activo: activa === 'explorar' }" href="explorar.html"
                 :aria-current="activa === 'explorar' ? 'page' : null"><i class="bi bi-compass" aria-hidden="true"></i>Explorar</a>
              <a class="app-enlace" :class="{ activo: activa === 'viaje' }" href="mi-viaje.html"
                 :aria-current="activa === 'viaje' ? 'page' : null"><i class="bi bi-bookmark" aria-hidden="true"></i>Mi viaje</a>
            </nav>

            <div class="app-acciones">
              <button type="button" class="btn-tema" @click="cambiarTema"
                      :aria-label="oscuro ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'"
                      :title="oscuro ? 'Modo claro' : 'Modo oscuro'">
                <i class="bi" :class="oscuro ? 'bi-sun' : 'bi-moon'" aria-hidden="true"></i>
              </button>

              <template v-if="usuario">
                <button type="button" class="btn btn-ceiba btn-crear d-none d-md-inline-flex" @click="$emit('crear')">
                  <i class="bi bi-plus-square me-2" aria-hidden="true"></i>Crear
                </button>
                <a class="burbuja" :class="{ activa: activa === 'perfil' }" href="perfil.html" aria-label="Mi perfil" title="Mi perfil">
                  <avatar-perfil :src="foto" :tamano="38"></avatar-perfil>
                </a>
              </template>
              <template v-else>
                <a class="btn btn-suave btn-sm" :href="'login.html?volver=' + volver">Iniciar sesión</a>
                <a class="btn btn-ceiba btn-sm d-none d-md-inline-flex" href="registro.html">Crear cuenta</a>
              </template>
            </div>
          </div>
        </header>

        <!-- Celular: barra inferior con las mismas secciones que la app -->
        <nav class="app-tabs d-md-none" aria-label="Secciones">
          <a class="app-tab" :class="{ activo: activa === 'inicio' }" href="feed.html" :aria-current="activa === 'inicio' ? 'page' : null">
            <i class="bi" :class="activa === 'inicio' ? 'bi-house-fill' : 'bi-house'" aria-hidden="true"></i><span>Inicio</span>
          </a>
          <a class="app-tab" :class="{ activo: activa === 'explorar' }" href="explorar.html" :aria-current="activa === 'explorar' ? 'page' : null">
            <i class="bi" :class="activa === 'explorar' ? 'bi-compass-fill' : 'bi-compass'" aria-hidden="true"></i><span>Explorar</span>
          </a>
          <button type="button" class="app-tab app-tab-crear" @click="usuario ? $emit('crear') : irALogin()">
            <i class="bi bi-plus-square" aria-hidden="true"></i><span>Crear</span>
          </button>
          <a class="app-tab" :class="{ activo: activa === 'viaje' }" href="mi-viaje.html" :aria-current="activa === 'viaje' ? 'page' : null">
            <i class="bi" :class="activa === 'viaje' ? 'bi-bookmark-fill' : 'bi-bookmark'" aria-hidden="true"></i><span>Mi viaje</span>
          </a>
          <a class="app-tab" :class="{ activo: activa === 'perfil' }" :href="usuario ? 'perfil.html' : 'login.html?volver=perfil.html'"
             :aria-current="activa === 'perfil' ? 'page' : null">
            <i class="bi" :class="activa === 'perfil' ? 'bi-person-fill' : 'bi-person'" aria-hidden="true"></i><span>Perfil</span>
          </a>
        </nav>`
  }

  // ===================================================================
  // Tarjeta del feed (la misma de la app: autor, foto, oferta, texto, acciones)
  // ===================================================================
  var TarjetaPublicacion = {
    props: { p: { type: Object, required: true } },
    emits: ['like', 'abrir'],
    data: function () {
      return { fotoRota: false }
    },
    computed: {
      esEmpresa: function () {
        return this.p.usuario_rol === 'empresa'
      },
      foto: function () {
        return C.imagen(this.p.imagen)
      },
      enlaceCuenta: function () {
        return this.esEmpresa && this.p.lugar_id ? 'perfil?l=' + this.p.lugar_id : 'perfil?u=' + this.p.usuario_id
      }
    },
    template: `
      <article class="pub">
        <a class="pub-autor" :href="enlaceCuenta">
          <avatar-perfil :foto="p.autor_foto" :tamano="44"></avatar-perfil>
          <span class="pub-autor-texto">
            <strong class="pub-nombre">
              <span class="text-truncate">{{ p.usuario_nombre }}</span>
              <i v-if="p.autor_verificado" class="bi bi-patch-check-fill verificado" title="Verificado"></i>
            </strong>
            <span class="pub-meta text-truncate">{{ esEmpresa ? 'Empresa' : 'Turista' }} · {{ p.ubicacion || 'La Ceiba, Honduras' }}</span>
          </span>
        </a>

        <button type="button" class="pub-foto" @click="$emit('abrir', p)" :aria-label="'Abrir la publicación de ' + p.usuario_nombre">
          <img v-if="!fotoRota" :src="foto" :alt="'Foto publicada por ' + p.usuario_nombre" loading="lazy" @error="fotoRota = true">
          <span v-else class="foto-rota"><i class="bi bi-image" aria-hidden="true"></i></span>
        </button>

        <span v-if="p.tipo === 'oferta'" class="etiqueta-oferta">Oferta especial</span>
        <p v-if="p.descripcion" class="pub-texto">{{ p.descripcion }}</p>

        <div class="pub-acciones">
          <button type="button" class="pub-accion" :class="{ activo: p.yo_di_like }" :aria-pressed="p.yo_di_like"
                  :aria-label="p.yo_di_like ? 'Quitar me gusta' : 'Me gusta'" @click="$emit('like', p)">
            <i class="bi" :class="p.yo_di_like ? 'bi-heart-fill' : 'bi-heart'" aria-hidden="true"></i>
            <span>{{ p.likes }}</span>
          </button>
          <button type="button" class="pub-accion" @click="$emit('abrir', p)" aria-label="Ver comentarios">
            <i class="bi bi-chat" aria-hidden="true"></i>
            <span>{{ p.comentarios }}</span>
          </button>
        </div>

        <button type="button" class="pub-completa" @click="$emit('abrir', p)">Ver publicación completa</button>
        <a v-if="esEmpresa && p.lugar_id" class="btn btn-suave w-100 mt-2" :href="'perfil?l=' + p.lugar_id">Ver empresa y contacto</a>
      </article>`
  }

  // ===================================================================
  // Diálogo "Nueva publicación"
  //   Turista: foto + lugar (opcional, se busca escribiendo) + descripción
  //   Empresa: se publica en su propio lugar
  // POST /api/publicaciones (form-data: imagen, lugar_id?, descripcion?)
  // ===================================================================
  var DialogoPublicar = {
    mixins: [FotoMixin],
    props: { usuario: Object },
    emits: ['publicada'],
    data: function () {
      return {
        descripcion: '', enviando: false, error: '', errorFotoVacia: '',
        // Buscador de lugar
        busqueda: '', sugerencias: [], buscandoLugar: false, sinResultados: false, lugarElegido: null
      }
    },
    computed: {
      esEmpresa: function () {
        return this.usuario && this.usuario.rol === 'empresa'
      }
    },
    methods: {
      abrir: function () {
        this.reiniciar()
        this.$refs.d.showModal()
      },
      cerrar: function () {
        this.$refs.d.close()
      },
      reiniciar: function () {
        this.liberarFoto()
        this.descripcion = ''
        this.error = this.errorFotoVacia = ''
        this.enviando = false
        this.busqueda = ''
        this.sugerencias = []
        this.buscandoLugar = false
        this.sinResultados = false
        this.lugarElegido = null
        clearTimeout(this._espera)
      },
      clicFondo: function (e) {
        if (e.target === this.$refs.d && !this.enviando) this.cerrar()
      },
      // Busca lugares cuando deja de escribir (como la app: máximo 6 sugerencias)
      alEscribirLugar: function () {
        var self = this
        clearTimeout(this._espera)
        var consulta = this.busqueda.trim()
        if (!consulta) {
          this.sugerencias = []
          this.buscandoLugar = false
          this.sinResultados = false
          return
        }
        this.buscandoLugar = true
        this._espera = setTimeout(async function () {
          try {
            var d = await C.api('/lugares?limite=6&q=' + encodeURIComponent(consulta))
            if (self.busqueda.trim() !== consulta) return
            self.sugerencias = d.lugares
            self.sinResultados = d.lugares.length === 0
          } catch (e) {
            if (self.busqueda.trim() !== consulta) return
            self.sugerencias = []
            self.sinResultados = true
          } finally {
            if (self.busqueda.trim() === consulta) self.buscandoLugar = false
          }
        }, 350)
      },
      elegirLugar: function (l) {
        this.lugarElegido = l
        this.busqueda = ''
        this.sugerencias = []
        this.sinResultados = false
      },
      quitarLugar: function () {
        this.lugarElegido = null
      },
      async enviar() {
        this.error = ''
        this.errorFotoVacia = !this.archivo ? 'Elige una foto para publicar' : ''
        if (this.errorFotoVacia) return

        var datos = new FormData()
        datos.append('imagen', this.archivo)
        // La empresa no manda lugar: el backend usa el suyo
        if (!this.esEmpresa && this.lugarElegido) datos.append('lugar_id', this.lugarElegido.id)
        if (this.descripcion.trim()) datos.append('descripcion', this.descripcion.trim())

        this.enviando = true
        try {
          await C.apiAuth('/publicaciones', { metodo: 'POST', formulario: datos })
          this.cerrar()
          this.$emit('publicada')
        } catch (e) {
          if (e.estado === 401) return irALogin()
          this.error = e.message
          this.enviando = false
        }
      }
    },
    template: `
      <dialog ref="d" class="dialogo dialogo-estrecho" aria-labelledby="pub-titulo" @close="reiniciar" @click="clicFondo">
        <form class="dialogo-caja" @submit.prevent="enviar" novalidate>
          <div class="dialogo-cabecera">
            <h2 id="pub-titulo">Nueva publicación</h2>
            <button type="button" class="btn-cerrar" @click="cerrar" aria-label="Cerrar"><i class="bi bi-x-lg" aria-hidden="true"></i></button>
          </div>

          <div class="dialogo-cuerpo">
            <div v-if="error" class="alert alert-danger" role="alert">{{ error }}</div>

            <label class="zona-foto" :class="{ arrastrando: arrastrando, 'con-foto': vistaPrevia }"
                   @dragover.prevent="arrastrando = true" @dragleave="arrastrando = false" @drop.prevent="soltar">
              <input ref="entrada" type="file" accept="image/jpeg,image/png,image/webp" class="visually-hidden" @change="elegir">
              <img v-if="vistaPrevia" :src="vistaPrevia" alt="Vista previa de tu foto">
              <span v-else class="zona-foto-vacia">
                <i class="bi bi-image" aria-hidden="true"></i>
                <strong>Toca para elegir una foto</strong>
                <small>JPG, PNG o WEBP, máximo 5 MB</small>
              </span>
            </label>
            <div v-if="errorFoto || errorFotoVacia" class="msg-error">{{ errorFoto || errorFotoVacia }}</div>
            <button v-if="vistaPrevia" type="button" class="btn btn-suave btn-sm mt-2" @click="$refs.entrada.click()">Cambiar foto</button>

            <!-- Turista: busca el lugar escribiendo -->
            <div v-if="!esEmpresa" class="mt-3">
              <label for="pub-lugar" class="form-label">¿Qué lugar visitaste? (opcional)</label>

              <span v-if="lugarElegido" class="chip-quitable">
                {{ lugarElegido.nombre }} · {{ lugarElegido.tipo === 'empresa' ? 'Empresa' : 'Destino' }}
                <button type="button" @click="quitarLugar" aria-label="Quitar el lugar elegido"><i class="bi bi-x-lg" aria-hidden="true"></i></button>
              </span>

              <template v-else>
                <input id="pub-lugar" type="search" class="form-control" v-model="busqueda" @input="alEscribirLugar"
                       placeholder="Escribe para buscar un lugar" autocomplete="off" maxlength="100">
                <div v-if="buscandoLugar" class="ayuda"><span class="spinner-border spinner-border-sm me-1" aria-hidden="true"></span>Buscando...</div>
                <ul v-if="sugerencias.length" class="sugerencias">
                  <li v-for="l in sugerencias" :key="l.id">
                    <button type="button" @click="elegirLugar(l)">
                      <i class="bi" :class="l.tipo === 'empresa' ? 'bi-shop' : 'bi-image-alt'" aria-hidden="true"></i>
                      <span class="sugerencia-texto">
                        <strong class="text-truncate">{{ l.nombre }}</strong>
                        <small>{{ l.tipo === 'empresa' ? 'Empresa' : 'Destino' }}</small>
                      </span>
                    </button>
                  </li>
                </ul>
                <div v-else-if="sinResultados && !buscandoLugar" class="ayuda">No se encontraron lugares. Puedes publicar sin etiquetar.</div>
              </template>
            </div>
            <p v-else class="aviso-lugar mt-3 mb-0"><i class="bi bi-shop" aria-hidden="true"></i> Se publicará en: {{ usuario.nombre }}</p>

            <div class="mt-3">
              <label for="pub-desc" class="form-label">Descripción (opcional)</label>
              <textarea id="pub-desc" class="form-control" v-model="descripcion" maxlength="500" rows="3" placeholder="¿Qué tal estuvo?"></textarea>
              <div class="ayuda text-end">{{ descripcion.length }}/500</div>
            </div>
          </div>

          <div class="dialogo-pie">
            <button type="submit" class="btn btn-ceiba w-100" :disabled="enviando">
              <span v-if="enviando" class="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>
              Publicar
            </button>
          </div>
        </form>
      </dialog>`
  }

  // ===================================================================
  // Diálogo de la publicación completa: foto grande, texto, me gusta y comentarios
  //   GET/POST /api/publicaciones/:id/comentarios, DELETE .../comentarios/:id
  //   DELETE /api/publicaciones/:id (solo el dueño)
  // Usa el MISMO objeto de la lista, así los me gusta quedan iguales en todos lados.
  // ===================================================================
  var DialogoPublicacion = {
    props: { usuario: Object },
    emits: ['like', 'eliminada'],
    data: function () {
      return { p: null, comentarios: [], cargando: false, errorCom: '', texto: '', enviando: false, fotoRota: false }
    },
    computed: {
      esEmpresa: function () {
        return this.p && this.p.usuario_rol === 'empresa'
      },
      foto: function () {
        return this.p ? C.imagen(this.p.imagen) : ''
      },
      esMia: function () {
        return !!(this.usuario && this.p && this.usuario.id === this.p.usuario_id)
      },
      volver: paginaActual
    },
    methods: {
      tiempo: C.tiempo,
      abrir: function (p) {
        this.p = p
        this.comentarios = []
        this.texto = ''
        this.errorCom = ''
        this.fotoRota = false
        this.$refs.d.showModal()
        this.cargarComentarios()
      },
      cerrar: function () {
        this.$refs.d.close()
      },
      clicFondo: function (e) {
        if (e.target === this.$refs.d) this.cerrar()
      },
      async cargarComentarios() {
        this.cargando = true
        this.errorCom = ''
        try {
          var d = await C.api('/publicaciones/' + this.p.id + '/comentarios?limite=50')
          this.comentarios = d.comentarios
          this.p.comentarios = d.comentarios.length
        } catch (e) {
          this.errorCom = e.message
        } finally {
          this.cargando = false
        }
      },
      puedeBorrar: function (c) {
        return !!this.usuario && (c.usuario_id === this.usuario.id || this.esMia)
      },
      async comentar() {
        if (!this.texto || this.enviando) return
        this.enviando = true
        this.errorCom = ''
        try {
          var d = await C.apiAuth('/publicaciones/' + this.p.id + '/comentarios', { metodo: 'POST', cuerpo: { texto: this.texto } })
          this.comentarios.push(d.comentario)
          this.p.comentarios = this.comentarios.length
          this.texto = ''
        } catch (e) {
          this.errorCom = e.message
        } finally {
          this.enviando = false
        }
      },
      async borrarComentario(c) {
        try {
          await C.apiAuth('/publicaciones/' + this.p.id + '/comentarios/' + c.id, { metodo: 'DELETE' })
          this.comentarios = this.comentarios.filter(function (x) {
            return x.id !== c.id
          })
          this.p.comentarios = this.comentarios.length
        } catch (e) {
          C.aviso(e.message)
        }
      },
      async eliminar() {
        if (!window.confirm('¿Eliminar esta publicación? No se puede deshacer.')) return
        try {
          await C.apiAuth('/publicaciones/' + this.p.id, { metodo: 'DELETE' })
          var id = this.p.id
          this.cerrar()
          this.$emit('eliminada', id)
        } catch (e) {
          C.aviso(e.message)
        }
      }
    },
    template: `
      <dialog ref="d" class="dialogo dialogo-ancho" aria-labelledby="det-titulo" @click="clicFondo">
        <div v-if="p" class="dialogo-caja detalle">
          <h2 id="det-titulo" class="visually-hidden">Publicación de {{ p.usuario_nombre }}</h2>
          <button type="button" class="btn-cerrar btn-cerrar-flotante" @click="cerrar" aria-label="Cerrar"><i class="bi bi-x-lg" aria-hidden="true"></i></button>

          <div class="detalle-foto">
            <img v-if="!fotoRota" :src="foto" :alt="'Foto publicada por ' + p.usuario_nombre" @error="fotoRota = true">
            <span v-else class="foto-rota"><i class="bi bi-image" aria-hidden="true"></i></span>
          </div>

          <div class="detalle-lado">
            <div class="detalle-info">
              <a class="pub-autor" :href="esEmpresa && p.lugar_id ? 'perfil?l=' + p.lugar_id : 'perfil?u=' + p.usuario_id">
                <avatar-perfil :foto="p.autor_foto" :tamano="44"></avatar-perfil>
                <span class="pub-autor-texto">
                  <strong class="pub-nombre">
                    <span class="text-truncate">{{ p.usuario_nombre }}</span>
                    <i v-if="p.autor_verificado" class="bi bi-patch-check-fill verificado" title="Verificado"></i>
                  </strong>
                  <span class="pub-meta text-truncate">{{ esEmpresa ? 'Empresa' : 'Turista' }} · {{ p.ubicacion || 'La Ceiba, Honduras' }}</span>
                </span>
              </a>

              <span v-if="p.tipo === 'oferta'" class="etiqueta-oferta mt-3">Oferta especial</span>
              <p v-if="p.descripcion" class="detalle-texto">{{ p.descripcion }}</p>

              <div class="pub-acciones">
                <button type="button" class="pub-accion" :class="{ activo: p.yo_di_like }" :aria-pressed="p.yo_di_like"
                        :aria-label="p.yo_di_like ? 'Quitar me gusta' : 'Me gusta'" @click="$emit('like', p)">
                  <i class="bi" :class="p.yo_di_like ? 'bi-heart-fill' : 'bi-heart'" aria-hidden="true"></i>
                  <span>{{ p.likes }}</span>
                </button>
                <span class="pub-accion sin-boton"><i class="bi bi-chat" aria-hidden="true"></i><span>{{ p.comentarios }}</span></span>
                <button v-if="esMia" type="button" class="pub-accion ms-auto" @click="eliminar" aria-label="Eliminar publicación">
                  <i class="bi bi-trash" aria-hidden="true"></i><span>Eliminar</span>
                </button>
              </div>

              <a v-if="p.lugar_id" class="btn btn-suave btn-sm align-self-start mt-2" :href="'perfil?l=' + p.lugar_id">
                <i class="bi bi-geo-alt me-1" aria-hidden="true"></i>{{ p.lugar_nombre || 'Ver lugar' }}
              </a>
            </div>

            <div class="detalle-comentarios">
              <h3>Comentarios</h3>
              <p v-if="cargando" class="ayuda">Cargando comentarios...</p>
              <p v-else-if="errorCom && !comentarios.length" class="msg-error">{{ errorCom }}</p>
              <p v-else-if="!comentarios.length" class="ayuda">Aún no hay comentarios. Escribe el primero.</p>

              <ul class="lista-comentarios" v-if="comentarios.length">
                <li v-for="c in comentarios" :key="c.id">
                  <div class="comentario-cabecera">
                    <strong>{{ c.usuario_nombre }}</strong>
                    <span class="ayuda m-0">{{ tiempo(c.creado_en) }}</span>
                    <button v-if="puedeBorrar(c)" type="button" class="btn-mini ms-auto" @click="borrarComentario(c)" aria-label="Borrar comentario">
                      <i class="bi bi-trash" aria-hidden="true"></i>
                    </button>
                  </div>
                  <p>{{ c.texto }}</p>
                </li>
              </ul>
              <div v-if="errorCom && comentarios.length" class="msg-error">{{ errorCom }}</div>
            </div>

            <form v-if="usuario" class="detalle-form" @submit.prevent="comentar">
              <input class="form-control" v-model.trim="texto" maxlength="500" placeholder="Tu comentario" aria-label="Escribe un comentario">
              <button type="submit" class="btn btn-ceiba" :disabled="!texto || enviando">Comentar</button>
            </form>
            <p v-else class="detalle-form ayuda m-0">
              <a :href="'login.html?volver=' + volver">Inicia sesión</a> para dar like y comentar.
            </p>
          </div>
        </div>
      </dialog>`
  }

  // ===================================================================
  // Reseñas de un lugar (lista): GET /api/lugares/:id/resenas
  // ===================================================================
  var DialogoResenas = {
    data: function () {
      return { lugarId: null, nombre: '', resenas: [], cargando: false, error: false }
    },
    methods: {
      abrir: function (lugarId, nombre) {
        this.lugarId = lugarId
        this.nombre = nombre
        this.resenas = []
        this.$refs.d.showModal()
        this.cargar()
      },
      cerrar: function () {
        this.$refs.d.close()
      },
      clicFondo: function (e) {
        if (e.target === this.$refs.d) this.cerrar()
      },
      async cargar() {
        this.cargando = true
        this.error = false
        try {
          var d = await C.api('/lugares/' + this.lugarId + '/resenas?limite=50')
          this.resenas = d.resenas
        } catch (e) {
          this.error = true
        } finally {
          this.cargando = false
        }
      },
      fecha: function (f) {
        var d = new Date(f)
        return isNaN(d) ? '' : d.getDate() + '/' + (d.getMonth() + 1) + '/' + d.getFullYear()
      }
    },
    template: `
      <dialog ref="d" class="dialogo dialogo-estrecho" aria-labelledby="res-titulo" @click="clicFondo">
        <div class="dialogo-caja">
          <div class="dialogo-cabecera">
            <h2 id="res-titulo" class="text-truncate">Reseñas · {{ nombre }}</h2>
            <button type="button" class="btn-cerrar" @click="cerrar" aria-label="Cerrar"><i class="bi bi-x-lg" aria-hidden="true"></i></button>
          </div>
          <div class="dialogo-cuerpo" aria-live="polite">
            <p v-if="cargando" class="ayuda"><span class="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>Cargando reseñas...</p>
            <div v-else-if="error" class="aviso">
              <p>No se pudieron cargar las reseñas.</p>
              <button type="button" class="btn btn-ceiba" @click="cargar">Reintentar</button>
            </div>
            <p v-else-if="!resenas.length" class="aviso sin-fondo mb-0">Aún no hay reseñas.</p>
            <ul v-else class="lista-resenas">
              <li v-for="r in resenas" :key="r.id">
                <div class="resena-cabecera">
                  <strong class="text-truncate">{{ r.usuario_nombre }}</strong>
                  <span class="ayuda m-0">{{ fecha(r.creado_en) }}</span>
                </div>
                <div class="estrellas" :aria-label="r.estrellas + ' de 5 estrellas'" role="img">
                  <i v-for="n in 5" :key="n" class="bi" :class="n <= r.estrellas ? 'bi-star-fill' : 'bi-star'" aria-hidden="true"></i>
                </div>
                <p v-if="r.texto">{{ r.texto }}</p>
              </li>
            </ul>
          </div>
        </div>
      </dialog>`
  }

  // ===================================================================
  // Dejar una reseña: POST /api/lugares/:id/resenas { estrellas, texto }
  // (solo turistas; si ya habías dejado una, se reemplaza)
  // ===================================================================
  var DialogoResena = {
    emits: ['enviada'],
    data: function () {
      return { lugarId: null, estrellas: 0, texto: '', enviando: false, error: '' }
    },
    methods: {
      abrir: function (lugarId) {
        this.lugarId = lugarId
        this.estrellas = 0
        this.texto = ''
        this.error = ''
        this.enviando = false
        this.$refs.d.showModal()
      },
      cerrar: function () {
        this.$refs.d.close()
      },
      clicFondo: function (e) {
        if (e.target === this.$refs.d && !this.enviando) this.cerrar()
      },
      async enviar() {
        if (!this.estrellas || this.enviando) return
        this.enviando = true
        this.error = ''
        try {
          await C.apiAuth('/lugares/' + this.lugarId + '/resenas', {
            metodo: 'POST',
            cuerpo: { estrellas: this.estrellas, texto: this.texto.trim() }
          })
          this.cerrar()
          this.$emit('enviada')
        } catch (e) {
          if (e.estado === 401) return irALogin()
          this.error = e.message
          this.enviando = false
        }
      }
    },
    template: `
      <dialog ref="d" class="dialogo dialogo-estrecho" aria-labelledby="rf-titulo" @click="clicFondo">
        <form class="dialogo-caja" @submit.prevent="enviar" novalidate>
          <div class="dialogo-cabecera">
            <h2 id="rf-titulo">Deja tu reseña</h2>
            <button type="button" class="btn-cerrar" @click="cerrar" aria-label="Cerrar"><i class="bi bi-x-lg" aria-hidden="true"></i></button>
          </div>
          <div class="dialogo-cuerpo">
            <div v-if="error" class="alert alert-danger" role="alert">{{ error }}</div>

            <div class="estrellas estrellas-grandes" role="group" aria-label="Tu puntuación">
              <button v-for="n in 5" :key="n" type="button" :aria-pressed="n <= estrellas" :aria-label="n + (n === 1 ? ' estrella' : ' estrellas')" @click="estrellas = n">
                <i class="bi" :class="n <= estrellas ? 'bi-star-fill' : 'bi-star'" aria-hidden="true"></i>
              </button>
            </div>

            <label for="rf-texto" class="form-label mt-3">Cuéntanos tu experiencia (opcional)</label>
            <textarea id="rf-texto" class="form-control" v-model="texto" maxlength="500" rows="4"></textarea>
            <div class="ayuda text-end">{{ texto.length }}/500</div>
          </div>
          <div class="dialogo-pie">
            <button type="submit" class="btn btn-ceiba w-100" :disabled="!estrellas || enviando">
              <span v-if="enviando" class="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>
              Publicar reseña
            </button>
          </div>
        </form>
      </dialog>`
  }

  // ===================================================================
  // Editar perfil de un turista: PUT /api/usuarios/me (form-data: nombre, biografia, imagen?)
  // ===================================================================
  var DialogoEditarPerfil = {
    mixins: [FotoMixin],
    emits: ['guardado'],
    data: function () {
      return { fotoActual: '', nombre: '', biografia: '', enviando: false, error: '', errorNombre: '' }
    },
    methods: {
      abrir: function (perfil) {
        this.liberarFoto()
        this.fotoActual = perfil.foto_perfil || ''
        this.nombre = perfil.nombre || ''
        this.biografia = perfil.biografia || ''
        this.error = this.errorNombre = ''
        this.enviando = false
        this.$refs.d.showModal()
      },
      cerrar: function () {
        this.$refs.d.close()
      },
      clicFondo: function (e) {
        if (e.target === this.$refs.d && !this.enviando) this.cerrar()
      },
      async guardar() {
        this.error = ''
        this.errorNombre = this.nombre.trim() ? '' : 'El nombre es obligatorio'
        if (this.errorNombre) return
        var datos = new FormData()
        datos.append('nombre', this.nombre.trim())
        datos.append('biografia', this.biografia.trim())
        if (this.archivo) datos.append('imagen', this.archivo)
        this.enviando = true
        try {
          var d = await C.apiAuth('/usuarios/me', { metodo: 'PUT', formulario: datos })
          C.actualizarSesion({ nombre: d.usuario.nombre, foto: d.usuario.foto_perfil })
          this.cerrar()
          this.$emit('guardado')
        } catch (e) {
          if (e.estado === 401) return irALogin()
          this.error = e.message
          this.enviando = false
        }
      }
    },
    template: `
      <dialog ref="d" class="dialogo dialogo-estrecho" aria-labelledby="ep-titulo" @close="liberarFoto" @click="clicFondo">
        <form class="dialogo-caja" @submit.prevent="guardar" novalidate>
          <div class="dialogo-cabecera">
            <h2 id="ep-titulo">Editar perfil</h2>
            <button type="button" class="btn-cerrar" @click="cerrar" aria-label="Cerrar"><i class="bi bi-x-lg" aria-hidden="true"></i></button>
          </div>
          <div class="dialogo-cuerpo">
            <div v-if="error" class="alert alert-danger" role="alert">{{ error }}</div>

            <div class="editar-foto">
              <avatar-perfil :foto="fotoActual" :src="vistaPrevia" :tamano="96"></avatar-perfil>
              <input ref="entrada" type="file" accept="image/jpeg,image/png,image/webp" class="visually-hidden" @change="elegir">
              <button type="button" class="btn btn-suave btn-sm" @click="$refs.entrada.click()">Cambiar foto</button>
            </div>
            <div v-if="errorFoto" class="msg-error text-center">{{ errorFoto }}</div>

            <div class="mt-3">
              <label for="ep-nombre" class="form-label">Nombre</label>
              <input id="ep-nombre" class="form-control" :class="{ 'is-invalid': errorNombre }" v-model="nombre" maxlength="50" autocomplete="name">
              <div v-if="errorNombre" class="msg-error">{{ errorNombre }}</div>
            </div>
            <div class="mt-3">
              <label for="ep-bio" class="form-label">Biografía</label>
              <textarea id="ep-bio" class="form-control" v-model="biografia" maxlength="300" rows="4" placeholder="Cuéntanos de ti"></textarea>
              <div class="ayuda text-end">{{ biografia.length }}/300</div>
            </div>
          </div>
          <div class="dialogo-pie">
            <button type="submit" class="btn btn-ceiba w-100" :disabled="enviando">
              <span v-if="enviando" class="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>
              Guardar
            </button>
          </div>
        </form>
      </dialog>`
  }

  // ===================================================================
  // Editar el lugar de una empresa: PUT /api/lugares/mio (form-data)
  // El nombre no se puede cambiar.
  // ===================================================================
  var DialogoEditarLugar = {
    mixins: [FotoMixin],
    emits: ['guardado'],
    data: function () {
      return { fotoActual: '', nombre: '', descripcion: '', horario: '', telefono: '', direccion: '', enviando: false, error: '' }
    },
    methods: {
      abrir: function (lugar) {
        this.liberarFoto()
        this.fotoActual = lugar.foto_portada || ''
        this.nombre = lugar.nombre || ''
        this.descripcion = lugar.descripcion || ''
        this.horario = lugar.horario || ''
        this.telefono = lugar.telefono || ''
        this.direccion = lugar.direccion || ''
        this.error = ''
        this.enviando = false
        this.$refs.d.showModal()
      },
      cerrar: function () {
        this.$refs.d.close()
      },
      clicFondo: function (e) {
        if (e.target === this.$refs.d && !this.enviando) this.cerrar()
      },
      async guardar() {
        this.error = ''
        var datos = new FormData()
        datos.append('descripcion', this.descripcion.trim())
        datos.append('horario', this.horario.trim())
        datos.append('telefono', this.telefono.trim())
        datos.append('direccion', this.direccion.trim())
        if (this.archivo) datos.append('imagen', this.archivo)
        this.enviando = true
        try {
          var d = await C.apiAuth('/lugares/mio', { metodo: 'PUT', formulario: datos })
          if (d.lugar && d.lugar.foto_portada) C.actualizarSesion({ foto: d.lugar.foto_portada })
          this.cerrar()
          this.$emit('guardado')
        } catch (e) {
          if (e.estado === 401) return irALogin()
          this.error = e.message
          this.enviando = false
        }
      }
    },
    template: `
      <dialog ref="d" class="dialogo dialogo-estrecho" aria-labelledby="el-titulo" @close="liberarFoto" @click="clicFondo">
        <form class="dialogo-caja" @submit.prevent="guardar" novalidate>
          <div class="dialogo-cabecera">
            <h2 id="el-titulo">Editar perfil</h2>
            <button type="button" class="btn-cerrar" @click="cerrar" aria-label="Cerrar"><i class="bi bi-x-lg" aria-hidden="true"></i></button>
          </div>
          <div class="dialogo-cuerpo">
            <div v-if="error" class="alert alert-danger" role="alert">{{ error }}</div>

            <div class="editar-foto">
              <avatar-perfil :foto="fotoActual" :src="vistaPrevia" :tamano="96"></avatar-perfil>
              <input ref="entrada" type="file" accept="image/jpeg,image/png,image/webp" class="visually-hidden" @change="elegir">
              <button type="button" class="btn btn-suave btn-sm" @click="$refs.entrada.click()">Cambiar foto</button>
            </div>
            <div v-if="errorFoto" class="msg-error text-center">{{ errorFoto }}</div>

            <div class="mt-3">
              <label for="el-nombre" class="form-label">Nombre</label>
              <input id="el-nombre" class="form-control" :value="nombre" disabled aria-describedby="el-nombre-ayuda">
              <div id="el-nombre-ayuda" class="ayuda">El nombre no se puede cambiar</div>
            </div>
            <div class="mt-3">
              <label for="el-desc" class="form-label">Descripción</label>
              <textarea id="el-desc" class="form-control" v-model="descripcion" maxlength="500" rows="3"></textarea>
              <div class="ayuda text-end">{{ descripcion.length }}/500</div>
            </div>
            <div class="mt-3">
              <label for="el-horario" class="form-label">Horario</label>
              <input id="el-horario" class="form-control" v-model="horario" maxlength="100" placeholder="Ej: Salidas a las 8:00 am">
            </div>
            <div class="mt-3">
              <label for="el-tel" class="form-label">Teléfono</label>
              <input id="el-tel" type="tel" class="form-control" v-model="telefono" maxlength="20" autocomplete="tel">
            </div>
            <div class="mt-3">
              <label for="el-dir" class="form-label">Dirección</label>
              <input id="el-dir" class="form-control" v-model="direccion" maxlength="150" placeholder="Ej: Salida desde La Ceiba">
            </div>
          </div>
          <div class="dialogo-pie">
            <button type="submit" class="btn btn-ceiba w-100" :disabled="enviando">
              <span v-if="enviando" class="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>
              Guardar
            </button>
          </div>
        </form>
      </dialog>`
  }

  // ===================================================================
  // Me gusta (lo usan el feed y el perfil): respuesta inmediata; si el servidor
  // falla, se devuelve todo como estaba.
  //   POST /api/publicaciones/:id/like   DELETE /api/publicaciones/:id/like
  // ===================================================================
  window.alternarLike = async function (p, usuario) {
    if (!usuario) return irALogin()
    if (p.ocupado) return
    p.ocupado = true
    var habia = p.yo_di_like
    var likesAntes = p.likes
    p.yo_di_like = !habia
    p.likes += habia ? -1 : 1
    try {
      var d = await C.apiAuth('/publicaciones/' + p.id + '/like', { metodo: habia ? 'DELETE' : 'POST' })
      p.likes = d.likes
      p.yo_di_like = d.yo_di_like
    } catch (e) {
      p.yo_di_like = habia
      p.likes = likesAntes
      if (e.estado === 401) return irALogin()
      C.aviso(e.message)
    } finally {
      p.ocupado = false
    }
  }

  window.irALogin = irALogin

  window.registrarComponentes = function (app) {
    app.component('avatar-perfil', AvatarPerfil)
    app.component('barra-app', BarraApp)
    app.component('tarjeta-publicacion', TarjetaPublicacion)
    app.component('dialogo-publicar', DialogoPublicar)
    app.component('dialogo-publicacion', DialogoPublicacion)
    app.component('dialogo-resenas', DialogoResenas)
    app.component('dialogo-resena', DialogoResena)
    app.component('dialogo-editar-perfil', DialogoEditarPerfil)
    app.component('dialogo-editar-lugar', DialogoEditarLugar)
  }
})()
