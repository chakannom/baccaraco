// SPDX-License-Identifier: MIT
package city.draco.baccaraco.config;

import static org.springframework.security.config.Customizer.withDefaults;

import city.draco.baccaraco.security.AuthoritiesConstants;
import city.draco.baccaraco.security.RequestLimitFilter;
import city.draco.baccaraco.security.SecurityResponse;
import city.draco.baccaraco.security.WebSessionService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.util.function.Supplier;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpStatus;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.core.session.SessionRegistry;
import org.springframework.security.core.session.SessionRegistryImpl;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.csrf.CookieCsrfTokenRepository;
import org.springframework.security.web.csrf.CsrfFilter;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.security.web.csrf.CsrfTokenRequestAttributeHandler;
import org.springframework.security.web.csrf.CsrfTokenRequestHandler;
import org.springframework.security.web.csrf.XorCsrfTokenRequestAttributeHandler;
import org.springframework.security.web.session.HttpSessionEventPublisher;
import org.springframework.security.web.util.matcher.OrRequestMatcher;
import org.springframework.security.web.util.matcher.RequestMatcher;
import org.springframework.util.AntPathMatcher;
import org.springframework.util.StringUtils;

@Configuration
@EnableMethodSecurity(securedEnabled = true)
public class SecurityConfiguration {

    private final ApplicationProperties applicationProperties;

    public SecurityConfiguration(ApplicationProperties applicationProperties) {
        this.applicationProperties = applicationProperties;
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder(12);
    }

    @Bean
    public SessionRegistry sessionRegistry() {
        return new SessionRegistryImpl();
    }

    @Bean
    public HttpSessionEventPublisher httpSessionEventPublisher() {
        return new HttpSessionEventPublisher();
    }

    @Bean
    public SecurityFilterChain filterChain(HttpSecurity http, WebSessionService sessions, SessionRegistry sessionRegistry) {
        ApplicationProperties.RateLimiting rateLimiting = applicationProperties.getSecurity().getRateLimiting();
        RequestLimitFilter requestLimitFilter = new RequestLimitFilter(
            rateLimiting.getAuthenticationRequestsPerMinute(),
            rateLimiting.getRequestsPerMinute()
        );
        http.cors(withDefaults())
            .csrf(csrf ->
                csrf
                    .csrfTokenRepository(CookieCsrfTokenRepository.withHttpOnlyFalse())
                    .csrfTokenRequestHandler(new SpaCsrfTokenRequestHandler())
            )
            .authorizeHttpRequests(authz ->
                // prettier-ignore
                authz
                    .requestMatchers("/api/access/register").permitAll()
                    .requestMatchers("/api/access/recover").permitAll()
                    .requestMatchers("/api/authenticate").permitAll()
                    .requestMatchers("/api/rules").permitAll()
                    .requestMatchers("/actuator/health").permitAll()
                    .requestMatchers("/actuator/health/**").permitAll()
                    .requestMatchers("/actuator/prometheus").hasAuthority(AuthoritiesConstants.ADMIN)
                    .requestMatchers("/api/admin/**").hasAuthority(AuthoritiesConstants.ADMIN)
                    .requestMatchers("/api/**").authenticated()
            )
            .exceptionHandling(exceptionHanding -> {
                AntPathMatcher pathMatcher = new AntPathMatcher();
                RequestMatcher apiRequestMatcher = request -> pathMatcher.match("/api/**", request.getRequestURI());
                exceptionHanding
                    .defaultAuthenticationEntryPointFor(
                        (request, response, exception) ->
                            SecurityResponse.error(response, HttpStatus.UNAUTHORIZED.value(), "Sign in to continue"),
                        new OrRequestMatcher(apiRequestMatcher)
                    )
                    .accessDeniedHandler((request, response, exception) ->
                        SecurityResponse.error(response, HttpStatus.FORBIDDEN.value(), "Access is not permitted")
                    );
            })
            .formLogin(formLogin ->
                formLogin
                    .loginPage("/")
                    .loginProcessingUrl("/api/authentication")
                    .successHandler((request, response, authentication) -> response.setStatus(200))
                    .failureHandler((request, response, exception) ->
                        SecurityResponse.error(response, HttpStatus.UNAUTHORIZED.value(), "Invalid account or password")
                    )
                    .permitAll()
            )
            .sessionManagement(session ->
                session
                    .maximumSessions(-1)
                    .sessionRegistry(sessionRegistry)
                    .expiredSessionStrategy(event -> SecurityResponse.error(event.getResponse(), 401, "Sign in to continue"))
            )
            .logout(logout ->
                logout
                    .logoutUrl("/api/logout")
                    .addLogoutHandler((request, response, authentication) -> {
                        // ConcurrentSessionFilter also invokes logout handlers; only explicit logout revokes other sessions.
                        if (
                            authentication != null && "POST".equals(request.getMethod()) && "/api/logout".equals(request.getServletPath())
                        ) {
                            sessions.revoke(authentication.getName());
                        }
                    })
                    .logoutSuccessHandler((request, response, authentication) -> response.setStatus(204))
                    .permitAll()
            )
            .addFilterBefore(requestLimitFilter, CsrfFilter.class);
        return http.build();
    }

    /** Cookie headers use the raw token; rendered form parameters retain BREACH protection. */
    static final class SpaCsrfTokenRequestHandler implements CsrfTokenRequestHandler {

        private final CsrfTokenRequestHandler plain = new CsrfTokenRequestAttributeHandler();
        private final CsrfTokenRequestHandler xor = new XorCsrfTokenRequestAttributeHandler();

        @Override
        public void handle(HttpServletRequest request, HttpServletResponse response, Supplier<CsrfToken> csrfToken) {
            this.xor.handle(request, response, csrfToken);
            csrfToken.get();
        }

        @Override
        public String resolveCsrfTokenValue(HttpServletRequest request, CsrfToken csrfToken) {
            if (StringUtils.hasText(request.getHeader(csrfToken.getHeaderName()))) {
                return this.plain.resolveCsrfTokenValue(request, csrfToken);
            }
            return this.xor.resolveCsrfTokenValue(request, csrfToken);
        }
    }
}
