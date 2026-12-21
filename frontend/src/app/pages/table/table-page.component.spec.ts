// SPDX-License-Identifier: MIT
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { AccountService } from '../../core/auth/account.service';
import { GameRoundService } from '../../entities/game-round/service/game-round.service';
import { GameRound, TableState } from '../../core/model/api.model';
import { LanguageService } from '../../core/i18n/language.service';
import { TablePageComponent } from './table-page.component';

const initial: TableState = { balance: 1000, pending: null, previous: null, refillAt: '1970-01-01T00:00:00Z' };
const reserved: GameRound = {
  id: 'round-1',
  bet: 'PLAYER',
  stake: 25,
  status: 'RESERVED',
  result: null,
  winner: null,
  returned: 0,
  balance: 975,
  player: [],
  banker: [],
  createdAt: '2026-12-14T00:00:00Z',
  completedAt: null,
};
const settled: GameRound = {
  ...reserved,
  status: 'SETTLED',
  result: 'WIN',
  winner: 'PLAYER',
  returned: 50,
  balance: 1025,
  player: [
    { rank: 9, suit: 'spades' },
    { rank: 10, suit: 'hearts' },
  ],
  banker: [
    { rank: 4, suit: 'clubs' },
    { rank: 4, suit: 'diamonds' },
  ],
  completedAt: '2026-12-14T00:00:01Z',
};

