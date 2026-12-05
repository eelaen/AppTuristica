import 'package:flutter/material.dart';
import '../config/tema.dart';

/// Elegir el horario solo tocando opciones. Devuelve un texto resumen,
/// por ejemplo "Lun-Vie · 9:00 am - 5:00 pm".
class SelectorHorario extends StatelessWidget {
  final String resumen; // '' = sin horario
  final ValueChanged<String> alCambiar;

  const SelectorHorario({
    super.key,
    required this.resumen,
    required this.alCambiar,
  });

  Future<void> _abrir(BuildContext context) async {
    final r = await showModalBottomSheet<String>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      showDragHandle: true,
      builder: (_) => const _HojaHorario(),
    );
    if (r != null) alCambiar(r);
  }

  @override
  Widget build(BuildContext context) {
    final tiene = resumen.isNotEmpty;
    return Padding(
      padding: const EdgeInsets.only(bottom: 16),
      child: Material(
        color: Tema.chipDe(context),
        borderRadius: BorderRadius.circular(16),
        child: InkWell(
          borderRadius: BorderRadius.circular(16),
          onTap: () => _abrir(context),
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Row(
              children: [
                Icon(tiene ? Icons.check_circle : Icons.schedule_outlined,
                    color: Tema.acento(context)),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(tiene ? 'Horario definido' : 'Definir horario',
                          style: TextStyle(
                              fontWeight: FontWeight.w700,
                              color: Tema.acento(context))),
                      Text(tiene ? resumen : 'Toca para elegirlo (opcional)',
                          style: TextStyle(
                              fontSize: 13, color: Tema.suave(context))),
                    ],
                  ),
                ),
                Icon(Icons.chevron_right, color: Tema.suave(context)),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _HojaHorario extends StatefulWidget {
  const _HojaHorario();

  @override
  State<_HojaHorario> createState() => _HojaHorarioState();
}

class _HojaHorarioState extends State<_HojaHorario> {
  static const _tipos = ['Semanal', 'Salidas', '24 horas', 'Reservación'];
  static const _dias = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

  String _tipo = 'Semanal';
  final Set<int> _diasSel = {0, 1, 2, 3, 4};
  TimeOfDay _abre = const TimeOfDay(hour: 9, minute: 0);
  TimeOfDay _cierra = const TimeOfDay(hour: 17, minute: 0);
  final List<TimeOfDay> _salidas = [const TimeOfDay(hour: 8, minute: 0)];

  String _hora(TimeOfDay t) {
    final h = t.hourOfPeriod == 0 ? 12 : t.hourOfPeriod;
    final m = t.minute.toString().padLeft(2, '0');
    return '$h:$m ${t.period == DayPeriod.am ? 'am' : 'pm'}';
  }

  /// Convierte los días marcados en texto: "Lun-Vie", "Lun, Mié, Sáb"...
  String _textoDias() {
    final l = _diasSel.toList()..sort();
    if (l.length == 7) return 'Todos los días';
    var seguidos = l.length > 2;
    for (var i = 1; i < l.length; i++) {
      if (l[i] != l[i - 1] + 1) seguidos = false;
    }
    if (seguidos) return '${_dias[l.first]}-${_dias[l.last]}';
    return l.map((i) => _dias[i]).join(', ');
  }

  bool get _necesitaDias => _tipo == 'Semanal' || _tipo == 'Salidas';

  String _armar() {
    switch (_tipo) {
      case '24 horas':
        return 'Abierto 24 horas';
      case 'Reservación':
        return 'Con reservación';
      case 'Salidas':
        final ordenadas = List.of(_salidas)
          ..sort((a, b) =>
              (a.hour * 60 + a.minute).compareTo(b.hour * 60 + b.minute));
        final horas = ordenadas.map(_hora).join(', ');
        return '${_textoDias()} · Salidas: $horas';
      default:
        return '${_textoDias()} · ${_hora(_abre)} - ${_hora(_cierra)}';
    }
  }

  Future<void> _elegirHora(
      TimeOfDay actual, ValueChanged<TimeOfDay> alElegir) async {
    final t = await showTimePicker(context: context, initialTime: actual);
    if (t != null) setState(() => alElegir(t));
  }

  Widget _chip(String texto, bool activo, VoidCallback alTocar) {
    return ChoiceChip(
      label: Text(texto),
      selected: activo,
      showCheckmark: false,
      selectedColor: Tema.primarioClaro,
      backgroundColor: Tema.chipDe(context),
      side: BorderSide.none,
      shape: const StadiumBorder(),
      labelStyle: TextStyle(
        fontWeight: FontWeight.w600,
        color: activo ? Colors.white : Tema.suave(context),
      ),
      onSelected: (_) => alTocar(),
    );
  }

  Widget _botonHora(String etiqueta, TimeOfDay t, VoidCallback alTocar) {
    return Expanded(
      child: OutlinedButton(
        style: OutlinedButton.styleFrom(minimumSize: const Size(0, 44)),
        onPressed: alTocar,
        child: Text('$etiqueta: ${_hora(t)}'),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final sinDias = _necesitaDias && _diasSel.isEmpty;
    return SafeArea(
      child: SingleChildScrollView(
        padding: const EdgeInsets.fromLTRB(20, 0, 20, 20),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text('Horario',
                style: TextStyle(fontSize: 20, fontWeight: FontWeight.w700)),
            const SizedBox(height: 12),
            Wrap(spacing: 8, runSpacing: 8, children: [
              for (final t in _tipos)
                _chip(t, _tipo == t, () => setState(() => _tipo = t)),
            ]),
            if (_necesitaDias) ...[
              const SizedBox(height: 16),
              const Text('Días', style: TextStyle(fontWeight: FontWeight.w700)),
              const SizedBox(height: 8),
              Wrap(spacing: 8, runSpacing: 8, children: [
                for (var i = 0; i < _dias.length; i++)
                  _chip(_dias[i], _diasSel.contains(i), () {
                    setState(() {
                      if (_diasSel.contains(i)) {
                        _diasSel.remove(i);
                      } else {
                        _diasSel.add(i);
                      }
                    });
                  }),
              ]),
            ],
            if (_tipo == 'Semanal') ...[
              const SizedBox(height: 16),
              Row(children: [
                _botonHora(
                    'Abre', _abre, () => _elegirHora(_abre, (t) => _abre = t)),
                const SizedBox(width: 10),
                _botonHora('Cierra', _cierra,
                    () => _elegirHora(_cierra, (t) => _cierra = t)),
              ]),
            ],
            if (_tipo == 'Salidas') ...[
              const SizedBox(height: 16),
              const Text('Horas de salida',
                  style: TextStyle(fontWeight: FontWeight.w700)),
              const SizedBox(height: 8),
              Wrap(spacing: 8, runSpacing: 8, children: [
                for (var i = 0; i < _salidas.length; i++)
                  InputChip(
                    label: Text(_hora(_salidas[i])),
                    onPressed: () =>
                        _elegirHora(_salidas[i], (t) => _salidas[i] = t),
                    onDeleted: _salidas.length > 1
                        ? () => setState(() => _salidas.removeAt(i))
                        : null,
                  ),
                ActionChip(
                  avatar: const Icon(Icons.add, size: 18),
                  label: const Text('Agregar'),
                  onPressed: () => setState(() =>
                      _salidas.add(const TimeOfDay(hour: 12, minute: 0))),
                ),
              ]),
            ],
            const SizedBox(height: 16),
            Text('Resultado: ${sinDias ? 'elige al menos un día' : _armar()}',
                style: TextStyle(color: Tema.suave(context))),
            const SizedBox(height: 12),
            Row(
              children: [
                Flexible(
                  child: TextButton(
                    onPressed: () => Navigator.pop(context, ''),
                    child: const Text('Quitar horario'),
                  ),
                ),
                const Spacer(),
                FilledButton(
                  style: FilledButton.styleFrom(minimumSize: const Size(0, 44)),
                  onPressed:
                      sinDias ? null : () => Navigator.pop(context, _armar()),
                  child: const Text('Aceptar'),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}