import { Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminWalletService } from '../../../wallets/services/wallet.service';
import { AdminWalletOverview, kesExact } from '../../../wallets/models/wallet.model';

@Component({
  selector: 'app-overview',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './overview.html',
  styleUrls: ['./overview.scss'],
})
export class AdminOverview {
  loading = signal(true);
  error = signal<string | null>(null);
  data = signal<AdminWalletOverview | null>(null);
  range = '30';

  constructor(private svc: AdminWalletService) {
    this.load();
  }

  async load() {
    try {
      this.loading.set(true);
      this.error.set(null);
      const res = await this.svc.overview(null);
      this.data.set(res);
    } catch (e: any) {
      this.error.set(e?.message ?? 'Failed');
    } finally {
      this.loading.set(false);
    }
  }

  kes = kesExact;
}