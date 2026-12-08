import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { ToastModule } from 'primeng/toast';
import { FormGroup, FormsModule, ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { CrudService } from '../../services/crud.service';

@Component({
  selector: 'app-catalogos-admin',
  standalone: true,
  imports: [ReactiveFormsModule, CommonModule, ToastModule, FormsModule, MatSnackBarModule],
  templateUrl: './catalogos-admin.component.html',
  styleUrl: './catalogos-admin.component.scss'
})
export class CatalogosAdminComponent implements OnInit {

  // CONTROL DE MÓDULO DESPLEGABLE (null = ambos contraídos al iniciar)
  moduloActivo: 'refacciones' | 'consumibles' | null = null;

  // CONTROL DE CATÁLOGO ACTIVO
  // Refacciones: 'equipos', 'marcas', 'modelos', 'refacciones'
  // Consumibles: 'tiposConsumibles', 'consumibles'
  catalogoActivo: string = '';

  // Títulos dinámicos
  titulos: any = {
    'equipos': { titulo: 'Tipos de equipo', subtitulo: 'Lista de tipos de equipo registrados en el sistema.' },
    'marcas': { titulo: 'Marcas', subtitulo: 'Fabricantes ligados a un tipo de equipo.' },
    'modelos': { titulo: 'Modelos', subtitulo: 'Modelos ligados a una marca.' },
    'refacciones': { titulo: 'Refacciones', subtitulo: 'Componentes y piezas por equipo.' },
    'tiposConsumibles': { titulo: 'Tipos de consumible', subtitulo: 'Lista de tipos de consumible registrados en el sistema.' },
    'consumibles': { titulo: 'Consumibles', subtitulo: 'Artículos de consumo ligados a un tipo de consumible.' }
  };

  // Variables para la tabla
  datosOriginales: any[] = [];
  datosFiltrados: any[] = [];
  terminoBusqueda: string = '';
  filtroEstado: string = 'Todos';

  // Variables para el Modal y Relaciones
  mostrarModalEditar: boolean = false;
  formEditar!: FormGroup;
  itemSeleccionadoId: number | null = null;
  guardando: boolean = false;

  // Catálogos base para los selects del modal
  tiposEquipoList: any[] = [];
  marcasList: any[] = [];
  tiposConsumibleList: any[] = [];

  private crudService = inject(CrudService);
  private fb = inject(FormBuilder);
  private snackBar = inject(MatSnackBar);

  ngOnInit(): void {
    this.formEditar = this.fb.group({
      descripcion: ['', Validators.required],
      idTipoEquipo: [null],
      idMarca: [null],
      idTipoConsumible: [null],
      consumibleCodigo: [''],
      consumibleUnidad: ['Pieza']
    });

    this.cargarTiposEquipoBase();
    this.cargarTiposConsumibleBase();
  }

  cargarTiposEquipoBase(): void {
    this.crudService.get('catalogos/equipos/listarTodosLosTiposDeEquipo').subscribe({
      next: (res: any) => {
        this.tiposEquipoList = (res || []).sort((a: any, b: any) => a.idTipoEquipo - b.idTipoEquipo);
      }
    });
  }

  cargarTiposConsumibleBase(): void {
    this.crudService.get('catalogos/areas/listarTiposConsumible').subscribe({
      next: (res: any) => {
        this.tiposConsumibleList = (res || []).sort((a: any, b: any) => a.idTipoConsumible - b.idTipoConsumible);
      }
    });
  }

  // --- DESPLEGAR / CONTRAER SECCIÓN PRINCIPAL (REFACCIONES vs CONSUMIBLES) ---
  toggleModulo(modulo: 'refacciones' | 'consumibles'): void {
    if (this.moduloActivo === modulo) {
      this.moduloActivo = null;
      this.catalogoActivo = '';
      this.datosOriginales = [];
      this.datosFiltrados = [];
      return;
    }

    this.moduloActivo = modulo;
    if (modulo === 'refacciones') {
      this.cambiarCatalogo('equipos');
    } else {
      this.cambiarCatalogo('tiposConsumibles');
    }
  }

  // --- NAVEGACIÓN Y CARGA DE DATOS ---
  cambiarCatalogo(catalogo: string): void {
    this.catalogoActivo = catalogo;
    this.filtroEstado = 'Todos';
    this.terminoBusqueda = '';
    this.listarCatalogoActivo();
  }

  listarCatalogoActivo(): void {
    let endpoint = '';
    switch (this.catalogoActivo) {
      case 'equipos': endpoint = 'catalogos/equipos/listarTodosLosTiposDeEquipo'; break;
      case 'marcas': endpoint = 'catalogos/marcas/listarTodasLasMarcas'; break;
      case 'modelos': endpoint = 'catalogos/modelos/listarTodosLosModelos'; break;
      case 'refacciones': endpoint = 'catalogos/refacciones/listarTodasLasRefacciones'; break;
      case 'tiposConsumibles': endpoint = 'catalogos/areas/listarTiposConsumible'; break;
      case 'consumibles': endpoint = 'catalogos/consumibles/listarTodosLosConsumibles'; break;
    }

    if (!endpoint) return;

    this.crudService.get(endpoint).subscribe({
      next: (response: any) => {
        const data = response || [];
        this.datosOriginales = data.sort((a: any, b: any) => this.obtenerId(a) - this.obtenerId(b));
        if (this.catalogoActivo === 'tiposConsumibles') {
          this.tiposConsumibleList = [...this.datosOriginales];
        }
        this.aplicarFiltros();
      },
      error: (err) => console.error(`Error al cargar ${this.catalogoActivo}:`, err)
    });
  }

  // Se obtiene el ID genérico independientemente del objeto
  obtenerId(item: any): number {
    return item.idTipoEquipo || item.idMarca || item.idModelo || item.idRefaccion || item.idTipoConsumible || item.idConsumible;
  }

  // Se obtiene la descripción genérica independientemente de la entidad
  obtenerDescripcion(item: any): string {
    return item.descripcion || item.tipoConsumibleDescripcion || item.consumibleDescripcion || '';
  }

  // Alternar estatus genérico
  cambiarEstatus(item: any): void {
    const id = this.obtenerId(item);
    let endpoint = '';

    switch (this.catalogoActivo) {
      case 'equipos': endpoint = `catalogos/equipos/cambiarEstatus/${id}`; break;
      case 'marcas': endpoint = `catalogos/marcas/cambiarEstatus/${id}`; break;
      case 'modelos': endpoint = `catalogos/modelos/cambiarEstatus/${id}`; break;
      case 'refacciones': endpoint = `catalogos/refacciones/cambiarEstatus/${id}`; break;
      case 'tiposConsumibles': endpoint = `catalogos/tipos-consumible/cambiarEstatus/${id}`; break;
      case 'consumibles': endpoint = `catalogos/consumibles/cambiarEstatus/${id}`; break;
    }

    this.crudService.get(endpoint).subscribe({
      next: () => {
        this.listarCatalogoActivo();
      },
      error: (err) => console.error('Error al cambiar estatus:', err)
    });
  }

  // --- Configurar validaciones dinámicas del modal ---
  configurarValidacionesModal(): void {
    const ctrlTipoEquipo = this.formEditar.get('idTipoEquipo');
    const ctrlMarca = this.formEditar.get('idMarca');
    const ctrlTipoConsumible = this.formEditar.get('idTipoConsumible');
    const ctrlCodigo = this.formEditar.get('consumibleCodigo');
    const ctrlUnidad = this.formEditar.get('consumibleUnidad');

    ctrlTipoEquipo?.enable();
    ctrlMarca?.enable();
    ctrlTipoConsumible?.enable();

    ctrlTipoEquipo?.clearValidators();
    ctrlMarca?.clearValidators();
    ctrlTipoConsumible?.clearValidators();
    ctrlCodigo?.clearValidators();
    ctrlUnidad?.clearValidators();

    if (this.catalogoActivo === 'marcas' || this.catalogoActivo === 'modelos' || this.catalogoActivo === 'refacciones') {
      ctrlTipoEquipo?.setValidators([Validators.required]);
    }
    if (this.catalogoActivo === 'modelos') {
      ctrlMarca?.setValidators([Validators.required]);
    }
    if (this.catalogoActivo === 'consumibles') {
      ctrlTipoConsumible?.setValidators([Validators.required]);
      ctrlCodigo?.setValidators([Validators.required]);
      ctrlUnidad?.setValidators([Validators.required]);
    }

    ctrlTipoEquipo?.updateValueAndValidity();
    ctrlMarca?.updateValueAndValidity();
    ctrlTipoConsumible?.updateValueAndValidity();
    ctrlCodigo?.updateValueAndValidity();
    ctrlUnidad?.updateValueAndValidity();
  }

  // --- Modal para edición ---
  abrirModalEditar(item: any): void {
    this.itemSeleccionadoId = this.obtenerId(item);
    this.formEditar.reset();
    this.marcasList = [];

    this.configurarValidacionesModal();

    if (this.catalogoActivo === 'equipos' || this.catalogoActivo === 'tiposConsumibles') {
      this.formEditar.patchValue({ descripcion: this.obtenerDescripcion(item) });
    }
    else if (this.catalogoActivo === 'marcas' || this.catalogoActivo === 'refacciones') {
      this.formEditar.patchValue({
        descripcion: item.descripcion,
        idTipoEquipo: item.tipoEquipo?.idTipoEquipo
      });
    }
    else if (this.catalogoActivo === 'modelos') {
      const idTipo = item.marca?.tipoEquipo?.idTipoEquipo;
      this.formEditar.patchValue({
        descripcion: item.descripcion,
        idTipoEquipo: idTipo
      });
      if (idTipo) {
        this.crudService.get(`catalogos/marcas/listarMarcasPorTipoEquipo/${idTipo}`).subscribe(res => {
          this.marcasList = res || [];
          this.formEditar.patchValue({ idMarca: item.marca?.idMarca });
          this.formEditar.get('idMarca')?.disable();
        });
      }
    }
    else if (this.catalogoActivo === 'consumibles') {
      this.formEditar.patchValue({
        descripcion: item.consumibleDescripcion,
        consumibleCodigo: item.consumibleCodigo,
        consumibleUnidad: item.consumibleUnidad || 'Pieza',
        idTipoConsumible: item.tipoConsumibleId?.idTipoConsumible
      });
      this.formEditar.get('idTipoConsumible')?.disable();
    }

    if (this.catalogoActivo === 'marcas' || this.catalogoActivo === 'modelos' || this.catalogoActivo === 'refacciones') {
      this.formEditar.get('idTipoEquipo')?.disable();
    }

    this.mostrarModalEditar = true;
    document.body.classList.add('modal-open');
  }

  abrirModalEliminar(item: any): void {
  }

  onTipoEquipoChangeModal(): void {
    if (this.catalogoActivo === 'modelos') {
      this.formEditar.patchValue({ idMarca: null });
      this.marcasList = [];
      const idTipo = this.formEditar.get('idTipoEquipo')?.value;

      if (idTipo) {
        this.crudService.get(`catalogos/marcas/listarMarcasPorTipoEquipo/${idTipo}`).subscribe(res => {
          this.marcasList = res || [];
        });
      }
    }
  }

  cerrarModalEditar(): void {
    this.mostrarModalEditar = false;
    this.itemSeleccionadoId = null;
    document.body.classList.remove('modal-open');
  }

  // --- Método para agregar y modificar registros de los catálogos ---
  guardarEdicion(): void {
    if (this.formEditar.invalid) {
      this.formEditar.markAllAsTouched();
      return;
    }

    this.guardando = true;
    const esNuevo = this.itemSeleccionadoId === 0;

    const desc = this.formEditar.get('descripcion')?.value;
    const descUrl = encodeURIComponent(desc);

    if (esNuevo) {
      let endpointPost = '';
      let payloadPost: any = { descripcion: desc };

      switch (this.catalogoActivo) {
        case 'equipos':
          endpointPost = 'catalogos/equipos/agregarEquipo';
          break;
        case 'marcas':
          endpointPost = `catalogos/marcas/agregarMarca?tipoEquipoId=${this.formEditar.get('idTipoEquipo')?.value}`;
          break;
        case 'modelos':
          endpointPost = `catalogos/modelos/agregarModelo?marcaId=${this.formEditar.get('idMarca')?.value}`;
          break;
        case 'refacciones':
          endpointPost = `catalogos/refacciones/agregarRefaccion?tipoEquipoId=${this.formEditar.get('idTipoEquipo')?.value}`;
          break;
        case 'tiposConsumibles':
          endpointPost = 'catalogos/tipos-consumible/agregarTipoConsumible';
          payloadPost = { tipoConsumibleDescripcion: desc };
          break;
        case 'consumibles':
          endpointPost = `catalogos/consumibles/agregarConsumible?tipoConsumibleId=${this.formEditar.get('idTipoConsumible')?.value}`;
          payloadPost = {
            consumibleCodigo: this.formEditar.get('consumibleCodigo')?.value,
            consumibleDescripcion: desc,
            consumibleUnidad: this.formEditar.get('consumibleUnidad')?.value || 'Pieza'
          };
          break;
      }

      this.crudService.post(endpointPost, payloadPost).subscribe({
        next: () => this.manejarExito(esNuevo),
        error: (err) => this.manejarError(err, esNuevo)
      });

    } else {
      let endpointPut = '';
      const id = this.itemSeleccionadoId;

      switch (this.catalogoActivo) {
        case 'equipos':
          endpointPut = `catalogos/equipos/editarEquipo?tipoEquipoId=${id}&tipoEquipo=${descUrl}`;
          break;
        case 'marcas':
          endpointPut = `catalogos/marcas/editarMarca?marcaId=${id}&marca=${descUrl}`;
          break;
        case 'modelos':
          endpointPut = `catalogos/modelos/editarModelo?modeloId=${id}&modelo=${descUrl}`;
          break;
        case 'refacciones':
          endpointPut = `catalogos/refacciones/editarRefaccion?refaccionId=${id}&refaccion=${descUrl}`;
          break;
        case 'tiposConsumibles':
          endpointPut = `catalogos/tipos-consumible/editarTipoConsumible?tipoConsumibleId=${id}&tipoConsumible=${descUrl}`;
          break;
        case 'consumibles': {
          const codigoUrl = encodeURIComponent(this.formEditar.get('consumibleCodigo')?.value || '');
          const unidadUrl = encodeURIComponent(this.formEditar.get('consumibleUnidad')?.value || 'Pieza');
          endpointPut = `catalogos/consumibles/editarConsumible?consumibleId=${id}&consumible=${descUrl}&codigo=${codigoUrl}&unidad=${unidadUrl}`;
          break;
        }
      }

      this.crudService.put(endpointPut, null).subscribe({
        next: () => this.manejarExito(esNuevo),
        error: (err) => this.manejarError(err, esNuevo)
      });
    }
  }

  manejarError(err: any, esNuevo: boolean): void {
    if (err.status === 200) {
      this.manejarExito(esNuevo);
    } else {
      this.guardando = false;
      this.snackBar.open('Ocurrió un error al intentar guardar.', 'Cerrar', { duration: 3000 });
      console.error('Error al guardar:', err);
    }
  }

  manejarExito(esNuevo: boolean): void {
    this.guardando = false;
    const mensaje = esNuevo ? '¡Registro agregado correctamente!' : '¡Registro modificado correctamente!';

    this.snackBar.open(mensaje, 'Cerrar', {
      duration: 3000,
      horizontalPosition: 'center',
      verticalPosition: 'bottom'
    });

    this.cerrarModalEditar();
    this.listarCatalogoActivo();
  }

  // Modal para crear registros en los catálogos
  abrirModalCrear(): void {
    this.itemSeleccionadoId = 0;
    this.formEditar.reset({ consumibleUnidad: 'Pieza' });
    this.marcasList = [];

    this.configurarValidacionesModal();

    this.mostrarModalEditar = true;
    document.body.classList.add('modal-open');
  }

  // --- FILTROS GLOBALES ---
  aplicarFiltros(): void {
    this.datosFiltrados = this.datosOriginales.filter(item => {
      let pasaEstado = true;
      if (this.filtroEstado === 'Activos') pasaEstado = item.estatus === 1;
      else if (this.filtroEstado === 'Inactivos') pasaEstado = item.estatus === 0;

      let pasaTexto = true;
      if (this.terminoBusqueda) {
        const termino = this.terminoBusqueda.toLowerCase();
        const desc = this.obtenerDescripcion(item).toLowerCase();
        const codigo = (item.consumibleCodigo || '').toLowerCase();
        pasaTexto = desc.includes(termino) || codigo.includes(termino);
      }

      return pasaEstado && pasaTexto;
    });
  }
}