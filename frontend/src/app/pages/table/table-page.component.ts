// SPDX-License-Identifier: MIT
import { Component, OnInit, viewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AuthPageComponent } from '../auth/auth-page.component';
import { MainComponent } from '../../layouts/main/main.component';
import { TableView } from './table-view';
import { PageFeedback } from '../../layouts/main/page-feedback';
import { CardPresentationService } from './card-presentation.service';
import { TableWageringService } from './table-wagering.service';
import { CardTableComponent } from './card-table/card-table.component';
import { BettingPanelComponent } from './betting-panel/betting-panel.component';
import { RoundHistoryComponent } from './round-history/round-history.component';
import { ResultToastComponent } from './result-toast/result-toast.component';
import { QuickGuideComponent } from './quick-guide/quick-guide.component';
import { TableStateStore } from './table-state';

@Component({
  selector: 'app-table-page',
  standalone: true,
  imports: [
    AuthPageComponent,
    CommonModule,
    MainComponent,
    CardTableComponent,
    BettingPanelComponent,
    RoundHistoryComponent,
    ResultToastComponent,
    QuickGuideComponent,
  ],
  providers: [PageFeedback, TableStateStore, CardPresentationService, TableWageringService],
  templateUrl: './table-page.component.html',
  styleUrl: './table-page.component.scss',
})
export class TablePageComponent extends TableView implements OnInit {
  private readonly cardTable = viewChild(CardTableComponent);
  constructor() {
    super();
    this.wagering.beforePresent = () => this.cardTable()?.reveal();
  }
  async ngOnInit(): Promise<void> {
    await this.wagering.initialize();
  }
}
