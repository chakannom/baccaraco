// SPDX-License-Identifier: MIT
package city.draco.baccaraco.service.exception;

public class DomainException extends RuntimeException {

    public final int status;

    public DomainException(int status, String message) {
        super(message);
        this.status = status;
    }

    public static void require(boolean condition, int status, String message) {
        if (!condition) throw new DomainException(status, message);
    }
}
