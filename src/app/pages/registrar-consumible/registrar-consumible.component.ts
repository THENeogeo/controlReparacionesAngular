import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormArray, FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { CrudService } from '../../services/crud.service';
import { NotificacionesService } from '../../services/notificaciones.service';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';

@Component({
  selector: 'app-registrar-consumible',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, MatSnackBarModule, RouterModule],
  templateUrl: './registrar-consumible.component.html',
  styleUrl: './registrar-consumible.component.scss'
})
export class RegistrarConsumibleComponent implements OnInit {

  formConsumible!: FormGroup;

  // Catálogos
  tiposConsumibles: any[] = [];
  consumiblesPorFila: any[][] = [[]];
  modelosImpresora: any[] = [];
  areas: any[] = [];

  // Control de disponibilidad en inventario por cada bloque de consumible
  stockPorFila: (number | null)[] = [null];
  unidadPorFila: string[] = [''];

  mostrarModal: boolean = false;
  guardando: boolean = false;

  private fb = inject(FormBuilder);
  private crudService = inject(CrudService);
  private notificacionesService = inject(NotificacionesService);
  private snackBar = inject(MatSnackBar);
  private router = inject(Router);

  ngOnInit(): void {
    this.inicializarFormulario();
    this.cargarCatalogosIniciales();
  }

  crearGrupoItem(): FormGroup {
    return this.fb.group({
      idTipoConsumible: ['', Validators.required],
      idConsumible: [{ value: '', disabled: true }, Validators.required],
      codigo: ['', Validators.required],
      unidad: ['', Validators.required],
      unidadesSolicitadas: ['', [Validators.required, Validators.min(1)]],
      unidadesDisponibles: [{ value: '', disabled: true }]
    });
  }

  get itemsFormArray(): FormArray {
    return this.formConsumible.get('items') as FormArray;
  }

  inicializarFormulario(): void {
    const hoy = new Date().toISOString().split('T')[0];

    this.consumiblesPorFila = [[]];
    this.stockPorFila = [null];
    this.unidadPorFila = [''];

    this.formConsumible = this.fb.group({
      items: this.fb.array([this.crearGrupoItem()]),
      numeroVale: ['', Validators.required],
      descripcionRegistro: ['', Validators.required],
      idArea: ['', Validators.required],
      numeroArea: ['', Validators.required],
      fechaRegistro: [hoy, Validators.required]
    });
  }

  cargarCatalogosIniciales(): void {
    this.crudService.get('catalogos/areas/listarTiposConsumible').subscribe({
      next: (res) => this.tiposConsumibles = res || [],
      error: (err) => console.error('Error al cargar tipos de consumibles:', err)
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
      error: (err) => console.error('Error al cargar modelos de impresora:', err)
    });

    this.crudService.get('catalogos/areas/listarAreas').subscribe({
      next: (res) => this.areas = res || [],
      error: (err) => console.error('Error al cargar áreas:', err)
    });
  }

  // --- AGREGAR O QUITAR BLOQUE DE CONSUMIBLE ---
  agregarOtroConsumible(): void {
    this.itemsFormArray.push(this.crearGrupoItem());
    this.consumiblesPorFila.push([]);
    this.stockPorFila.push(null);
    this.unidadPorFila.push('');
  }

  eliminarConsumibleFila(index: number): void {
    if (this.itemsFormArray.length <= 1) return;
    this.itemsFormArray.removeAt(index);
    this.consumiblesPorFila.splice(index, 1);
    this.stockPorFila.splice(index, 1);
    this.unidadPorFila.splice(index, 1);
    this.actualizarTodasLasVistasStock();
  }

