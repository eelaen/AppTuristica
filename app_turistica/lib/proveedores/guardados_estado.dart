import 'package:flutter/foundation.dart';
import '../servicios/guardados_servicio.dart';

/// Lugares guardados por la persona con sesión. Todas las pantallas
/// lo consultan, así guardar en un sitio se ve en los demás.
class GuardadosEstado {
  static final Set<int> _ids = {};

  /// Sube cada vez que algo se guarda o se quita
  static final ValueNotifier<int> version = ValueNotifier<int>(0);

  static bool estaGuardado(int lugarId) => _ids.contains(lugarId);

  /// Anota el cambio y avisa a las pantallas (siempre)
  static void establecer(int lugarId, bool guardado) {
    if (guardado) {
      _ids.add(lugarId);
    } else {
      _ids.remove(lugarId);
    }
    version.value++;
  }

  /// Actualiza los ids con una lista ya cargada, sin avisar a las pantallas
  static void sincronizar(Iterable<int> ids) {
    _ids
      ..clear()
      ..addAll(ids);
  }

  /// Pide al backend cuáles lugares están guardados
  static Future<void> cargar() async {
    try {
      final lista = await GuardadosServicio.listar();
      _ids
        ..clear()
        ..addAll(lista.map((l) => l['id'] as int));
      version.value++;
    } catch (_) {}
  }

  /// Al cerrar sesión
  static void limpiar() {
    _ids.clear();
    version.value++;
  }
}