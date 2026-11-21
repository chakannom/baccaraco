// SPDX-License-Identifier: MIT
package city.draco.baccaraco.service;

import static city.draco.baccaraco.service.exception.DomainException.require;

import city.draco.baccaraco.config.ApplicationProperties;
import city.draco.baccaraco.domain.ChipTransaction;
import city.draco.baccaraco.domain.User;
import city.draco.baccaraco.repository.ChipTransactionRepository;
import city.draco.baccaraco.repository.UserRepository;
import city.draco.baccaraco.security.WebSessionService;
import city.draco.baccaraco.service.dto.CredentialsDTO;
import city.draco.baccaraco.service.dto.RegistrationDTO;
import city.draco.baccaraco.service.dto.UserDTO;
import city.draco.baccaraco.service.exception.DomainException;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Locale;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class UserService {

    private final UserRepository userRepository;
    private final WebSessionService sessions;
    private final ChipTransactionRepository chipTransactionRepository;
    private final PasswordEncoder passwords;
    private final SecureRandom entropy = new SecureRandom();
    private final String operatorName, operatorPassword;

    public UserService(
        UserRepository userRepository,
        WebSessionService sessions,
        ChipTransactionRepository chipTransactionRepository,
        ApplicationProperties applicationProperties,
        PasswordEncoder passwordEncoder
    ) {
        this.passwords = passwordEncoder;
        this.userRepository = userRepository;
        this.sessions = sessions;
        this.chipTransactionRepository = chipTransactionRepository;
        this.operatorName = applicationProperties.getSecurity().getBootstrapAdmin().getUsername();
        this.operatorPassword = applicationProperties.getSecurity().getBootstrapAdmin().getPassword();
    }

    public static String canonical(String input) {
        require(input != null, 400, "Enter an account name");
        String name = input.toLowerCase(Locale.ROOT);
        require(name.matches("[a-z0-9][a-z0-9._-]{2,31}"), 400, "Use 3–32 letters, digits, dots, underscores or hyphens");
        return name;
    }

    private static void passwordPolicy(String password) {
        require(
            password != null && password.length() >= 8 && password.getBytes(StandardCharsets.UTF_8).length <= 72,
            400,
            "A password needs at least 8 characters and at most 72 UTF-8 bytes"
        );
    }

    public static String fingerprint(String token) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException(exception);
        }
    }

    private String secret() {
        byte[] bytes = new byte[32];
        entropy.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    @Transactional
    public User locked(String name) {
        User account = userRepository.acquire(name).orElseThrow(() -> new DomainException(404, "User not found"));
        require(account.getActive(), 403, "User is suspended");
        return account;
    }

    @Transactional
    public RegistrationDTO register(CredentialsDTO input) {
        String name = canonical(input.name());
        passwordPolicy(input.password());
        require(!userRepository.existsById(name), 409, "That account name is unavailable");
        return create(name, input.password(), false);
    }

    private RegistrationDTO create(String name, String password, boolean administrator) {
        String recovery = secret();
        User account = new User();
        account.setName(name);
        account.setPasswordDigest(passwords.encode(password));
        account.setRecoveryDigest(fingerprint(recovery));
        account.setAdministrator(administrator);
        userRepository.saveAndFlush(account);
        ChipTransaction opening = new ChipTransaction();
        opening.setOwner(name);
        opening.setCategory("OPENING");
        opening.setDelta(new BigDecimal("1000.00"));
        opening.setBalance(new BigDecimal("1000.00"));
        chipTransactionRepository.save(opening);
        return new RegistrationDTO(name, recovery);
    }

    @Transactional
    public void provisionAdministrator() {
        if (operatorName.isBlank() && operatorPassword.isBlank()) return;
        require(
            !operatorName.isBlank() && operatorPassword.getBytes(StandardCharsets.UTF_8).length >= 16,
            500,
            "Configure both administrator credentials; password must have 16+ bytes"
        );
        passwordPolicy(operatorPassword);
        String name = canonical(operatorName);
        User existing = userRepository.findById(name).orElse(null);
        if (existing == null) create(name, operatorPassword, true);
        else require(existing.getAdministrator(), 500, "Administrator name is already used by a regular account");
    }

    public static UserDTO identity(User a) {
        return new UserDTO(a.getName(), a.getAdministrator(), a.getBalance(), a.getJoined());
    }

    @Transactional
    public UserDTO currentUser(String name) {
        return identity(locked(name));
    }

    private void verifyPassword(User account, String password) {
        require(
            password != null &&
                password.getBytes(StandardCharsets.UTF_8).length <= 72 &&
                passwords.matches(password, account.getPasswordDigest()),
            401,
            "Current password is incorrect"
        );
    }

    @Transactional
    public UserDTO changePassword(String name, String current, String replacement) {
        User account = locked(name);
        verifyPassword(account, current);
        passwordPolicy(replacement);
        account.setPasswordDigest(passwords.encode(replacement));
        sessions.revoke(name);
        return identity(account);
    }

    @Transactional
    public String replaceRecovery(String name, String current) {
        User account = locked(name);
        verifyPassword(account, current);
        return rotate(account);
    }

    private String rotate(User account) {
        String raw = secret();
        account.setRecoveryDigest(fingerprint(raw));
        return raw;
    }

    @Transactional
    public String recover(String input, String code, String replacement) {
        String name = canonical(input);
        passwordPolicy(replacement);
        User account = userRepository.acquire(name).orElse(null);
        String digest = fingerprint(code == null ? "" : code);
        require(
            account != null &&
                account.getActive() &&
                MessageDigest.isEqual(
                    digest.getBytes(StandardCharsets.US_ASCII),
                    account.getRecoveryDigest().getBytes(StandardCharsets.US_ASCII)
                ),
            401,
            "AccountRecoveryDTO credentials were not accepted"
        );
        account.setPasswordDigest(passwords.encode(replacement));
        sessions.revoke(name);
        return rotate(account);
    }
}