  // --- CASCADA 1: Al seleccionar Tipo de consumible en el bloque `index` ---
  onTipoConsumibleChange(index: number): void {
    const grupo = this.itemsFormArray.at(index) as FormGroup;
    const idTipoConsumible = grupo.get('idTipoConsumible')?.value;

    grupo.patchValue({
      idConsumible: '',
      codigo: '',
      unidadesSolicitadas: '',
      unidadesDisponibles: ''
    });
    grupo.get('idConsumible')?.disable();
    this.consumiblesPorFila[index] = [];
    this.stockPorFila[index] = null;
    this.unidadPorFila[index] = '';
    this.actualizarTodasLasVistasStock();

    if (idTipoConsumible) {
      this.crudService.get(`catalogos/consumibles/listarConsumiblesPorTipoConsumible/${idTipoConsumible}`).subscribe({
        next: (res) => {
          this.consumiblesPorFila[index] = res || [];
          grupo.get('idConsumible')?.enable();
        },
        error: (err) => console.error('Error al cargar consumibles:', err)
      });
    }
  }

  // --- CASCADA 2: Al seleccionar Consumible en el bloque `index` ---
  onConsumibleChange(index: number): void {
    const grupo = this.itemsFormArray.at(index) as FormGroup;
    const idConsumible = grupo.get('idConsumible')?.value;

    if (!idConsumible) {
      this.stockPorFila[index] = null;
      this.unidadPorFila[index] = '';
      grupo.patchValue({
        unidadesDisponibles: '',
        codigo: ''
      });
      this.actualizarTodasLasVistasStock();
      return;
    }

    const lista = this.consumiblesPorFila[index] || [];
    const seleccionado = lista.find(
      (c: any) => Number(c.idConsumible) === Number(idConsumible)
    );

    if (seleccionado) {
      this.stockPorFila[index] = seleccionado.stock ?? 0;
      const unidadRaw = seleccionado.consumibleUnidad || 'Piezas';
      this.unidadPorFila[index] = unidadRaw.trim().toLowerCase() === 'pieza' ? 'Piezas' : unidadRaw;

      grupo.patchValue({
        codigo: seleccionado.consumibleCodigo || ''
      });
    } else {
      this.stockPorFila[index] = null;
      this.unidadPorFila[index] = '';
      grupo.patchValue({
        unidadesDisponibles: '',
        codigo: ''
      });
    }

    this.actualizarTodasLasVistasStock();
  }

  // Stock disponible real para el bloque `index` descontando lo solicitado en otros bloques del mismo consumible
  getStockDisponibleReal(index: number): number | null {
    const stockBase = this.stockPorFila[index];
    if (stockBase === null) return null;

    const grupoActual = this.itemsFormArray.at(index) as FormGroup;
    const idConsumibleActual = Number(grupoActual.get('idConsumible')?.value);
    if (!idConsumibleActual) return stockBase;

    let solicitadoEnOtrosBloques = 0;
    for (let j = 0; j < this.itemsFormArray.length; j++) {
      if (j === index) continue;
      const otroGrupo = this.itemsFormArray.at(j) as FormGroup;
      if (Number(otroGrupo.get('idConsumible')?.value) === idConsumibleActual) {
        const cant = Number(otroGrupo.get('unidadesSolicitadas')?.value);
        if (cant > 0) {
          solicitadoEnOtrosBloques += cant;
        }
      }
    }

    return Math.max(0, stockBase - solicitadoEnOtrosBloques);
  }

  getStockRestante(index: number): number | null {
    const disponible = this.getStockDisponibleReal(index);
    if (disponible === null) return null;

    const grupo = this.itemsFormArray.at(index) as FormGroup;
    const raw = grupo.get('unidadesSolicitadas')?.value;
    const solicitadas = raw !== null && raw !== '' ? Number(raw) : 0;
    return disponible - (solicitadas > 0 ? solicitadas : 0);
  }

  actualizarVistaStock(index: number): void {
    this.actualizarTodasLasVistasStock();
  }

  actualizarTodasLasVistasStock(): void {
    for (let i = 0; i < this.itemsFormArray.length; i++) {
      const grupo = this.itemsFormArray.at(i) as FormGroup;
      const disponible = this.getStockDisponibleReal(i);

      if (disponible === null) {
        grupo.patchValue({ unidadesDisponibles: '' }, { emitEvent: false });
        continue;
      }

      const restante = this.getStockRestante(i) ?? disponible;
      const mostrado = restante < 0 ? 0 : restante;
      const unidadMostrada = this.unidadPorFila[i] || 'Piezas';

      grupo.patchValue(
        { unidadesDisponibles: `${mostrado} ${unidadMostrada}` },
        { emitEvent: false }
      );
    }
  }

