// SPDX-License-Identifier: MIT
package city.draco.baccaraco.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import java.math.BigDecimal;

@Embeddable
public class RoundWager {

    private String bet;
    private long stake;
    private String result;

    @Column(precision = 18, scale = 2)
    private BigDecimal returned = new BigDecimal("0.00");

    protected RoundWager() {}

    public RoundWager(String bet, long stake) {
        this.bet = bet;
        this.stake = stake;
    }

    public String getBet() {
        return bet;
    }

    public long getStake() {
        return stake;
    }

    public String getResult() {
        return result;
    }

    public BigDecimal getReturned() {
        return returned;
    }

    public void settle(String result, BigDecimal returned) {
        this.result = result;
        this.returned = returned;
    }
}
