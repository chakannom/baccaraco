// SPDX-License-Identifier: MIT
package city.draco.baccaraco.security;

import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;

public final class SecurityResponse {

    private SecurityResponse() {}

    public static void error(HttpServletResponse response, int status, String message) throws IOException {
        response.setStatus(status);
        response.setContentType("application/json");
        response.getWriter().write("{\"message\":\"" + message + "\"}");
    }
}
