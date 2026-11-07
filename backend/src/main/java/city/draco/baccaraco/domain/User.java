// SPDX-License-Identifier: MIT
package city.draco.baccaraco.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.Instant;

@Entity(name = "User")
@Table(name = "accounts")
public class User {

    @Id
    @Column(length = 32)
    private String name;

    @Column(nullable = false)
    private String passwordDigest;

    @Column(nullable = false)
    private String recoveryDigest;

    private boolean administrator;
    private boolean active = true;

    @Column(precision = 18, scale = 2)
    private BigDecimal balance = new BigDecimal("1000.00");

    private Instant joined = Instant.now();
    private Instant refillAt = Instant.EPOCH;
    private String pending;
    private String previous;

    @Column(length = 4096)
    private String shoe = "";

    public User() {}

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getPasswordDigest() {
        return passwordDigest;
    }

    public void setPasswordDigest(String passwordDigest) {
        this.passwordDigest = passwordDigest;
    }

    public String getRecoveryDigest() {
        return recoveryDigest;
    }

    public void setRecoveryDigest(String recoveryDigest) {
        this.recoveryDigest = recoveryDigest;
    }

    public boolean getAdministrator() {
        return administrator;
    }

    public void setAdministrator(boolean administrator) {
        this.administrator = administrator;
    }

    public boolean getActive() {
        return active;
    }

    public void setActive(boolean active) {
        this.active = active;
    }

    public BigDecimal getBalance() {
        return balance;
    }

    public void setBalance(BigDecimal balance) {
        this.balance = balance;
    }

    public Instant getJoined() {
        return joined;
    }

    public void setJoined(Instant joined) {
        this.joined = joined;
    }

    public Instant getRefillAt() {
        return refillAt;
    }

    public void setRefillAt(Instant refillAt) {
        this.refillAt = refillAt;
    }

    public String getPending() {
        return pending;
    }

    public void setPending(String pending) {
        this.pending = pending;
    }

    public String getPrevious() {
        return previous;
    }

    public void setPrevious(String previous) {
        this.previous = previous;
    }

    public String getShoe() {
        return shoe;
    }

    public void setShoe(String shoe) {
        this.shoe = shoe;
    }
}
