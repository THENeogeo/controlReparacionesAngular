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

  // Control interno de existencias para validar al guardar
  stockPorFila: (number | null)[] = [null];
  unidadPorFila: string[] = [''];

  // Control de límite anual de solicitudes por área (máx. 3 por año)
  consultandoDisponibilidad: boolean = false;
  limiteAnual: number = 3;
  anioConsultaSolicitudes: number = new Date().getFullYear();
  solicitudesRealizadas: number | null = null;
  solicitudesRestantes: number | null = null;
  esUltimaSolicitud: boolean = false;
  limiteAnualAlcanzado: boolean = false;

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
      unidadesSolicitadas: ['', [Validators.required, Validators.min(1)]]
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
      numeroArea: [{ value: '', disabled: true }],
      fechaRegistro: [hoy, Validators.required]
    });

    this.limpiarEstadoSolicitudesArea();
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

  // --- AUTOCOMPLETAR NÚMERO DE ÁREA Y CONSULTAR LÍMITE ANUAL ---
  onAreaChange(): void {
    const idArea = this.formConsumible.get('idArea')?.value;

    if (!idArea) {
      this.formConsumible.patchValue({ numeroArea: '' });
      this.limpiarEstadoSolicitudesArea();
      return;
    }

    const areaSeleccionada = this.areas.find(
      (a: any) => Number(a.idArea) === Number(idArea)
    );

    this.formConsumible.patchValue({
      numeroArea: areaSeleccionada?.areaNumero ?? areaSeleccionada?.area_numero ?? ''
    });

    this.consultarSolicitudesDisponibles();
  }

  onFechaRegistroChange(): void {
    this.consultarSolicitudesDisponibles();
  }

  obtenerAnioFechaRegistro(): number {
    const fecha: string = this.formConsumible.get('fechaRegistro')?.value;
    if (fecha && fecha.length >= 4) {
      const anio = Number(fecha.substring(0, 4));
      if (!isNaN(anio) && anio >= 2000 && anio <= 2100) {
        return anio;
      }
    }
    return new Date().getFullYear();
  }

  limpiarEstadoSolicitudesArea(): void {
    this.consultandoDisponibilidad = false;
    this.solicitudesRealizadas = null;
    this.solicitudesRestantes = null;
    this.esUltimaSolicitud = false;
    this.limiteAnualAlcanzado = false;
    this.anioConsultaSolicitudes = this.obtenerAnioFechaRegistro();
  }

  consultarSolicitudesDisponibles(): void {
    const idArea = this.formConsumible.get('idArea')?.value;
    const anio = this.obtenerAnioFechaRegistro();
    this.anioConsultaSolicitudes = anio;

    if (!idArea) {
      this.limpiarEstadoSolicitudesArea();
      return;
    }

    this.consultandoDisponibilidad = true;
    this.crudService
      .get(`registro-reparacion/solicitudesDisponiblesPorArea/${idArea}?anio=${anio}`)
      .subscribe({
        next: (res: any) => {
          const idAreaActual = this.formConsumible.get('idArea')?.value;
          const anioActual = this.obtenerAnioFechaRegistro();
          if (Number(idAreaActual) !== Number(idArea) || anioActual !== anio) {
            return;
          }

          this.consultandoDisponibilidad = false;
          this.limiteAnual = res?.limiteAnual ?? 3;
          this.solicitudesRealizadas = res?.solicitudesRealizadas ?? 0;
          this.solicitudesRestantes = res?.solicitudesRestantes ?? this.limiteAnual;
          this.esUltimaSolicitud = Boolean(res?.esUltimaSolicitud ?? (this.solicitudesRestantes === 1));
          this.limiteAnualAlcanzado = Boolean(res?.limiteAlcanzado ?? (this.solicitudesRestantes === 0));
        },
        error: (err) => {
          this.consultandoDisponibilidad = false;
          console.error('Error al consultar solicitudes disponibles del área:', err);
          this.limpiarEstadoSolicitudesArea();
          this.snackBar.open('No se pudo verificar el límite anual de solicitudes para esta área.', 'Cerrar', { duration: 3500 });
        }
      });
  }

  get colorEstadoRestantes(): string {
    if (this.solicitudesRestantes === null) return '#6c757d';
    if (this.limiteAnualAlcanzado) return '#dc2626';
    if (this.esUltimaSolicitud) return '#d97706';
    return '#16a34a';
  }

  get textoEstadoRestantes(): string {
    if (this.solicitudesRestantes === null) return '';
    if (this.limiteAnualAlcanzado) return 'Agotadas';
    if (this.esUltimaSolicitud) return 'Última';
    return 'Disponibles';
  }

  get estiloCuadroRestantes(): { [key: string]: string } {
    if (this.solicitudesRestantes === null) return {};
    if (this.limiteAnualAlcanzado) {
      return {
        'background-color': 'rgba(220, 38, 38, 0.14)',
        'border-color': '#dc2626'
      };
    }
    if (this.esUltimaSolicitud) {
      return {
        'background-color': 'rgba(217, 119, 6, 0.16)',
        'border-color': '#d97706'
      };
    }
    return {
      'background-color': 'rgba(22, 163, 74, 0.12)',
      'border-color': '#16a34a'
    };
  }

  // --- BLOQUEO SUCESIVO Y CONTROL DE DUPLICADOS (POR TIPO Y CONSUMIBLE) ---
  esBloqueBloqueado(index: number): boolean {
    const grupo = this.itemsFormArray.at(index) as FormGroup;
    return grupo.disabled;
  }

  tipoConsumibleYaSeleccionado(idTipoConsumible: any, indexActual: number): boolean {
    const idBuscado = Number(idTipoConsumible);
    if (!idBuscado) return false;

    for (let j = 0; j < this.itemsFormArray.length; j++) {
      if (j === indexActual) continue;
      const otroValor = (this.itemsFormArray.at(j) as FormGroup).getRawValue();
      if (Number(otroValor.idTipoConsumible) === idBuscado) {
        return true;
      }
    }
    return false;
  }

  consumibleYaSeleccionado(idConsumible: any, indexActual: number): boolean {
    const idBuscado = Number(idConsumible);
    if (!idBuscado) return false;

    for (let j = 0; j < this.itemsFormArray.length; j++) {
      if (j === indexActual) continue;
      const otroValor = (this.itemsFormArray.at(j) as FormGroup).getRawValue();
      if (Number(otroValor.idConsumible) === idBuscado) {
        return true;
      }
    }
    return false;
  }

  get quedanTiposDisponibles(): boolean {
    if (this.tiposConsumibles.length === 0) return true;
    return this.itemsFormArray.length < this.tiposConsumibles.length;
  }

  private desbloquearUltimoBloque(): void {
    const ultimoIndex = this.itemsFormArray.length - 1;
    if (ultimoIndex < 0) return;

    const ultimoGrupo = this.itemsFormArray.at(ultimoIndex) as FormGroup;
    ultimoGrupo.get('idTipoConsumible')?.enable({ emitEvent: false });
    ultimoGrupo.get('codigo')?.enable({ emitEvent: false });
    ultimoGrupo.get('unidad')?.enable({ emitEvent: false });
    ultimoGrupo.get('unidadesSolicitadas')?.enable({ emitEvent: false });

    const tieneTipo = Boolean(ultimoGrupo.getRawValue().idTipoConsumible);
    const hayConsumibles = (this.consumiblesPorFila[ultimoIndex]?.length ?? 0) > 0;
    if (tieneTipo && hayConsumibles) {
      ultimoGrupo.get('idConsumible')?.enable({ emitEvent: false });
    } else {
      ultimoGrupo.get('idConsumible')?.disable({ emitEvent: false });
    }
  }

  // --- AGREGAR O QUITAR BLOQUE DE CONSUMIBLE ---
  agregarOtroConsumible(): void {
    const ultimoIndex = this.itemsFormArray.length - 1;
    const ultimoGrupo = this.itemsFormArray.at(ultimoIndex) as FormGroup;

    if (ultimoGrupo.invalid) {
      ultimoGrupo.markAllAsTouched();
      this.snackBar.open(
        `Completa todos los campos del consumible #${ultimoIndex + 1} antes de agregar otro.`,
        'Cerrar',
        { duration: 3500 }
      );
      return;
    }

    if (this.excedeStock(ultimoIndex)) {
      const disponible = this.stockPorFila[ultimoIndex];
      const unidad = this.unidadPorFila[ultimoIndex] || 'Piezas';
      this.snackBar.open(
        `En el consumible #${ultimoIndex + 1}, las unidades solicitadas superan las disponibles (${disponible} ${unidad}).`,
        'Cerrar',
        { duration: 3800 }
      );
      return;
    }

    if (!this.quedanTiposDisponibles) {
      this.snackBar.open(
        'Ya agregaste todos los tipos de consumible disponibles.',
        'Cerrar',
        { duration: 3200 }
      );
      return;
    }

    // Bloquear el consumible actual antes de abrir el siguiente
    ultimoGrupo.disable({ emitEvent: false });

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

    // Garantizar que el último bloque quede disponible para editar
    this.desbloquearUltimoBloque();
  }

  // --- CASCADA 1: Al seleccionar Tipo de consumible en el bloque `index` ---
  onTipoConsumibleChange(index: number): void {
    if (this.esBloqueBloqueado(index)) return;

    const grupo = this.itemsFormArray.at(index) as FormGroup;
    const idTipoConsumible = grupo.get('idTipoConsumible')?.value;

    if (idTipoConsumible && this.tipoConsumibleYaSeleccionado(idTipoConsumible, index)) {
      grupo.patchValue({
        idTipoConsumible: '',
        idConsumible: '',
        codigo: '',
        unidadesSolicitadas: ''
      });
      grupo.get('idConsumible')?.disable();
      this.consumiblesPorFila[index] = [];
      this.stockPorFila[index] = null;
      this.unidadPorFila[index] = '';
      this.snackBar.open(
        'Ese tipo de consumible ya fue seleccionado en esta solicitud.',
        'Cerrar',
        { duration: 3000 }
      );
      return;
    }

    grupo.patchValue({
      idConsumible: '',
      codigo: '',
      unidadesSolicitadas: ''
    });
    grupo.get('idConsumible')?.disable();
    this.consumiblesPorFila[index] = [];
    this.stockPorFila[index] = null;
    this.unidadPorFila[index] = '';

    if (idTipoConsumible) {
      this.crudService.get(`catalogos/consumibles/listarConsumiblesPorTipoConsumible/${idTipoConsumible}`).subscribe({
        next: (res) => {
          this.consumiblesPorFila[index] = res || [];
          if (!this.esBloqueBloqueado(index)) {
            grupo.get('idConsumible')?.enable();
          }
        },
        error: (err) => console.error('Error al cargar consumibles:', err)
      });
    }
  }

  // --- CASCADA 2: Al seleccionar Consumible en el bloque `index` ---
  onConsumibleChange(index: number): void {
    if (this.esBloqueBloqueado(index)) return;

    const grupo = this.itemsFormArray.at(index) as FormGroup;
    const idConsumible = grupo.get('idConsumible')?.value;

    if (!idConsumible) {
      this.stockPorFila[index] = null;
      this.unidadPorFila[index] = '';
      grupo.patchValue({ codigo: '' });
      return;
    }

    if (this.consumibleYaSeleccionado(idConsumible, index)) {
      grupo.patchValue({ idConsumible: '', codigo: '' });
      this.stockPorFila[index] = null;
      this.unidadPorFila[index] = '';
      this.snackBar.open(
        'Ese consumible ya fue seleccionado en esta solicitud.',
        'Cerrar',
        { duration: 3000 }
      );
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
      grupo.patchValue({ codigo: '' });
    }
  }

  excedeStock(index: number): boolean {
    const stockBase = this.stockPorFila[index];
    if (stockBase === null) return false;
    const grupo = this.itemsFormArray.at(index) as FormGroup;
    const solicitadas = Number(grupo.getRawValue().unidadesSolicitadas);
    return solicitadas > stockBase;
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
    primerGrupo.enable({ emitEvent: false });
    primerGrupo.reset({
      idTipoConsumible: '',
      idConsumible: '',
      codigo: '',
      unidad: '',
      unidadesSolicitadas: ''
    });
    primerGrupo.get('idConsumible')?.disable({ emitEvent: false });

    this.formConsumible.patchValue({
      numeroVale: '',
      descripcionRegistro: '',
      idArea: '',
      numeroArea: '',
      fechaRegistro: hoy
    });

    this.limpiarEstadoSolicitudesArea();
  }

  // --- GUARDAR TODOS LOS CONSUMIBLES CON EL MISMO ID DE SOLICITUD ---
  guardarConsumible(): void {
    if (this.formConsumible.invalid) {
      this.formConsumible.markAllAsTouched();
      this.snackBar.open('Por favor completa todos los campos obligatorios.', 'Cerrar', { duration: 3000 });
      return;
    }

    if (this.consultandoDisponibilidad) {
      this.snackBar.open('Espera un momento mientras se verifica la disponibilidad del área.', 'Cerrar', { duration: 3000 });
      return;
    }

    if (this.limiteAnualAlcanzado) {
      this.snackBar.open(
        `El área seleccionada ya alcanzó el límite de ${this.limiteAnual} solicitudes permitidas en el año ${this.anioConsultaSolicitudes}.`,
        'Cerrar',
        { duration: 4000 }
      );
      return;
    }

    const tiposUsados = new Set<number>();
    for (let i = 0; i < this.itemsFormArray.length; i++) {
      const idTipo = Number((this.itemsFormArray.at(i) as FormGroup).getRawValue().idTipoConsumible);
      if (idTipo && tiposUsados.has(idTipo)) {
        this.snackBar.open(
          'No puedes repetir el mismo tipo de consumible en una misma solicitud.',
          'Cerrar',
          { duration: 3500 }
        );
        return;
      }
      tiposUsados.add(idTipo);

      if (this.excedeStock(i)) {
        const disponible = this.stockPorFila[i];
        const unidad = this.unidadPorFila[i] || 'Piezas';
        this.snackBar.open(
          `En el artículo #${i + 1}, las unidades solicitadas superan las disponibles (${disponible} ${unidad}).`,
          'Cerrar',
          { duration: 3800 }
        );
        return;
      }
    }

    const eraUltima = this.esUltimaSolicitud;
    const anio = this.anioConsultaSolicitudes;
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
        let msg = payloads.length > 1
          ? `Solicitud con ${payloads.length} consumibles registrada bajo el mismo ID en estado Pendiente.`
          : 'Solicitud registrada en estado Pendiente.';
        if (eraUltima) {
          msg += ` Esta fue la última solicitud disponible para el área en ${anio}.`;
        }
        this.snackBar.open(msg, 'Cerrar', { duration: 4500 });
        this.router.navigate(['/consumibles-registrados']);
      },
      error: (err) => {
        this.guardando = false;
        console.error('Error al guardar:', err);
        this.consultarSolicitudesDisponibles();
        const mensaje = typeof err.error === 'string' && err.error
          ? err.error
          : 'Ocurrió un error al guardar la solicitud.';
        this.snackBar.open(mensaje, 'Cerrar', { duration: 4000 });
      }
    });
  }

}