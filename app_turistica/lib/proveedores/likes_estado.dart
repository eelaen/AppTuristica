import 'package:flutter/foundation.dart';
import '../modelos/publicacion.dart';

/// Likes cambiados en pantalla. Todas las pantallas lo consultan,
/// así un like dado en un lugar se ve en los demás.
class LikesEstado {
  static final Map<int, ({int likes, bool yoDiLike})> _estado = {};

  /// Sube cada vez que un like cambia (para que las pantallas se refresquen)
  static final ValueNotifier<int> version = ValueNotifier<int>(0);

  static void guardar(int id, int likes, bool yoDiLike) {
    _estado[id] = (likes: likes, yoDiLike: yoDiLike);
    version.value++;
  }

  /// Devuelve la publicación con el like más reciente, si hay uno
  static Publicacion aplicar(Publicacion p) {
    final e = _estado[p.id];
    if (e == null) return p;
    return p.copyWith(likes: e.likes, yoDiLike: e.yoDiLike);
  }

  /// Se usa cuando se recargan datos frescos del backend
  static void limpiar() => _estado.clear();
}