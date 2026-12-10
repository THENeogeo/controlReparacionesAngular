import { Injectable, inject } from '@angular/core';
import { BehaviorSubject, Subscription, interval } from 'rxjs';
import { MatSnackBar } from '@angular/material/snack-bar';
import { CrudService } from './crud.service';

export interface NotificacionConsumible {
  idRegistroConsumible: number;
  folio: string;
  consumible: string;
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
      // Consulta cada 15 segundos para detectar nuevas solicitudes de otros usuarios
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

        // Filtrar solicitudes en estado Pendiente (idEstadoSolicitud === 2) ordenadas de más reciente a más antigua
        const pendientes = lista
          .filter((item: any) => Number(item.idEstadoSolicitud) === 2)
          .sort((a: any, b: any) => Number(b.idRegistroConsumible) - Number(a.idRegistroConsumible));

        // Detectar si llegó alguna solicitud nueva después de la carga inicial
        if (this.cargaInicialCompleta && mostrarAlertaNueva) {
          const nuevas = pendientes.filter(
            (item: any) => !this.idsConocidos.has(Number(item.idRegistroConsumible))
          );

          if (nuevas.length > 0) {
            const ultima = nuevas[0];
            const folio = `STE-CON-GTI-${ultima.idRegistroConsumible}`;
            this.snackBar.open(
              `Nueva solicitud de consumible (${folio}): ${ultima.consumible}`,
              'Ver',
              { duration: 4500 }
            );
          }
        }

        // Registrar todos los IDs actuales como conocidos
        pendientes.forEach((item: any) => this.idsConocidos.add(Number(item.idRegistroConsumible)));
        this.cargaInicialCompleta = true;

        const notificaciones: NotificacionConsumible[] = pendientes.map((item: any) => {
          const id = Number(item.idRegistroConsumible);
          const u = item.consumibleUnidad || 'Piezas';
          const unidadMedida = u.trim().toLowerCase() === 'pieza' ? 'Piezas' : u;

          return {
            idRegistroConsumible: id,
            folio: `STE-CON-GTI-${id}`,
            consumible: item.consumible || 'Consumible',
            unidadesSolicitadas: item.unidadesSolicitadas || 1,
            unidadMedida,
            area: item.area || 'Sin área',
            numeroArea: item.numeroArea || '',
            fechaRegistro: this.formatearFecha(item.fechaRegistro),
            leida: leidasSet.has(id)
          };
        });

        this.notificacionesSubject.next(notificaciones);
        this.noLeidasSubject.next(notificaciones.filter(n => !n.leida).length);
      },
      error: (err) => console.error('Error al consultar notificaciones:', err)
    });
  }

  marcarComoLeida(idRegistroConsumible: number): void {
    const leidasSet = this.obtenerLeidasStorage();
    leidasSet.add(Number(idRegistroConsumible));
    this.guardarLeidasStorage(leidasSet);

    const actualizadas = this.notificacionesSubject.value.map(n =>
      n.idRegistroConsumible === Number(idRegistroConsumible) ? { ...n, leida: true } : n
    );
    this.notificacionesSubject.next(actualizadas);
    this.noLeidasSubject.next(actualizadas.filter(n => !n.leida).length);
  }

  marcarTodasComoLeidas(): void {
    const leidasSet = this.obtenerLeidasStorage();
    this.notificacionesSubject.value.forEach(n => leidasSet.add(n.idRegistroConsumible));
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