// SPDX-License-Identifier: MIT
package city.draco.baccaraco.service.game;

import static org.junit.jupiter.api.Assertions.*;

import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import org.junit.jupiter.api.Test;

class BaccaratShoeTest {

    private List<Integer> orderedCards() {
        List<Integer> cards = new ArrayList<>();
        for (int deck = 0; deck < 8; deck++) for (int code = 0; code < 52; code++) cards.add(code);
        return cards;
    }

    @Test
    void openingBurnUsesRankWithTenForFacesAndPreservesTheCutPosition() {
        for (int rank = 1; rank <= 13; rank++) {
            List<Integer> shuffled = orderedCards();
            Collections.swap(shuffled, 0, rank - 1);
            List<Integer> expected = new ArrayList<>(shuffled);
            expected.add(402, BaccaratShoe.CUT_CARD);
            expected.subList(0, 1 + Math.min(rank, 10)).clear();
            String saved = BaccaratShoe.prepare(shuffled).save();
            assertEquals("v1|OPEN|" + String.join(",", expected.stream().map(String::valueOf).toList()), saved);
            assertEquals(saved, BaccaratShoe.restore(saved, new SecureRandom()).save());
        }
    }

    @Test
    void theCutNeverBecomesAPlayingCardAndOneMoreRoundSurvivesAReload() {
        for (int position = 0; position < 4; position++) {
            List<String> cards = new ArrayList<>(List.of("3", "3", "3", "3"));
            cards.add(position, "-1");
            cards.addAll(Collections.nCopies(14, "3"));
            var shoe = BaccaratShoe.restore("v1|OPEN|" + String.join(",", cards), new SecureRandom());
            var round = shoe.deal();
            assertEquals(2, round.player().size());
            assertEquals(2, round.banker().size());
            assertTrue(
                round
                    .player()
                    .stream()
                    .allMatch(c -> c.rank() == 4)
            );
            assertTrue(shoe.save().startsWith("v1|LAST_ROUND|"));
            var restored = BaccaratShoe.restore(shoe.save(), new SecureRandom());
            restored.deal();
            assertTrue(restored.save().startsWith("v1|FINISHED|"));
            assertThrows(IllegalStateException.class, restored::deal);
            assertTrue(BaccaratShoe.restore(restored.save(), new SecureRandom()).save().startsWith("v1|OPEN|"));
        }
    }

    @Test
    void completeShoesFinishSafelyAndSavedStateDoesNotBurnAgain() {
        for (int run = 0; run < 20; run++) {
            SecureRandom random = new SecureRandom();
            var shoe = BaccaratShoe.restore("", random);
            int rounds = 0;
            while (!shoe.save().startsWith("v1|FINISHED|")) {
                String saved = shoe.save();
                shoe = BaccaratShoe.restore(saved, random);
                assertEquals(saved, shoe.save());
                var round = shoe.deal();
                assertTrue(round.player().size() >= 2 && round.player().size() <= 3);
                assertTrue(round.banker().size() >= 2 && round.banker().size() <= 3);
                assertTrue(++rounds < 110);
            }
            assertTrue(rounds > 50);
        }
    }

    @Test
    void legacyQueuesReceiveACutWithoutAnExtraBurn() {
        String saved = String.join(",", Collections.nCopies(30, "3"));
        var shoe = BaccaratShoe.restore(saved, new SecureRandom());
        String[] cards = shoe.save().split("\\|", -1)[2].split(",");
        assertEquals(31, cards.length);
        assertEquals("-1", cards[16]);
        assertEquals("3", cards[0]);
    }
}
