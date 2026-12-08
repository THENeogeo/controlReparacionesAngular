import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterOutlet, Router } from '@angular/router'; // <-- El ingrediente clave para los Layouts
import { MatButtonModule } from '@angular/material/button'; // Para el botón de "Cerrar Sesión"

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
export class AdminComponent implements OnInit {

  menuAdminAbierto: boolean = false; // Controla si el menú lateral está abierto o cerrado
  menuSolicitudesAbierto: boolean = false;
  menuReportesAbierto: boolean = false;
  menuConsumiblesAbierto: boolean = false;
  isDarkMode: boolean = false; // Controla el estado del Modo Oscuro

  // Variables para el encabezado superior
  nombreUsuario: string = 'Usuario'; 
  menuPerfilAbierto: boolean = false;
  mostrarModalLogout: boolean = false; // Control del modal de cerrar sesión

  private router = inject(Router);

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
  }

  // ==========================================
  // Control de Sesión
  // ==========================================
  abrirModalLogout(): void {
    this.mostrarModalLogout = true;
    this.menuPerfilAbierto = false; // Cierra el menú desplegable al abrir el modal
  }

  cerrarModalLogout(): void {
    this.mostrarModalLogout = false;
  }

  cerrarSesion(): void {
    console.log('Cerrando sesión...');
    localStorage.removeItem('usuarioSistema');
    // localStorage.removeItem('token');

    this.mostrarModalLogout = false;
    this.router.navigate(['/login']);
  }

  // ==========================================
  // Método para el Modo Oscuro
  // ==========================================
  toggleDarkMode(event: any) {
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