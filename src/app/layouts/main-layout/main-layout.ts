import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthStore } from '../../core/services/auth-store';

@Component({
  selector: 'app-main-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './main-layout.html',
  styleUrl: './main-layout.scss',
})
export class MainLayout {
  auth = inject(AuthStore);
  private router = inject(Router);
  currentYear = new Date().getFullYear();

  logout(): void {
    this.auth.logout().subscribe(() => {
      this.router.navigateByUrl('/');
    });
  }
}