import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import {
  LucideAngularModule,
  LayoutDashboard,
  Package,
  Users,
  Truck,
  ShoppingCart,
  FileText,
  Settings,
  Bell,
  Search,
  LogOut,
} from 'lucide-angular';
import { AuthService } from '../core/services/auth.service';

@Component({
  selector: 'app-layout',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, RouterOutlet, LucideAngularModule],
  templateUrl: './layout.component.html',
  styleUrl: './layout.component.css',
})
export class LayoutComponent {
  private authService = inject(AuthService);

  readonly icons = {
    LayoutDashboard,
    Package,
    Users,
    Truck,
    ShoppingCart,
    FileText,
    Settings,
    Bell,
    Search,
    LogOut,
  };

  logout() {
    this.authService.logout();
  }
}
