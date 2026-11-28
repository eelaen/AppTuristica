import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../config/api_config.dart';
import '../config/tema.dart';
import '../modelos/publicacion.dart';
import '../proveedores/sesion_proveedor.dart';
import '../servicios/publicaciones_servicio.dart';
import '../widgets/avatar_perfil.dart';
import 'login_pantalla.dart';
import 'lugar_perfil_pantalla.dart';
import 'perfil_usuario_pantalla.dart';
import '../proveedores/likes_estado.dart';

/// Una publicación completa: foto grande, autor, like y descripción entera.
class PublicacionPantalla extends StatefulWidget {
  final Publicacion publicacion;

  const PublicacionPantalla({super.key, required this.publicacion});

  @override
  State<PublicacionPantalla> createState() => _PublicacionPantallaState();
}

class _PublicacionPantallaState extends State<PublicacionPantalla> {
  late Publicacion _p; // copia local, para que el like cambie al instante
  bool _procesandoLike = false;

  @override
  void initState() {
    super.initState();
        _p = LikesEstado.aplicar(widget.publicacion);
  }

  void _aviso(String texto) {
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(
      content: Text(texto),
      behavior: SnackBarBehavior.floating,
    ));
  }

  /// Da o quita like. El corazón cambia al instante y, si falla, se devuelve.
    Future<void> _alternarLike() async {
    if (_procesandoLike) return;

    if (!context.read<SesionProveedor>().estaLogueado) {
      final entro = await Navigator.of(context).push<bool>(
        MaterialPageRoute(builder: (_) => const LoginPantalla()),
      );
      if (entro != true || !mounted) return;
    }

    final anterior = _p;
    final nueva = anterior.copyWith(
      yoDiLike: !anterior.yoDiLike,
      likes: anterior.likes + (anterior.yoDiLike ? -1 : 1),
    );
    setState(() {
      _p = nueva;
      _procesandoLike = true;
    });
    LikesEstado.guardar(nueva.id, nueva.likes, nueva.yoDiLike);

    try {
      final r = anterior.yoDiLike
          ? await PublicacionesServicio.quitarLike(anterior.id)
          : await PublicacionesServicio.darLike(anterior.id);
      LikesEstado.guardar(anterior.id, r.likes, r.yoDiLike);
      if (!mounted) return;
      setState(() {
        _p = nueva.copyWith(likes: r.likes, yoDiLike: r.yoDiLike);
        _procesandoLike = false;
      });
    } catch (_) {
      LikesEstado.guardar(anterior.id, anterior.likes, anterior.yoDiLike);
      if (!mounted) return;
      setState(() {
        _p = anterior;
        _procesandoLike = false;
      });
      _aviso('No se pudo actualizar el like');
    }
  }

  /// Abre el perfil del autor (empresa o turista)
  void _abrirAutor() {
    final p = _p;
    if (p.esEmpresa && p.lugarId != null) {
      Navigator.of(context).push(MaterialPageRoute(
        builder: (_) => LugarPerfilPantalla(lugarId: p.lugarId!),
      ));
    } else {
      Navigator.of(context).push(MaterialPageRoute(
        builder: (_) => PerfilUsuarioPantalla(usuarioId: p.usuarioId),
      ));
    }
  }

  @override
  Widget build(BuildContext context) {
    final p = _p;

    return Scaffold(
      appBar: AppBar(title: const Text('Publicación')),
      body: ListView(
        padding: const EdgeInsets.only(bottom: 24),
        children: [
          // Autor (al tocarlo abre su perfil)
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 8, 16, 12),
            child: InkWell(
              onTap: _abrirAutor,
              borderRadius: BorderRadius.circular(12),
              child: Row(
                children: [
                  AvatarPerfil(foto: p.autorFoto, tamano: 44),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Flexible(
                              child: Text(p.usuarioNombre,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(
                                      fontSize: 16,
                                      fontWeight: FontWeight.w700)),
                            ),
                            if (p.autorVerificado) ...[
                              const SizedBox(width: 4),
                              Icon(Icons.verified,
                                  size: 16, color: Tema.acento(context)),
                            ],
                          ],
                        ),
                        Text(
                          '${p.esEmpresa ? 'Empresa' : 'Turista'} · ${p.ubicacion}',
                          style: TextStyle(
                              fontSize: 13, color: Tema.suave(context)),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),

          // Foto (completa, sin recortar)
          Image.network(
            ApiConfig.imagen(p.imagen),
            width: double.infinity,
            fit: BoxFit.fitWidth,
            loadingBuilder: (context, hijo, progreso) {
              if (progreso == null) return hijo;
              return Container(
                height: 260,
                color: Tema.chipDe(context),
                alignment: Alignment.center,
                child: const CircularProgressIndicator(strokeWidth: 2),
              );
            },
            errorBuilder: (context, error, stack) => Container(
              height: 260,
              color: Tema.chipDe(context),
              alignment: Alignment.center,
              child: Icon(Icons.broken_image_outlined,
                  color: Tema.suave(context)),
            ),
          ),

          // Like
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
            child: Row(
              children: [
                InkWell(
                  onTap: _alternarLike,
                  borderRadius: BorderRadius.circular(8),
                  child: Padding(
                    padding: const EdgeInsets.symmetric(vertical: 4),
                    child: Row(
                      children: [
                        Icon(
                          p.yoDiLike ? Icons.favorite : Icons.favorite_border,
                          size: 24,
                          color: p.yoDiLike ? Tema.coral : Tema.suave(context),
                        ),
                        const SizedBox(width: 6),
                        Text('${p.likes}',
                            style: TextStyle(color: Tema.suave(context))),
                      ],
                    ),
                  ),
                ),
              ],
            ),
          ),

          // Descripción completa
          if (p.descripcion != null && p.descripcion!.isNotEmpty)
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
              child: SelectableText(
                p.descripcion!,
                style: const TextStyle(fontSize: 15, height: 1.4),
              ),
            ),

          // Botón para ir al lugar
          if (p.lugarId != null)
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 16, 16, 0),
              child: OutlinedButton.icon(
                style: OutlinedButton.styleFrom(
                  minimumSize: const Size.fromHeight(44),
                  shape: const StadiumBorder(),
                ),
                onPressed: () => Navigator.of(context).push(MaterialPageRoute(
                  builder: (_) => LugarPerfilPantalla(lugarId: p.lugarId!),
                )),
                icon: const Icon(Icons.place_outlined),
                label: Text(p.lugarNombre ?? 'Ver lugar'),
              ),
            ),
        ],
      ),
    );
  }
}