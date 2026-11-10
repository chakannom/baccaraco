// SPDX-License-Identifier: MIT
package city.draco.baccaraco.domain;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OrderColumn;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

@Entity(name = "GameRound")
@Table(name = "wagers", indexes = @Index(columnList = "owner,created"))
public class GameRound {

    @Id
    private String id;

    @Column(nullable = false)
    private String owner;

    @Column(nullable = false, unique = true)
    private String commandKey;

    @Column(nullable = false)
    private String bet;

    private long stake;

    @ElementCollection
    @CollectionTable(name = "round_wagers", joinColumns = @JoinColumn(name = "round_id"))
    @OrderColumn(name = "wager_index")
    private List<RoundWager> wagers = new ArrayList<>();

    public List<RoundWager> getWagers() {
        return wagers;
    }

    public void setWagers(List<RoundWager> wagers) {
        this.wagers = new ArrayList<>(wagers);
    }

    private String state = "RESERVED";
    private String outcome;
    private String winner;

    @Column(precision = 18, scale = 2)
    private BigDecimal returned = new BigDecimal("0.00");

    @Column(precision = 18, scale = 2)
    private BigDecimal balance = new BigDecimal("0.00");

    private String player = "";
    private String banker = "";
    private Instant created = Instant.now();
    private Instant completed;

    public GameRound() {}

    public String getId() {
        return id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public String getOwner() {
        return owner;
    }

    public void setOwner(String owner) {
        this.owner = owner;
    }

    public String getCommandKey() {
        return commandKey;
    }

    public void setCommandKey(String commandKey) {
        this.commandKey = commandKey;
    }

    public String getBet() {
        return bet;
    }

    public void setBet(String bet) {
        this.bet = bet;
    }

    public long getStake() {
        return stake;
    }

    public void setStake(long stake) {
        this.stake = stake;
    }

    public String getState() {
        return state;
    }

    public void setState(String state) {
        this.state = state;
    }

    public String getOutcome() {
        return outcome;
    }

    public void setOutcome(String outcome) {
        this.outcome = outcome;
    }

    public String getWinner() {
        return winner;
    }

    public void setWinner(String winner) {
        this.winner = winner;
    }

    public BigDecimal getReturned() {
        return returned;
    }

    public void setReturned(BigDecimal returned) {
        this.returned = returned;
    }

    public BigDecimal getBalance() {
        return balance;
    }

    public void setBalance(BigDecimal balance) {
        this.balance = balance;
    }

    public String getPlayer() {
        return player;
    }

    public void setPlayer(String player) {
        this.player = player;
    }

    public String getBanker() {
        return banker;
    }

    public void setBanker(String banker) {
        this.banker = banker;
    }

    public Instant getCreated() {
        return created;
    }

    public void setCreated(Instant created) {
        this.created = created;
    }

    public Instant getCompleted() {
        return completed;
    }

    public void setCompleted(Instant completed) {
        this.completed = completed;
    }
}
