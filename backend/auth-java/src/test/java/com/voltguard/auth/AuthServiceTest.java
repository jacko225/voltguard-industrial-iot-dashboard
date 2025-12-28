package com.voltguard.auth;

import com.voltguard.auth.dto.AuthRequest;
import com.voltguard.auth.dto.AuthResponse;
import com.voltguard.auth.dto.RegisterRequest;
import com.voltguard.auth.exception.EmailAlreadyExistsException;
import com.voltguard.auth.model.Role;
import com.voltguard.auth.model.User;
import com.voltguard.auth.repository.UserRepository;
import com.voltguard.auth.security.JwtService;
import com.voltguard.auth.service.AuthService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

/**
 * Tests unitaires pour AuthService
 *
 * Couverture:
 * - Inscription (cas nominal + erreurs)
 * - Connexion (cas nominal + erreurs)
 * - Rafraîchissement de token
 */
@ExtendWith(MockitoExtension.class)
@DisplayName("AuthService Tests")
class AuthServiceTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private PasswordEncoder passwordEncoder;

    @Mock
    private JwtService jwtService;

    @Mock
    private AuthenticationManager authenticationManager;

    @InjectMocks
    private AuthService authService;

    private RegisterRequest validRegisterRequest;
    private AuthRequest validAuthRequest;
    private User testUser;

    @BeforeEach
    void setUp() {
        validRegisterRequest = RegisterRequest.builder()
                .email("test@voltguard.io")
                .password("SecurePass123!")
                .firstName("Jean")
                .lastName("Dupont")
                .build();

        validAuthRequest = AuthRequest.builder()
                .email("test@voltguard.io")
                .password("SecurePass123!")
                .build();

        testUser = User.builder()
                .id(1L)
                .email("test@voltguard.io")
                .password("$2a$12$hashedPassword")
                .firstName("Jean")
                .lastName("Dupont")
                .roles(Set.of(Role.VIEWER))
                .enabled(true)
                .accountNonExpired(true)
                .accountNonLocked(true)
                .credentialsNonExpired(true)
                .build();
    }

    // =========================================================================
    // TESTS D'INSCRIPTION
    // =========================================================================

    @Nested
    @DisplayName("Register Tests")
    class RegisterTests {

        @Test
        @DisplayName("Should register new user successfully")
        void shouldRegisterNewUserSuccessfully() {
            // Given
            when(userRepository.existsByEmail(anyString())).thenReturn(false);
            when(passwordEncoder.encode(anyString())).thenReturn("$2a$12$hashedPassword");
            when(userRepository.save(any(User.class))).thenReturn(testUser);
            when(jwtService.generateToken(any(User.class))).thenReturn("access_token");
            when(jwtService.generateRefreshToken(any(User.class))).thenReturn("refresh_token");
            when(jwtService.getJwtExpiration()).thenReturn(900000L);

            // When
            AuthResponse response = authService.register(validRegisterRequest);

            // Then
            assertThat(response).isNotNull();
            assertThat(response.getAccessToken()).isEqualTo("access_token");
            assertThat(response.getRefreshToken()).isEqualTo("refresh_token");
            assertThat(response.getUser().getEmail()).isEqualTo("test@voltguard.io");

            verify(userRepository).existsByEmail("test@voltguard.io");
            verify(passwordEncoder).encode("SecurePass123!");
            verify(userRepository).save(any(User.class));
        }

        @Test
        @DisplayName("Should throw exception when email already exists")
        void shouldThrowExceptionWhenEmailExists() {
            // Given
            when(userRepository.existsByEmail(anyString())).thenReturn(true);

            // When/Then
            assertThatThrownBy(() -> authService.register(validRegisterRequest))
                    .isInstanceOf(EmailAlreadyExistsException.class)
                    .hasMessageContaining("test@voltguard.io");

            verify(userRepository, never()).save(any());
        }

        @Test
        @DisplayName("Should assign default VIEWER role when no role specified")
        void shouldAssignDefaultViewerRole() {
            // Given
            when(userRepository.existsByEmail(anyString())).thenReturn(false);
            when(passwordEncoder.encode(anyString())).thenReturn("$2a$12$hashedPassword");
            when(userRepository.save(any(User.class))).thenAnswer(invocation -> {
                User savedUser = invocation.getArgument(0);
                assertThat(savedUser.getRoles()).contains(Role.VIEWER);
                savedUser.setId(1L);
                return savedUser;
            });
            when(jwtService.generateToken(any())).thenReturn("token");
            when(jwtService.generateRefreshToken(any())).thenReturn("refresh");
            when(jwtService.getJwtExpiration()).thenReturn(900000L);

            // When
            authService.register(validRegisterRequest);

            // Then
            verify(userRepository).save(argThat(user ->
                user.getRoles().contains(Role.VIEWER)
            ));
        }
    }

    // =========================================================================
    // TESTS DE CONNEXION
    // =========================================================================

    @Nested
    @DisplayName("Login Tests")
    class LoginTests {

        @Test
        @DisplayName("Should login successfully with valid credentials")
        void shouldLoginSuccessfully() {
            // Given
            when(authenticationManager.authenticate(any(UsernamePasswordAuthenticationToken.class)))
                    .thenReturn(new UsernamePasswordAuthenticationToken(testUser, null));
            when(userRepository.findByEmail(anyString())).thenReturn(Optional.of(testUser));
            when(userRepository.save(any(User.class))).thenReturn(testUser);
            when(jwtService.generateToken(any(User.class))).thenReturn("access_token");
            when(jwtService.generateRefreshToken(any(User.class))).thenReturn("refresh_token");
            when(jwtService.getJwtExpiration()).thenReturn(900000L);

            // When
            AuthResponse response = authService.login(validAuthRequest);

            // Then
            assertThat(response).isNotNull();
            assertThat(response.getAccessToken()).isEqualTo("access_token");
            assertThat(response.getUser().getEmail()).isEqualTo("test@voltguard.io");
        }

        @Test
        @DisplayName("Should throw exception on invalid credentials")
        void shouldThrowExceptionOnInvalidCredentials() {
            // Given
            when(authenticationManager.authenticate(any()))
                    .thenThrow(new BadCredentialsException("Invalid credentials"));
            when(userRepository.findByEmail(anyString())).thenReturn(Optional.of(testUser));

            // When/Then
            assertThatThrownBy(() -> authService.login(validAuthRequest))
                    .isInstanceOf(BadCredentialsException.class);
        }

        @Test
        @DisplayName("Should increment failed attempts on bad credentials")
        void shouldIncrementFailedAttemptsOnBadCredentials() {
            // Given
            when(authenticationManager.authenticate(any()))
                    .thenThrow(new BadCredentialsException("Invalid credentials"));
            when(userRepository.findByEmail(anyString())).thenReturn(Optional.of(testUser));

            // When/Then
            assertThatThrownBy(() -> authService.login(validAuthRequest))
                    .isInstanceOf(BadCredentialsException.class);

            verify(userRepository).save(argThat(user ->
                user.getFailedLoginAttempts() > 0
            ));
        }
    }

    // =========================================================================
    // TESTS BCRYPT
    // =========================================================================

    @Nested
    @DisplayName("Password Encoding Tests")
    class PasswordEncodingTests {

        @Test
        @DisplayName("Should never store plain text password")
        void shouldNeverStorePlainTextPassword() {
            // Given
            String plainPassword = "SecurePass123!";
            when(userRepository.existsByEmail(anyString())).thenReturn(false);
            when(passwordEncoder.encode(plainPassword)).thenReturn("$2a$12$encodedHash");
            when(userRepository.save(any(User.class))).thenAnswer(invocation -> {
                User savedUser = invocation.getArgument(0);
                // Vérifie que le mot de passe n'est PAS en clair
                assertThat(savedUser.getPassword()).isNotEqualTo(plainPassword);
                assertThat(savedUser.getPassword()).startsWith("$2a$");
                savedUser.setId(1L);
                return savedUser;
            });
            when(jwtService.generateToken(any())).thenReturn("token");
            when(jwtService.generateRefreshToken(any())).thenReturn("refresh");
            when(jwtService.getJwtExpiration()).thenReturn(900000L);

            // When
            authService.register(validRegisterRequest);

            // Then
            verify(passwordEncoder).encode(plainPassword);
        }
    }
}
