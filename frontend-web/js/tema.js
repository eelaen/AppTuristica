// Modo claro / oscuro.
// - Si la persona eligió uno con el botón de la barra, se respeta (se guarda en el navegador).
// - Si nunca eligió, se sigue el modo del dispositivo.
// Se carga en el <head> para que no haya parpadeo al abrir la página.
;(function () {
  var CLAVE = 'ceibago_tema' // 'claro' | 'oscuro'
  var sistema = window.matchMedia('(prefers-color-scheme: dark)')

  function elegido() {
    try {
      var v = localStorage.getItem(CLAVE)
      return v === 'claro' || v === 'oscuro' ? v : null
    } catch (e) {
      return null
    }
  }

  function esOscuro() {
    var v = elegido()
    return v ? v === 'oscuro' : sistema.matches
  }

  function aplicar() {
    document.documentElement.setAttribute('data-bs-theme', esOscuro() ? 'dark' : 'light')
    window.dispatchEvent(new Event('ceibago-tema')) // para que los botones cambien de ícono
  }

  // Cambia entre claro y oscuro (como el botón de la app móvil)
  function alternar() {
    try {
      localStorage.setItem(CLAVE, esOscuro() ? 'claro' : 'oscuro')
    } catch (e) {}
    aplicar()
  }

  aplicar()
  sistema.addEventListener('change', function () {
    if (!elegido()) aplicar()
  })

  window.CeibaTema = { esOscuro: esOscuro, alternar: alternar }
})()
