// SPDX-License-Identifier: MIT
package city.draco.baccaraco.config;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.web.cors.CorsConfiguration;

/** Project-specific settings from config/application*.yml. */
@ConfigurationProperties(prefix = "application", ignoreUnknownFields = false)
public class ApplicationProperties {

    private final CorsConfiguration cors = new CorsConfiguration();
    private final Security security = new Security();

    public CorsConfiguration getCors() {
        return cors;
    }

    public Security getSecurity() {
        return security;
    }

    public static class Security {

        private final RateLimiting rateLimiting = new RateLimiting();
        private final BootstrapAdmin bootstrapAdmin = new BootstrapAdmin();

        public RateLimiting getRateLimiting() {
            return rateLimiting;
        }

        public BootstrapAdmin getBootstrapAdmin() {
            return bootstrapAdmin;
        }
    }

    public static class RateLimiting {

        private int authenticationRequestsPerMinute = 30;
        private int requestsPerMinute = 240;

        public int getAuthenticationRequestsPerMinute() {
            return authenticationRequestsPerMinute;
        }

        public void setAuthenticationRequestsPerMinute(int value) {
            authenticationRequestsPerMinute = value;
        }

        public int getRequestsPerMinute() {
            return requestsPerMinute;
        }

        public void setRequestsPerMinute(int value) {
            requestsPerMinute = value;
        }
    }

    public static class BootstrapAdmin {

        private String username = "";
        private String password = "";

        public String getUsername() {
            return username;
        }

        public void setUsername(String username) {
            this.username = username;
        }

        public String getPassword() {
            return password;
        }

        public void setPassword(String password) {
            this.password = password;
        }
    }
}
