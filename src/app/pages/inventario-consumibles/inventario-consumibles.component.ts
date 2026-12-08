import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { CrudService } from '../../services/crud.service';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';

@Component({
  selector: 'app-inventario-consumibles',
  standalone: true,
  imports: [CommonModule, FormsModule, MatSnackBarModule, RouterModule],
  templateUrl: './inventario-consumibles.component.html',
  styleUrl: './inventario-consumibles.component.scss'
})
export class InventarioConsumiblesComponent implements OnInit {

  // Datos de la tabla
  inventarioOriginal: any[] = [];
  inventarioFiltrado: any[] = [];
  terminoBusqueda: string = '';

  // Paginación
  paginaActual: number = 1;
  tamanioPagina: number = 10;

  // Modal Agregar Existencias
  mostrarModalAgregar: boolean = false;
  consumibleIdSeleccionado: number | null = null;
  cantidadAgregar: number | null = null;
  descripcionMovimiento: string = '';
  guardando: boolean = false;

  // Modal Historial
  mostrarModalHistorial: boolean = false;
  consumibleHistorialNombre: string = '';
  historialMovimientos: any[] = [];
  cargandoHistorial: boolean = false;

  constructor(
    private crudService: CrudService,
    private snackBar: MatSnackBar
  ) {}

  ngOnInit(): void {
    this.cargarInventario();
  }

  cargarInventario(): void {
    forkJoin({
      catalogo: this.crudService.get('catalogos/consumibles/listarTodosLosConsumibles').pipe(
        catchError(() => of([]))
      ),
      inventario: this.crudService.get('catalogos/inventario/obtenerInventario').pipe(
        catchError(() => of([]))
      )
    }).subscribe(({ catalogo, inventario }: any) => {
      const listaCatalogo = (catalogo || []).filter((c: any) => c.estatus === 1);
      const listaInventario = inventario || [];

      const mapaStock = new Map<number, any>();
      for (const inv of listaInventario) {
        mapaStock.set(Number(inv.consumibleId), inv);
      }

      if (listaCatalogo.length > 0) {
        this.inventarioOriginal = listaCatalogo
          .map((c: any) => {
            const id = Number(c.idConsumible);
            const inv = mapaStock.get(id);
            return {
              idConsumibleInventario: inv?.idConsumibleInventario ?? null,
              consumibleId: id,
              consumibleCodigo: c.consumibleCodigo || '',
              consumibleDescripcion: c.consumibleDescripcion || '',
              consumibleUnidad: c.consumibleUnidad || 'Piezas',
              stock: inv?.stock ?? 0,
              fechaRegistro: inv?.fechaRegistro ?? null,
              fechaUltimoMovimiento: inv?.fechaUltimoMovimiento ?? null
            };
          })
          .sort((a: any, b: any) => a.consumibleId - b.consumibleId);
      } else {
        this.inventarioOriginal = listaInventario.sort(
          (a: any, b: any) => Number(a.consumibleId) - Number(b.consumibleId)
        );
      }

      this.aplicarBusqueda();
    });
  }

  formatearUnidad(unidad: string): string {
    if (!unidad || unidad.trim().toLowerCase() === 'pieza') {
      return 'Piezas';
    }
    return unidad;
  }

  aplicarBusqueda(): void {
    const texto = this.terminoBusqueda.trim().toLowerCase();
    if (!texto) {
      this.inventarioFiltrado = [...this.inventarioOriginal];
    } else {
      this.inventarioFiltrado = this.inventarioOriginal.filter((item: any) =>
        (item.consumibleCodigo || '').toLowerCase().includes(texto) ||
        (item.consumibleDescripcion || '').toLowerCase().includes(texto) ||
        this.formatearUnidad(item.consumibleUnidad).toLowerCase().includes(texto)
      );
    }
    this.paginaActual = 1;
  }

  limpiarBusqueda(): void {
    this.terminoBusqueda = '';
    this.aplicarBusqueda();
  }

