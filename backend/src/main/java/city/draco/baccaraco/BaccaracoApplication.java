// SPDX-License-Identifier: MIT
package city.draco.baccaraco;

import city.draco.baccaraco.config.ApplicationProperties;
import city.draco.baccaraco.service.UserService;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;

@SpringBootApplication
@EnableConfigurationProperties(ApplicationProperties.class)
public class BaccaracoApplication {

    public static void main(String[] arguments) {
        SpringApplication.run(BaccaracoApplication.class, arguments);
    }

    @Bean
    ApplicationRunner provisionAdministrator(UserService access) {
        return arguments -> access.provisionAdministrator();
    }
}
