// SPDX-License-Identifier: MIT
package city.draco.baccaraco.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ReadListener;
import jakarta.servlet.ServletException;
import jakarta.servlet.ServletInputStream;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletRequestWrapper;
import jakarta.servlet.http.HttpServletResponse;
import java.io.*;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Enumeration;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.springframework.web.filter.OncePerRequestFilter;

public final class RequestLimitFilter extends OncePerRequestFilter {

    private static final int BODY_LIMIT = 16384;

    private record Counter(long window, int count) {}

    private final Map<String, Counter> traffic = new HashMap<>();
    private final int authLimit, generalLimit;

    public RequestLimitFilter(int authLimit, int generalLimit) {
        if (authLimit < 1 || generalLimit < 1) throw new IllegalArgumentException("Request limits must be positive");
        this.authLimit = authLimit;
        this.generalLimit = generalLimit;
    }

    private synchronized boolean allow(String address, boolean authentication) {
        long window = System.nanoTime() / 60_000_000_000L;
        traffic.entrySet().removeIf(e -> e.getValue().window() != window);
        String key = address + (authentication ? ":auth" : ":api");
        Counter previous = traffic.getOrDefault(key, new Counter(window, 0));
        if (traffic.size() >= 10000 && !traffic.containsKey(key)) return false;
        int limit = authentication ? authLimit : generalLimit;
        if (previous.count() >= limit) return false;
        traffic.put(key, new Counter(window, previous.count() + 1));
        return true;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
        throws ServletException, IOException
    {
        if (!request.getRequestURI().startsWith("/api/")) {
            chain.doFilter(request, response);
            return;
        }
        if (
            !allow(
                request.getRemoteAddr(),
                request.getRequestURI().startsWith("/api/access/") || request.getRequestURI().equals("/api/authentication")
            )
        ) {
            response.setHeader("Retry-After", "60");
            SecurityResponse.error(response, 429, "Too many requests; try again shortly");
            return;
        }
        if (request.getContentLengthLong() > BODY_LIMIT) {
            SecurityResponse.error(response, 413, "Request body is too large");
            return;
        }
        byte[] body = request.getInputStream().readNBytes(BODY_LIMIT + 1);
        if (body.length > BODY_LIMIT) {
            SecurityResponse.error(response, 413, "Request body is too large");
            return;
        }
        Map<String, String[]> form;
        try {
            form =
                request.getContentType() != null &&
                request.getContentType().split(";", 2)[0].trim().equalsIgnoreCase("application/x-www-form-urlencoded")
                    ? formParameters(request.getQueryString(), new String(body, StandardCharsets.UTF_8))
                    : null;
        } catch (IllegalArgumentException exception) {
            SecurityResponse.error(response, 400, "Invalid form encoding");
            return;
        }
        HttpServletRequestWrapper bounded = new HttpServletRequestWrapper(request) {
            @Override
            public String getParameter(String name) {
                if (form == null) return super.getParameter(name);
                String[] values = form.get(name);
                return values == null ? null : values[0];
            }

            @Override
            public Map<String, String[]> getParameterMap() {
                return form == null ? super.getParameterMap() : Collections.unmodifiableMap(form);
            }

            @Override
            public String[] getParameterValues(String name) {
                return form == null ? super.getParameterValues(name) : form.get(name);
            }

            @Override
            public Enumeration<String> getParameterNames() {
                return form == null ? super.getParameterNames() : Collections.enumeration(form.keySet());
            }

            @Override
            public ServletInputStream getInputStream() {
                ByteArrayInputStream bytes = new ByteArrayInputStream(body);
                return new ServletInputStream() {
                    public int read() {
                        return bytes.read();
                    }

                    public boolean isFinished() {
                        return bytes.available() == 0;
                    }

                    public boolean isReady() {
                        return true;
                    }

                    public void setReadListener(ReadListener listener) {
                        throw new UnsupportedOperationException("Synchronous JSON requests only");
                    }
                };
            }

            @Override
            public BufferedReader getReader() {
                return new BufferedReader(new InputStreamReader(getInputStream(), StandardCharsets.UTF_8));
            }
        };
        chain.doFilter(bounded, response);
    }

    /** Preserve form parameters after bounding/caching the body for Spring's login filter. */
    private static Map<String, String[]> formParameters(String query, String body) {
        Map<String, List<String>> values = new HashMap<>();
        for (String encoded : new String[] { query == null ? "" : query, body }) {
            for (String pair : encoded.split("&")) {
                if (pair.isEmpty()) continue;
                String[] parts = pair.split("=", 2);
                String name = URLDecoder.decode(parts[0], StandardCharsets.UTF_8);
                String value = URLDecoder.decode(parts.length > 1 ? parts[1] : "", StandardCharsets.UTF_8);
                values.computeIfAbsent(name, key -> new ArrayList<>()).add(value);
            }
        }
        Map<String, String[]> result = new HashMap<>();
        values.forEach((name, entries) -> result.put(name, entries.toArray(String[]::new)));
        return result;
    }
}
