// SPDX-License-Identifier: MIT
package city.draco.baccaraco.security;

import static org.junit.jupiter.api.Assertions.*;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

class RequestLimitFilterTest {

    @Test
    void repeatedAuthenticationRequestsAreLimitedEvenWhenForwardedHeadersChange() throws Exception {
        var filter = new RequestLimitFilter(1, 10);
        var first = new MockHttpServletRequest("POST", "/api/authentication");
        filter.doFilter(first, new MockHttpServletResponse(), new MockFilterChain());
        var retry = new MockHttpServletRequest("POST", "/api/authentication");
        retry.addHeader("X-Forwarded-For", "203.0.113.1");
        var response = new MockHttpServletResponse();
        filter.doFilter(retry, response, new MockFilterChain());
        assertEquals(429, response.getStatus());
        assertEquals("60", response.getHeader("Retry-After"));
    }

    @Test
    void requestBodiesCannotExceedSixteenKiB() throws Exception {
        var request = new MockHttpServletRequest("POST", "/api/wagers");
        request.setContent(new byte[16385]);
        var response = new MockHttpServletResponse();
        new RequestLimitFilter(10, 10).doFilter(request, response, new MockFilterChain());
        assertEquals(413, response.getStatus());
    }

    @Test
    void formLoginParametersRemainAvailableAfterTheBodyIsBounded() throws Exception {
        var request = new MockHttpServletRequest("POST", "/api/authentication");
        request.setContentType("application/x-www-form-urlencoded;charset=UTF-8");
        request.setQueryString("remember-me=true");
        request.setContent(
            "username=alice&password=a%2Bb+%26%3D%25pass&username=ignored".getBytes(java.nio.charset.StandardCharsets.UTF_8)
        );
        var chain = new MockFilterChain();
        new RequestLimitFilter(10, 10).doFilter(request, new MockHttpServletResponse(), chain);
        var bounded = (jakarta.servlet.http.HttpServletRequest) chain.getRequest();
        assertEquals("alice", bounded.getParameter("username"));
        assertArrayEquals(new String[] { "alice", "ignored" }, bounded.getParameterValues("username"));
        assertEquals("a+b &=%pass", bounded.getParameter("password"));
        assertEquals("true", bounded.getParameter("remember-me"));
    }

    @Test
    void malformedFormEncodingIsRejected() throws Exception {
        var request = new MockHttpServletRequest("POST", "/api/authentication");
        request.setContentType("application/x-www-form-urlencoded");
        request.setContent("username=%ZZ".getBytes(java.nio.charset.StandardCharsets.UTF_8));
        var response = new MockHttpServletResponse();
        new RequestLimitFilter(10, 10).doFilter(request, response, new MockFilterChain());
        assertEquals(400, response.getStatus());
    }
}
