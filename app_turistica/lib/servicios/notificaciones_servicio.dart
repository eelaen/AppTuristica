import 'api_cliente.dart';

/// Peticiones de las notificaciones de likes. Necesitan sesión.
class NotificacionesServicio {
  /// GET /api/notificaciones/no-leidas
  static Future<int> noLeidas() async {
    final r = await ApiCliente.dio.get('/notificaciones/no-leidas');
    return (r.data['total'] as num).toInt();
  }

  /// GET /api/notificaciones
  static Future<List<Map<String, dynamic>>> listar() async {
    final r = await ApiCliente.dio.get('/notificaciones');
    return (r.data['notificaciones'] as List)
        .map((e) => Map<String, dynamic>.from(e as Map))
        .toList();
  }

  /// POST /api/notificaciones/leer
  static Future<void> leer() async {
    await ApiCliente.dio.post('/notificaciones/leer');
  }
}