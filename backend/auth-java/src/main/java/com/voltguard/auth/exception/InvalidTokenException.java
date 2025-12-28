package com.voltguard.auth.exception;

/**
 * Exception levée quand un token JWT est invalide ou expiré
 */
public class InvalidTokenException extends RuntimeException {

    public InvalidTokenException(String message) {
        super(message);
    }

    public static InvalidTokenException expired() {
        return new InvalidTokenException("Le token a expiré. Veuillez vous reconnecter.");
    }

    public static InvalidTokenException invalid() {
        return new InvalidTokenException("Token invalide.");
    }
}