describe('TablePageComponent chip wagering UX', () => {
  let fixture: ComponentFixture<TablePageComponent>;
  let component: TablePageComponent;
  let games: {
    [K in 'state' | 'rounds' | 'ledger' | 'reserve' | 'reserveMany' | 'deal' | 'cancel' | 'refill']: Mock<GameRoundService[K]>;
  };
  let reduceMotion: boolean;
  let motionChanged: () => void;
  beforeEach(async () => {
    reduceMotion = true;
    motionChanged = () => {};
    vi.spyOn(window, 'matchMedia').mockReturnValue({
      get matches() {
        return reduceMotion;
      },
      addEventListener: (_type: string, callback: () => void) => {
        motionChanged = callback;
      },
      removeEventListener: () => {},
    } as unknown as MediaQueryList);
    games = {
      state: vi.fn<GameRoundService['state']>(),
      rounds: vi.fn<GameRoundService['rounds']>(),
      ledger: vi.fn<GameRoundService['ledger']>(),
      reserve: vi.fn<GameRoundService['reserve']>(),
      reserveMany: vi.fn<GameRoundService['reserveMany']>(),
      deal: vi.fn<GameRoundService['deal']>(),
      cancel: vi.fn<GameRoundService['cancel']>(),
      refill: vi.fn<GameRoundService['refill']>(),
    };
    games.state.mockResolvedValue(initial);
    games.rounds.mockResolvedValue({ items: [], total: 0, page: 0, size: 20 });
    games.reserve.mockResolvedValue(reserved);
    games.deal.mockResolvedValue(settled);
    games.cancel.mockResolvedValue({ ...reserved, status: 'CANCELLED', returned: 25, balance: 1000 });
    await TestBed.configureTestingModule({
      imports: [TablePageComponent],
      providers: [
        provideRouter([]),
        {
          provide: AccountService,
          useValue: {
            user: signal({ name: 'alice', administrator: false, balance: 1000, joined: '' }),
            recoveryCode: signal(''),
            restore: async () => false,
          },
        },
        { provide: GameRoundService, useValue: games },
      ],
    }).compileComponents();
    TestBed.inject(LanguageService).setLanguage('ko');
    fixture = TestBed.createComponent(TablePageComponent);
    component = fixture.componentInstance;
    component.wagering.table.set(initial);
    fixture.detectChanges();
    await fixture.whenStable();
    await vi.waitFor(() => expect(component.busy()).toBe(false));
    fixture.detectChanges();
  });
  afterEach(() => {
    fixture.destroy();
    TestBed.inject(LanguageService).setLanguage('ko');
  });
  it('applies card and betting styles across the child component boundaries', () => {
    component.cards.resultToast.set(settled);
    fixture.detectChanges();
    const host: HTMLElement = fixture.nativeElement;
    const style = (selector: string) => getComputedStyle(host.querySelector<HTMLElement>(selector)!);
    expect(style('app-card-table').display).toBe('block');
    expect(style('app-result-toast .result-toast').position).toBe('fixed');
    expect(style('app-result-toast .result-toast').backgroundColor).toBe('rgb(22, 60, 42)');
    expect(style('app-betting-panel').display).toBe('block');
    expect(style('.oval-table').borderTopWidth).toBe(window.innerWidth <= 650 ? '5px' : '7px');
    expect(style('.chip-tone-1').getPropertyValue('--chip-color').trim()).toBe('#9c4648');
    expect(style('.chip-tone-1').width).toBe(window.innerWidth <= 380 ? '34px' : window.innerWidth <= 650 ? '40px' : '45px');
    expect(style('.outcome-PLAYER').backgroundColor).toBe('rgb(25, 45, 44)');
    expect(style('app-round-history .pagination').justifyContent).toBe('center');
    expect(style('app-round-history .round-log').maxHeight).toBe(window.innerWidth <= 650 ? '230px' : '290px');
    expect(style('.table-heading .eyebrow').fontSize).toBe(window.innerWidth <= 650 ? '7px' : '9px');
    expect(style('.wager-heading .eyebrow').fontSize).toBe(window.innerWidth <= 650 ? '7px' : '9px');
  });
  it('pages round history through the extracted component and disables the final next button', async () => {
    component.wagering.history.set({ items: [], total: 21, page: 0, size: 20 });
    fixture.detectChanges();
    const buttons = () => [...fixture.nativeElement.querySelectorAll('app-round-history .pagination button')] as HTMLButtonElement[];
    expect(buttons()[0].disabled).toBe(true);
    expect(buttons()[1].disabled).toBe(false);
    games.rounds.mockResolvedValue({ items: [settled], total: 21, page: 1, size: 20 });
    buttons()[1].click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(games.rounds).toHaveBeenCalledWith(1);
    expect(buttons()[0].disabled).toBe(false);
    expect(buttons()[1].disabled).toBe(true);
    expect(fixture.nativeElement.querySelector('app-round-history .round-log').textContent).toContain('플레이어');
  });
  it('uses singular English for the one-chip button and retains plural and Korean labels', () => {
    TestBed.inject(LanguageService).setLanguage('en');
    fixture.detectChanges();
    const host: HTMLElement = fixture.nativeElement;
    expect(host.querySelector('[aria-label="Select 1 chip"]')).not.toBeNull();
    expect(host.querySelector('[aria-label="Select 1 chips"]')).toBeNull();
    expect(host.querySelector('[aria-label="Select 5 chips"]')).not.toBeNull();
    TestBed.inject(LanguageService).setLanguage('ko');
    fixture.detectChanges();
    expect(host.querySelector('[aria-label="1 칩 선택"]')).not.toBeNull();
    expect(host.querySelector('[aria-label="5 칩 선택"]')).not.toBeNull();
  });
  it('shows break even for a mixed multi-wager result in the toast, table and history', () => {
    const round: GameRound = {
      ...settled,
      bet: 'MULTIPLE',
      stake: 2,
      returned: 2,
      result: 'PUSH',
      balance: 1000,
      wagers: [
        { bet: 'PLAYER', stake: 1, returned: 2, result: 'WIN' },
        { bet: 'EITHER_PAIR', stake: 1, returned: 0, result: 'LOSE' },
      ],
    };
    component.wagering.table.set({ ...initial, previous: round });
    component.cards.resultToast.set(round);
    component.wagering.history.set({ items: [round], total: 1, page: 0, size: 20 });
    fixture.detectChanges();
    const host: HTMLElement = fixture.nativeElement;
    for (const selector of ['.result-toast strong', '.round-result strong', '.history-panel li > strong']) {
      expect(host.querySelector(selector)?.textContent).toContain('손익 없음');
      expect(host.querySelector(selector)?.textContent).not.toContain('원금 반환');
    }
    expect(host.querySelector('.wager-breakdown')?.textContent).toContain('승리');
    expect(host.querySelector('.wager-breakdown')?.textContent).toContain('패배');
    TestBed.inject(LanguageService).setLanguage('en');
    fixture.detectChanges();
    for (const selector of ['.result-toast strong', '.round-result strong', '.history-panel li > strong']) {
      expect(host.querySelector(selector)?.textContent).toContain('Break even');
    }
    expect(round.result).toBe('PUSH');
    expect(round.returned).toBe(2);
  });
  it('keeps push wording for a single wager and individual multi-wager refunds', () => {
    const round: GameRound = {
      ...settled,
      winner: 'TIE',
      result: 'PUSH',
      returned: 25,
      balance: 1000,
      wagers: [{ bet: 'PLAYER', stake: 25, returned: 25, result: 'PUSH' }],
    };
    component.wagering.table.set({ ...initial, previous: round });
    component.wagering.history.set({
      items: [
        round,
        {
          ...round,
          id: 'multi',
          bet: 'MULTIPLE',
          wagers: [
            { bet: 'PLAYER', stake: 1, returned: 1, result: 'PUSH' },
            { bet: 'BANKER', stake: 1, returned: 1, result: 'PUSH' },
          ],
          stake: 2,
          returned: 2,
        },
      ],
      total: 2,
      page: 0,
      size: 20,
    });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.round-result strong').textContent).toContain('원금 반환');
    expect(fixture.nativeElement.querySelector('.wager-breakdown').textContent).toContain('원금 반환');
    TestBed.inject(LanguageService).setLanguage('en');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.round-result strong').textContent).toContain('Push');
  });
  it('switches the table immediately without changing a wager or calling the API', () => {
    component.wagering.stake = 25;
    component.wagering.table.set({ ...initial, previous: settled });
    fixture.detectChanges();
    const selector: HTMLSelectElement = fixture.nativeElement.querySelector('app-language-selector select');
    selector.value = 'en';
    selector.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    const host: HTMLElement = fixture.nativeElement;
    expect(host.textContent).toContain('Round history');
    expect(host.textContent).toContain('Prepare your wager');
    expect(host.querySelector('[aria-label="Select 25 chips"]')).not.toBeNull();
    expect(host.querySelector('.round-result')?.textContent).toContain('My wager: Win');
    expect(component.wagering.stake).toBe(25);
    expect(component.wagering.table()?.previous?.id).toBe(settled.id);
    expect(games.reserve).not.toHaveBeenCalled();
    selector.value = 'ko';
    selector.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(host.textContent).toContain('라운드 기록');
    expect(document.documentElement.lang).toBe('ko');
  });
  it('translates an already-visible error when switching language', async () => {
    await component.perform(async () => {
      throw new HttpErrorResponse({ status: 409, error: { message: 'Not enough chips' } });
    });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.message')?.textContent).toContain('보유 칩이 부족합니다.');
    TestBed.inject(LanguageService).setLanguage('en');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.message')?.textContent).toContain('Not enough chips');
  });
  it('announces each winner in the selected language and supports manual dismissal', async () => {
    for (const [winner, korean, english] of [
      ['PLAYER', '플레이어 승리!', 'Player wins!'],
      ['BANKER', '뱅커 승리!', 'Banker wins!'],
      ['TIE', '무승부!', 'Tie!'],
    ] as const) {
      TestBed.inject(LanguageService).setLanguage('ko');
      games.deal.mockResolvedValue({ ...settled, id: winner, winner });
      component.wagering.stake = 25;
      await component.wagering.placeWager('PLAYER');
      fixture.detectChanges();
      const toast: HTMLElement = fixture.nativeElement.querySelector('.result-toast');
      expect(toast.textContent).toContain(korean);
      expect(toast.querySelector('[role="status"] strong')?.textContent?.trim()).toBe('내 베팅: 승리');
      expect(toast.querySelector('[role="status"] small')?.textContent).toContain('테이블 결과: ' + korean);
      TestBed.inject(LanguageService).setLanguage('en');
      fixture.detectChanges();
      expect(toast.textContent).toContain(english);
      (toast.querySelector('.toast-close') as HTMLButtonElement).click();
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('.result-toast')).toBeNull();
    }
  });
  it('replaces the previous timer and clears a toast after five seconds', async () => {
    vi.useFakeTimers();
    try {
      component.wagering.stake = 25;
      await component.wagering.placeWager('PLAYER');
      vi.advanceTimersByTime(3000);
      expect(component.cards.resultToast()?.id).toBe('round-1');
      games.deal.mockResolvedValue({ ...settled, id: 'round-2', winner: 'BANKER' });
      component.wagering.stake = 25;
      await component.wagering.placeWager('BANKER');
      vi.advanceTimersByTime(2000);
      expect(component.cards.resultToast()?.id).toBe('round-2');
      vi.advanceTimersByTime(3000);
      expect(component.cards.resultToast()).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });
  it('does not announce historical rounds or cancellation but announces a recovered settlement', async () => {
    games.state.mockResolvedValue({ ...initial, previous: settled });
    await component.wagering.reload();
    expect(component.cards.resultToast()).toBeNull();
    component.wagering.table.set({ ...initial, pending: reserved });
    await component.wagering.finish(true);
    expect(component.cards.resultToast()).toBeNull();
    games.deal.mockRejectedValue(new HttpErrorResponse({ status: 0 }));
    component.wagering.stake = 25;
    await component.wagering.placeWager('PLAYER');
    expect(component.cards.resultToast()?.winner).toBe('PLAYER');
  });
  async function startAnimatedRound(
    round: GameRound = settled,
    flow: 'new' | 'resume' | 'recover' = 'new',
  ): Promise<{ finished: Promise<void>; player: HTMLElement[]; banker: HTMLElement[] }> {
    reduceMotion = false;
    games.deal.mockResolvedValue(round);
    games.state.mockResolvedValue({ ...initial, previous: round, balance: round.balance });
    component.wagering.stake = 25;
    if (flow === 'resume') component.wagering.table.set({ ...initial, pending: reserved, balance: reserved.balance });
    if (flow === 'recover') games.deal.mockRejectedValue(new HttpErrorResponse({ status: 0 }));
    const finished = flow === 'resume' ? component.wagering.finish(false) : component.wagering.placeWager('PLAYER');
    for (let attempt = 0; attempt < 30 && !component.cards.presentation(); attempt++) await Promise.resolve();
    expect(component.cards.presentation()).not.toBeNull();
    fixture.detectChanges();
    return {
      finished,
      player: [...fixture.nativeElement.querySelectorAll('.player-hand app-playing-card')] as HTMLElement[],
      banker: [...fixture.nativeElement.querySelectorAll('.banker-hand app-playing-card')] as HTMLElement[],
    };
  }
  function land(element: HTMLElement): void {
    element.dispatchEvent(new AnimationEvent('animationend', { animationName: 'deal-from-top', bubbles: true, elapsedTime: 0.5 }));
    fixture.detectChanges();
  }
  it.each([
    [-89, 340, true],
    [80, 400, false],
    [500, 2000, true],
  ])('brings an offscreen table into view before presenting cards (top %s, bottom %s)', async (top, bottom, shouldScroll) => {
    const table: HTMLElement = fixture.nativeElement.querySelector('.oval-table');
    vi.spyOn(table, 'getBoundingClientRect').mockReturnValue({ top, bottom } as DOMRect);
    const scroll = vi.spyOn(table, 'scrollIntoView').mockImplementation(() => {});
    component.wagering.stake = 25;
    await component.wagering.placeWager('PLAYER');
    if (shouldScroll) expect(scroll).toHaveBeenCalledExactlyOnceWith({ block: 'start', behavior: 'instant' });
    else expect(scroll).not.toHaveBeenCalled();
  });
  it('uses singular chip units in English round history and keeps Korean amounts unchanged', () => {
    component.wagering.history.set({
      items: [
        { ...settled, stake: 1 },
        { ...settled, id: 'other', stake: 5 },
      ],
      total: 2,
      page: 0,
      size: 20,
    });
    TestBed.inject(LanguageService).setLanguage('en');
    fixture.detectChanges();
    const history = fixture.nativeElement.querySelector('.history-panel').textContent;
    expect(history).toContain('1 chip');
    expect(history).not.toContain('1 chips');
    expect(history).toContain('5 chips');
    TestBed.inject(LanguageService).setLanguage('ko');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.history-panel').textContent).toContain('1 칩');
  });
  it.each(['new', 'resume', 'recover'] as const)('reveals the settled balance only with the completed result (%s)', async flow => {
    games.rounds.mockResolvedValue({ items: [settled], total: 1, page: 0, size: 20 });
    const { finished, player, banker } = await startAnimatedRound(settled, flow);
    expect(component.wagering.table()?.balance).toBe(975);
    expect(component.wagering.table()?.previous).toBeNull();
    expect(component.wagering.history().items).toEqual([]);
    expect(fixture.nativeElement.querySelector('.header-balance').textContent).toContain('975');
    for (const card of [...player, ...banker].slice(0, -1)) land(card);
    expect(component.wagering.table()?.balance).toBe(975);
    expect(component.cards.resultToast()).toBeNull();
    land(banker[banker.length - 1]);
    await finished;
    fixture.detectChanges();
    expect(component.wagering.table()?.balance).toBe(1025);
    expect(component.wagering.table()?.pending).toBeNull();
    expect(component.cards.resultToast()?.id).toBe(settled.id);
    expect(component.wagering.history().items).toEqual([settled]);
    expect(fixture.nativeElement.querySelector('.header-balance').textContent).toContain('1,025');
  });
  it('distinguishes my losing wager from the winning table hand in both languages', async () => {
    games.deal.mockResolvedValue({ ...settled, bet: 'BANKER', result: 'LOSE', returned: 0, balance: 975 });
    component.wagering.stake = 25;
    await component.wagering.placeWager('BANKER');
    fixture.detectChanges();
    const toast: HTMLElement = fixture.nativeElement.querySelector('.result-toast');
    expect(toast.querySelector('strong')?.textContent).toBe('내 베팅: 패배');
    expect(toast.textContent).toContain('손익 -25 칩');
    expect(toast.textContent).toContain('테이블 결과: 플레이어 승리!');
    TestBed.inject(LanguageService).setLanguage('en');
    fixture.detectChanges();
    expect(toast.querySelector('strong')?.textContent).toBe('My wager: Loss');
    expect(toast.textContent).toContain('Net result -25 chips');
    expect(toast.textContent).toContain('Table result: Player wins!');
  });
  it('counts a card only on landing and announces the winner after both hands finish', async () => {
    const round: GameRound = {
      ...settled,
      player: [
        { rank: 2, suit: 'clubs' },
        { rank: 3, suit: 'hearts' },
        { rank: 4, suit: 'spades' },
      ],
    };
    const { finished, player, banker } = await startAnimatedRound(round);
    const playerScore = () => fixture.nativeElement.querySelector('.player-hand h2 > span').textContent.trim();
    const bankerScore = () => fixture.nativeElement.querySelector('.banker-hand h2 > span').textContent.trim();
    expect(playerScore()).toBe('–');
    expect(bankerScore()).toBe('–');
    expect(component.cards.resultToast()).toBeNull();
    expect(player[1].style.animationDelay).toBe('900ms');
    expect(banker[1].style.animationDelay).toBe('1350ms');
    land(player[0]);
    expect(playerScore()).toBe('2');
    expect(bankerScore()).toBe('–');
    land(banker[0]);
    expect(bankerScore()).toBe('4');
    land(player[1]);
    expect(playerScore()).toBe('5');
    land(banker[1]);
    expect(bankerScore()).toBe('8');
    expect(component.busy()).toBe(true);
    expect(component.cards.resultToast()).toBeNull();
    land(player[2]);
    expect(playerScore()).toBe('9');
    await finished;
    fixture.detectChanges();
    expect(component.cards.resultToast()?.winner).toBe('PLAYER');
    expect(component.busy()).toBe(false);
    expect(fixture.nativeElement.querySelector('.result-toast [role="status"] strong').textContent.trim()).toBe('내 베팅: 승리');
  });
  it('uses the real CSS slide completion to finish presentation', async () => {
    const { finished, player, banker } = await startAnimatedRound({
      ...settled,
      player: [
        { rank: 2, suit: 'clubs' },
        { rank: 3, suit: 'hearts' },
        { rank: 4, suit: 'spades' },
      ],
    });
    const effect = player[0].getAnimations()[0].effect as KeyframeEffect;
    expect(effect.getTiming().duration).toBe(500);
    expect(String(effect.getKeyframes()[0]['transform'])).toContain('-50');
    expect(player[1].getAnimations()[0].effect!.getTiming().delay).toBe(900);
    expect(player[2].getAnimations()[0].effect!.getTiming().delay).toBe(1800);
    expect(banker[0].getAnimations()[0].effect!.getTiming().delay).toBe(450);
    expect(component.cards.resultToast()).toBeNull();
    await finished;
    expect(component.cards.displayedScore('player')).toBe(9);
    expect(component.cards.displayedScore('banker')).toBe(8);
    expect(component.cards.resultToast()?.winner).toBe('PLAYER');
  });
  it('deals a Banker third card without waiting for a missing Player third card', async () => {
    const { finished, player, banker } = await startAnimatedRound({
      ...settled,
      banker: [...settled.banker, { rank: 1, suit: 'clubs' }],
    });
    expect(player.map(card => card.style.animationDelay)).toEqual(['0ms', '900ms']);
    expect(banker.map(card => card.style.animationDelay)).toEqual(['450ms', '1350ms', '1800ms']);
    for (const card of [...player, ...banker]) land(card);
    await finished;
    expect(component.cards.resultToast()).not.toBeNull();
  });
  it('alternates all six cards at 450ms intervals', async () => {
    const { finished, player, banker } = await startAnimatedRound({
      ...settled,
      player: [...settled.player, { rank: 1, suit: 'clubs' }],
      banker: [...settled.banker, { rank: 1, suit: 'hearts' }],
    });
    expect(player.map(card => card.style.animationDelay)).toEqual(['0ms', '900ms', '1800ms']);
    expect(banker.map(card => card.style.animationDelay)).toEqual(['450ms', '1350ms', '2250ms']);
    for (const card of [...player, ...banker]) land(card);
    await finished;
    expect(component.cards.resultToast()).not.toBeNull();
  });
  it('starts the five-second toast timeout after the final landing', async () => {
    const { finished, player, banker } = await startAnimatedRound();
    vi.useFakeTimers();
    try {
      land(player[0]);
      land(player[1]);
      land(banker[0]);
      expect(component.cards.resultToast()).toBeNull();
      land(banker[1]);
      await finished;
      expect(component.cards.resultToast()).not.toBeNull();
      vi.advanceTimersByTime(4999);
      expect(component.cards.resultToast()).not.toBeNull();
      vi.advanceTimersByTime(1);
      expect(component.cards.resultToast()).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });
  it('ignores nested, stale and duplicate animation events', async () => {
    const { finished, player, banker } = await startAnimatedRound();
    const sequence = player[0].dataset['presentation'];
    player[0].dataset['presentation'] = 'stale';
    land(player[0]);
    expect(component.cards.displayedScore('player')).toBeNull();
    player[0].dataset['presentation'] = sequence;
    player[0].querySelector('span')!.dispatchEvent(new AnimationEvent('animationend', { animationName: 'deal-from-top', bubbles: true }));
    expect(component.cards.displayedScore('player')).toBeNull();
    land(player[0]);
    land(player[0]);
    expect(component.cards.displayedScore('player')).toBe(9);
    land(banker[0]);
    land(banker[1]);
    expect(component.cards.resultToast()).toBeNull();
    land(player[1]);
    await finished;
    expect(component.cards.resultToast()).not.toBeNull();
  });
  it('completes immediately if reduced motion is enabled while dealing', async () => {
    const { finished } = await startAnimatedRound();
    reduceMotion = true;
    motionChanged();
    await finished;
    expect(component.cards.displayedScore('player')).toBe(9);
    expect(component.cards.displayedScore('banker')).toBe(8);
    expect(component.cards.resultToast()).not.toBeNull();
  });
  it('releases presentation if the account session disappears', async () => {
    const { finished } = await startAnimatedRound();
    component.account.user.set(null);
    fixture.detectChanges();
    await finished;
    expect(component.cards.resultToast()).toBeNull();
    expect(component.busy()).toBe(false);
  });
  it('cancels pending presentation and suppresses its toast on navigation', async () => {
    const { finished } = await startAnimatedRound();
    fixture.destroy();
    await finished;
    expect(component.cards.resultToast()).toBeNull();
    expect(component.busy()).toBe(false);
  });
  it('adds selected chips and undoes a double as one operation', async () => {
    const host: HTMLElement = fixture.nativeElement;
    (host.querySelector('[aria-label="25 칩 선택"]') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(component.wagering.selectedChip()).toBe(25);
    (host.querySelector('.add-chip') as HTMLButtonElement).click();
    await fixture.whenStable();
    (host.querySelector('.add-chip') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(component.wagering.stake).toBe(50);
    fixture.detectChanges();
    (host.querySelector('[aria-label="베팅 금액 두 배"]') as HTMLButtonElement).click();
    expect(component.wagering.stake).toBe(100);
    component.wagering.undoWager();
    expect(component.wagering.stake).toBe(50);
    component.wagering.undoWager();
    expect(component.wagering.stake).toBe(25);
  });
  it('does not allow chips or doubles beyond the available balance', () => {
    component.wagering.table.set({ ...initial, balance: 30 });
    component.wagering.selectChip(25);
    component.wagering.addChip();
    component.wagering.doubleWager();
    expect(component.wagering.stake).toBe(25);
    component.wagering.addChip();
    expect(component.wagering.stake).toBe(25);
    component.wagering.undoWager();
    expect(component.wagering.stake).toBe(0);
  });
  it('reserves and deals with one choice, blocks duplicate clicks and clears the wager', async () => {
    component.wagering.selectChip(25);
    component.wagering.addChip();
    games.state.mockResolvedValue({ ...initial, balance: 1025, previous: settled });
    const first = component.wagering.placeWager('PLAYER');
    await component.wagering.placeWager('BANKER');
    await first;
    fixture.detectChanges();
    expect(games.reserve).toHaveBeenCalledExactlyOnceWith('PLAYER', 25);
    expect(games.deal).toHaveBeenCalledExactlyOnceWith('round-1');
    expect(component.wagering.stake).toBe(0);
    expect(component.wagering.wagerStack()).toEqual([]);
    expect(fixture.nativeElement.querySelectorAll('app-playing-card').length).toBe(4);
  });
  it('collects a main and side wager before dealing the same round', async () => {
    component.wagering.setMultiple(true);
    component.wagering.selectChip(5);
    component.wagering.addChip();
    await component.wagering.placeWager('BANKER');
    component.wagering.addChip();
    await component.wagering.placeWager('PLAYER_PAIR');
    expect(games.reserve).not.toHaveBeenCalled();
    expect(games.deal).not.toHaveBeenCalled();
    expect(component.wagering.draftTotal()).toBe(10);
    const batch: GameRound = {
      ...reserved,
      bet: 'MULTIPLE',
      stake: 10,
      balance: 990,
      wagers: [
        { bet: 'BANKER', stake: 5, result: null, returned: 0 },
        { bet: 'PLAYER_PAIR', stake: 5, result: null, returned: 0 },
      ],
    };
    games.reserveMany.mockResolvedValue(batch);
    games.deal.mockResolvedValue({ ...batch, status: 'SETTLED', returned: 9.75, balance: 999.75 });
    await component.wagering.dealDraft();
    expect(games.reserveMany).toHaveBeenCalledExactlyOnceWith([
      { bet: 'BANKER', stake: 5 },
      { bet: 'PLAYER_PAIR', stake: 5 },
    ]);
    expect(games.deal).toHaveBeenCalledExactlyOnceWith('round-1');
    expect(component.wagering.draftWagers()).toEqual([]);
  });
  it('includes collected wagers in the available balance and supports removing them', async () => {
    component.wagering.table.set({ ...initial, balance: 30.95 });
    component.wagering.setMultiple(true);
    component.wagering.selectChip(25);
    component.wagering.addChip();
    await component.wagering.placeWager('BANKER');
    component.wagering.addChip();
    expect(component.wagering.stake).toBe(0);
    expect(component.wagering.draftTotal()).toBe(25);
    component.wagering.setMultiple(false);
    expect(component.wagering.multipleWagers()).toBe(true);
    component.wagering.removeDraft('BANKER');
    component.wagering.addChip();
    expect(component.wagering.stake).toBe(25);
    component.wagering.table.set({ ...initial, balance: 1000.95 });
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('1,000.95');
  });
  it('blocks dealing with unassigned chips and clears only that amount', async () => {
    component.wagering.setMultiple(true);
    component.wagering.addChip();
    await component.wagering.placeWager('PLAYER');
    component.wagering.selectChip(5);
    component.wagering.addChip();
    fixture.detectChanges();
    expect(component.wagering.canDealDraft()).toBe(false);
    expect(fixture.nativeElement.querySelector('.wager-basket [role="status"]').textContent).toContain('베팅 종류를 선택');
    expect(fixture.nativeElement.querySelector('.wager-basket .primary').disabled).toBe(true);
    await component.wagering.dealDraft();
    expect(games.reserveMany).not.toHaveBeenCalled();
    expect(component.wagering.stake).toBe(5);
    component.wagering.clearUnassignedWager();
    expect(component.wagering.stake).toBe(0);
    expect(component.wagering.draftWagers()).toEqual([{ bet: 'PLAYER', stake: 1 }]);
    expect(component.wagering.canDealDraft()).toBe(true);
  });
  it('allows dealing after assigning the remaining chips to a wager type', async () => {
    component.wagering.setMultiple(true);
    component.wagering.addChip();
    await component.wagering.placeWager('PLAYER');
    component.wagering.selectChip(5);
    component.wagering.addChip();
    expect(component.wagering.canDealDraft()).toBe(false);
    await component.wagering.placeWager('BANKER');
    expect(component.wagering.stake).toBe(0);
    expect(component.wagering.draftTotal()).toBe(6);
    expect(component.wagering.canDealDraft()).toBe(true);
  });
  it('restores an uncertain reservation instead of automatically issuing another wager', async () => {
    games.reserve.mockRejectedValue(new HttpErrorResponse({ status: 0 }));
    games.state.mockResolvedValue({ ...initial, balance: 975, pending: reserved });
    component.wagering.selectChip(25);
    component.wagering.addChip();
    await component.wagering.placeWager('PLAYER');
    fixture.detectChanges();
    expect(games.deal).not.toHaveBeenCalled();
    expect(component.wagering.table()?.pending?.id).toBe('round-1');
    expect(fixture.nativeElement.querySelector('.pending')).not.toBeNull();
    expect((fixture.nativeElement.querySelector('.add-chip') as HTMLButtonElement).disabled).toBe(true);
  });
  it('retains resume and cancellation controls when dealing fails after reservation', async () => {
    games.deal.mockRejectedValue(new HttpErrorResponse({ status: 503 }));
    games.state.mockResolvedValue({ ...initial, balance: 975, pending: reserved });
    component.wagering.selectChip(25);
    component.wagering.addChip();
    await component.wagering.placeWager('PLAYER');
    expect(component.wagering.table()?.pending?.id).toBe('round-1');
    expect(component.busy()).toBe(false);
    games.state.mockResolvedValue(initial);
    await component.wagering.finish(true);
    expect(games.cancel).toHaveBeenCalledExactlyOnceWith('round-1');
    expect(component.wagering.table()?.pending).toBeNull();
    expect(component.wagering.stake).toBe(0);
  });
  it('can resume a reservation restored after refreshing the browser', async () => {
    component.wagering.table.set({ ...initial, balance: 975, pending: reserved });
    games.state.mockResolvedValue({ ...initial, balance: 1025, previous: settled });
    await component.wagering.finish(false);
    expect(games.reserve).not.toHaveBeenCalled();
    expect(games.deal).toHaveBeenCalledExactlyOnceWith('round-1');
    expect(component.wagering.table()?.previous?.status).toBe('SETTLED');
  });
  it('does not start dealing after leaving the screen while reservation is in flight', async () => {
    let accept!: (value: GameRound) => void;
    games.reserve.mockReturnValue(
      new Promise(resolve => {
        accept = resolve;
      }),
    );
    component.wagering.selectChip(25);
    component.wagering.addChip();
    const pending = component.wagering.placeWager('PLAYER');
    fixture.destroy();
    accept(reserved);
    await pending;
    expect(games.deal).not.toHaveBeenCalled();
  });
});
