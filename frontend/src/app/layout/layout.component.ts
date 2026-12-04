import {
  Component,
  ElementRef,
  HostListener,
  ViewChild,
  inject,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  NavigationEnd,
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
} from '@angular/router';
import { filter } from 'rxjs';
import {
  LucideAngularModule,
  LayoutDashboard,
  Package,
  Users,
  Truck,
  ShoppingCart,
  ShoppingBag,
  FileText,
  Settings,
  Bell,
  Search,
  LogOut,
  Menu,
  X,
  Calendar,
  Leaf,
} from 'lucide-angular';
import { AuthService } from '../core/services/auth.service';

interface NavItem {
  label: string;
  path: string;
  icon: typeof Package;
  /** Extra words the quick search matches on (accents and case ignored). */
  keywords: string;
}

interface NavGroup {
  label: string;
  items: NavItem[];
}

interface AppNotification {
  title: string;
  detail: string;
  time: string;
  tone: 'warning' | 'danger' | 'info';
}

const normalize = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

@Component({
  selector: 'app-layout',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, RouterOutlet, LucideAngularModule],
  templateUrl: './layout.component.html',
  styleUrl: './layout.component.css',
})
export class LayoutComponent {
  private authService = inject(AuthService);
  private router = inject(Router);

  @ViewChild('searchInput') searchInput?: ElementRef<HTMLInputElement>;

  readonly icons = { Bell, Search, LogOut, Menu, X, Calendar, Leaf };

  readonly version = '1.0.0';

  /** TODO: read from your AuthService once it exposes the current user. */
  readonly user = { name: 'Hassan A.', role: 'Gérant' };
  readonly initial = this.user.name.charAt(0).toUpperCase();

  readonly today = (() => {
    const s = new Intl.DateTimeFormat('fr-FR', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    }).format(new Date());
    return s.charAt(0).toUpperCase() + s.slice(1);
  })();

  readonly nav: NavGroup[] = [
    {
      label: 'Pilotage',
      items: [
        {
          label: 'Tableau de bord',
          path: '/dashboard',
          icon: LayoutDashboard,
          keywords: 'accueil statistiques chiffres',
        },
        {
          label: 'Rapports',
          path: '/reports',
          icon: FileText,
          keywords: 'registre pdf onssa export',
        },
      ],
    },
    {
      label: 'Commerce',
      items: [
        {
          label: 'Produits',
          path: '/products',
          icon: Package,
          keywords: 'stock catalogue licence pesticide engrais',
        },
        {
          label: 'Ventes',
          path: '/sales',
          icon: ShoppingCart,
          keywords: 'vendre facture client',
        },
        {
          label: 'Achats',
          path: '/purchases',
          icon: ShoppingBag,
          keywords: 'acheter commande fournisseur',
        },
      ],
    },
    {
      label: 'Contacts',
      items: [
        {
          label: 'Clients',
          path: '/customers',
          icon: Users,
          keywords: 'acheteur cin',
        },
        {
          label: 'Fournisseurs',
          path: '/providers',
          icon: Truck,
          keywords: 'vendeur livraison',
        },
      ],
    },
    {
      label: 'Configuration',
      items: [
        {
          label: 'Maintenance',
          path: '/maintenance',
          icon: Settings,
          keywords: 'categories unites parametres reglages',
        },
      ],
    },
  ];

  private readonly allItems: NavItem[] = this.nav.flatMap((g) => g.items);

  /** TODO: feed from your low-stock alerts. Empty = no red dot, friendly empty state. */
  notifications: AppNotification[] = [];

  // --- UI state ---
  navOpen = false;
  notifOpen = false;
  searchOpen = false;
  query = '';
  activeIndex = 0;

  constructor() {
    // Close the mobile drawer after every navigation
    this.router.events
      .pipe(
        filter((e) => e instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => (this.navOpen = false));
  }

  // --- Quick search (jump to a page) ---
  get results(): NavItem[] {
    const q = normalize(this.query.trim());
    if (!q) return this.allItems;
    return this.allItems.filter((i) =>
      normalize(`${i.label} ${i.keywords}`).includes(q),
    );
  }

  onQuery(value: string) {
    this.query = value;
    this.activeIndex = 0;
    this.searchOpen = true;
  }

  onSearchKey(e: KeyboardEvent) {
    const n = this.results.length;
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        if (n) this.activeIndex = (this.activeIndex + 1) % n;
        break;
      case 'ArrowUp':
        e.preventDefault();
        if (n) this.activeIndex = (this.activeIndex - 1 + n) % n;
        break;
      case 'Enter':
        e.preventDefault();
        if (n) this.go(this.results[this.activeIndex]);
        break;
      case 'Escape':
        this.closeSearch();
        break;
    }
  }

  go(item: NavItem) {
    this.router.navigateByUrl(item.path);
    this.closeSearch();
  }

  closeSearch() {
    this.query = '';
    this.activeIndex = 0;
    this.searchOpen = false;
    this.searchInput?.nativeElement.blur();
  }

  // --- Notifications ---
  get unread(): number {
    return this.notifications.length;
  }

  toggleNotif() {
    this.notifOpen = !this.notifOpen;
    if (this.notifOpen) this.searchOpen = false;
  }

  // --- Global shortcuts / click outside ---
  @HostListener('document:keydown', ['$event'])
  onKeydown(e: KeyboardEvent) {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      this.notifOpen = false;
      this.searchInput?.nativeElement.focus();
      this.searchOpen = true;
    } else if (e.key === 'Escape') {
      this.notifOpen = false;
      this.navOpen = false;
    }
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(e: MouseEvent) {
    const target = e.target as HTMLElement;
    if (!target.closest('.search-wrap')) this.searchOpen = false;
    if (!target.closest('.notif-wrap')) this.notifOpen = false;
  }

  logout() {
    this.authService.logout();
  }
}
