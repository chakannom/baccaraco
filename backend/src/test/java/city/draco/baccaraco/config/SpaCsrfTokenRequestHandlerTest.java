// SPDX-License-Identifier: MIT
package city.draco.baccaraco.config;

import static org.junit.jupiter.api.Assertions.*;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.security.web.csrf.DefaultCsrfToken;

class SpaCsrfTokenRequestHandlerTest {

    @Test
    void rawCookieHeadersAndMaskedFormParametersResolveToTheSameToken() {
        var handler = new SecurityConfiguration.SpaCsrfTokenRequestHandler();
        var token = new DefaultCsrfToken("X-XSRF-TOKEN", "_csrf", "raw-cookie-token");
        var request = new MockHttpServletRequest();
        handler.handle(request, new MockHttpServletResponse(), () -> token);
        var rendered = (CsrfToken) request.getAttribute(CsrfToken.class.getName());
        assertNotEquals(token.getToken(), rendered.getToken());
        request.setParameter("_csrf", rendered.getToken());
        assertEquals(token.getToken(), handler.resolveCsrfTokenValue(request, token));
        request.addHeader("X-XSRF-TOKEN", token.getToken());
        assertEquals(token.getToken(), handler.resolveCsrfTokenValue(request, token));
    }
}
