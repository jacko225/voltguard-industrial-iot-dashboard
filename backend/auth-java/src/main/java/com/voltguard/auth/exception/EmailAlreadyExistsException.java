package com.voltguard.auth.exception;

/**
 * Exception levée quand un email est déjà utilisé lors de l'inscription
 */
public class EmailAlreadyExistsException extends RuntimeException {

    public EmailAlreadyExistsException(String email) {
        super("Un compte existe déjà avec l'email: " + email);
    }
}
