import { Component, OnInit, OnDestroy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterOutlet, Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { Subscription } from 'rxjs';
import { NotificacionesService, NotificacionConsumible } from '../../../services/notificaciones.service';

@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [
    CommonModule,
    RouterOutlet,
    MatButtonModule
  ],
  templateUrl: './admin.component.html',
  styleUrl: './admin.component.scss'
})
export class AdminComponent implements OnInit, OnDestroy {

  menuAdminAbierto: boolean = false;
  menuSolicitudesAbierto: boolean = false;
  menuReportesAbierto: boolean = false;
  menuConsumiblesAbierto: boolean = false;
  isDarkMode: boolean = false;

  // Variables para el encabezado superior
  nombreUsuario: string = 'Usuario';
  menuPerfilAbierto: boolean = false;
  mostrarModalLogout: boolean = false;

  // Variables para notificaciones
  menuNotificacionesAbierto: boolean = false;
  notificaciones: NotificacionConsumible[] = [];
  noLeidasCount: number = 0;

  private router = inject(Router);
  private notificacionesService = inject(NotificacionesService);
  private notifSubs = new Subscription();

  ngOnInit(): void {
    const usuarioGuardado = localStorage.getItem('usuarioSistema');
    if (usuarioGuardado) {
      this.nombreUsuario = usuarioGuardado;
    }

    const temaGuardado = localStorage.getItem('theme');
    if (temaGuardado === 'dark') {
      this.isDarkMode = true;
      document.body.classList.add('dark-mode');
    }

    this.notifSubs.add(
      this.notificacionesService.notificaciones$.subscribe(lista => {
        this.notificaciones = lista;
      })
    );

    this.notifSubs.add(
      this.notificacionesService.noLeidas$.subscribe(total => {
        this.noLeidasCount = total;
      })
    );

    this.notificacionesService.iniciarMonitoreo();
  }

  ngOnDestroy(): void {
    this.notifSubs.unsubscribe();
    this.notificacionesService.detenerMonitoreo();
  }

  // ==========================================
  // Control de Notificaciones
  // ==========================================
  toggleNotificaciones(): void {
    this.menuNotificacionesAbierto = !this.menuNotificacionesAbierto;
    if (this.menuNotificacionesAbierto) {
      this.menuPerfilAbierto = false;
    }
  }

  seleccionarNotificacion(notif: NotificacionConsumible): void {
    this.notificacionesService.marcarComoLeida(notif.idSolicitud);
    this.menuNotificacionesAbierto = false;
    this.router.navigate(['/consumibles-registrados']);
  }

  marcarTodasNotificacionesLeidas(): void {
    this.notificacionesService.marcarTodasComoLeidas();
  }

  irAListadoConsumibles(): void {
    this.menuNotificacionesAbierto = false;
    this.router.navigate(['/consumibles-registrados']);
  }

  // ==========================================
  // Control de Sesión
  // ==========================================
  abrirModalLogout(): void {
    this.mostrarModalLogout = true;
    this.menuPerfilAbierto = false;
    this.menuNotificacionesAbierto = false;
  }

  cerrarModalLogout(): void {
    this.mostrarModalLogout = false;
  }

  cerrarSesion(): void {
    localStorage.removeItem('usuarioSistema');
    this.mostrarModalLogout = false;
    this.notificacionesService.detenerMonitoreo();
    this.router.navigate(['/login']);
  }

  // ==========================================
  // Método para el Modo Oscuro
  // ==========================================
  toggleDarkMode(event: any): void {
    this.isDarkMode = event.target.checked;

    if (this.isDarkMode) {
      document.body.classList.add('dark-mode');
      localStorage.setItem('theme', 'dark');
    } else {
      document.body.classList.remove('dark-mode');
      localStorage.setItem('theme', 'light');
    }
  }
}