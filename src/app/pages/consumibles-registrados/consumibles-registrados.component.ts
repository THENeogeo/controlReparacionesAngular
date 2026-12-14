import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { forkJoin, of, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { CrudService } from '../../services/crud.service';
import { NotificacionesService } from '../../services/notificaciones.service';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';

@Component({
  selector: 'app-consumibles-registrados',
  standalone: true,
  imports: [CommonModule, FormsModule, MatSnackBarModule, RouterModule],
  templateUrl: './consumibles-registrados.component.html',
  styleUrl: './consumibles-registrados.component.scss'
})
export class ConsumiblesRegistradosComponent implements OnInit {

  // Catálogos para filtros
  tiposConsumibles: any[] = [];
  consumiblesFiltroCatalogo: any[] = [];

  // Filtros de la tabla
  filtroTipoConsumible: string = '';
  filtroConsumible: string = '';
  fechaInicio: string = '';
  fechaFin: string = '';
  terminoBusqueda: string = '';

  // Paginación
  paginaActual: number = 1;
  tamanioPagina: number = 10;

  // Datos de tabla (consumiblesOriginales guarda todos los ítems; consumibles guarda 1 registro por solicitud)
  consumiblesOriginales: any[] = [];
  consumibles: any[] = [];

  // Modal Visualizar Detalle
  consumibleDetalle: any = null;
  itemsMismaSolicitudDetalle: any[] = [];
  mostrarModalDetalle: boolean = false;

  // Modal Eliminar
  consumibleSeleccionado: any = null;
  itemsMismaSolicitudEliminar: any[] = [];
  mostrarModalEliminar: boolean = false;

  // Modal Confirmar Atención (Pendiente -> Atendido)
  mostrarModalAtender: boolean = false;
  solicitudAtender: any = null;
  itemsMismaSolicitudAtender: any[] = [];
  datosAtencion = {
    fechaEntrega: '',
    numeroVale: '',
    observacionEntrega: ''
  };
  guardandoAtencion: boolean = false;

  constructor(
    private crudService: CrudService,
    private notificacionesService: NotificacionesService,
    private snackBar: MatSnackBar
  ) {}

  ngOnInit(): void {
    this.listarConsumibles();
    this.cargarCatalogosIndependientes();
  }

  cargarCatalogosIndependientes(): void {
    this.crudService.get('catalogos/areas/listarTiposConsumible').subscribe({
      next: (res: any) => this.tiposConsumibles = res || [],
      error: (err) => console.error('Error al obtener tipos de consumible:', err)
    });
  }

  listarConsumibles(): void {
    this.crudService.get('registro-reparacion/listarRegistrosDeConsumibleDTO').subscribe({
      next: (response: any) => {
        const data = response || [];
        this.consumiblesOriginales = data.sort(
          (a: any, b: any) => this.obtenerIdGrupo(a) - this.obtenerIdGrupo(b) || a.idRegistroConsumible - b.idRegistroConsumible
        );
        this.aplicarFiltros();
      },
      error: (error) => {
        console.error('Error al listar los consumibles:', error);
        this.consumiblesOriginales = [];
        this.consumibles = [];
      }
    });
  }

  // --- FILTRO EN CASCADA PARA LA TABLA ---
  onFiltroTipoConsumibleChange(): void {
    this.filtroConsumible = '';
    this.consumiblesFiltroCatalogo = [];

    if (this.filtroTipoConsumible) {
      this.crudService
        .get(`catalogos/consumibles/listarConsumiblesPorTipoConsumible/${this.filtroTipoConsumible}`)
        .subscribe({
          next: (res: any) => this.consumiblesFiltroCatalogo = res || [],
          error: () => this.consumiblesFiltroCatalogo = []
        });
    }

    this.aplicarFiltros();
  }

  filtrarPorFechas(): void {
    if (!this.fechaInicio || !this.fechaFin) {
      this.snackBar.open('Selecciona ambas fechas para filtrar.', 'Cerrar', { duration: 3000 });
      return;
    }

    const endpoint = `registro-reparacion/listarRegistroConsumiblePorFechas?fechaInicio=${this.fechaInicio}&fechaFin=${this.fechaFin}`;

    this.crudService.get(endpoint).subscribe({
      next: (response: any) => {
        const data = response || [];
        this.consumiblesOriginales = data.sort(
          (a: any, b: any) => this.obtenerIdGrupo(a) - this.obtenerIdGrupo(b) || a.idRegistroConsumible - b.idRegistroConsumible
        );
        this.aplicarFiltros();
      },
      error: (error) => {
        console.error('Error al filtrar consumibles:', error);
        this.consumiblesOriginales = [];
        this.consumibles = [];
      }
    });
  }

  aplicarFiltros(): void {
    const texto = this.terminoBusqueda.trim().toLowerCase();

    // Agrupar todos los registros por idSolicitud para mostrar solo 1 fila por solicitud
    const grupos = new Map<number, any[]>();
    for (const item of this.consumiblesOriginales) {
      const idGrupo = this.obtenerIdGrupo(item);
      if (!grupos.has(idGrupo)) {
        grupos.set(idGrupo, []);
      }
      grupos.get(idGrupo)!.push(item);
    }

    const solicitudesAgrupadas: any[] = [];

    grupos.forEach((itemsGrupo, idGrupo) => {
      const cumpleTipo = !this.filtroTipoConsumible ||
        itemsGrupo.some((it: any) => Number(it.idTipoConsumible) === Number(this.filtroTipoConsumible));

      const cumpleConsumible = !this.filtroConsumible ||
        itemsGrupo.some((it: any) => Number(it.idConsumible) === Number(this.filtroConsumible));

      let cumpleTexto = true;
      if (texto) {
        const folio = this.generarFolio(idGrupo).toLowerCase();
        cumpleTexto = folio.includes(texto) || itemsGrupo.some((it: any) =>
          (it.tipoConsumible || '').toLowerCase().includes(texto) ||
          (it.consumible || '').toLowerCase().includes(texto) ||
          (it.codigo || '').toLowerCase().includes(texto) ||
          (it.unidad || '').toLowerCase().includes(texto) ||
          (it.numeroVale || '').toLowerCase().includes(texto) ||
          (it.area || '').toLowerCase().includes(texto) ||
          (it.numeroArea || '').toLowerCase().includes(texto) ||
          (it.estadoSolicitud || '').toLowerCase().includes(texto)
        );
      }

      if (cumpleTipo && cumpleConsumible && cumpleTexto) {
        solicitudesAgrupadas.push({
          ...itemsGrupo[0],
          idSolicitud: idGrupo,
          totalItems: itemsGrupo.length
        });
      }
    });

    this.consumibles = solicitudesAgrupadas.sort(
      (a: any, b: any) => this.obtenerIdGrupo(a) - this.obtenerIdGrupo(b)
    );

    this.paginaActual = 1;
  }

  limpiarFiltro(): void {
    this.filtroTipoConsumible = '';
    this.filtroConsumible = '';
    this.consumiblesFiltroCatalogo = [];
    this.fechaInicio = '';
    this.fechaFin = '';
    this.terminoBusqueda = '';
    this.listarConsumibles();
  }

  formatearFecha(fecha: string): string {
    if (!fecha) return '-';
    const partes = fecha.split('-');
    if (partes.length < 3) return fecha;
    return `${partes[2]}-${partes[1]}-${partes[0]}`;
  }

  obtenerIdGrupo(item: any): number {
    return Number(item?.idSolicitud ?? item?.idRegistroConsumible ?? 0);
  }

  generarFolio(id: number): string {
    return `STE-CON-GTI-${id}`;
  }

  generarFolioItem(item: any): string {
    return `STE-CON-GTI-${this.obtenerIdGrupo(item)}`;
  }

  obtenerUnidadMostrar(item: any): string {
    const u = item?.consumibleUnidad || 'Piezas';
    return u.trim().toLowerCase() === 'pieza' ? 'Piezas' : u;
  }

  // --- VISUALIZAR DETALLE COMPLETO (SOLO LECTURA) ---
  abrirModalDetalle(item: any): void {
    const idGrupo = this.obtenerIdGrupo(item);
    this.consumibleDetalle = item;
    this.itemsMismaSolicitudDetalle = this.consumiblesOriginales.filter(
      (x: any) => this.obtenerIdGrupo(x) === idGrupo
    );
    this.mostrarModalDetalle = true;
    document.body.classList.add('modal-open');
  }

  cerrarModalDetalle(): void {
    this.consumibleDetalle = null;
    this.itemsMismaSolicitudDetalle = [];
    this.mostrarModalDetalle = false;
    document.body.classList.remove('modal-open');
  }

  // --- MODAL PARA REGISTRAR COMO ATENDIDO (Aplica Fecha de Entrega) ---
  abrirModalAtender(item: any): void {
    if (Number(item.idEstadoSolicitud) === 1) {
      return;
    }

    const hoy = new Date().toISOString().split('T')[0];
    const idGrupo = this.obtenerIdGrupo(item);
    this.solicitudAtender = item;
    this.itemsMismaSolicitudAtender = this.consumiblesOriginales.filter(
      (x: any) => this.obtenerIdGrupo(x) === idGrupo
    );
    this.datosAtencion = {
      fechaEntrega: hoy,
      numeroVale: item.numeroVale || '',
      observacionEntrega: ''
    };
    this.mostrarModalAtender = true;
    document.body.classList.add('modal-open');
  }

  cerrarModalAtender(): void {
    this.mostrarModalAtender = false;
    this.solicitudAtender = null;
    this.itemsMismaSolicitudAtender = [];
    this.datosAtencion = {
      fechaEntrega: '',
      numeroVale: '',
      observacionEntrega: ''
    };
    document.body.classList.remove('modal-open');
  }

  confirmarAtencionSolicitud(): void {
    if (!this.solicitudAtender) return;

    if (!this.datosAtencion.fechaEntrega) {
      this.snackBar.open('Selecciona la fecha de entrega.', 'Cerrar', { duration: 3000 });
      return;
    }
    if (!this.datosAtencion.numeroVale || !this.datosAtencion.numeroVale.trim()) {
      this.snackBar.open('Ingresa el número de vale.', 'Cerrar', { duration: 3000 });
      return;
    }

    this.guardandoAtencion = true;
    const id = this.solicitudAtender.idRegistroConsumible;

    this.crudService.get(`registro-reparacion/obtenerRegistroConsumibleParaEditar/${id}`).subscribe({
      next: (datos: any) => {
        let descripcionFinal = datos.descripcionRegistro || '';
        const nota = this.datosAtencion.observacionEntrega.trim();
        if (nota) {
          descripcionFinal = descripcionFinal
            ? `${descripcionFinal} | Atención: ${nota}`
            : `Atención: ${nota}`;
        }

        const payload = {
          ...datos,
          numeroVale: this.datosAtencion.numeroVale.trim(),
          fechaEntrega: this.datosAtencion.fechaEntrega,
          descripcionRegistro: descripcionFinal,
          idEstadoSolicitud: 1
        };

        this.crudService.put(`registro-reparacion/editarRegistroConsumible/${id}`, payload).subscribe({
          next: () => {
            this.guardandoAtencion = false;
            this.cerrarModalAtender();
            this.listarConsumibles();
            this.notificacionesService.actualizarNotificaciones(false);
            this.snackBar.open('¡Solicitud marcada como Atendida!', 'Cerrar', { duration: 3000 });
          },
          error: (err) => {
            this.guardandoAtencion = false;
            if (err.status === 200) {
              this.cerrarModalAtender();
              this.listarConsumibles();
              this.notificacionesService.actualizarNotificaciones(false);
              this.snackBar.open('¡Solicitud marcada como Atendida!', 'Cerrar', { duration: 3000 });
            } else {
              console.error('Error al marcar como atendido:', err);
              const msg = typeof err.error === 'string' && err.error
                ? err.error
                : 'No se pudo actualizar el estado de la solicitud.';
              this.snackBar.open(msg, 'Cerrar', { duration: 3500 });
            }
          }
        });
      },
      error: (err) => {
        this.guardandoAtencion = false;
        console.error('Error al consultar solicitud:', err);
        this.snackBar.open('Error al consultar los datos de la solicitud.', 'Cerrar', { duration: 3000 });
      }
    });
  }

  // --- ELIMINAR SOLICITUD COMPLETA (TODOS LOS ÍTEMS DEL MISMO ID) ---
  seleccionarConsumible(consumible: any): void {
    const idGrupo = this.obtenerIdGrupo(consumible);
    this.consumibleSeleccionado = consumible;
    this.itemsMismaSolicitudEliminar = this.consumiblesOriginales.filter(
      (x: any) => this.obtenerIdGrupo(x) === idGrupo
    );
    this.mostrarModalEliminar = true;
    document.body.classList.add('modal-open');
  }

  limpiarConsumibleSeleccionado(): void {
    this.consumibleSeleccionado = null;
    this.itemsMismaSolicitudEliminar = [];
    this.mostrarModalEliminar = false;
    document.body.classList.remove('modal-open');
  }

  eliminarConsumible(): void {
    if (!this.consumibleSeleccionado) return;

    const itemsAEliminar = this.itemsMismaSolicitudEliminar.length > 0
      ? this.itemsMismaSolicitudEliminar
      : [this.consumibleSeleccionado];

    const peticiones = itemsAEliminar.map((it: any) =>
      this.crudService.delete(`registro-reparacion/eliminarRegistroConsumible/${it.idRegistroConsumible}`).pipe(
        catchError((err) => (err.status === 200 ? of(true) : throwError(() => err)))
      )
    );

    forkJoin(peticiones).subscribe({
      next: () => {
        this.limpiarConsumibleSeleccionado();
        this.listarConsumibles();
        this.notificacionesService.actualizarNotificaciones(false);
        this.snackBar.open('¡Solicitud eliminada correctamente!', 'Cerrar', { duration: 3000 });
      },
      error: (error) => {
        console.error('Error al eliminar:', error);
        this.snackBar.open('Ocurrió un error al intentar eliminar la solicitud.', 'Cerrar', { duration: 3000 });
      }
    });
  }

  // --- PAGINACIÓN ---
  get consumiblesPaginados(): any[] {
    const inicio = (this.paginaActual - 1) * this.tamanioPagina;
    const fin = inicio + Number(this.tamanioPagina);
    return this.consumibles.slice(inicio, fin);
  }

  get totalPaginas(): number {
    return Math.ceil(this.consumibles.length / this.tamanioPagina);
  }

  get rangoInicio(): number {
    if (this.consumibles.length === 0) return 0;
    return (this.paginaActual - 1) * this.tamanioPagina + 1;
  }

  get rangoFin(): number {
    const fin = this.paginaActual * this.tamanioPagina;
    return fin > this.consumibles.length ? this.consumibles.length : fin;
  }

  cambiarPagina(pagina: number): void {
    if (pagina >= 1 && pagina <= this.totalPaginas) {
      this.paginaActual = pagina;
    }
  }

  onTamanioPaginaChange(): void {
    this.paginaActual = 1;
  }
}