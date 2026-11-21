// SPDX-License-Identifier: MIT
package city.draco.baccaraco.web.rest;

import city.draco.baccaraco.service.UserService;
import city.draco.baccaraco.service.dto.AccountRecoveryDTO;
import city.draco.baccaraco.service.dto.CredentialsDTO;
import city.draco.baccaraco.service.dto.PasswordChangeDTO;
import city.draco.baccaraco.service.dto.PasswordProofDTO;
import city.draco.baccaraco.service.dto.RecoveryCodeDTO;
import city.draco.baccaraco.service.dto.RegistrationDTO;
import city.draco.baccaraco.service.dto.UserDTO;
import java.security.Principal;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
public class AccountResource {

    private final UserService userService;

    public AccountResource(UserService userService) {
        this.userService = userService;
    }

    @GetMapping("/authenticate")
    public boolean authenticated(Principal principal) {
        return principal != null;
    }

    @PostMapping("/access/register")
    @ResponseStatus(HttpStatus.CREATED)
    public RegistrationDTO register(@RequestBody CredentialsDTO input) {
        return userService.register(input);
    }

    @PostMapping("/access/recover")
    public RecoveryCodeDTO recover(@RequestBody AccountRecoveryDTO input) {
        return new RecoveryCodeDTO(userService.recover(input.name(), input.code(), input.replacement()));
    }

    @GetMapping("/me")
    public UserDTO account(Principal principal) {
        return userService.currentUser(principal.getName());
    }

    @PostMapping("/me/password")
    public UserDTO changePassword(Principal principal, @RequestBody PasswordChangeDTO input) {
        return userService.changePassword(principal.getName(), input.current(), input.replacement());
    }

    @PostMapping("/me/recovery")
    public RecoveryCodeDTO replaceRecoveryCode(Principal principal, @RequestBody PasswordProofDTO input) {
        return new RecoveryCodeDTO(userService.replaceRecovery(principal.getName(), input.password()));
    }
}
