import { Routes } from '@angular/router';
import { LoginComponent } from './pages/login/login.component';
import { AdminComponent } from './theme/layout/admin/admin.component';
import { DashboardComponent } from './pages/dashboard/dashboard.component';
import { RegistrarReparacionComponent } from './pages/registrar-reparacion/registrar-reparacion.component';
import { ReparacionesRegistradasComponent } from './pages/reparaciones-registradas/reparaciones-registradas.component';
import { RegistrarConsumibleComponent } from './pages/registrar-consumible/registrar-consumible.component';
import { ConsumiblesRegistradosComponent } from './pages/consumibles-registrados/consumibles-registrados.component';
import { InventarioConsumiblesComponent } from './pages/inventario-consumibles/inventario-consumibles.component';
import { UsuariosComponent } from './pages/usuarios/usuarios.component';
import { CatalogosAdminComponent } from './pages/catalogos-admin/catalogos-admin.component';
import { LogUsuariosComponent } from './pages/log-usuarios/log-usuarios.component';
import { JuegoCatapultaComponent } from './pages/juego-catapulta/juego-catapulta.component';

export const routes: Routes = [
  {
    path: '',
    redirectTo: 'login',
    pathMatch: 'full'
  },
  {
    path: 'login',
    component: LoginComponent
  },
  {
    path: '',
    component: AdminComponent,
    children: [
      {
        path: 'dashboard',
        component: DashboardComponent
      },
      {
        path: 'registrar-reparacion',
        component: RegistrarReparacionComponent
      },
      {
        path: 'reparaciones',
        component: ReparacionesRegistradasComponent
      },
      {
        path: 'registrar-consumible',
        component: RegistrarConsumibleComponent
      },
      {
        path: 'consumibles-registrados',
        component: ConsumiblesRegistradosComponent
      },
      {
        path: 'inventario-consumibles',
        component: InventarioConsumiblesComponent
      },
      {
        path: 'usuarios',
        component: UsuariosComponent
      },
      {
        path: 'catalogos-admin',
        component: CatalogosAdminComponent
      },
      {
        path: 'log-usuarios',
        component: LogUsuariosComponent
      }
    ]
  },
  {
    path: 'juego-catapulta',
    component: JuegoCatapultaComponent
  },
  {
    path: '**',
    redirectTo: 'juego-catapulta'
  }
];