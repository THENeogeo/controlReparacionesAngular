import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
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
  consumibles: any[] = [];
  modelosImpresora: any[] = [];
  areas: any[] = [];

  // Control de disponibilidad en inventario
  stockActual: number | null = null;
  unidadActual: string = '';

  mostrarModal: boolean = false;

  private fb = inject(FormBuilder);
  private crudService = inject(CrudService);
  private notificacionesService = inject(NotificacionesService);
  private snackBar = inject(MatSnackBar);
  private router = inject(Router);

  ngOnInit(): void {
    this.inicializarFormulario();
    this.cargarCatalogosIniciales();
  }

  inicializarFormulario(): void {
    const hoy = new Date().toISOString().split('T')[0];

    this.formConsumible = this.fb.group({
      idTipoConsumible: ['', Validators.required],
      idConsumible: [{ value: '', disabled: true }, Validators.required],
      unidadesSolicitadas: ['', [Validators.required, Validators.min(1)]],
      unidadesDisponibles: [{ value: '', disabled: true }],
      codigo: ['', Validators.required],
      unidad: ['', Validators.required],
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

  // --- CASCADA 1: Al seleccionar Tipo de consumible ---
  onTipoConsumibleChange(): void {
    const idTipoConsumible = this.formConsumible.get('idTipoConsumible')?.value;

    this.formConsumible.patchValue({
      idConsumible: '',
      unidadesSolicitadas: '',
      unidadesDisponibles: '',
      codigo: ''
    });
    this.formConsumible.get('idConsumible')?.disable();
    this.consumibles = [];
    this.stockActual = null;
    this.unidadActual = '';

    if (idTipoConsumible) {
      this.crudService.get(`catalogos/consumibles/listarConsumiblesPorTipoConsumible/${idTipoConsumible}`).subscribe({
        next: (res) => {
          this.consumibles = res || [];
          this.formConsumible.get('idConsumible')?.enable();
        },
        error: (err) => console.error('Error al cargar consumibles:', err)
      });
    }
  }

  // --- CASCADA 2: Al seleccionar Consumible ---
  onConsumibleChange(): void {
    const idConsumible = this.formConsumible.get('idConsumible')?.value;

    if (!idConsumible) {
      this.stockActual = null;
      this.unidadActual = '';
      this.formConsumible.patchValue({
        unidadesDisponibles: '',
        codigo: ''
      });
      return;
    }

    const seleccionado = this.consumibles.find(
      (c: any) => Number(c.idConsumible) === Number(idConsumible)
    );

    if (seleccionado) {
      this.stockActual = seleccionado.stock ?? 0;
      const unidadRaw = seleccionado.consumibleUnidad || 'Piezas';
      this.unidadActual = unidadRaw.trim().toLowerCase() === 'pieza' ? 'Piezas' : unidadRaw;

      this.formConsumible.patchValue({
        codigo: seleccionado.consumibleCodigo || ''
      });

      this.actualizarVistaStock();
    } else {
      this.stockActual = null;
      this.unidadActual = '';
      this.formConsumible.patchValue({
        unidadesDisponibles: '',
        codigo: ''
      });
    }
  }

  get stockRestante(): number | null {
    if (this.stockActual === null) return null;
    const raw = this.formConsumible.get('unidadesSolicitadas')?.value;
    const solicitadas = raw !== null && raw !== '' ? Number(raw) : 0;
    return this.stockActual - (solicitadas > 0 ? solicitadas : 0);
  }

  actualizarVistaStock(): void {
    if (this.stockActual === null) {
      this.formConsumible.patchValue({ unidadesDisponibles: '' }, { emitEvent: false });
      return;
    }

    const restante = this.stockRestante ?? this.stockActual;
    const mostrado = restante < 0 ? 0 : restante;
    const unidadMostrada = this.unidadActual || 'Piezas';

    this.formConsumible.patchValue(
      { unidadesDisponibles: `${mostrado} ${unidadMostrada}` },
      { emitEvent: false }
    );
  }

  get excedeStock(): boolean {
    const solicitadas = Number(this.formConsumible.get('unidadesSolicitadas')?.value);
    return this.stockActual !== null && solicitadas > this.stockActual;
  }

  borrarTodo(): void {
    this.formConsumible.reset();

    const hoy = new Date().toISOString().split('T')[0];
    this.formConsumible.patchValue({
      idTipoConsumible: '',
      idConsumible: '',
      unidadesSolicitadas: '',
      unidadesDisponibles: '',
      codigo: '',
      unidad: '',
      numeroVale: '',
      idArea: '',
      numeroArea: '',
      fechaRegistro: hoy
    });

    this.formConsumible.get('idConsumible')?.disable();
    this.consumibles = [];
    this.stockActual = null;
    this.unidadActual = '';
  }

  // --- GUARDAR ---
  guardarConsumible(): void {
    if (this.formConsumible.invalid) {
      this.formConsumible.markAllAsTouched();
      this.snackBar.open('Por favor completa todos los campos obligatorios.', 'Cerrar', { duration: 3000 });
      return;
    }

    if (this.excedeStock) {
      this.snackBar.open(`Las unidades solicitadas superan las disponibles (${this.stockActual} ${this.unidadActual}).`, 'Cerrar', { duration: 3500 });
      return;
    }

    const form = this.formConsumible.getRawValue();

    const payload = {
      tipoConsumible: form.idTipoConsumible ? { idTipoConsumible: Number(form.idTipoConsumible) } : null,
      consumible: form.idConsumible ? { idConsumible: Number(form.idConsumible) } : null,
      unidadesSolicitadas: Number(form.unidadesSolicitadas),
      unidad: form.unidad,
      codigo: form.codigo,
      numeroVale: form.numeroVale,
      descripcionRegistro: form.descripcionRegistro,
      area: form.idArea ? { idArea: Number(form.idArea) } : null,
      numeroArea: form.numeroArea,
      fechaRegistro: form.fechaRegistro,
      fechaEntrega: null,
      estadoSolicitud: { idEstadoSolicitud: 2 }
    };

    this.crudService.post('registro-reparacion/guardarRegistroConsumible', payload).subscribe({
      next: () => {
        this.notificacionesService.actualizarNotificaciones(false);
        this.snackBar.open('Solicitud registrada en estado Pendiente.', 'Cerrar', { duration: 3000 });
        this.router.navigate(['/consumibles']);
      },
      error: (err) => {
        console.error('Error al guardar:', err);
        const mensaje = typeof err.error === 'string' && err.error
          ? err.error
          : 'Ocurrió un error al guardar el registro.';
        this.snackBar.open(mensaje, 'Cerrar', { duration: 4000 });
      }
    });
  }

}