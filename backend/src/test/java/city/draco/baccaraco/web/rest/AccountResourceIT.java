// SPDX-License-Identifier: MIT
package city.draco.baccaraco.web.rest;

import static org.junit.jupiter.api.Assertions.*;

import city.draco.baccaraco.repository.UserRepository;
import city.draco.baccaraco.security.AuthoritiesConstants;
import java.net.CookieManager;
import java.net.CookiePolicy;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.FilterChainProxy;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.filter.CorsFilter;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

@SpringBootTest(
    webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
    properties = {
        "application.security.rate-limiting.authentication-requests-per-minute=10000",
        "application.security.rate-limiting.requests-per-minute=10000",
        "application.security.bootstrap-admin.username=operator",
        "application.security.bootstrap-admin.password=operator-test-passphrase",
    }
)
class AccountResourceIT {

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private PlatformTransactionManager transactionManager;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private AdminResource adminResource;

    @Autowired
    private CorsFilter corsFilter;

    @Autowired
    private FilterChainProxy springSecurityFilterChain;

    @LocalServerPort
    int port;

    private final HttpClient http = HttpClient.newHttpClient();
    private final JsonMapper json = JsonMapper.builder().build();
    private final String password = "test-passphrase-42";

    record Reply(int status, JsonNode body) {}

    record User(String name, Browser session, String recovery) {}

    private final class Browser {

        final CookieManager cookies = new CookieManager(null, CookiePolicy.ACCEPT_ALL);
        final HttpClient client = HttpClient.newBuilder().cookieHandler(cookies).build();
        String csrf;

