// SPDX-License-Identifier: MIT
package city.draco.baccaraco.service.game;

import static org.junit.jupiter.api.Assertions.*;

import city.draco.baccaraco.domain.enumeration.BetType;
import java.math.BigDecimal;
import java.util.ArrayDeque;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class BaccaratRulesTest {

    private BaccaratRules.Card c(int rank) {
        return new BaccaratRules.Card(rank, "clubs");
    }

    @Test
    void aNaturalStopsBothHands() {
        var queue = new ArrayDeque<>(List.of(c(4), c(2), c(4), c(3)));
        var hand = BaccaratRules.deal(queue::removeFirst);
        assertTrue(queue.isEmpty());
        assertEquals("PLAYER", hand.winner());
        assertEquals(2, hand.player().size());
        assertEquals(2, hand.banker().size());
    }

    @ParameterizedTest
    @CsvSource({
        "0,DDDDDDDDDD",
        "1,DDDDDDDDDD",
        "2,DDDDDDDDDD",
        "3,DDDDDDDDSD",
        "4,SSDDDDDDSS",
        "5,SSSSDDDDSS",
        "6,SSSSSSDDSS",
        "7,SSSSSSSSSS",
        "8,SSSSSSSSSS",
        "9,SSSSSSSSSS",
    })
    void bankerDecisionsMatchTheFullDrawingTable(int score, String decisions) {
        for (int third = 0; third < 10; third++) {
            assertEquals(
                decisions.charAt(third) == 'D',
                BaccaratRules.bankerDraws(score, third),
                "banker=" + score + ", player third=" + third
            );
        }
    }

    @Test
    void bankerUsesFiveWhenPlayerStands() {
        for (int score = 0; score < 10; score++) assertEquals(score <= 5, BaccaratRules.bankerDraws(score, null));
    }

    @Test
    void everyThreeCardRankCombinationKeepsOnlyTheUnitsDigit() {
        for (int first = 1; first <= 13; first++) {
            for (int second = 1; second <= 13; second++) {
                for (int third = 1; third <= 13; third++) {
                    int sum = (first < 10 ? first : 0) + (second < 10 ? second : 0) + (third < 10 ? third : 0);
                    assertEquals(sum % 10, BaccaratRules.total(List.of(c(first), c(second), c(third))));
                }
            }
        }
        assertEquals(0, BaccaratRules.total(List.of()));
        assertEquals(7, BaccaratRules.total(List.of(c(9), c(9), c(9))));
    }

    @Test
    void thirdCardIsDealtInPlayerThenBankerOrder() {
        var queue = new ArrayDeque<>(List.of(c(2), c(1), c(3), c(2), c(8), c(4)));
        var deal = BaccaratRules.deal(queue::removeFirst);
        assertEquals(3, deal.player().size());
        assertEquals(2, deal.banker().size());
        assertEquals(1, queue.size());
        assertEquals("TIE", deal.winner());
    }

    @Test
    void bankerCommissionPreservesFractionalChips() {
        var deal = new BaccaratRules.Deal(List.of(c(2), c(3)), List.of(c(4), c(3)), "BANKER");
        assertEquals(new BigDecimal("19.50"), BaccaratRules.award(BetType.BANKER, 10, deal).returned());
        assertEquals(new BigDecimal("1.95"), BaccaratRules.award(BetType.BANKER, 1, deal).returned());
        assertEquals("LOSE", BaccaratRules.award(BetType.PLAYER, 10, deal).result());
    }

    @Test
    void tiedMainWagersPushAndSideBetsUseInitialCards() {
        var deal = new BaccaratRules.Deal(List.of(c(2), c(2), c(3)), List.of(c(4), c(3)), "TIE");
        assertEquals(new BigDecimal("10.00"), BaccaratRules.award(BetType.PLAYER, 10, deal).returned());
        assertEquals(new BigDecimal("10.00"), BaccaratRules.award(BetType.BANKER, 10, deal).returned());
        assertEquals(new BigDecimal("90.00"), BaccaratRules.award(BetType.TIE, 10, deal).returned());
        assertEquals(new BigDecimal("120.00"), BaccaratRules.award(BetType.PLAYER_PAIR, 10, deal).returned());
        assertEquals(new BigDecimal("60.00"), BaccaratRules.award(BetType.EITHER_PAIR, 10, deal).returned());
        assertEquals(new BigDecimal("260.00"), BaccaratRules.award(BetType.PERFECT_PAIR, 10, deal).returned());
        assertEquals(new BigDecimal("0.00"), BaccaratRules.award(BetType.BANKER_PAIR, 10, deal).returned());
    }

    @Test
    void cardsRoundTripAndFaceCardsHaveNoPoints() {
        List<BaccaratRules.Card> cards = List.of(c(1), c(10), c(11), c(12), c(13));
        assertEquals(1, BaccaratRules.total(cards));
        assertEquals(cards, BaccaratRules.decode(BaccaratRules.encode(cards)));
        assertTrue(BaccaratRules.decode("").isEmpty());
    }
}
