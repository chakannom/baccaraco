// SPDX-License-Identifier: MIT
package city.draco.baccaraco.security;

/** Authorities used by both request and method authorization. */
public final class AuthoritiesConstants {

    public static final String ADMIN = "ROLE_ADMIN";
    public static final String PLAYER = "ROLE_PLAYER";

    private AuthoritiesConstants() {}
}