        HttpResponse<String> send(String method, String path, Object data, String csrf) throws Exception {
            var builder = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path))
                .timeout(java.time.Duration.ofSeconds(20))
                .header("Content-Type", path.equals("/api/authentication") ? "application/x-www-form-urlencoded" : "application/json");
            if (csrf != null) builder.header("X-XSRF-TOKEN", csrf);
            builder.method(
                method,
                data == null
                    ? HttpRequest.BodyPublishers.noBody()
                    : HttpRequest.BodyPublishers.ofString(
                          path.equals("/api/authentication")
                              ? "username=" +
                                    URLEncoder.encode(((Map<?, ?>) data).get("name").toString(), StandardCharsets.UTF_8) +
                                    "&password=" +
                                    URLEncoder.encode(((Map<?, ?>) data).get("password").toString(), StandardCharsets.UTF_8)
                              : json.writeValueAsString(data)
                      )
            );
            return client.send(builder.build(), HttpResponse.BodyHandlers.ofString());
        }

        synchronized String csrf() throws Exception {
            if (csrf == null) {
                var response = send("GET", "/api/authenticate", null, null);
                assertEquals(200, response.statusCode());
                csrf = cookies
                    .getCookieStore()
                    .getCookies()
                    .stream()
                    .filter(cookie -> cookie.getName().equals("XSRF-TOKEN"))
                    .findFirst()
                    .orElseThrow()
                    .getValue();
            }
            return csrf;
        }

        String sessionId() {
            return cookies
                .getCookieStore()
                .getCookies()
                .stream()
                .filter(cookie -> cookie.getName().equals("JSESSIONID"))
                .findFirst()
                .orElseThrow()
                .getValue();
        }
    }

    private Reply call(String method, String path, Browser browser, Object data) throws Exception {
        if (browser == null) browser = new Browser();
        String csrf = Set.of("GET", "HEAD", "OPTIONS").contains(method) ? null : browser.csrf();
        var response = browser.send(method, path, data, csrf);
        if (response.statusCode() < 300 && Set.of("/api/authentication", "/api/logout", "/api/me/password").contains(path)) {
            browser.csrf = null;
        }
        return new Reply(response.statusCode(), response.body().isEmpty() ? null : json.readTree(response.body()));
    }

    private Browser login(String name, String password) throws Exception {
        var browser = new Browser();
        var reply = call("POST", "/api/authentication", browser, Map.of("name", name, "password", password));
        assertEquals(200, reply.status());
        assertNull(reply.body());
        assertEquals(name.toLowerCase(java.util.Locale.ROOT), call("GET", "/api/me", browser, null).body().path("name").asString());
        return browser;
    }

    private User user() throws Exception {
        String name = "u" + UUID.randomUUID().toString().replace("-", "").substring(0, 12);
        var reply = call("POST", "/api/access/register", null, Map.of("name", name, "password", password));
        assertEquals(201, reply.status());
        return new User(name, login(name, password), reply.body().path("recoveryCode").asString());
    }

    private Reply reserve(User user, long stake, String command) throws Exception {
        return call("POST", "/api/wagers", user.session(), Map.of("bet", "PLAYER", "stake", stake, "command", command));
    }

    private HttpResponse<String> corsRequest(
        String method,
        String path,
        String origin,
        String requestedMethod,
        String requestedHeaders
    ) throws Exception {
        var builder = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path))
            .header("Origin", origin)
            .method(method, HttpRequest.BodyPublishers.noBody());
        if (requestedMethod != null) builder.header("Access-Control-Request-Method", requestedMethod);
        if (requestedHeaders != null) builder.header("Access-Control-Request-Headers", requestedHeaders);
        return http.send(builder.build(), HttpResponse.BodyHandlers.ofString());
    }

    @Autowired
    private org.springframework.security.core.session.SessionRegistry sessionRegistry;

    @Test
    void loginRotatesSessionAndCsrfAndNeverReturnsAuthenticationTokens() throws Exception {
        User player = user();
        var browser = player.session();
        String oldCsrf = browser.csrf();
        String oldId = browser.sessionId();
        var response = browser.send("POST", "/api/authentication", Map.of("name", player.name(), "password", password), oldCsrf);
        assertEquals(200, response.statusCode());
        assertNotEquals(oldId, browser.sessionId());
        String cookie = response
            .headers()
            .allValues("Set-Cookie")
            .stream()
            .filter(value -> value.startsWith("JSESSIONID="))
            .findFirst()
            .orElseThrow();
        assertTrue(cookie.contains("HttpOnly"));
        assertTrue(cookie.contains("Path=/"));
        assertTrue(response.body().isEmpty());
        assertEquals("no-cache, no-store, max-age=0, must-revalidate", response.headers().firstValue("Cache-Control").orElseThrow());
        assertEquals(200, call("GET", "/api/me", browser, null).status());
        assertEquals(403, browser.send("POST", "/api/me/recovery", Map.of("password", password), oldCsrf).statusCode());
        browser.csrf = null;
        assertEquals(200, call("POST", "/api/me/recovery", browser, Map.of("password", password)).status());
    }

    @Test
    void csrfIsRequiredForRegistrationLoginRecoveryAndAuthenticatedMutations() throws Exception {
        User player = user();
        var anonymous = new Browser();
        var credentials = Map.of("name", player.name(), "password", password);
        for (String path : List.of("/api/access/register", "/api/authentication", "/api/access/recover")) {
            assertEquals(403, anonymous.send("POST", path, credentials, null).statusCode());
            assertEquals(403, anonymous.send("POST", path, credentials, "invalid").statusCode());
        }
        assertEquals(401, call("GET", "/api/me", anonymous, null).status());
        String foreignCsrf = anonymous.csrf();
        for (String csrf : java.util.Arrays.asList(null, "invalid", foreignCsrf)) {
            assertEquals(
                403,
                player.session().send("POST", "/api/refill", Map.of("command", UUID.randomUUID().toString()), csrf).statusCode()
            );
            assertEquals(403, player.session().send("POST", "/api/logout", null, csrf).statusCode());
        }
        assertEquals(200, call("GET", "/api/me", player.session(), null).status());
    }

    @Test
    void logoutRevokesEverySessionAndClearsCsrfCookieAndRegistry() throws Exception {
        User player = user();
        Browser second = login(player.name(), password);
        String id = player.session().sessionId();
        var response = player.session().send("POST", "/api/logout", null, player.session().csrf());
        assertEquals(204, response.statusCode());
        assertTrue(
            response
                .headers()
                .allValues("Set-Cookie")
                .stream()
                .flatMap(cookie -> java.net.HttpCookie.parse(cookie).stream())
                .anyMatch(cookie -> cookie.getName().equals("XSRF-TOKEN") && cookie.hasExpired()),
            response.headers().allValues("Set-Cookie").toString()
        );
        assertNull(sessionRegistry.getSessionInformation(id));
        assertEquals(401, call("GET", "/api/me", player.session(), null).status());
        assertEquals(401, call("GET", "/api/me", second, null).status());
    }

    @Test
    void expiredSessionsAreRejectedAndCleanedUpAndBearerHeadersCannotAuthenticate() throws Exception {
        User player = user();
        String id = player.session().sessionId();
        sessionRegistry.getSessionInformation(id).expireNow();
        assertEquals(401, call("GET", "/api/me", player.session(), null).status());
        assertNull(sessionRegistry.getSessionInformation(id));
        var response = http.send(
            HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + "/api/me"))
                .header("Authorization", "Bearer " + id)
                .GET()
                .build(),
            HttpResponse.BodyHandlers.ofString()
        );
        assertEquals(401, response.statusCode());
    }

    @Test
    void formLoginDecodesCredentialsAndRejectsBadPasswords() throws Exception {
        String name = "u" + UUID.randomUUID().toString().replace("-", "").substring(0, 12);
        String password = "spaces + ampersand & equals = percent % 한글";
        assertEquals(201, call("POST", "/api/access/register", null, Map.of("name", name, "password", password)).status());
        Browser browser = login(name.toUpperCase(java.util.Locale.ROOT), password);
        assertEquals(200, call("GET", "/api/me", browser, null).status());
        assertEquals(401, call("POST", "/api/authentication", null, Map.of("name", name, "password", "wrong-password")).status());
        assertEquals(401, call("POST", "/api/authentication", null, Map.of("name", "no-such-user", "password", password)).status());
    }

    @Test
    void csrfCookieIsReadableButAuthenticationCookieIsHttpOnly() throws Exception {
        var browser = new Browser();
        var response = browser.send("GET", "/api/authenticate", null, null);
        assertEquals(200, response.statusCode());
        assertEquals("false", response.body());
        String cookie = response
            .headers()
            .allValues("Set-Cookie")
            .stream()
            .filter(value -> value.startsWith("XSRF-TOKEN="))
            .findFirst()
            .orElseThrow();
        assertFalse(cookie.contains("HttpOnly"));
        assertTrue(
            response
                .headers()
                .allValues("Set-Cookie")
                .stream()
                .noneMatch(value -> value.startsWith("JSESSIONID="))
        );
    }

    @Test
    void defaultSecurityHeadersAreSentAndCorsIsIncludedInSecurity() throws Exception {
        var response = http.send(
            HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + "/api/rules"))
                .GET()
                .build(),
            HttpResponse.BodyHandlers.ofString()
        );
        assertEquals(200, response.statusCode());
        assertEquals("nosniff", response.headers().firstValue("X-Content-Type-Options").orElseThrow());
        assertEquals("no-cache, no-store, max-age=0, must-revalidate", response.headers().firstValue("Cache-Control").orElseThrow());
        assertEquals("DENY", response.headers().firstValue("X-Frame-Options").orElseThrow());
        assertEquals(
            1,
            springSecurityFilterChain
                .getFilterChains()
                .getFirst()
                .getFilters()
                .stream()
                .filter(filter -> filter == corsFilter)
                .count()
        );
    }

    @Test
    void sharedPasswordEncoderKeepsExistingBcryptStrengthAndBasicLoginStaysDisabled() throws Exception {
        User player = user();
        String digest = userRepository.findById(player.name()).orElseThrow().getPasswordDigest();
        assertTrue(digest.matches("\\$2[aby]\\$12\\$.*"));
        assertTrue(passwordEncoder.matches(password, digest));
        String basic = java.util.Base64.getEncoder().encodeToString(
            (player.name() + ":" + password).getBytes(java.nio.charset.StandardCharsets.UTF_8)
        );
        var response = http.send(
            HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + "/api/me"))
                .header("Authorization", "Basic " + basic)
                .GET()
                .build(),
            HttpResponse.BodyHandlers.ofString()
        );
        assertEquals(401, response.statusCode());
        assertTrue(response.headers().allValues("WWW-Authenticate").isEmpty());

        assertEquals(200, call("GET", "/api/me", player.session(), null).status());
    }

    @Test
    void adminMethodAuthorizationCannotBeBypassedWithAnAdministratorPrincipalName() {
        var context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(
            UsernamePasswordAuthenticationToken.authenticated(
                "ordinary-user",
                null,
                List.of(new SimpleGrantedAuthority(AuthoritiesConstants.PLAYER))
            )
        );
        SecurityContextHolder.setContext(context);
        try {
            assertThrows(AccessDeniedException.class, () -> adminResource.summary(() -> "operator"));
        } finally {
            SecurityContextHolder.clearContext();
        }
    }

    @Test
    void preflightRunsBeforeAuthenticationAndCorsIsAppliedOnce() throws Exception {
        String origin = "http://localhost:4200";
        var preflight = corsRequest("OPTIONS", "/api/wagers", origin, "POST", "x-xsrf-token,content-type");
        assertEquals(200, preflight.statusCode());
        assertEquals(List.of(origin), preflight.headers().allValues("Access-Control-Allow-Origin"));
        assertEquals("true", preflight.headers().firstValue("Access-Control-Allow-Credentials").orElseThrow());
        var anonymous = corsRequest("GET", "/api/table", origin, null, null);
        assertEquals(401, anonymous.statusCode());
        assertEquals(List.of(origin), anonymous.headers().allValues("Access-Control-Allow-Origin"));
        var rules = corsRequest("GET", "/api/rules", origin, null, null);
        assertEquals(200, rules.statusCode());
        assertEquals(List.of(origin), rules.headers().allValues("Access-Control-Allow-Origin"));
    }

    @Test
    void corsRejectsUnlistedOriginsMethodsAndHeadersWithoutExposingManagement() throws Exception {
        assertEquals(403, corsRequest("OPTIONS", "/api/wagers", "https://untrusted.example", "POST", "authorization").statusCode());
        assertEquals(403, corsRequest("OPTIONS", "/api/wagers", "http://localhost:4200", "DELETE", "authorization").statusCode());
        assertEquals(403, corsRequest("OPTIONS", "/api/wagers", "http://localhost:4200", "POST", "x-admin").statusCode());
        var management = corsRequest("OPTIONS", "/actuator/prometheus", "http://localhost:4200", "GET", "authorization");
        assertTrue(management.headers().allValues("Access-Control-Allow-Origin").isEmpty());
        var managementGet = corsRequest("GET", "/actuator/prometheus", "http://localhost:4200", null, null);
        assertEquals(401, managementGet.statusCode());
        assertTrue(managementGet.headers().allValues("Access-Control-Allow-Origin").isEmpty());
    }

    @Test
    void anonymousRequestsAreDeniedAndRulesArePublic() throws Exception {
        assertEquals(401, call("GET", "/api/table", null, null).status());
        assertEquals(200, call("GET", "/api/rules", null, null).status());
        assertTrue(Set.of(401, 403).contains(call("GET", "/h2-console", null, null).status()));
    }

    @Test
    void cancelRefundsOnceAndOtherOwnersCannotReadTheRound() throws Exception {
        User owner = user(),
            stranger = user();
        String command = UUID.randomUUID().toString();
        var placed = reserve(owner, 100, command);
        assertEquals(200, placed.status());
        String id = placed.body().path("id").asString();
        assertEquals(900, placed.body().path("balance").asLong());
        assertEquals(id, reserve(owner, 100, command).body().path("id").asString());
        assertEquals(409, reserve(owner, 101, command).status());
        assertEquals(409, reserve(owner, 100, UUID.randomUUID().toString()).status());
        assertEquals(404, call("GET", "/api/wagers/" + id, stranger.session(), null).status());
        var cancelled = call("POST", "/api/wagers/" + id + "/cancel", owner.session(), null);
        assertEquals(1000, cancelled.body().path("balance").asLong());
        assertEquals(
            1000,
            call("POST", "/api/wagers/" + id + "/cancel", owner.session(), null)
                .body()
                .path("balance")
                .asLong()
        );
        assertEquals(409, call("POST", "/api/wagers/" + id + "/deal", owner.session(), null).status());
        assertEquals(3, call("GET", "/api/ledger", owner.session(), null).body().path("total").asLong());
    }

    @Test
    void concurrentRetriesCreateOneWagerAndSettlementIsIdempotent() throws Exception {
        User player = user();
        String command = UUID.randomUUID().toString();
        try (var pool = Executors.newFixedThreadPool(4)) {
            List<Future<Reply>> requests = new ArrayList<>();
            for (int n = 0; n < 4; n++) requests.add(pool.submit(() -> reserve(player, 10, command)));
            String id = requests.getFirst().get().body().path("id").asString();
            for (var request : requests) {
                var reply = request.get();
                assertEquals(200, reply.status());
                assertEquals(id, reply.body().path("id").asString());
            }
            var settled = call("POST", "/api/wagers/" + id + "/deal", player.session(), null);
            assertEquals(200, settled.status());
            assertEquals("SETTLED", settled.body().path("status").asString());
            assertEquals(settled.body(), call("POST", "/api/wagers/" + id + "/deal", player.session(), null).body());
            assertEquals(3, call("GET", "/api/ledger", player.session(), null).body().path("total").asLong());
        }
    }

    @Test
    void passwordChangeAndRecoveryRevokePreviousSessions() throws Exception {
        User player = user();
        Browser second = login(player.name(), password);
        var oldSession = new Browser();
        for (var cookie : player.session().cookies.getCookieStore().getCookies()) {
            oldSession.cookies.getCookieStore().add(URI.create("http://127.0.0.1:" + port), (java.net.HttpCookie) cookie.clone());
        }
        var changed = call("POST", "/api/me/password", player.session(), Map.of("current", password, "replacement", "a-new-passphrase"));
        assertEquals(200, changed.status());
        Browser replacement = login(player.name(), "a-new-passphrase");
        assertEquals(401, call("GET", "/api/me", second, null).status());
        assertEquals(401, call("GET", "/api/me", oldSession, null).status());
        assertEquals(200, call("GET", "/api/me", replacement, null).status());
        var recovered = call(
            "POST",
            "/api/access/recover",
            null,
            Map.of("name", player.name(), "code", player.recovery(), "replacement", password)
        );
        assertEquals(200, recovered.status());
        assertEquals(401, call("GET", "/api/me", replacement, null).status());
        assertEquals(
            401,
            call(
                "POST",
                "/api/access/recover",
                null,
                Map.of("name", player.name(), "code", player.recovery(), "replacement", password)
            ).status()
        );
        Browser latest = login(player.name(), password);
        assertEquals(204, call("POST", "/api/logout", latest, null).status());
        assertEquals(401, call("GET", "/api/me", latest, null).status());
    }

    @Test
    void inputsAreBoundedAndCannotUseFractionalOrNegativeChips() throws Exception {
        User player = user();
        String command = UUID.randomUUID().toString();
        assertEquals(400, reserve(player, -1, command).status());
        assertEquals(409, reserve(player, 1001, command).status());
        assertEquals(400, reserve(player, 1, "invalid").status());
        assertEquals(
            400,
            call("POST", "/api/wagers", player.session(), Map.of("bet", "PLAYER", "stake", 1.5, "command", command)).status()
        );
        assertEquals(400, call("GET", "/api/rounds?size=101", player.session(), null).status());
        assertEquals(413, call("POST", "/api/wagers", player.session(), Map.of("padding", "x".repeat(17000))).status());
        assertEquals(403, call("GET", "/api/admin/summary", player.session(), null).status());
        assertEquals(409, call("POST", "/api/refill", player.session(), Map.of("command", command)).status());
    }

    @Test
    void administratorSuspensionRevokesSessionsAndLedgerReconciles() throws Exception {
        User player = user();
        Browser admin = login("operator", "operator-test-passphrase");
        var check = call("GET", "/api/admin/accounts/" + player.name() + "/check", admin, null);
        assertEquals(200, check.status());
        assertTrue(check.body().path("consistent").asBoolean());
        assertEquals(200, call("PATCH", "/api/admin/accounts/" + player.name(), admin, Map.of("active", false)).status());
        assertEquals(401, call("GET", "/api/me", player.session(), null).status());
        assertEquals(401, call("POST", "/api/authentication", null, Map.of("name", player.name(), "password", password)).status());
        assertEquals(409, call("PATCH", "/api/admin/accounts/operator", admin, Map.of("active", false)).status());
        assertTrue(call("GET", "/api/admin/audit", admin, null).body().path("total").asLong() >= 1);
    }

    private void arrangeShoe(User player, String cards) {
        new TransactionTemplate(transactionManager).executeWithoutResult(status -> {
            var account = userRepository.findById(player.name()).orElseThrow();
            account.setShoe("v1|OPEN|" + cards);
            userRepository.saveAndFlush(account);
        });
    }

    @Test
    void multipleWagersShareOneDealAndFractionalProfitReconciles() throws Exception {
        User player = user();
        arrangeShoe(player, "1,3,1,3,0,0");
        String command = UUID.randomUUID().toString();
        var banker = Map.of("bet", "BANKER", "stake", 1);
        var pair = Map.of("bet", "PLAYER_PAIR", "stake", 2);
        var request = Map.of("wagers", List.of(banker, pair), "command", command);
        var reserved = call("POST", "/api/wagers", player.session(), request);
        assertEquals(200, reserved.status(), () -> reserved.body().toString());
        String id = reserved.body().path("id").asString();
        assertEquals(997, reserved.body().path("balance").asDouble());
        var reordered = call("POST", "/api/wagers", player.session(), Map.of("wagers", List.of(pair, banker), "command", command));
        assertEquals(id, reordered.body().path("id").asString());
        assertEquals(409, call("POST", "/api/wagers", player.session(), Map.of("bet", "BANKER", "stake", 1, "command", command)).status());
        var settled = call("POST", "/api/wagers/" + id + "/deal", player.session(), null);
        assertEquals(200, settled.status());
        assertEquals("BANKER", settled.body().path("winner").asString());
        assertEquals(25.95, settled.body().path("returned").asDouble(), 0.000001);
        assertEquals(1022.95, settled.body().path("balance").asDouble(), 0.000001);
        assertEquals(1.95, settled.body().path("wagers").get(0).path("returned").asDouble(), 0.000001);
        assertEquals(24, settled.body().path("wagers").get(1).path("returned").asDouble());
        assertEquals(settled.body(), call("POST", "/api/wagers/" + id + "/deal", player.session(), null).body());
        assertEquals(3, call("GET", "/api/ledger", player.session(), null).body().path("total").asLong());
        Browser admin = login("operator", "operator-test-passphrase");
        var check = call("GET", "/api/admin/accounts/" + player.name() + "/check", admin, null).body();
        assertTrue(check.path("consistent").asBoolean());
        assertEquals(1022.95, check.path("ledgerBalance").asDouble(), 0.000001);
        arrangePlayerLoss(player);
        var loss = reserve(player, 1000, UUID.randomUUID().toString());
        var lost = call("POST", "/api/wagers/" + loss.body().path("id").asString() + "/deal", player.session(), null);
        assertEquals(22.95, lost.body().path("balance").asDouble(), 0.000001);
        var refilled = call("POST", "/api/refill", player.session(), Map.of("command", UUID.randomUUID().toString()));
        assertEquals(200, refilled.status());
        assertEquals(1000, refilled.body().path("balance").asDouble());
        assertTrue(
            call("GET", "/api/admin/accounts/" + player.name() + "/check", admin, null)
                .body()
                .path("consistent")
                .asBoolean()
        );
    }

    @Test
    void tiedMainWagersPushWhileSideWagersSettleOnTheSameCards() throws Exception {
        User player = user();
        arrangeShoe(player, "3,4,3,2,0,0");
        var request = Map.of(
            "wagers",
            List.of(Map.of("bet", "BANKER", "stake", 1), Map.of("bet", "TIE", "stake", 2), Map.of("bet", "PLAYER_PAIR", "stake", 3)),
            "command",
            UUID.randomUUID().toString()
        );
        var reserve = call("POST", "/api/wagers", player.session(), request);
        assertEquals(200, reserve.status(), () -> reserve.body().toString());
        var settled = call("POST", "/api/wagers/" + reserve.body().path("id").asString() + "/deal", player.session(), null);
        assertEquals("TIE", settled.body().path("winner").asString());
        assertEquals(55, settled.body().path("returned").asDouble());
        assertEquals("PUSH", settled.body().path("wagers").get(0).path("result").asString());
        assertEquals(1049, settled.body().path("balance").asDouble());
    }

    @Test
    void batchValidationAndCancellationNeverPartiallyDebit() throws Exception {
        User player = user();
        for (Object wagers : List.of(
            List.of(),
            List.of(Map.of("bet", "BANKER", "stake", 1), Map.of("bet", "BANKER", "stake", 1)),
            List.of(Map.of("bet", "UNKNOWN", "stake", 1)),
            List.of(Map.of("bet", "TIE", "stake", -1)),
            List.of(Map.of("bet", "TIE", "stake", 1.5)),
            List.of(Map.of("bet", "TIE", "stake", 100001))
        )) {
            assertEquals(
                400,
                call("POST", "/api/wagers", player.session(), Map.of("wagers", wagers, "command", UUID.randomUUID().toString())).status()
            );
        }
        var lines = List.of(Map.of("bet", "PLAYER", "stake", 600), Map.of("bet", "PLAYER_PAIR", "stake", 500));
        assertEquals(
            409,
            call("POST", "/api/wagers", player.session(), Map.of("wagers", lines, "command", UUID.randomUUID().toString())).status()
        );
        assertEquals(1000, call("GET", "/api/table", player.session(), null).body().path("balance").asDouble());
        var reserved = call(
            "POST",
            "/api/wagers",
            player.session(),
            Map.of(
                "wagers",
                List.of(Map.of("bet", "PLAYER", "stake", 10), Map.of("bet", "PERFECT_PAIR", "stake", 2)),
                "command",
                UUID.randomUUID().toString()
            )
        );
        assertEquals(200, reserved.status(), () -> reserved.body().toString());
        String path = "/api/wagers/" + reserved.body().path("id").asString() + "/cancel";
        for (int retry = 0; retry < 2; retry++) {
            var cancelled = call("POST", path, player.session(), null);
            assertEquals(1000, cancelled.body().path("balance").asDouble());
            assertEquals(12, cancelled.body().path("returned").asDouble());
        }
        assertEquals(3, call("GET", "/api/ledger", player.session(), null).body().path("total").asLong());
    }

    private void arrangePlayerLoss(User player) {
        new TransactionTemplate(transactionManager).executeWithoutResult(status -> {
            var account = userRepository.findById(player.name()).orElseThrow();
            account.setShoe("v1|OPEN|0,8,9,12,1,1");
            userRepository.saveAndFlush(account);
        });
    }

    @Test
    void refillReplaysOnceEnforcesCooldownAndKeepsTheLedgerConsistent() throws Exception {
        User player = user();
        arrangePlayerLoss(player);
        var reserved = reserve(player, 1000, UUID.randomUUID().toString());
        String id = reserved.body().path("id").asString();
        String command = UUID.randomUUID().toString();
        assertEquals(409, call("POST", "/api/refill", player.session(), Map.of("command", command)).status());
        assertEquals(
            0,
            call("POST", "/api/wagers/" + id + "/deal", player.session(), null)
                .body()
                .path("returned")
                .asLong()
        );
        assertEquals(1000, call("POST", "/api/refill", player.session(), Map.of("command", command)).body().path("balance").asLong());
        assertEquals(1000, call("POST", "/api/refill", player.session(), Map.of("command", command)).body().path("balance").asLong());
        arrangePlayerLoss(player);
        id = reserve(player, 1000, UUID.randomUUID().toString()).body().path("id").asString();
        assertEquals(200, call("POST", "/api/wagers/" + id + "/deal", player.session(), null).status());
        assertEquals(429, call("POST", "/api/refill", player.session(), Map.of("command", UUID.randomUUID().toString())).status());
        Browser administrator = login("operator", "operator-test-passphrase");
        assertTrue(
            call("GET", "/api/admin/accounts/" + player.name() + "/check", administrator, null)
                .body()
                .path("consistent")
                .asBoolean()
        );
        assertEquals(404, call("GET", "/api/does-not-exist", player.session(), null).status());
        assertEquals(405, call("POST", "/api/table", player.session(), null).status());
    }
}
