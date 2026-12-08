import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { CrudService } from '../../services/crud.service';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';

@Component({
  selector: 'app-consumibles-registrados',
  standalone: true,
  imports: [CommonModule, FormsModule, MatSnackBarModule, RouterModule],
  templateUrl: './consumibles-registrados.component.html',
  styleUrl: './consumibles-registrados.component.scss'
})
export class ConsumiblesRegistradosComponent implements OnInit {

  // Catálogos
  tiposConsumibles: any[] = [];
  consumiblesFiltroCatalogo: any[] = [];
  consumiblesCatalogo: any[] = [];
  modelosImpresora: any[] = [];
  areas: any[] = [];

  // Filtros de la tabla
  filtroTipoConsumible: string = '';
  filtroConsumible: string = '';
  fechaInicio: string = '';
  fechaFin: string = '';
  terminoBusqueda: string = '';

  // Paginación
  paginaActual: number = 1;
  tamanioPagina: number = 10;

  // Datos de tabla
  consumiblesOriginales: any[] = [];
  consumibles: any[] = [];

  // Modales
  consumibleSeleccionado: any = null;
  mostrarModalEliminar: boolean = false;

  consumibleEditar: any = null;
  mostrarModalEditar: boolean = false;

  constructor(
    private crudService: CrudService,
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

    this.crudService.get('catalogos/modelos/listarTodosLosModelos').subscribe({
      next: (res: any) => {
        const todos = (res || []).filter((m: any) => m.estatus === 1);
        const soloImpresoras = todos.filter((m: any) =>
          (m.marca?.tipoEquipo?.descripcion || '').toLowerCase().includes('impresora')
        );
        this.modelosImpresora = (soloImpresoras.length > 0 ? soloImpresoras : todos)
          .sort((a: any, b: any) => a.idModelo - b.idModelo);
      },
      error: (err) => console.error('Error al obtener modelos de impresora:', err)
    });

    this.crudService.get('catalogos/areas/listarAreas').subscribe({
      next: (res: any) => this.areas = res || [],
      error: (err) => console.error('Error al obtener áreas:', err)
    });
  }