  excedeStock(index: number): boolean {
    const disponible = this.getStockDisponibleReal(index);
    if (disponible === null) return false;
    const grupo = this.itemsFormArray.at(index) as FormGroup;
    const solicitadas = Number(grupo.get('unidadesSolicitadas')?.value);
    return solicitadas > disponible;
  }

  borrarTodo(): void {
    const hoy = new Date().toISOString().split('T')[0];

    while (this.itemsFormArray.length > 1) {
      this.itemsFormArray.removeAt(this.itemsFormArray.length - 1);
    }

    this.consumiblesPorFila = [[]];
    this.stockPorFila = [null];
    this.unidadPorFila = [''];

    const primerGrupo = this.itemsFormArray.at(0) as FormGroup;
    primerGrupo.reset({
      idTipoConsumible: '',
      idConsumible: '',
      codigo: '',
      unidad: '',
      unidadesSolicitadas: '',
      unidadesDisponibles: ''
    });
    primerGrupo.get('idConsumible')?.disable();

    this.formConsumible.patchValue({
      numeroVale: '',
      descripcionRegistro: '',
      idArea: '',
      numeroArea: '',
      fechaRegistro: hoy
    });
  }

  // --- GUARDAR TODOS LOS CONSUMIBLES CON EL MISMO ID DE SOLICITUD ---
  guardarConsumible(): void {
    if (this.formConsumible.invalid) {
      this.formConsumible.markAllAsTouched();
      this.snackBar.open('Por favor completa todos los campos obligatorios.', 'Cerrar', { duration: 3000 });
      return;
    }

    for (let i = 0; i < this.itemsFormArray.length; i++) {
      if (this.excedeStock(i)) {
        const disponible = this.getStockDisponibleReal(i);
        const unidad = this.unidadPorFila[i] || 'Piezas';
        this.snackBar.open(
          `En el artículo #${i + 1}, las unidades solicitadas superan las disponibles (${disponible} ${unidad}).`,
          'Cerrar',
          { duration: 3800 }
        );
        return;
      }
    }

    const form = this.formConsumible.getRawValue();
    const payloads = form.items.map((item: any) => ({
      tipoConsumible: item.idTipoConsumible ? { idTipoConsumible: Number(item.idTipoConsumible) } : null,
      consumible: item.idConsumible ? { idConsumible: Number(item.idConsumible) } : null,
      unidadesSolicitadas: Number(item.unidadesSolicitadas),
      unidad: item.unidad,
      codigo: item.codigo,
      numeroVale: form.numeroVale,
      descripcionRegistro: form.descripcionRegistro,
      area: form.idArea ? { idArea: Number(form.idArea) } : null,
      numeroArea: form.numeroArea,
      fechaRegistro: form.fechaRegistro,
      fechaEntrega: null,
      estadoSolicitud: { idEstadoSolicitud: 2 }
    }));

    this.guardando = true;
    this.crudService.post('registro-reparacion/guardarRegistrosConsumibleMultiples', payloads).subscribe({
      next: () => {
        this.guardando = false;
        this.notificacionesService.actualizarNotificaciones(false);
        const msg = payloads.length > 1
          ? `Solicitud con ${payloads.length} consumibles registrada bajo el mismo ID en estado Pendiente.`
          : 'Solicitud registrada en estado Pendiente.';
        this.snackBar.open(msg, 'Cerrar', { duration: 3500 });
        this.router.navigate(['/consumibles-registrados']);
      },
      error: (err) => {
        this.guardando = false;
        console.error('Error al guardar:', err);
        const mensaje = typeof err.error === 'string' && err.error
          ? err.error
          : 'Ocurrió un error al guardar la solicitud.';
        this.snackBar.open(mensaje, 'Cerrar', { duration: 4000 });
      }
    });
  }

}