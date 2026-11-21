// SPDX-License-Identifier: MIT
package city.draco.baccaraco.security;

import city.draco.baccaraco.repository.UserRepository;
import java.util.Locale;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Loads application accounts for Spring Security's standard authentication provider. */
@Service("userDetailsService")
public class DomainUserDetailsService implements UserDetailsService {

    private final UserRepository userRepository;

    public DomainUserDetailsService(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @Override
    @Transactional(readOnly = true)
    public UserDetails loadUserByUsername(String username) {
        String name = username.toLowerCase(Locale.ROOT);
        var account = userRepository.findById(name).orElseThrow(() -> new UsernameNotFoundException("Account not found"));
        return User.withUsername(account.getName())
            .password(account.getPasswordDigest())
            .authorities(account.getAdministrator() ? AuthoritiesConstants.ADMIN : AuthoritiesConstants.PLAYER)
            .disabled(!account.getActive())
            .build();
    }
}