  listarConsumibles(): void {
    this.crudService.get('registro-reparacion/listarRegistrosDeConsumibleDTO').subscribe({
      next: (response: any) => {
        const data = response || [];
        this.consumiblesOriginales = data.sort((a: any, b: any) => a.idRegistroConsumible - b.idRegistroConsumible);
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
        this.consumiblesOriginales = data.sort((a: any, b: any) => a.idRegistroConsumible - b.idRegistroConsumible);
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

    this.consumibles = this.consumiblesOriginales.filter((item: any) => {
      const cumpleTipo = !this.filtroTipoConsumible || Number(item.idTipoConsumible) === Number(this.filtroTipoConsumible);
      const cumpleConsumible = !this.filtroConsumible || Number(item.idConsumible) === Number(this.filtroConsumible);

      let cumpleTexto = true;
      if (texto) {
        const folio = this.generarFolio(item.idRegistroConsumible).toLowerCase();
        cumpleTexto =
          folio.includes(texto) ||
          (item.tipoConsumible || '').toLowerCase().includes(texto) ||
          (item.consumible || '').toLowerCase().includes(texto) ||
          (item.codigo || '').toLowerCase().includes(texto) ||
          (item.unidad || '').toLowerCase().includes(texto) ||
          (item.numeroVale || '').toLowerCase().includes(texto) ||
          (item.area || '').toLowerCase().includes(texto) ||
          (item.numeroArea || '').toLowerCase().includes(texto);
      }

      return cumpleTipo && cumpleConsumible && cumpleTexto;
    });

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

  generarFolio(id: number): string {
    return `STE-CON-GTI-${id}`;
  }

  obtenerUnidadMostrar(item: any): string {
    const u = item?.consumibleUnidad || 'Piezas';
    return u.trim().toLowerCase() === 'pieza' ? 'Piezas' : u;
  }

  // --- ELIMINAR ---
  seleccionarConsumible(consumible: any): void {
    this.consumibleSeleccionado = consumible;
    this.mostrarModalEliminar = true;
    document.body.classList.add('modal-open');
  }

  limpiarConsumibleSeleccionado(): void {
    this.consumibleSeleccionado = null;
    this.mostrarModalEliminar = false;
    document.body.classList.remove('modal-open');
  }

  eliminarConsumible(): void {
    if (!this.consumibleSeleccionado) return;

    const id = this.consumibleSeleccionado.idRegistroConsumible;

    this.crudService.delete(`registro-reparacion/eliminarRegistroConsumible/${id}`).subscribe({
      next: () => {
        this.limpiarConsumibleSeleccionado();
        this.listarConsumibles();
        this.snackBar.open('¡Registro eliminado correctamente!', 'Cerrar', { duration: 3000 });
      },
      error: (error) => {
        if (error.status === 200) {
          this.limpiarConsumibleSeleccionado();
          this.listarConsumibles();
          this.snackBar.open('¡Registro eliminado correctamente!', 'Cerrar', { duration: 3000 });
        } else {
          console.error('Error al eliminar:', error);
          this.snackBar.open('Ocurrió un error al intentar eliminar el registro.', 'Cerrar', { duration: 3000 });
        }
      }
    });
  }

  // --- EDITAR ---
  onTipoConsumibleChange(): void {
    this.consumibleEditar.idConsumible = null;
    this.consumiblesCatalogo = [];

    if (!this.consumibleEditar.idTipoConsumible) return;

    this.crudService
      .get(`catalogos/consumibles/listarConsumiblesPorTipoConsumible/${this.consumibleEditar.idTipoConsumible}`)
      .subscribe({
        next: (res: any) => this.consumiblesCatalogo = res || [],
        error: () => this.consumiblesCatalogo = []
      });
  }

  onConsumibleEditarChange(): void {
    const seleccionado = this.consumiblesCatalogo.find(
      (c: any) => Number(c.idConsumible) === Number(this.consumibleEditar.idConsumible)
    );
    if (seleccionado) {
      this.consumibleEditar.codigo = seleccionado.consumibleCodigo || this.consumibleEditar.codigo;
    }
  }

  existeModeloEnLista(valor: string): boolean {
    if (!valor) return true;
    return this.modelosImpresora.some((m: any) => m.descripcion === valor);
  }

  abrirModalEditar(id: number): void {
    document.body.classList.add('modal-open');
    this.crudService.get(`registro-reparacion/obtenerRegistroConsumibleParaEditar/${id}`).subscribe({
      next: (response: any) => {
        const datos = {
          ...response,
          idTipoConsumible: response.idTipoConsumible != null ? Number(response.idTipoConsumible) : null,
          idConsumible: response.idConsumible != null ? Number(response.idConsumible) : null,
          unidadesSolicitadas: response.unidadesSolicitadas != null ? Number(response.unidadesSolicitadas) : 1,
          unidad: response.unidad || '',
          codigo: response.codigo || '',
          numeroVale: response.numeroVale || '',
          idArea: response.idArea != null ? Number(response.idArea) : null,
          numeroArea: response.numeroArea || '',
          fechaEntrega: response.fechaEntrega || response.fechaRegistro
        };

        if (datos.idTipoConsumible) {
          this.crudService
            .get(`catalogos/consumibles/listarConsumiblesPorTipoConsumible/${datos.idTipoConsumible}`)
            .subscribe((resCons: any) => {
              this.consumiblesCatalogo = resCons || [];
              this.consumibleEditar = datos;
              this.mostrarModalEditar = true;
            });
        } else {
          this.consumiblesCatalogo = [];
          this.consumibleEditar = datos;
          this.mostrarModalEditar = true;
        }
      },
      error: (error) => console.error('Error al obtener el registro para editar:', error)
    });
  }

  actualizarConsumible(): void {
    if (!this.consumibleEditar) return;

    const id = this.consumibleEditar.idRegistroConsumible;
    const payload = {
      idRegistroConsumible: id,
      idTipoConsumible: this.consumibleEditar.idTipoConsumible ? Number(this.consumibleEditar.idTipoConsumible) : null,
      idConsumible: this.consumibleEditar.idConsumible ? Number(this.consumibleEditar.idConsumible) : null,
      unidadesSolicitadas: this.consumibleEditar.unidadesSolicitadas ? Number(this.consumibleEditar.unidadesSolicitadas) : 1,
      unidad: this.consumibleEditar.unidad,
      codigo: this.consumibleEditar.codigo,
      numeroVale: this.consumibleEditar.numeroVale,
      descripcionRegistro: this.consumibleEditar.descripcionRegistro,
      idArea: this.consumibleEditar.idArea ? Number(this.consumibleEditar.idArea) : null,
      numeroArea: this.consumibleEditar.numeroArea,
      fechaRegistro: this.consumibleEditar.fechaRegistro,
      fechaEntrega: this.consumibleEditar.fechaEntrega
    };

    this.crudService.put(`registro-reparacion/editarRegistroConsumible/${id}`, payload).subscribe({
      next: () => {
        this.cerrarModalEditar();
        this.listarConsumibles();
        this.snackBar.open('¡Registro actualizado correctamente!', 'Cerrar', { duration: 3000 });
      },
      error: (error) => {
        if (error.status === 200) {
          this.cerrarModalEditar();
          this.listarConsumibles();
          this.snackBar.open('¡Registro actualizado correctamente!', 'Cerrar', { duration: 3000 });
        } else {
          console.error('Error al actualizar:', error);
          const mensaje = typeof error.error === 'string' && error.error
            ? error.error
            : 'Ocurrió un error al intentar actualizar el registro.';
          this.snackBar.open(mensaje, 'Cerrar', { duration: 3500 });
        }
      }
    });
  }

  cerrarModalEditar(): void {
    this.consumibleEditar = null;
    this.mostrarModalEditar = false;
    document.body.classList.remove('modal-open');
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