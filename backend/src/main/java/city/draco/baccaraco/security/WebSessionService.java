// SPDX-License-Identifier: MIT
package city.draco.baccaraco.security;

import org.springframework.security.core.session.SessionRegistry;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.stereotype.Service;

/** Revokes the HTTP sessions registered by Spring Security's form login. */
@Service
public class WebSessionService {

    private final SessionRegistry registry;

    public WebSessionService(SessionRegistry registry) {
        this.registry = registry;
    }

    /** ConcurrentSessionFilter rejects expired sessions on their next request. */
    public void revoke(String name) {
        registry
            .getAllPrincipals()
            .stream()
            .filter(principal -> principal instanceof UserDetails user && user.getUsername().equals(name))
            .forEach(principal -> registry.getAllSessions(principal, false).forEach(session -> session.expireNow()));
    }
}