  formatearFechaHora(fechaIso: string): string {
    if (!fechaIso) return 'Sin movimientos';
    const fecha = new Date(fechaIso);
    if (isNaN(fecha.getTime())) return 'Sin movimientos';
    return fecha.toLocaleString('es-MX', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  // --- MODAL AGREGAR PIEZAS ---
  abrirModalAgregar(item?: any): void {
    this.consumibleIdSeleccionado = item ? Number(item.consumibleId) : null;
    this.cantidadAgregar = null;
    this.descripcionMovimiento = '';
    this.mostrarModalAgregar = true;
    document.body.classList.add('modal-open');
  }

  cerrarModalAgregar(): void {
    this.mostrarModalAgregar = false;
    this.consumibleIdSeleccionado = null;
    this.cantidadAgregar = null;
    this.descripcionMovimiento = '';
    document.body.classList.remove('modal-open');
  }

  get itemSeleccionadoModal(): any {
    if (!this.consumibleIdSeleccionado) return null;
    return this.inventarioOriginal.find(
      (i: any) => Number(i.consumibleId) === Number(this.consumibleIdSeleccionado)
    ) || null;
  }

  get nuevoStockCalculado(): number {
    const actual = this.itemSeleccionadoModal?.stock ?? 0;
    const agregar = this.cantidadAgregar && this.cantidadAgregar > 0 ? Number(this.cantidadAgregar) : 0;
    return actual + agregar;
  }

  guardarExistencias(): void {
    if (!this.consumibleIdSeleccionado) {
      this.snackBar.open('Selecciona un consumible.', 'Cerrar', { duration: 3000 });
      return;
    }
    if (!this.cantidadAgregar || Number(this.cantidadAgregar) <= 0) {
      this.snackBar.open('Ingresa una cantidad válida mayor a 0.', 'Cerrar', { duration: 3000 });
      return;
    }

    this.guardando = true;
    const payload = {
      consumibleId: Number(this.consumibleIdSeleccionado),
      tipoMovimiento: 'ENTRADA',
      cantidad: Number(this.cantidadAgregar),
      descripcionMovimiento: this.descripcionMovimiento.trim() || 'Ingreso de piezas en existencia al inventario'
    };

    this.crudService.post('catalogos/inventario/agregarExistencias', payload).subscribe({
      next: () => {
        this.guardando = false;
        this.cerrarModalAgregar();
        this.cargarInventario();
        this.snackBar.open('¡Existencias agregadas correctamente!', 'Cerrar', { duration: 3000 });
      },
      error: (err) => {
        this.guardando = false;
        console.error('Error al agregar existencias:', err);
        const mensaje = typeof err.error === 'string' && err.error
          ? err.error
          : 'Ocurrió un error al agregar las existencias.';
        this.snackBar.open(mensaje, 'Cerrar', { duration: 3500 });
      }
    });
  }

  // --- MODAL HISTORIAL DE MOVIMIENTOS ---
  abrirModalHistorial(item: any): void {
    this.consumibleHistorialNombre = item.consumibleDescripcion;
    this.historialMovimientos = [];
    this.cargandoHistorial = true;
    this.mostrarModalHistorial = true;
    document.body.classList.add('modal-open');

    this.crudService.get(`catalogos/inventario/obtenerHistorial/${item.consumibleId}`).subscribe({
      next: (res: any) => {
        this.historialMovimientos = res || [];
        this.cargandoHistorial = false;
      },
      error: (err) => {
        console.error('Error al obtener historial:', err);
        this.historialMovimientos = [];
        this.cargandoHistorial = false;
      }
    });
  }

  cerrarModalHistorial(): void {
    this.mostrarModalHistorial = false;
    this.historialMovimientos = [];
    document.body.classList.remove('modal-open');
  }

  // --- PAGINACIÓN ---
  get inventarioPaginado(): any[] {
    const inicio = (this.paginaActual - 1) * this.tamanioPagina;
    const fin = inicio + Number(this.tamanioPagina);
    return this.inventarioFiltrado.slice(inicio, fin);
  }

  get totalPaginas(): number {
    return Math.ceil(this.inventarioFiltrado.length / this.tamanioPagina);
  }

  get rangoInicio(): number {
    if (this.inventarioFiltrado.length === 0) return 0;
    return (this.paginaActual - 1) * this.tamanioPagina + 1;
  }

  get rangoFin(): number {
    const fin = this.paginaActual * this.tamanioPagina;
    return fin > this.inventarioFiltrado.length ? this.inventarioFiltrado.length : fin;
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