// SPDX-License-Identifier: MIT
package city.draco.baccaraco.service.game;

import java.security.SecureRandom;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.stream.Collectors;

/** Eight-deck shoe with an opening burn and one final round after the cut card. */
public final class BaccaratShoe {

    static final int CUT_CARD = -1;

    private enum Phase {
        OPEN,
        LAST_ROUND,
        FINISHED,
    }

    private final ArrayDeque<Integer> cards;
    private Phase phase;
    private boolean cutSeen;

    private BaccaratShoe(List<Integer> cards, Phase phase) {
        this.cards = new ArrayDeque<>(cards);
        this.phase = phase;
    }

    public static BaccaratShoe restore(String saved, SecureRandom random) {
        if (saved == null || saved.isBlank()) return fresh(random);
        if (!saved.startsWith("v1|")) {
            // Legacy queues are already in play; add a cut without discarding more cards.
            List<Integer> legacy = parse(saved);
            if (legacy.size() <= 14) return fresh(random);
            legacy.add(legacy.size() - 14, CUT_CARD);
            return new BaccaratShoe(legacy, Phase.OPEN);
        }
        String[] fields = saved.split("\\|", -1);
        if (fields.length != 3) throw new IllegalArgumentException("Invalid saved shoe");
        Phase phase = Phase.valueOf(fields[1]);
        if (phase == Phase.FINISHED) return fresh(random);
        return new BaccaratShoe(parse(fields[2]), phase);
    }

    private static List<Integer> parse(String saved) {
        List<Integer> cards = new ArrayList<>();
        if (!saved.isEmpty()) {
            for (String value : saved.split(",")) {
                int code = Integer.parseInt(value);
                if (code < CUT_CARD || code >= 52) throw new IllegalArgumentException("Invalid saved card");
                cards.add(code);
            }
        }
        return cards;
    }

    private static BaccaratShoe fresh(SecureRandom random) {
        List<Integer> shuffled = new ArrayList<>(416);
        for (int deck = 0; deck < 8; deck++) {
            for (int card = 0; card < 52; card++) shuffled.add(card);
        }
        Collections.shuffle(shuffled, random);
        // A physical cut is a rotation; the shuffled distribution remains uniform.
        Collections.rotate(shuffled, -(52 + random.nextInt(313)));
        return prepare(shuffled);
    }

    static BaccaratShoe prepare(List<Integer> shuffled) {
        if (shuffled.size() != 416) throw new IllegalArgumentException("An eight-deck shoe needs 416 cards");
        List<Integer> prepared = new ArrayList<>(shuffled);
        prepared.add(prepared.size() - 14, CUT_CARD);
        BaccaratShoe shoe = new BaccaratShoe(prepared, Phase.OPEN);
        int exposed = shoe.cards.removeFirst();
        int burnCount = Math.min(BaccaratRules.card(exposed).rank(), 10);
        for (int count = 0; count < burnCount; count++) shoe.cards.removeFirst();
        return shoe;
    }

    private BaccaratRules.Card draw() {
        int code = cards.removeFirst();
        if (code == CUT_CARD) {
            cutSeen = true;
            code = cards.removeFirst();
        }
        return BaccaratRules.card(code);
    }

    public BaccaratRules.Deal deal() {
        if (phase == Phase.FINISHED) throw new IllegalStateException("Start a new shoe before dealing");
        boolean finalRound = phase == Phase.LAST_ROUND;
        BaccaratRules.Deal deal = BaccaratRules.deal(this::draw);
        if (finalRound) phase = Phase.FINISHED;
        else if (cutSeen) phase = Phase.LAST_ROUND;
        return deal;
    }

    public String save() {
        return "v1|" + phase.name() + "|" + cards.stream().map(String::valueOf).collect(Collectors.joining(","));
    }
}
