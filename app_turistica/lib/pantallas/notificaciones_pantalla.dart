import 'package:flutter/material.dart';
import '../config/api_config.dart';
import '../config/tema.dart';
import '../modelos/publicacion.dart';
import '../servicios/notificaciones_servicio.dart';
import '../servicios/publicaciones_servicio.dart';
import '../widgets/avatar_perfil.dart';
import 'publicacion_pantalla.dart';
import 'lugar_perfil_pantalla.dart';
import 'perfil_usuario_pantalla.dart';

/// Lista de notificaciones de likes. Al abrirse, las marca como leídas.
class NotificacionesPantalla extends StatefulWidget {
  const NotificacionesPantalla({super.key});

  @override
  State<NotificacionesPantalla> createState() => _NotificacionesPantallaState();
}

class _NotificacionesPantallaState extends State<NotificacionesPantalla> {
  List<Map<String, dynamic>> _items = [];
  bool _cargando = true;
  bool _error = false;

  @override
  void initState() {
    super.initState();
    _cargar();
  }

  Future<void> _cargar() async {
    setState(() {
      _cargando = true;
      _error = false;
    });
    try {
      final lista = await NotificacionesServicio.listar();
      if (!mounted) return;
      setState(() {
        _items = lista;
        _cargando = false;
      });
      // Se muestran con su marca "nueva" y luego se marcan como leídas
      NotificacionesServicio.leer().catchError((_) {});
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _cargando = false;
        _error = true;
      });
    }
  }

  String _texto(Map<String, dynamic> n) {
    final nombre = (n['ultimo_nombre'] as String?) ?? 'Alguien';
    final total = n['total'] as int;
    if (total <= 1) return '$nombre le dio like a tu publicación';
    final otros = total - 1;
    return '$nombre y $otros ${otros == 1 ? 'persona más' : 'personas más'} '
        'le dieron like a tu publicación';
  }

  /// Abre la publicación: se busca en el feed por su id
  Future<void> _abrir(Map<String, dynamic> n) async {
    final id = n['publicacion_id'] as int;
    try {
      final feed = await PublicacionesServicio.feed();
      Publicacion? p;
      for (final x in feed) {
        if (x.id == id) p = x;
      }
      if (!mounted) return;
      if (p == null) {
        ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
          content: Text('No se pudo abrir la publicación'),
        ));
        return;
      }
      Navigator.of(context).push(MaterialPageRoute(
        builder: (_) => PublicacionPantalla(publicacion: p!),
      ));
    } catch (_) {}
  }

    /// Abre el perfil de quien dio like (empresa o turista)
  void _abrirPersona(Map<String, dynamic> p) {
    final lugarId = p['lugar_id'] as int?;
    final Widget pantalla = (p['rol'] == 'empresa' && lugarId != null)
        ? LugarPerfilPantalla(lugarId: lugarId)
        : PerfilUsuarioPantalla(usuarioId: p['usuario_id'] as int);
    Navigator.of(context).push(MaterialPageRoute(builder: (_) => pantalla));
  }

  /// Hoja desde abajo con la lista de quiénes dieron like
  Future<void> _verQuienes(Map<String, dynamic> n) async {
    final id = n['publicacion_id'] as int;
    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      showDragHandle: true,
      builder: (ctx) => SizedBox(
        height: MediaQuery.of(ctx).size.height * 0.6,
        child: FutureBuilder<List<Map<String, dynamic>>>(
          future: PublicacionesServicio.quienesDieronLike(id),
          builder: (ctx, snap) {
            if (snap.connectionState == ConnectionState.waiting) {
              return const Center(child: CircularProgressIndicator());
            }
            if (snap.hasError) {
              return const Center(
                  child: Text('No se pudo cargar la lista.'));
            }
            final lista = snap.data ?? [];
            return Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Padding(
                  padding: const EdgeInsets.fromLTRB(20, 0, 20, 8),
                  child: Text(
                    '${lista.length} ${lista.length == 1 ? 'me gusta' : 'me gusta'}',
                    style: const TextStyle(
                        fontSize: 18, fontWeight: FontWeight.w700),
                  ),
                ),
                Expanded(
                  child: ListView.builder(
                    itemCount: lista.length,
                    itemBuilder: (_, i) {
                      final p = lista[i];
                      return ListTile(
                        leading: AvatarPerfil(
                            foto: p['foto'] as String?, tamano: 40),
                        title: Text(p['nombre'] as String? ?? ''),
                        subtitle: Text(
                          p['rol'] == 'empresa' ? 'Empresa' : 'Turista',
                          style: TextStyle(color: Tema.suave(context)),
                        ),
                        onTap: () {
                          Navigator.pop(ctx);
                          _abrirPersona(p);
                        },
                      );
                    },
                  ),
                ),
                Padding(
                  padding: const EdgeInsets.fromLTRB(20, 4, 20, 16),
                  child: SizedBox(
                    width: double.infinity,
                    child: OutlinedButton(
                      onPressed: () {
                        Navigator.pop(ctx);
                        _abrir(n);
                      },
                      child: const Text('Ver publicación'),
                    ),
                  ),
                ),
              ],
            );
          },
        ),
      ),
    );
  }

  Widget _miniatura(String? ruta) {
    final vacio = Container(
      width: 48,
      height: 48,
      color: Tema.chipDe(context),
      child: Icon(Icons.image_outlined, color: Tema.suave(context)),
    );
    return ClipRRect(
      borderRadius: BorderRadius.circular(10),
      child: ruta == null
          ? vacio
          : Image.network(
              ApiConfig.imagen(ruta),
              width: 48,
              height: 48,
              fit: BoxFit.cover,
              errorBuilder: (context, error, stack) => vacio,
            ),
    );
  }

  Widget _fila(Map<String, dynamic> n) {
    final nueva = n['nueva'] == true;
    return InkWell(
       onTap: () => _verQuienes(n),
      child: Container(
        color: nueva ? Tema.chipDe(context) : null,
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
        child: Row(
          children: [
            AvatarPerfil(foto: n['ultimo_foto'] as String?, tamano: 44),
            const SizedBox(width: 12),
            Expanded(
              child: Text(
                _texto(n),
                style: TextStyle(
                  fontSize: 14,
                  height: 1.3,
                  fontWeight: nueva ? FontWeight.w700 : FontWeight.w400,
                ),
              ),
            ),
            const SizedBox(width: 12),
            _miniatura(n['imagen'] as String?),
          ],
        ),
      ),
    );
  }

  Widget _cuerpo() {
    if (_cargando) return const Center(child: CircularProgressIndicator());
    if (_error) {
      return Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Text('No se pudieron cargar las notificaciones.'),
            const SizedBox(height: 12),
            FilledButton(onPressed: _cargar, child: const Text('Reintentar')),
          ],
        ),
      );
    }
    if (_items.isEmpty) {
      return Center(
        child: Text('Aún no tienes notificaciones.',
            style: TextStyle(color: Tema.suave(context))),
      );
    }
    return ListView.builder(
      itemCount: _items.length,
      itemBuilder: (_, i) => _fila(_items[i]),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Notificaciones')),
      body: RefreshIndicator(onRefresh: _cargar, child: _cuerpo()),
    );
  }
}