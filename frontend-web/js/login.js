// Inicio de sesión: POST /api/auth/login
const { createApp, ref, reactive } = Vue
const { iniciarSesion, sesion, destinoSeguro } = window.CeibaApi

// Si ya hay sesión, no hace falta iniciar otra vez
if (sesion.leer()) window.location.replace('feed.html')

// A dónde ir después de entrar: la página de la que venías, o el feed
const destino = destinoSeguro(new URLSearchParams(window.location.search).get('volver'), 'feed.html')

createApp({
  setup() {
    const email = ref('')
    const password = ref('')
    const verClave = ref(false)
    const enviando = ref(false)
    const error = ref('')
    const errores = reactive({ email: '', password: '' })

    // Mismas reglas que la app móvil
    function validar() {
      errores.email = ''
      errores.password = ''
      if (!email.value) errores.email = 'Escribe tu correo'
      else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value)) errores.email = 'Correo no válido'
      if (!password.value) errores.password = 'Escribe tu contraseña'
      return !errores.email && !errores.password
    }

    async function enviar() {
      error.value = ''
      if (!validar()) return
      enviando.value = true
      try {
        await iniciarSesion(email.value, password.value)
        window.location.href = destino
      } catch (e) {
        error.value = e.message
        enviando.value = false
      }
    }

    return { email, password, verClave, enviando, error, errores, enviar }
  }
}).mount('#app')
