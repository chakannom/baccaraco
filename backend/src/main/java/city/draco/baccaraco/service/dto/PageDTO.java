// SPDX-License-Identifier: MIT
package city.draco.baccaraco.service.dto;

import java.util.List;

public record PageDTO<T>(List<T> items, long total, int page, int size) {}
