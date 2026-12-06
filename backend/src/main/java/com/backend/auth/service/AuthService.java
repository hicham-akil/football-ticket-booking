package com.backend.auth.service;

import com.backend.auth.dto.LoginRequest;
import com.backend.auth.dto.RegisterRequest;
import com.backend.user.entity.Role;
import com.backend.user.entity.User;
import com.backend.user.repository.UserRepository;
import jakarta.transaction.Transactional;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
@Service
public class AuthService{
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;


    public AuthService(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder) {

        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Transactional
    public User register(RegisterRequest request){
        String email =request.getEmail().trim().toLowerCase();
        if(userRepository.existsByEmail(email)){
           throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Email already registred"
            );
        }
        User user = new User();

        user.setFirstName(request.getFirstName().trim());
        user.setLastName(request.getLastName().trim());
        user.setEmail(email);

        String phone = request.getPhone();

        user.setPhone(
                phone == null || phone.isBlank()
                        ? null
                        : phone.trim()
        );
        user.setPasswordHash(passwordEncoder.encode(request.getPassword()));
        user.setRole(Role.SUPPORTER);
        userRepository.save(user);
        return user;
    }
    public User login(LoginRequest request){
        String email = request.getEmail().trim().toLowerCase();
        User user =userRepository.findByEmail(email).orElseThrow(
                ()-> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "invalid email"));
        if (!passwordEncoder.matches(
                request.getPassword(),
                user.getPasswordHash()
        )) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Invalid email or password"
            );
        }

        return user;
    }
}