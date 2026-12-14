import { Injectable, inject } from '@angular/core';
import { BehaviorSubject, Subscription, interval } from 'rxjs';
import { MatSnackBar } from '@angular/material/snack-bar';
import { CrudService } from './crud.service';

export interface NotificacionConsumible {
  idSolicitud: number;
  folio: string;
  consumible: string;
  cantidadArticulos: number;
  unidadesSolicitadas: number;
  unidadMedida: string;
  area: string;
  numeroArea: string;
  fechaRegistro: string;
  leida: boolean;
}

@Injectable({
  providedIn: 'root'
})
export class NotificacionesService {

  private crudService = inject(CrudService);
  private snackBar = inject(MatSnackBar);

  private readonly STORAGE_LEIDAS_KEY = 'consumibles_notif_leidas';
  private idsConocidos = new Set<number>();
  private cargaInicialCompleta = false;
  private pollingSub: Subscription | null = null;

  private notificacionesSubject = new BehaviorSubject<NotificacionConsumible[]>([]);
  notificaciones$ = this.notificacionesSubject.asObservable();

  private noLeidasSubject = new BehaviorSubject<number>(0);
  noLeidas$ = this.noLeidasSubject.asObservable();

  iniciarMonitoreo(): void {
    this.actualizarNotificaciones(false);

    if (!this.pollingSub) {
      this.pollingSub = interval(15000).subscribe(() => {
        this.actualizarNotificaciones(true);
      });
    }
  }

  detenerMonitoreo(): void {
    if (this.pollingSub) {
      this.pollingSub.unsubscribe();
      this.pollingSub = null;
    }
  }

  actualizarNotificaciones(mostrarAlertaNueva: boolean = false): void {
    this.crudService.get('registro-reparacion/listarRegistrosDeConsumibleDTO').subscribe({
      next: (res: any) => {
        const lista = res || [];
        const leidasSet = this.obtenerLeidasStorage();

        const pendientes = lista.filter((item: any) => Number(item.idEstadoSolicitud) === 2);

        // Agrupar por idSolicitud para que una solicitud con varios consumibles aparezca como una sola notificación
        const grupos = new Map<number, any[]>();
        for (const item of pendientes) {
          const idGrupo = Number(item.idSolicitud ?? item.idRegistroConsumible);
          if (!grupos.has(idGrupo)) {
            grupos.set(idGrupo, []);
          }
          grupos.get(idGrupo)!.push(item);
        }

        const idsOrdenados = Array.from(grupos.keys()).sort((a, b) => b - a);

        if (this.cargaInicialCompleta && mostrarAlertaNueva) {
          const nuevosIds = idsOrdenados.filter(id => !this.idsConocidos.has(id));
          if (nuevosIds.length > 0) {
            const ultimoId = nuevosIds[0];
            const itemsGrupo = grupos.get(ultimoId) || [];
            const resumen = itemsGrupo.length > 1
              ? `${itemsGrupo.length} consumibles solicitados`
              : itemsGrupo[0]?.consumible;
            this.snackBar.open(
              `Nueva solicitud de consumible (STE-CON-GTI-${ultimoId}): ${resumen}`,
              'Ver',
              { duration: 4500 }
            );
          }
        }

        idsOrdenados.forEach(id => this.idsConocidos.add(id));
        this.cargaInicialCompleta = true;

        const notificaciones: NotificacionConsumible[] = idsOrdenados.map(idGrupo => {
          const itemsGrupo = grupos.get(idGrupo)!;
          const primero = itemsGrupo[0];
          const u = primero.consumibleUnidad || 'Piezas';
          const unidadMedida = u.trim().toLowerCase() === 'pieza' ? 'Piezas' : u;
          const descripcion = itemsGrupo.length > 1
            ? `${primero.consumible} (+${itemsGrupo.length - 1} más)`
            : `${primero.consumible} (${primero.unidadesSolicitadas || 1} ${unidadMedida})`;

          return {
            idSolicitud: idGrupo,
            folio: `STE-CON-GTI-${idGrupo}`,
            consumible: descripcion,
            cantidadArticulos: itemsGrupo.length,
            unidadesSolicitadas: primero.unidadesSolicitadas || 1,
            unidadMedida,
            area: primero.area || 'Sin área',
            numeroArea: primero.numeroArea || '',
            fechaRegistro: this.formatearFecha(primero.fechaRegistro),
            leida: leidasSet.has(idGrupo)
          };
        });

        this.notificacionesSubject.next(notificaciones);
        this.noLeidasSubject.next(notificaciones.filter(n => !n.leida).length);
      },
      error: (err) => console.error('Error al consultar notificaciones:', err)
    });
  }

  marcarComoLeida(idSolicitud: number): void {
    const leidasSet = this.obtenerLeidasStorage();
    leidasSet.add(Number(idSolicitud));
    this.guardarLeidasStorage(leidasSet);

    const actualizadas = this.notificacionesSubject.value.map(n =>
      n.idSolicitud === Number(idSolicitud) ? { ...n, leida: true } : n
    );
    this.notificacionesSubject.next(actualizadas);
    this.noLeidasSubject.next(actualizadas.filter(n => !n.leida).length);
  }

  marcarTodasComoLeidas(): void {
    const leidasSet = this.obtenerLeidasStorage();
    this.notificacionesSubject.value.forEach(n => leidasSet.add(n.idSolicitud));
    this.guardarLeidasStorage(leidasSet);

    const actualizadas = this.notificacionesSubject.value.map(n => ({ ...n, leida: true }));
    this.notificacionesSubject.next(actualizadas);
    this.noLeidasSubject.next(0);
  }

  private obtenerLeidasStorage(): Set<number> {
    try {
      const raw = localStorage.getItem(this.STORAGE_LEIDAS_KEY);
      if (!raw) return new Set<number>();
      const arr: number[] = JSON.parse(raw);
      return new Set<number>(arr.map(Number));
    } catch {
      return new Set<number>();
    }
  }

  private guardarLeidasStorage(set: Set<number>): void {
    try {
      localStorage.setItem(this.STORAGE_LEIDAS_KEY, JSON.stringify(Array.from(set)));
    } catch {}
  }

  private formatearFecha(fecha: string): string {
    if (!fecha) return '-';
    const partes = fecha.split('-');
    if (partes.length < 3) return fecha;
    return `${partes[2]}-${partes[1]}-${partes[0]}`;
  }
}