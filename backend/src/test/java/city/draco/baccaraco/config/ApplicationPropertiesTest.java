// SPDX-License-Identifier: MIT
package city.draco.baccaraco.config;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.test.context.ConfigDataApplicationContextInitializer;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.env.StandardEnvironment;

class ApplicationPropertiesTest {

    private final ApplicationContextRunner contextRunner = new ApplicationContextRunner()
        // Default configuration checks must not inherit a developer's database credentials.
        .withInitializer(context ->
            context.getEnvironment().getPropertySources().remove(StandardEnvironment.SYSTEM_ENVIRONMENT_PROPERTY_SOURCE_NAME)
        )
        .withInitializer(new ConfigDataApplicationContextInitializer())
        .withUserConfiguration(PropertiesConfiguration.class);

    @Configuration(proxyBeanMethods = false)
    @EnableConfigurationProperties(ApplicationProperties.class)
    static class PropertiesConfiguration {}

    @Test
    void loadsYamlDefaultsAndPreservesSpringSecuritySettings() {
        contextRunner.run(context -> {
            assertThat(context).hasNotFailed();
            ApplicationProperties properties = context.getBean(ApplicationProperties.class);
            assertThat(properties.getCors().getAllowedOrigins()).containsExactly("http://127.0.0.1:4200", "http://localhost:4200");
            assertThat(context.getEnvironment().getProperty("server.servlet.session.timeout")).isEqualTo("PT1H");
            assertThat(properties.getCors().getAllowCredentials()).isTrue();
            assertThat(properties.getCors().getAllowedHeaders()).contains("X-XSRF-TOKEN");
            assertThat(context.getEnvironment().getProperty("server.servlet.session.cookie.http-only")).isEqualTo("true");
            assertThat(properties.getSecurity().getRateLimiting().getAuthenticationRequestsPerMinute()).isEqualTo(30);
            assertThat(properties.getSecurity().getRateLimiting().getRequestsPerMinute()).isEqualTo(240);
            assertThat(properties.getSecurity().getBootstrapAdmin().getUsername()).isEmpty();
            assertThat(properties.getSecurity().getBootstrapAdmin().getPassword()).isEmpty();
            assertThat(context.getEnvironment().getProperty("spring.jackson.deserialization.accept-float-as-int", Boolean.class)).isFalse();
            assertThat(context.getEnvironment().getProperty("server.forward-headers-strategy")).isEqualTo("none");
            assertThat(context.getEnvironment().getProperty("spring.datasource.password")).isEmpty();
            assertThat(context.getEnvironment().getProperty("spring.datasource.url")).startsWith("jdbc:h2:mem:");
            assertThat(context.getEnvironment().getProperty("spring.jpa.hibernate.ddl-auto")).isEqualTo("update");
        });
    }

    @Test
    void productionProfileDisablesCrossOriginAccessByDefault() {
        contextRunner.withPropertyValues("spring.profiles.active=prod").run(context -> {
            assertThat(context).hasNotFailed();
            assertThat(context.getBean(ApplicationProperties.class).getCors().getAllowedOrigins()).isEmpty();
            assertThat(context.getEnvironment().getProperty("server.servlet.session.cookie.secure")).isEqualTo("true");
            assertThat(context.getEnvironment().getProperty("management.endpoint.health.show-details")).isEqualTo("never");
        });
    }

    @Test
    void existingEnvironmentPlaceholdersAndCanonicalOverridesStillBind() {
        contextRunner
            .withPropertyValues(
                "spring.profiles.active=prod",
                "SESSION_LIFETIME=PT2H",
                "CORS_ORIGIN=https://one.example, https://two.example",
                "BOOTSTRAP_ADMIN_USERNAME=test-operator",
                "BOOTSTRAP_ADMIN_PASSWORD=test-only-passphrase",
                "application.security.rate-limiting.authentication-requests-per-minute=45",
                "application.security.rate-limiting.requests-per-minute=300",
                "application.cors.allowed-origin-patterns=https://*.example.org",
                "application.cors.allowed-methods=GET,POST",
                "application.cors.allowed-headers=Authorization,Content-Type,X-Request-ID",
                "application.cors.exposed-headers=X-Request-ID",
                "application.cors.max-age=1200"
            )
            .run(context -> {
                assertThat(context).hasNotFailed();
                ApplicationProperties properties = context.getBean(ApplicationProperties.class);
                assertThat(context.getEnvironment().getProperty("server.servlet.session.timeout")).isEqualTo("PT2H");
                assertThat(properties.getCors().getAllowedOrigins()).containsExactly("https://one.example", "https://two.example");
                assertThat(properties.getCors().getAllowedOriginPatterns()).containsExactly("https://*.example.org");
                assertThat(properties.getCors().getAllowedMethods()).containsExactly("GET", "POST");
                assertThat(properties.getCors().getAllowedHeaders()).containsExactly("Authorization", "Content-Type", "X-Request-ID");
                assertThat(properties.getCors().getExposedHeaders()).containsExactly("X-Request-ID");
                assertThat(properties.getCors().getMaxAge()).isEqualTo(1200L);
                assertThat(properties.getSecurity().getBootstrapAdmin().getUsername()).isEqualTo("test-operator");
                assertThat(properties.getSecurity().getBootstrapAdmin().getPassword()).isEqualTo("test-only-passphrase");
                assertThat(properties.getSecurity().getRateLimiting().getAuthenticationRequestsPerMinute()).isEqualTo(45);
                assertThat(properties.getSecurity().getRateLimiting().getRequestsPerMinute()).isEqualTo(300);
            });
    }

    @Test
    void rejectsMisspelledApplicationKeys() {
        contextRunner.withPropertyValues("application.security.rate-limiting.request-per-minute=50").run(context -> {
            assertThat(context).hasFailed();
        });
    }
}
