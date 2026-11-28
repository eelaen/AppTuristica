import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../config/api_config.dart';
import '../config/tema.dart';
import '../proveedores/guardados_estado.dart';
import '../proveedores/sesion_proveedor.dart';
import '../servicios/api_cliente.dart';
import '../servicios/guardados_servicio.dart';
import 'detalle_lugar_pantalla.dart';
import 'lugar_perfil_pantalla.dart';

/// Mi viaje: los lugares (destinos y empresas) que la persona guardó.
class MiViajePantalla extends StatefulWidget {
  const MiViajePantalla({super.key});

  @override
  State<MiViajePantalla> createState() => _MiViajePantallaState();
}

class _MiViajePantallaState extends State<MiViajePantalla> {
  List<Map<String, dynamic>> _lugares = [];
  bool _cargando = false;
  bool _error = false;
  int? _usuarioCargado; // para recargar si cambia la sesión

  @override
  void initState() {
    super.initState();
    GuardadosEstado.version.addListener(_alCambiarGuardados);
  }

  @override
  void dispose() {
    GuardadosEstado.version.removeListener(_alCambiarGuardados);
    super.dispose();
  }

  void _alCambiarGuardados() {
    if (mounted && ApiCliente.token != null) _cargar(silencioso: true);
  }

  Future<void> _cargar({bool silencioso = false}) async {
    if (!silencioso) {
      setState(() {
        _cargando = true;
        _error = false;
      });
    }
    try {
      final lista = await GuardadosServicio.listar();
      if (!mounted) return;
      setState(() {
        _lugares = lista;
        _cargando = false;
        _error = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _cargando = false;
        _error = true;
      });
    }
  }

  void _abrir(Map<String, dynamic> l) {
    final id = l['id'] as int;
    final nombre = l['nombre'] as String?;
    final Widget pantalla = l['tipo'] == 'empresa'
        ? LugarPerfilPantalla(lugarId: id)
        : DetalleLugarPantalla(lugarId: id, nombreInicial: nombre);
    Navigator.of(context).push(MaterialPageRoute(builder: (_) => pantalla));
  }

  Future<void> _quitar(Map<String, dynamic> l) async {
    final id = l['id'] as int;
        try {
      await GuardadosServicio.quitar(id);
      if (!mounted) return;
      setState(() => _lugares.removeWhere((x) => x['id'] == id));
      GuardadosEstado.establecer(id, false);
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
        content: Text('No se pudo quitar de Mi viaje'),
        behavior: SnackBarBehavior.floating,
      ));
    }
  }

  String _detalle(Map<String, dynamic> l) {
    final cats = ((l['categorias'] as List?) ?? [])
        .map((c) => c is Map ? (c['nombre'] ?? '') : c)
        .map((c) => c.toString())
        .where((c) => c.isNotEmpty)
        .join(', ');
    return [
      l['tipo'] == 'empresa' ? 'Empresa' : 'Destino',
      if (cats.isNotEmpty) cats,
    ].join(' · ');
  }

  Widget _foto(Map<String, dynamic> l) {
    final vacio = Container(
      width: 64,
      height: 64,
      color: Tema.chipDe(context),
      child: Icon(
        l['tipo'] == 'empresa'
            ? Icons.storefront_outlined
            : Icons.landscape_outlined,
        color: Tema.suave(context),
      ),
    );
    final imagen = l['imagen'] as String?;
    return ClipRRect(
      borderRadius: BorderRadius.circular(14),
      child: imagen == null
          ? vacio
          : Image.network(
              ApiConfig.imagen(imagen),
              width: 64,
              height: 64,
              fit: BoxFit.cover,
              errorBuilder: (context, error, stack) => vacio,
            ),
    );
  }

  Widget _tarjeta(Map<String, dynamic> l) {
    final promedio = (l['promedio'] as num?)?.toDouble();
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: Material(
        color: Tema.superficie(context),
        borderRadius: BorderRadius.circular(18),
        child: InkWell(
          borderRadius: BorderRadius.circular(18),
          onTap: () => _abrir(l),
          child: Padding(
            padding: const EdgeInsets.all(12),
            child: Row(
              children: [
                _foto(l),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(l['nombre'] as String? ?? '',
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(
                              fontSize: 16, fontWeight: FontWeight.w700)),
                      Text(_detalle(l),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(
                              fontSize: 13, color: Tema.suave(context))),
                      if (promedio != null)
                        Row(
                          children: [
                            const Icon(Icons.star_rounded,
                                size: 16, color: Color(0xFFF5B301)),
                            const SizedBox(width: 2),
                            Text(
                                '${promedio.toStringAsFixed(1)} (${l['total_resenas']})',
                                style: TextStyle(
                                    fontSize: 13, color: Tema.suave(context))),
                          ],
                        ),
                    ],
                  ),
                ),
                IconButton(
                  tooltip: 'Quitar de Mi viaje',
                  onPressed: () => _quitar(l),
                  icon: Icon(Icons.bookmark, color: Tema.acento(context)),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _cuerpo(bool haySesion) {
    if (!haySesion) {
      return Center(
        child: Text('Inicia sesión para ver tus lugares guardados.',
            style: TextStyle(color: Tema.suave(context))),
      );
    }
    if (_cargando && _lugares.isEmpty) {
      return const Center(child: CircularProgressIndicator());
    }
    if (_error && _lugares.isEmpty) {
      return Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Text('No se pudieron cargar tus guardados.'),
            const SizedBox(height: 12),
            FilledButton(onPressed: _cargar, child: const Text('Reintentar')),
          ],
        ),
      );
    }
    if (_lugares.isEmpty) {
      return ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        children: [
          const SizedBox(height: 120),
          Icon(Icons.bookmark_border, size: 48, color: Tema.suave(context)),
          const SizedBox(height: 10),
          Center(
            child: Text(
              'Aún no has guardado lugares.\nToca el marcador en un destino o empresa.',
              textAlign: TextAlign.center,
              style: TextStyle(color: Tema.suave(context)),
            ),
          ),
        ],
      );
    }
    return ListView(
      physics: const AlwaysScrollableScrollPhysics(),
      padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
      children: [for (final l in _lugares) _tarjeta(l)],
    );
  }

  @override
  Widget build(BuildContext context) {
    final yo = context.watch<SesionProveedor>().usuario;

    // Si cambió la persona con sesión, se vuelve a pedir la lista
    if (yo?.id != _usuarioCargado) {
      _usuarioCargado = yo?.id;
      if (yo != null) {
        WidgetsBinding.instance.addPostFrameCallback((_) {
          if (mounted) _cargar();
        });
      } else {
        _lugares = [];
      }
    }

    return Scaffold(
      appBar: AppBar(title: const Text('Mi viaje')),
      body: RefreshIndicator(
        onRefresh: () => _cargar(silencioso: true),
        child: _cuerpo(yo != null),
      ),
    );
  }
}