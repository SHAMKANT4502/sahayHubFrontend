import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { Api } from '../../core/services/api';

type HealthState = 'loading' | 'ok' | 'db-down' | 'error';

@Component({
  selector: 'app-home',
  templateUrl: './home.html',
  styleUrl: './home.scss',
})
export class Home implements OnInit {
  private api = inject(Api);

  status = signal<HealthState>('loading');
  serviceName = signal('');

  ngOnInit(): void {
    this.api.getHealth().subscribe({
      next: (res) => {
        this.serviceName.set(res.service);
        this.status.set(res.status === 'ok' && res.db === 'up' ? 'ok' : 'error');
      },
      error: (err: HttpErrorResponse) => {
        this.status.set(
          err.status === 503 && err.error?.db === 'down' ? 'db-down' : 'error'
        );
      },
    });
  }
}